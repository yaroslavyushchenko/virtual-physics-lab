import type { Unit } from '../core/units';
import type { Values } from '../device/types';
import type { Wire } from '../domains/electric/netlist';
import type { Mount } from '../domains/mount/mounts';
import type { Tube } from '../domains/pneumatic/tubes';
import type { Cable } from '../domains/signal/cables';

/** Random parameter, in the unit of the device parameter; with `step` it is rounded to that grid, as a passport would print it. */
export interface Distribution {
  readonly kind: 'uniform';
  readonly min: number;
  readonly max: number;
  readonly step?: number;
}

export const uniform = (min: number, max: number, step?: number): Distribution => ({ kind: 'uniform', min, max, step });

export type ParamValue = number | Distribution;

/** Numbers are in the units declared by the device's parameter/control specs. */
export interface DeviceEntry {
  readonly type: string;
  readonly label?: string;
  readonly params?: Readonly<Record<string, ParamValue>>;
  readonly controls?: Readonly<Record<string, number>>;
  /** Parameters the student has to find out. */
  readonly hidden?: readonly string[];
  /**
   * Captions of ports in this scene ('до колби'), over the device's own neutral labels: only the lab
   * knows what a port is connected to.
   */
  readonly portLabels?: Readonly<Record<string, string>>;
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
  /**
   * Called with the mean of each journal series. Leave it out when the result does not follow from
   * the means (a graph, a fit through the rows).
   */
  readonly formula?: (journal: Values<J>, p: ParamReader) => number;
  readonly expected?: (p: ParamReader) => number;
}

export interface Placement {
  readonly x: number;
  readonly y: number;
}

export interface LabDefinition<J extends string = string, A extends string = string> {
  readonly id: string;
  readonly title: string;
  /** Subject area shown on the lab card, e.g. 'Електрика'. */
  readonly topic?: string;
  /** The lab's number in the course, e.g. '2.2' or 'Т7'. */
  readonly number?: string;
  /** Photo of the real setup for the lab card, a path under the app's public files. */
  readonly photo?: string;
  readonly description?: string;
  /** Steps shown on the description tab. A step given as a list is the action followed by its notes. */
  readonly procedure?: readonly (string | readonly string[])[];
  readonly devices: Readonly<Record<string, DeviceEntry>>;
  readonly wires: readonly Wire[];
  readonly tubes?: readonly Tube[];
  readonly cables?: readonly Cable[];
  readonly mounts?: readonly Mount[];
  readonly constraints?: readonly ((p: ParamReader) => boolean)[];
  readonly journal: Readonly<Record<J, JournalEntrySpec>>;
  /** One line above the journal: what to write into it. */
  readonly journalNote?: string;
  /** What the errors switch turns on in this lab, shown as its tooltip. */
  readonly errorsNote?: string;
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
