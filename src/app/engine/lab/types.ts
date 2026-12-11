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

export interface JournalEntrySpec {
  readonly label: string;
  readonly unit: Unit;
  /** 'device.control' or 'device.reading'. */
  readonly capture: string;
  readonly hint?: string;
}

export interface AnswerSpec<J extends string> {
  readonly label: string;
  readonly unit: Unit;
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
  readonly answer: Readonly<Record<A, AnswerSpec<J>>>;
  readonly hints?: (p: ParamReader, read: (path: string) => number) => readonly string[];
  readonly layout?: Readonly<Record<string, Placement>>;
  readonly bench?: { readonly width: number; readonly height: number };
}

export type AnyLab = LabDefinition<string, string>;

export function defineLab<J extends string, A extends string>(lab: LabDefinition<J, A>): AnyLab {
  return lab as unknown as AnyLab;
}
