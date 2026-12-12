/** Factor = how many SI units one unit is. The engine stores everything in SI. */
const FACTORS = {
  '': 1,
  m: 1,
  cm: 1e-2,
  mm: 1e-3,
  V: 1,
  mV: 1e-3,
  uV: 1e-6,
  A: 1,
  mA: 1e-3,
  uA: 1e-6,
  Ohm: 1,
  kOhm: 1e3,
  MOhm: 1e6,
  C: 1,
  mC: 1e-3,
  s: 1,
  ms: 1e-3,
  Hz: 1,
  rad: 1,
  deg: Math.PI / 180,
  div: 1,
  'div/mA': 1e3,
  'm/s2': 1,
  kg: 1,
  g: 1e-3,
  Pa: 1,
  kPa: 1e3,
  K: 1,
  L: 1e-3,
  'kg/m3': 1,
} as const;

export type Unit = keyof typeof FACTORS;

export const UNITS = Object.keys(FACTORS) as Unit[];

export function toSI(value: number, unit: Unit): number {
  return value * FACTORS[unit];
}

export function fromSI(value: number, unit: Unit): number {
  return value / FACTORS[unit];
}
