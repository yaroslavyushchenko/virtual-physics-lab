import type { LabEvent } from '../core/events';
import { clamp } from '../core/noise';
import { integrate } from '../core/rk4';
import { createRng, type Rng } from '../core/rng';
import { fromSI, toSI, type Unit } from '../core/units';
import { getDevice } from '../device/registry';
import type { AnyDevice, ControlSpec, DeviceCtx, ObserveContext, StampContext } from '../device/types';
import { solveCircuit, type CircuitDescription } from '../domains/electric/mna';
import { buildNetlist, parseAddress, type Netlist } from '../domains/electric/netlist';
import { buildMounts } from '../domains/mount/mounts';
import { buildTubes } from '../domains/pneumatic/tubes';
import { buildCables } from '../domains/signal/cables';
import type { Transfer } from '../domains/transfer';
import type { AnyLab, ParamReader } from './types';
import { propagateError, seriesStats, type SeriesStats } from './stats';
import { generateVariant, paramReader, type Overrides, type Variant } from './variant';

type Num = Record<string, number>;

/** All numbers in SI. */
export interface DeviceSnapshot {
  readonly id: string;
  readonly type: string;
  readonly label: string;
  /** Visible parameters only (hidden ones are omitted). */
  readonly params: Readonly<Num>;
  readonly controls: Readonly<Num>;
  readonly readings: Readonly<Num>;
  /** Readings with instrument errors after `measure()`, otherwise equal to `readings`. */
  readonly shown: Readonly<Num>;
  readonly state: Readonly<Num>;
}

export interface Snapshot {
  readonly time: number;
  readonly devices: Readonly<Record<string, DeviceSnapshot>>;
  /** Events raised during this step. */
  readonly events: readonly LabEvent[];
}

export interface AnswerResult {
  readonly key: string;
  readonly label: string;
  readonly unit: Unit;
  /** Formula applied to the series means; null until every series has a value. */
  readonly value: number | null;
  /** Absolute error at P = 0.95, propagated from the series errors. */
  readonly error: number | null;
  readonly expected: number | null;
}

/** One journal series: its values (null = empty cell) and statistics, all in SI. */
export interface JournalSeries {
  readonly key: string;
  readonly values: readonly (number | null)[];
  readonly stats: SeriesStats | null;
}

export interface RuntimeOptions {
  readonly seed: number;
  readonly noise?: boolean;
  readonly overrides?: Overrides;
}

interface Instance {
  readonly id: string;
  readonly label: string;
  readonly def: AnyDevice;
  readonly hidden: ReadonlySet<string>;
  readonly p: Num;
  readonly c: Num;
  readonly memory: Num;
  readonly inputs: Num;
  /** Controls as they really act (after `perturb`), used while errors are enabled. */
  actual: Num;
  state: Num;
  readings: Num;
  shown: Num;
  /** Buttons pressed since the last step. */
  readonly pressed: Set<string>;
}

export class LabRuntime {
  readonly variant: Variant;
  readonly netlist: Netlist;
  readonly log: LabEvent[] = [];
  /** Journal rows: journal[key][trial], SI, null for an empty cell. */
  readonly journal: Record<string, (number | null)[]> = {};

  private readonly instances = new Map<string, Instance>();
  /** Quantities carried by the lab's tubes, cables and mounts. */
  private readonly transfers: readonly Transfer[];
  private readonly rng: Rng;
  private noise: boolean;
  private t = 0;
  private last: Snapshot;

