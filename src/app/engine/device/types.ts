import type { EventSeverity } from '../core/events';
import type { Rng } from '../core/rng';
import type { Unit } from '../core/units';

/** Named numbers, always in SI. */
export type Values<K extends string> = Readonly<Record<K, number>>;

export type Domain = 'electric';

export interface PortSpec {
  readonly domain: Domain;
  readonly label?: string;
}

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
  setParam(key: P, value: number): void;
  readonly rng: Rng;
}

export interface Dynamics<P extends string, C extends string, R extends string, S extends string> {
  initial(x: DeviceCtx<P, C>): Values<S>;
  derivative(s: Values<S>, x: DeviceCtx<P, C>, r: Values<R>): Values<S>;
  constrain?(s: Values<S>, x: DeviceCtx<P, C>, r: Values<R>): Values<S>;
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
  readonly params: Readonly<Record<P, ParamSpec>>;
  controls?(p: Values<P>): Readonly<Record<C, ControlSpec>>;
  readonly readings?: Readonly<Record<R, ReadingSpec>>;
  readonly inputs?: readonly string[];
  readonly dynamics?: Dynamics<P, C, R, S>;
  electric?(ctx: StampContext, x: DeviceCtx<P, C>): void;
  observe?(ctx: ObserveContext, x: DeviceCtx<P, C>): Values<R>;
  /**
   * Actual control values with errors enabled (contact play etc.). Drawn again each time
   * a control of the device changes, and kept until the next change.
   */
  perturb?(x: DeviceCtx<P, C>, rng: Rng): Partial<Values<C>>;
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
