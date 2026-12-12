import { createRng } from '../core/rng';
import { toSI } from '../core/units';
import { getDevice } from '../device/registry';
import type { AnyLab, Distribution, ParamReader } from './types';

export interface Variant {
  readonly seed: number;
  readonly values: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

/** 'device.param' → SI value. */
export type Overrides = Readonly<Record<string, number>>;

const MAX_ATTEMPTS = 1000;

/** Re-draws random parameters until all lab constraints hold. */
export function generateVariant(lab: AnyLab, seed: number, overrides: Overrides = {}): Variant {
  const rng = createRng(seed);
  const random = hasRandom(lab);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const values: Record<string, Record<string, number>> = {};
    for (const [id, entry] of Object.entries(lab.devices)) {
      const def = getDevice(entry.type);
      for (const key of Object.keys(entry.params ?? {})) {
        if (!(key in def.params)) throw new Error(`Device ${id} (${entry.type}) has no parameter "${key}"`);
      }
      const params: Record<string, number> = {};
      for (const [key, spec] of Object.entries(def.params)) {
        const raw = entry.params?.[key] ?? spec.default;
        params[key] = toSI(typeof raw === 'number' ? raw : draw(rng.uniform(raw.min, raw.max), raw), spec.unit);
      }
      values[id] = params;
    }

    for (const [path, value] of Object.entries(overrides)) {
      const [id, key] = splitPath(path);
      if (!values[id] || !(key in values[id]!)) throw new Error(`Cannot override "${path}": no such parameter`);
      values[id]![key] = value;
    }

    const variant: Variant = { seed, values };
    const read = paramReader(variant);
    if ((lab.constraints ?? []).every((ok) => ok(read))) return variant;
    if (!random) break;
  }
  throw new Error(`Could not generate a variant for "${lab.id}" that satisfies its constraints`);
}

export function paramReader(variant: Variant): ParamReader {
  return (path) => {
    const [id, key] = splitPath(path);
    const v = variant.values[id]?.[key];
    if (v === undefined) throw new Error(`No parameter "${path}"`);
    return v;
  };
}

function splitPath(path: string): [string, string] {
  const dot = path.indexOf('.');
  if (dot <= 0) throw new Error(`Path "${path}" must look like "device.param"`);
  return [path.slice(0, dot), path.slice(dot + 1)];
}

/** Snaps to the step grid inside [min, max] and strips float noise (0.30000000000000004 → 0.3). */
function draw(x: number, d: Distribution): number {
  if (!d.step) return x;
  const n = Math.round((x - d.min) / d.step);
  const max = Math.floor((d.max - d.min) / d.step + 1e-9);
  const decimals = Math.max(0, -Math.floor(Math.log10(d.step)) + 1);
  return Number((d.min + Math.min(n, max) * d.step).toFixed(decimals));
}

function hasRandom(lab: AnyLab): boolean {
  return Object.values(lab.devices).some((d) => Object.values(d.params ?? {}).some((v) => typeof v !== 'number'));
}