  constructor(
    readonly lab: AnyLab,
    options: RuntimeOptions,
  ) {
    this.noise = options.noise ?? true;
    this.variant = generateVariant(lab, options.seed, options.overrides);
    this.rng = createRng(options.seed).fork(1);

    const defs = new Map<string, AnyDevice>();
    for (const [id, entry] of Object.entries(lab.devices)) {
      if (id.includes('.')) throw new Error(`Device id "${id}" must not contain a dot`);
      const def = getDevice(entry.type);
      defs.set(id, def);
      this.instances.set(id, this.createInstance(id, def, entry.label, entry.hidden, entry.controls));
    }

    const rows = lab.trials?.default ?? 1;
    for (const key of Object.keys(lab.journal)) this.journal[key] = Array.from({ length: rows }, () => null);

    this.netlist = buildNetlist(defs, lab.wires);
    this.transfers = [
      ...buildTubes(defs, lab.tubes ?? []),
      ...buildCables(defs, lab.cables ?? []),
      ...buildMounts(defs, lab.mounts ?? []),
    ];
    this.validateTransfers();
    this.last = this.compute();
  }

  get time(): number {
    return this.t;
  }

  get noiseEnabled(): boolean {
    return this.noise;
  }

  setNoise(enabled: boolean): void {
    this.noise = enabled;
    for (const inst of this.instances.values()) this.settle(inst);
  }

  /** Presses a device button; its rules see it on the next step. */
  press(deviceId: string, action: string): void {
    const inst = this.instance(deviceId);
    if (!inst.def.actions?.[action]) throw new Error(`Device ${deviceId} has no button "${action}"`);
    inst.pressed.add(action);
  }

  /** Nominal (passport) variant parameters, unaffected by drift. */
  get params(): ParamReader {
    return paramReader(this.variant);
  }

  currentParam(deviceId: string, key: string): number {
    const v = this.instance(deviceId).p[key];
    if (v === undefined) throw new Error(`No parameter ${deviceId}.${key}`);
    return v;
  }

  controlSpec(deviceId: string, key: string): ControlSpec {
    const inst = this.instance(deviceId);
    const spec = inst.def.controls?.(inst.p)[key];
    if (!spec) throw new Error(`Device ${deviceId} has no control "${key}"`);
    return spec;
  }

  /** Value in SI, clamped to the control's range. */
  setControl(deviceId: string, key: string, value: number): void {
    const inst = this.instance(deviceId);
    const spec = this.controlSpec(deviceId, key);
    if (spec.kind === 'continuous') {
      inst.c[key] = clamp(value, toSI(spec.min, spec.unit), toSI(spec.max, spec.unit));
    } else {
      if (!spec.options.some((o) => o.value === value)) {
        throw new Error(`Invalid position ${value} for ${deviceId}.${key}`);
      }
      inst.c[key] = value;
    }
    this.settle(inst, key);
  }

  nudge(deviceId: string, key: string, direction: 1 | -1, size: 'coarse' | 'fine'): void {
    const spec = this.controlSpec(deviceId, key);
    if (spec.kind !== 'continuous' || !spec.steps) throw new Error(`${deviceId}.${key} has no steps`);
    const step = toSI(spec.steps[size], spec.unit);
    const current = this.instance(deviceId).c[key]!;
    const scatter = spec.steps.scatter ?? 0;
    if (this.noise && scatter > 0) {
      this.setControl(deviceId, key, current + direction * step * this.rng.uniform(1 - scatter, 1 + scatter));
      return;
    }
    // Snap to the fine grid so rounding errors do not accumulate and fine offsets survive coarse steps.
    const grid = toSI(spec.steps.fine, spec.unit);
    this.setControl(deviceId, key, Math.round((current + direction * step) / grid) * grid);
  }

  controlInUnits(deviceId: string, key: string): number {
    const spec = this.controlSpec(deviceId, key);
    const v = this.instance(deviceId).c[key]!;
    return spec.kind === 'continuous' ? fromSI(v, spec.unit) : v;
  }

  /** Instant solve; time does not advance. */
  compute(): Snapshot {
    this.solve();
    for (const inst of this.instances.values()) inst.shown = inst.readings;
    return (this.last = this.snapshot([]));
  }

