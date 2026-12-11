import type { LabEvent } from '../core/events';
import { clamp } from '../core/noise';
import { integrate } from '../core/rk4';
import { createRng, type Rng } from '../core/rng';
import { fromSI, toSI, type Unit } from '../core/units';
import { getDevice } from '../device/registry';
import type { AnyDevice, ControlSpec, DeviceCtx, ObserveContext, StampContext } from '../device/types';
import { solveCircuit, type CircuitDescription } from '../domains/electric/mna';
import { buildNetlist, parseAddress, type Netlist } from '../domains/electric/netlist';
import type { AnyLab, ParamReader } from './types';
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
  readonly value: number | null;
  readonly expected: number | null;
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
  state: Num;
  readings: Num;
  shown: Num;
}

export class LabRuntime {
  readonly variant: Variant;
  readonly netlist: Netlist;
  readonly log: LabEvent[] = [];
  readonly journal: Num = {};

  private readonly instances = new Map<string, Instance>();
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

    this.netlist = buildNetlist(defs, lab.wires);
    this.validateLinks();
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
      return;
    }
    if (!spec.options.some((o) => o.value === value)) {
      throw new Error(`Invalid position ${value} for ${deviceId}.${key}`);
    }
    inst.c[key] = value;
  }

  nudge(deviceId: string, key: string, direction: 1 | -1, size: 'coarse' | 'fine'): void {
    const spec = this.controlSpec(deviceId, key);
    if (spec.kind !== 'continuous' || !spec.steps) throw new Error(`${deviceId}.${key} has no steps`);
    const step = toSI(spec.steps[size], spec.unit);
    const grid = toSI(spec.steps.fine, spec.unit);
    const current = this.instance(deviceId).c[key]!;
    // Snap to the fine grid so rounding errors do not accumulate and fine offsets survive coarse steps.
    this.setControl(deviceId, key, Math.round((current + direction * step) / grid) * grid);
  }

  controlInUnits(deviceId: string, key: string): number {
    const spec = this.controlSpec(deviceId, key);
    const v = this.instance(deviceId).c[key]!;
    return spec.kind === 'continuous' ? fromSI(v, spec.unit) : v;
  }

  /** Instant solve without noise; time does not advance. */
  compute(): Snapshot {
    this.solve(false);
    for (const inst of this.instances.values()) inst.shown = inst.readings;
    return (this.last = this.snapshot([]));
  }

  /** Solve, integrate device dynamics, apply rules. Readings are noise-free. */
  step(dt: number): Snapshot {
    this.solve(false);
    for (const inst of this.instances.values()) inst.shown = inst.readings;
    for (const inst of this.instances.values()) this.advance(inst, dt);
    this.t += dt;

    const events: LabEvent[] = [];
    for (const inst of this.instances.values()) this.applyRules(inst, dt, events);
    this.log.push(...events);

    this.propagateLinks();
    return (this.last = this.snapshot(events));
  }

  /** Take readings with instrument errors (if enabled); time does not advance. */
  measure(): Snapshot {
    this.solve(this.noise);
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

  capture(key: string): number {
    const spec = this.lab.journal[key];
    if (!spec) throw new Error(`Journal has no entry "${key}"`);
    const value = this.read(spec.capture);
    this.journal[key] = value;
    return value;
  }

  record(key: string, value: number): void {
    if (!this.lab.journal[key]) throw new Error(`Journal has no entry "${key}"`);
    this.journal[key] = value;
  }

  results(): AnswerResult[] {
    const complete = Object.keys(this.lab.journal).every((k) => this.journal[k] !== undefined);
    return Object.entries(this.lab.answer).map(([key, spec]) => ({
      key,
      label: spec.label,
      unit: spec.unit,
      value: complete ? spec.formula(this.journal, this.params) : null,
      expected: spec.expected ? spec.expected(this.params) : null,
    }));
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
      state: {},
      readings: {},
      shown: {},
    };
    inst.state = { ...(def.dynamics?.initial(this.ctx(inst)) ?? {}) };
    return inst;
  }

  private instance(id: string): Instance {
    const inst = this.instances.get(id);
    if (!inst) throw new Error(`No device "${id}"`);
    return inst;
  }

  private ctx(inst: Instance, controls: Num = inst.c): DeviceCtx<string, string> {
    return { p: inst.p, c: controls, inputs: inst.inputs };
  }

  private effectiveControls(inst: Instance, withNoise: boolean): Num {
    const controls: Num = { ...inst.c };
    if (withNoise && inst.def.perturb) {
      for (const [k, v] of Object.entries(inst.def.perturb(this.ctx(inst), this.rng))) {
        if (v !== undefined) controls[k] = v;
      }
    }
    return controls;
  }

  private solve(withNoise: boolean): void {
    const controls = new Map([...this.instances.values()].map((i) => [i.id, this.effectiveControls(i, withNoise)]));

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
  }

  private advance(inst: Instance, dt: number): void {
    const dyn = inst.def.dynamics;
    if (!dyn || dt <= 0) return;
    const keys = Object.keys(inst.state);
    const x = this.ctx(inst);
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
      },
      this.ctx(inst),
    );
  }

  private validateLinks(): void {
    for (const [from, to] of this.lab.links ?? []) {
      const src = parseAddress(from);
      const dst = parseAddress(to);
      if (!(src.portId in (this.instance(src.deviceId).def.readings ?? {}))) {
        throw new Error(`Link ${from} → ${to}: ${src.deviceId} has no reading "${src.portId}"`);
      }
      if (!(this.instance(dst.deviceId).def.inputs ?? []).includes(dst.portId)) {
        throw new Error(`Link ${from} → ${to}: ${dst.deviceId} has no input "${dst.portId}"`);
      }
    }
  }

  /** Signals arrive with a one-step delay. */
  private propagateLinks(): void {
    for (const [from, to] of this.lab.links ?? []) {
      const src = parseAddress(from);
      const dst = parseAddress(to);
      this.instance(dst.deviceId).inputs[dst.portId] = this.instance(src.deviceId).readings[src.portId] ?? 0;
    }
  }
}
