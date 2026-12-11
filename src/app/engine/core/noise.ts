/** Rounds to the instrument's readout step; step ≤ 0 means no rounding. */
export function quantize(x: number, step: number): number {
  if (!(step > 0)) return x;
  const q = Math.round(x / step) * step;
  return q === 0 ? 0 : q;
}

export function clamp(x: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, x));
}
