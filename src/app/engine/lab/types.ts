import type { Unit } from '../core/units';
import type { Values } from '../device/types';
import type { Wire } from '../domains/electric/netlist';

/** Random parameter, in the unit of the device parameter. */
export interface Distribution {
  readonly kind: 'uniform';
  readonly min: number;
  readonly max: number;
}

export const uniform = (min: number, max: number): Distribution => ({ kind: 'uniform', min, max });

export type ParamValue = number | Distribution;

/** Numbers are in the units declared by the device's parameter/control specs. */
export interface DeviceEntry {
  readonly type: string;
  readonly label?: string;
  readonly params?: Readonly<Record<string, ParamValue>>;
  readonly controls?: Readonly<Record<string, number>>;
  /** Parameters the student has to find out. */
  readonly hidden?: readonly string[];
}

/** Reads a variant parameter by 'device.param' (SI). */
export type ParamReader = (path: string) => number;

/** A quantity the student reads off an instrument and writes down; it is measured several times. */
export interface JournalEntrySpec {
  readonly label: string;
  readonly unit: Unit;
  readonly hint?: string;
  /** Instrument error of one reading (half a scale division), in `unit`. */
  readonly instrumentError?: number;
}

export interface TrialsSpec {
  /** Rows in a fresh journal. */
  readonly default: number;
  readonly max: number;
}

export interface AnswerSpec<J extends string> {
  readonly label: string;
  readonly unit: Unit;
  /** Called with the mean of each journal series. */
  readonly formula: (journal: Values<J>, p: ParamReader) => number;
  readonly expected?: (p: ParamReader) => number;
}

export interface Placement {
  readonly x: number;
  readonly y: number;
}

/** Directed signal link: 'source.reading' → 'target.input'. */
export type Link = readonly [from: string, to: string];

export interface LabDefinition<J extends string = string, A extends string = string> {
  readonly id: string;
  readonly title: string;
  /** Subject area shown on the lab card, e.g. 'Електрика'. */
  readonly topic?: string;
  readonly description?: string;
  /** Step-by-step procedure shown on the description tab. */
  readonly procedure?: readonly string[];
  readonly devices: Readonly<Record<string, DeviceEntry>>;
  readonly wires: readonly Wire[];
  readonly links?: readonly Link[];
  readonly constraints?: readonly ((p: ParamReader) => boolean)[];
  readonly journal: Readonly<Record<J, JournalEntrySpec>>;
  /** How many times each journal quantity is measured. Default: one row. */
  readonly trials?: TrialsSpec;
  readonly answer: Readonly<Record<A, AnswerSpec<J>>>;
  readonly hints?: (p: ParamReader, read: (path: string) => number) => readonly string[];
  readonly layout?: Readonly<Record<string, Placement>>;
  readonly bench?: { readonly width: number; readonly height: number };
}

export type AnyLab = LabDefinition<string, string>;

export function defineLab<J extends string, A extends string>(lab: LabDefinition<J, A>): AnyLab {
  return lab as unknown as AnyLab;
}