  /** Solve, integrate device dynamics, apply rules. Readings carry no readout noise. */
  step(dt: number): Snapshot {
    // Time never runs backwards: a negative dt would feed √t-type noise with NaN.
    dt = Math.max(0, dt);
    this.solve();
    for (const inst of this.instances.values()) inst.shown = inst.readings;
    for (const inst of this.instances.values()) {
      this.advance(inst, dt);
      this.output(inst);
    }
    this.t += dt;
    // Rules see the inputs of this very instant (a photogate timing a pendulum); `observe` sees them a step later.
    this.propagateTransfers();

    const events: LabEvent[] = [];
    for (const inst of this.instances.values()) {
      this.applyRules(inst, dt, events);
      this.output(inst);
    }
    this.log.push(...events);
    return (this.last = this.snapshot(events));
  }

  /** Take readings with readout errors (if enabled); time does not advance. */
  measure(): Snapshot {
    this.solve();
    for (const inst of this.instances.values()) {
      inst.shown =
        this.noise && inst.def.measure ? { ...inst.def.measure(inst.readings, this.ctx(inst), this.rng) } : inst.readings;
    }
    return (this.last = this.snapshot([]));
  }

  snapshot(events: readonly LabEvent[] = this.last.events): Snapshot {
    const devices: Record<string, DeviceSnapshot> = {};
    for (const inst of this.instances.values()) {
      const params: Num = {};
      for (const [k, v] of Object.entries(inst.p)) if (!inst.hidden.has(k)) params[k] = v;
      devices[inst.id] = {
        id: inst.id,
        type: inst.def.type,
        label: inst.label,
        params,
        controls: { ...inst.c },
        readings: { ...inst.readings },
        shown: { ...inst.shown },
        state: { ...inst.state },
      };
    }
    return { time: this.t, devices, events };
  }

  get trials(): number {
    return Object.values(this.journal)[0]?.length ?? 0;
  }

  get maxTrials(): number {
    return this.lab.trials?.max ?? 1;
  }

  /** Writes one reading (SI) into row `trial`; null clears the cell. */
  record(key: string, trial: number, value: number | null): void {
    const row = this.journal[key];
    if (!row) throw new Error(`Journal has no entry "${key}"`);
    if (trial < 0 || trial >= row.length) throw new Error(`Journal has no row ${trial}`);
    row[trial] = value === null || !Number.isFinite(value) ? null : value;
  }

  /** Sets the number of rows, keeping the filled ones. */
  setTrials(count: number): void {
    const n = Math.round(clamp(count, 1, Math.max(1, this.maxTrials)));
    for (const row of Object.values(this.journal)) {
      row.length = Math.min(row.length, n);
      while (row.length < n) row.push(null);
    }
  }

  series(): JournalSeries[] {
    return Object.entries(this.lab.journal).map(([key, spec]) => {
      const values = this.journal[key]!;
      const filled = values.filter((v): v is number => v !== null);
      return { key, values: [...values], stats: seriesStats(filled, toSI(spec.instrumentError ?? 0, spec.unit)) };
    });
  }

  results(): AnswerResult[] {
    const series = this.series();
    const complete = series.every((s) => s.stats !== null);
    const means: Num = Object.fromEntries(series.map((s) => [s.key, s.stats?.mean ?? NaN]));
    const errors: Num = Object.fromEntries(series.map((s) => [s.key, s.stats?.total ?? 0]));
    return Object.entries(this.lab.answer).map(([key, spec]) => {
      const formula = spec.formula;
      const f = formula && ((x: Readonly<Num>) => formula(x, this.params));
      return {
        key,
        label: spec.label,
        unit: spec.unit,
        value: complete && f ? f(means) : null,
        error: complete && f ? propagateError(f, means, errors) : null,
        expected: spec.expected ? spec.expected(this.params) : null,
      };
    });
  }

  hints(): readonly string[] {
    return this.lab.hints?.(this.params, (path) => this.read(path)) ?? [];
  }

