import type { EventSeverity } from '../core/events';
import type { Rng } from '../core/rng';
import type { Unit } from '../core/units';

/** Named numbers, always in SI. */
export type Values<K extends string> = Readonly<Record<K, number>>;

export type TransferDomain = 'pneumatic' | 'signal' | 'mount';
export type Domain = 'electric' | TransferDomain;

/** A terminal joined to others by wires. */
export interface ElectricPortSpec {
  readonly domain: 'electric';
  readonly label?: string;
  /** The source's own pole; wires on it are drawn red (positive) or blue (negative). */
  readonly polarity?: 'positive' | 'negative';
}

/**
 * A port whose connection carries one quantity: a hose fitting (tube, gauge pressure), a jack or plug
 * (cable, sensor signal), a mounting point (mount, what the mounted device sees there). The device either
 * sets the quantity (`source`: one of its readings) or feels it (`sink`: one of its inputs).
 */
export interface TransferPortSpec {
  readonly domain: TransferDomain;
  readonly label?: string;
  readonly source?: string;
  readonly sink?: string;
}

export type PortSpec = ElectricPortSpec | TransferPortSpec;

/** `default`, `min`, `max` are expressed in `unit`. */
export interface ParamSpec {
  readonly label: string;
  readonly unit: Unit;
  readonly default: number;
  readonly min?: number;
  readonly max?: number;
}

/** Numbers are expressed in `unit`. */
export interface ContinuousControl {
  readonly kind: 'continuous';
  readonly label: string;
  readonly unit: Unit;
  readonly min: number;
  readonly max: number;
  readonly default: number;
  /**
   * Nudge sizes. With errors enabled each step is scaled by a random factor in [1 − scatter, 1 + scatter]:
   * a hand never moves a slider by exactly the same amount.
   */
  readonly steps?: { readonly coarse: number; readonly fine: number; readonly scatter?: number };
}

export interface DiscreteControl {
  readonly kind: 'discrete';
  readonly label: string;
  readonly options: readonly { readonly value: number; readonly label: string }[];
  readonly default: number;
}

export type ControlSpec = ContinuousControl | DiscreteControl;

export interface ReadingSpec {
  readonly label: string;
  readonly unit: Unit;
}

export interface DeviceCtx<P extends string, C extends string> {
  readonly p: Values<P>;
  readonly c: Values<C>;
  readonly inputs: Readonly<Record<string, number>>;
  /** Device memory written by `rules` (timers, slowly varying random signals). */
  readonly memory: Readonly<Record<string, number>>;
  /** Whether instrument errors and random effects are enabled. */
  readonly noise: boolean;
  /** Code of the critical fault that put the device out of service, null while it works. */
  readonly broken: string | null;
}

export type NodeRef = number;

export interface StampContext {
  port(id: string): NodeRef;
  internal(name: string): NodeRef;
  /** R ≤ 0 is an ideal connection, R = ∞ is an open circuit. */
  resistor(a: NodeRef, b: NodeRef, ohms: number): void;
  short(a: NodeRef, b: NodeRef): void;
  /** Ideal EMF: φ(plus) − φ(minus) = emf. */
  voltageSource(plus: NodeRef, minus: NodeRef, emf: number, name?: string): void;
}

export interface ObserveContext {
  voltage(portId: string): number;
  internalVoltage(name: string): number;
  /** Current through a named source, flowing inside it from plus to minus. */
  sourceCurrent(name: string): number;
}

export interface RuleContext<P extends string, R extends string> {
  readonly dt: number;
  readonly time: number;
  readonly readings: Values<R>;
  /** Persists between steps (timers, flags). */
  readonly memory: Record<string, number>;
  emit(type: string, message: string, severity?: EventSeverity): void;
  /**
   * Reports a fault declared in `DeviceDefinition.faults`. A warning is active only while the rules keep
   * raising it, step after step; a critical fault puts the device out of service until it is replaced.
   */
  fault(code: string): void;
  setParam(key: P, value: number): void;
  readonly rng: Rng;
  /** Buttons pressed since the previous step (see `DeviceDefinition.actions`). */
  readonly actions: ReadonlySet<string>;
}

export interface Dynamics<P extends string, C extends string, R extends string, S extends string> {
  initial(x: DeviceCtx<P, C>): Values<S>;
  derivative(s: Values<S>, x: DeviceCtx<P, C>, r: Values<R>): Values<S>;
  constrain?(s: Values<S>, x: DeviceCtx<P, C>, r: Values<R>): Values<S>;
}

/**
 * Misuse the device itself can tell (over-scale, overload, burnout). Texts describe what happens to this
 * device, never what it is connected to: a device knows nothing about the lab it is used in.
 */
export interface FaultSpec {
  /** `warning`: harmless while it lasts; `critical`: the device is damaged and taken out of service. */
  readonly severity: 'warning' | 'critical';
  /** A few words: 'Зашкалювання', 'Рамка перегоріла'. */
  readonly title: string;
  /** One or two sentences on what happened and why. */
  readonly message: string;
}

/** A push button: it has no position, it only tells `rules` it was pressed. */
export interface ActionSpec {
  readonly label: string;
}

export interface DeviceDefinition<
  P extends string = string,
  C extends string = string,
  R extends string = string,
  S extends string = string,
> {
  readonly type: string;
  readonly title: string;
  readonly ports: Readonly<Record<string, PortSpec>>;
  /**
   * Groups of ports joined by an ideal contact (a key, a selector): it only connects or breaks,
   * it does not change the potential, so wires on these ports are drawn as one node.
   */
  readonly bridges?: readonly (readonly string[])[];
  readonly params: Readonly<Record<P, ParamSpec>>;
  controls?(p: Values<P>): Readonly<Record<C, ControlSpec>>;
  readonly actions?: Readonly<Record<string, ActionSpec>>;
  /** Faults the rules may raise with `fault(code)`. */
  readonly faults?: Readonly<Record<string, FaultSpec>>;
  readonly readings?: Readonly<Record<R, ReadingSpec>>;
  readonly inputs?: readonly string[];
  readonly dynamics?: Dynamics<P, C, R, S>;
  electric?(ctx: StampContext, x: DeviceCtx<P, C>): void;
  observe?(ctx: ObserveContext, x: DeviceCtx<P, C>): Values<R>;
  /**
   * Readings that follow from the state or the memory (a pendulum's angle, a timer's display), merged
   * over `observe`. Refreshed after the dynamics, so links carry them at once, and again after the rules.
   */
  output?(s: Values<S>, x: DeviceCtx<P, C>): Partial<Values<R>>;
  /**
   * Actual control values with errors enabled (contact play etc.). Called each time a control of the
   * device changes, with that control's key in `changed` (undefined: draw them all). Only the returned
   * keys are drawn again; the others keep their actual values.
   */
  perturb?(x: DeviceCtx<P, C>, rng: Rng, changed?: C): Partial<Values<C>>;
  /** Readings as shown by a real instrument (noise, readout resolution). */
  measure?(r: Values<R>, x: DeviceCtx<P, C>, rng: Rng): Values<R>;
  rules?(ctx: RuleContext<P, R>, x: DeviceCtx<P, C>): void;
}

export type AnyDevice = DeviceDefinition<string, string, string, string>;

export function defineDevice<
  P extends string,
  C extends string = never,
  R extends string = never,
  S extends string = never,
>(device: DeviceDefinition<P, C, R, S>): AnyDevice {
  return device as unknown as AnyDevice;
}
