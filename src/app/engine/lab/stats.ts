/** Two-sided Student coefficients for P = 0.95, indexed by degrees of freedom (n − 1). */
const STUDENT_95: Readonly<Record<number, number>> = {
  1: 12.71,
  2: 4.3,
  3: 3.18,
  4: 2.78,
  5: 2.57,
  6: 2.45,
  7: 2.36,
  8: 2.31,
  9: 2.26,
  10: 2.23,
  11: 2.2,
  12: 2.18,
  13: 2.16,
  14: 2.14,
  15: 2.13,
  16: 2.12,
  17: 2.11,
  18: 2.1,
  19: 2.09,
  20: 2.09,
  25: 2.06,
  30: 2.04,
  40: 2.02,
  60: 2.0,
  120: 1.98,
};

export const CONFIDENCE = 0.95;

/** Student coefficient t(P = 0.95, n); n < 2 has no random error estimate. */
export function studentT(n: number): number {
  if (n < 2) return NaN;
  const df = n - 1;
  if (STUDENT_95[df] !== undefined) return STUDENT_95[df]!;
  const keys = Object.keys(STUDENT_95).map(Number);
  const above = keys.find((k) => k > df);
  return above === undefined ? 1.96 : STUDENT_95[above]!;
}

/** All errors are absolute, in the same unit as the values. */
export interface SeriesStats {
  readonly n: number;
  readonly mean: number;
  /** Sample standard deviation of one value. */
  readonly sd: number;
  /** Standard deviation of the mean, S = sd / √n. */
  readonly sdMean: number;
  readonly t: number;
  /** Random error t·S (0 for a single value). */
  readonly random: number;
  readonly instrument: number;
  /** √(random² + instrument²). */
  readonly total: number;
}

export function seriesStats(values: readonly number[], instrument = 0): SeriesStats | null {
  const n = values.length;
  if (n === 0) return null;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1)) : 0;
  const sdMean = sd / Math.sqrt(n);
  const t = studentT(n);
  const random = n > 1 ? t * sdMean : 0;
  return { n, mean, sd, sdMean, t, random, instrument, total: Math.hypot(random, instrument) };
}

/**
 * Absolute error of f(x) from the errors of its arguments:
 *   Δf = √Σ (∂f/∂xᵢ · Δxᵢ)², derivatives taken numerically.
 */
export function propagateError(
  f: (x: Readonly<Record<string, number>>) => number,
  x: Readonly<Record<string, number>>,
  dx: Readonly<Record<string, number>>,
): number {
  let sum = 0;
  for (const key of Object.keys(x)) {
    const h = Math.max(Math.abs(x[key]!) * 1e-6, 1e-12);
    const derivative = (f({ ...x, [key]: x[key]! + h }) - f({ ...x, [key]: x[key]! - h })) / (2 * h);
    sum += (derivative * (dx[key] ?? 0)) ** 2;
  }
  return Math.sqrt(sum);
}
