import type { Type } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type Direction = 'up' | 'down' | 'left' | 'right';

/** A terminal and the direction a wire leaves it in. */
export interface TerminalAnchor extends Point {
  readonly dir: Direction;
}

/**
 * How a device type is drawn on the bench. `component` has an `svg[...]` selector so Angular
 * creates it as a nested <svg>; it receives `device` and drives controls through LabSession.
 * Terminal positions are relative to the instrument's top-left corner and may move (rheochord slider);
 * `dir` says which way the wire leaves the terminal.
 */
export interface InstrumentView {
  readonly type: string;
  readonly component: Type<unknown>;
  readonly size: { readonly w: number; readonly h: number };
  terminals(device: DeviceSnapshot): Readonly<Record<string, TerminalAnchor>>;
}

const views = new Map<string, InstrumentView>();

export function registerView(...list: InstrumentView[]): void {
  for (const v of list) views.set(v.type, v);
}

export function findView(type: string): InstrumentView | undefined {
  return views.get(type);
}