  /** Control or reading by 'device.name' (SI). */
  read(path: string): number {
    const { deviceId, portId: key } = parseAddress(path);
    const inst = this.instance(deviceId);
    const v = inst.c[key] ?? inst.shown[key] ?? inst.readings[key];
    if (v === undefined) throw new Error(`Device ${deviceId} has no control or reading "${key}"`);
    return v;
  }

  private createInstance(
    id: string,
    def: AnyDevice,
    label: string | undefined,
    hidden: readonly string[] | undefined,
    initialControls: Readonly<Record<string, number>> | undefined,
  ): Instance {
    const p = { ...this.variant.values[id]! };
    const specs = def.controls?.(p) ?? {};
    for (const key of Object.keys(initialControls ?? {})) {
      if (!(key in specs)) throw new Error(`Device ${id} (${def.type}) has no control "${key}"`);
    }
    const c: Num = {};
    for (const [key, spec] of Object.entries(specs)) {
      const initial = initialControls?.[key] ?? spec.default;
      c[key] = spec.kind === 'continuous' ? toSI(initial, spec.unit) : initial;
    }
    const inputs: Num = Object.fromEntries((def.inputs ?? []).map((name) => [name, 0]));
    const inst: Instance = {
      id,
      label: label ?? id,
      def,
      hidden: new Set(hidden ?? []),
      p,
      c,
      memory: {},
      inputs,
      actual: { ...c },
      state: {},
      readings: {},
      shown: {},
      pressed: new Set(),
    };
    this.settle(inst);
    inst.state = { ...(def.dynamics?.initial(this.ctx(inst, inst.actual)) ?? {}) };
    return inst;
  }

  private instance(id: string): Instance {
    const inst = this.instances.get(id);
    if (!inst) throw new Error(`No device "${id}"`);
    return inst;
  }

  private ctx(inst: Instance, controls: Num = inst.c): DeviceCtx<string, string> {
    return { p: inst.p, c: controls, inputs: inst.inputs, memory: inst.memory, noise: this.noise };
  }

  /**
   * Draws the actual control values after `changed` changed (undefined: all of them). A control the device
   * does not draw again keeps its previous actual value, or the nominal one with errors off.
   */
  private settle(inst: Instance, changed?: string): void {
    if (!this.noise || !inst.def.perturb) {
      inst.actual = { ...inst.c };
      return;
    }
    const actual: Num = changed === undefined ? { ...inst.c } : { ...inst.actual, [changed]: inst.c[changed]! };
    for (const [k, v] of Object.entries(inst.def.perturb(this.ctx(inst), this.rng, changed))) {
      if (v !== undefined) actual[k] = v;
    }
    inst.actual = actual;
  }

  private effectiveControls(inst: Instance): Num {
    return this.noise ? inst.actual : inst.c;
  }

