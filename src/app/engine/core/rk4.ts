export type Derivative = (t: number, y: readonly number[]) => number[];

export function rk4Step(f: Derivative, t: number, y: readonly number[], h: number): number[] {
  const k1 = f(t, y);
  const k2 = f(t + h / 2, add(y, k1, h / 2));
  const k3 = f(t + h / 2, add(y, k2, h / 2));
  const k4 = f(t + h, add(y, k3, h));
  return y.map((yi, i) => yi + (h / 6) * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!));
}

/** Integrates over `dt` in substeps no longer than `maxStep`; `constrain` runs after each substep. */
export function integrate(
  f: Derivative,
  t: number,
  y: readonly number[],
  dt: number,
  maxStep = 1e-3,
  constrain?: (y: number[]) => number[],
): number[] {
  if (dt <= 0) return [...y];
  const n = Math.max(1, Math.ceil(dt / maxStep));
  const h = dt / n;
  let cur = [...y];
  for (let i = 0; i < n; i++) {
    cur = rk4Step(f, t + i * h, cur, h);
    if (constrain) cur = constrain(cur);
  }
  return cur;
}

function add(y: readonly number[], k: readonly number[], h: number): number[] {
  return y.map((yi, i) => yi + h * k[i]!);
}
