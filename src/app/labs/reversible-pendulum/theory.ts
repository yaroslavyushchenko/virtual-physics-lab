import type { ParamReader } from '../../engine';
import { smallAnglePeriod, weightRange } from '../../devices/mechanics/reversible-pendulum';

type PendulumParams = Parameters<typeof smallAnglePeriod>[0];

/** The pendulum's parameters (SI) read from a variant. */
export function pendulumParams(p: ParamReader, id = 'P'): PendulumParams {
  const keys = ['L', 'rodLength', 'rodTop', 'rodMass', 'm1', 'm2', 'weightRadius', 'weightThickness', 'b2', 'scaleZero', 'prismMass', 'g', 'rodDiameter', 'gateDepth', 'decay', 'positionError'] as const;
  return Object.fromEntries(keys.map((k) => [k, p(`${id}.${k}`)])) as PendulumParams;
}

/**
 * Position X₀ of the movable weight at which the periods on both prisms are equal (bisection
 * over the weight's range), or null if T₁(X) and T₂(X) do not cross there.
 * At that point the reduced length equals L, so T₀ = 2π √(L / g).
 */
export function crossing(p: PendulumParams): { X0: number; T0: number } | null {
  const { min, max } = weightRange(p);
  const diff = (X: number) => smallAnglePeriod(p, X, 1) - smallAnglePeriod(p, X, 2);
  let lo = min;
  let hi = max;
  if (Math.sign(diff(lo)) === Math.sign(diff(hi))) return null;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (Math.sign(diff(mid)) === Math.sign(diff(lo))) lo = mid;
    else hi = mid;
  }
  const X0 = (lo + hi) / 2;
  return { X0, T0: smallAnglePeriod(p, X0, 1) };
}

/** g = 4π² L / T₀². */
export function gravityFromPeriod(L: number, T0: number): number {
  return (4 * Math.PI ** 2 * L) / T0 ** 2;
}