  private solve(): void {
    const controls = new Map([...this.instances.values()].map((i) => [i.id, this.effectiveControls(i)]));

    let nodeCount = this.netlist.netCount;
    const internal = new Map<string, number>();
    const resistors: { a: number; b: number; ohms: number }[] = [];
    const shorts: [number, number][] = [];
    const sources: { plus: number; minus: number; emf: number; name: string }[] = [];

    for (const inst of this.instances.values()) {
      if (!inst.def.electric) continue;
      let anonymous = 0;
      const ctx: StampContext = {
        port: (portId) => this.netlist.netOf(inst.id, portId),
        internal: (name) => {
          const key = `${inst.id}:${name}`;
          if (!internal.has(key)) internal.set(key, nodeCount++);
          return internal.get(key)!;
        },
        resistor: (a, b, ohms) => {
          if (ohms <= 0) shorts.push([a, b]);
          else if (Number.isFinite(ohms)) resistors.push({ a, b, ohms });
        },
        short: (a, b) => shorts.push([a, b]),
        voltageSource: (plus, minus, emf, name) =>
          sources.push({ plus, minus, emf, name: `${inst.id}:${name ?? `#${anonymous++}`}` }),
      };
      inst.def.electric(ctx, this.ctx(inst, controls.get(inst.id)));
    }

    const circuit: CircuitDescription = { nodeCount, resistors, shorts, sources };
    const solution = solveCircuit(circuit);

    for (const inst of this.instances.values()) {
      if (!inst.def.observe) {
        inst.readings = {};
        continue;
      }
      const ctx: ObserveContext = {
        voltage: (portId) => solution.voltage(this.netlist.netOf(inst.id, portId)),
        internalVoltage: (name) => {
          const n = internal.get(`${inst.id}:${name}`);
          if (n === undefined) throw new Error(`Device ${inst.id} has no internal node "${name}"`);
          return solution.voltage(n);
        },
        sourceCurrent: (name) => solution.sourceCurrent(`${inst.id}:${name}`),
      };
      inst.readings = { ...inst.def.observe(ctx, this.ctx(inst, controls.get(inst.id))) };
    }
    for (const inst of this.instances.values()) this.output(inst);
  }

  private output(inst: Instance): void {
    const out = inst.def.output;
    if (!out) return;
    const readings: Num = { ...inst.readings };
    for (const [k, v] of Object.entries(out(inst.state, this.ctx(inst, this.effectiveControls(inst))))) {
      if (v !== undefined) readings[k] = v;
    }
    inst.readings = readings;
  }

  private advance(inst: Instance, dt: number): void {
    const dyn = inst.def.dynamics;
    if (!dyn || dt <= 0) return;
    const keys = Object.keys(inst.state);
    const x = this.ctx(inst, this.effectiveControls(inst));
    const toObj = (y: readonly number[]): Num => Object.fromEntries(keys.map((k, i) => [k, y[i]!]));
    const toArr = (s: Readonly<Num>): number[] => keys.map((k) => s[k]!);
    const constrain = dyn.constrain;
    inst.state = toObj(
      integrate(
        (_t, y) => toArr(dyn.derivative(toObj(y), x, inst.readings)),
        this.t,
        toArr(inst.state),
        dt,
        1e-3,
        constrain ? (y) => toArr(constrain(toObj(y), x, inst.readings)) : undefined,
      ),
    );
  }

  private applyRules(inst: Instance, dt: number, events: LabEvent[]): void {
    inst.def.rules?.(
      {
        dt,
        time: this.t,
        readings: inst.readings,
        memory: inst.memory,
        emit: (type, message, severity = 'warning') =>
          events.push({ type, deviceId: inst.id, time: this.t, message, severity }),
        setParam: (key, value) => {
          if (!(key in inst.p)) throw new Error(`Device ${inst.id} has no parameter "${key}"`);
          inst.p[key] = value;
        },
        rng: this.rng,
        actions: new Set(inst.pressed),
      },
      this.ctx(inst, this.effectiveControls(inst)),
    );
    inst.pressed.clear();
  }

  private validateTransfers(): void {
    for (const [from, to] of this.transfers) {
      const src = parseAddress(from);
      const dst = parseAddress(to);
      if (!(src.portId in (this.instance(src.deviceId).def.readings ?? {}))) {
        throw new Error(`${from} → ${to}: ${src.deviceId} has no reading "${src.portId}"`);
      }
      if (!(this.instance(dst.deviceId).def.inputs ?? []).includes(dst.portId)) {
        throw new Error(`${from} → ${to}: ${dst.deviceId} has no input "${dst.portId}"`);
      }
    }
  }

  /** Carried values arrive with a one-step delay. */
  private propagateTransfers(): void {
    for (const [from, to] of this.transfers) {
      const src = parseAddress(from);
      const dst = parseAddress(to);
      this.instance(dst.deviceId).inputs[dst.portId] = this.instance(src.deviceId).readings[src.portId] ?? 0;
    }
  }
}
