/**
 * Textbook formulas for the compensation method (SI). The engine solves the circuit itself;
 * these are used for hints and to cross-check the solver in tests.
 */

/** Working circuit: source E with internal resistance r0 across rheochord AB (length L, resistance R). */
export interface WorkingCircuit {
  readonly E: number;
  readonly r0: number;
  readonly R: number;
  readonly L: number;
}

/** Galvanometer branch: cell (Ek, rk) opposing U_AC, galvanometer Rg, series resistance Rd. */
export interface GalvanometerBranch {
  readonly Ek: number;
  readonly rk: number;
  readonly Rg: number;
  readonly Rd: number;
}

/**
 * Thévenin equivalent between A and C at contact position l:
 *   V_th = E·R_AC / (R + r0),   R_th = R_AC·(R − R_AC + r0) / (R + r0).
 * With K1 open: V_th = 0, R_th = R_AC.
 */
export function thevenin(w: WorkingCircuit, l: number, k1Closed = true): { Vth: number; Rth: number } {
  const Rac = (w.R * l) / w.L;
  if (!k1Closed) return { Vth: 0, Rth: Rac };
  return {
    Vth: (w.E * Rac) / (w.R + w.r0),
    Rth: (Rac * (w.R - Rac + w.r0)) / (w.R + w.r0),
  };
}

/** I_g = (V_th − E_k) / (R_th + r_k + R_g + R_d). */
export function galvanometerCurrent(w: WorkingCircuit, b: GalvanometerBranch, l: number, k1Closed = true): number {
  const { Vth, Rth } = thevenin(w, l, k1Closed);
  return (Vth - b.Ek) / (Rth + b.rk + b.Rg + b.Rd);
}

/** Balance (I_g = 0): l* = E_k·(R + r0)·L / (E·R). */
export function balancePosition(w: WorkingCircuit, Ek: number): number {
  return (Ek * (w.R + w.r0) * w.L) / (w.E * w.R);
}

/** E_x = E_n · l₁′ / l₁ — E and r0 cancel out, which is the point of using a standard cell. */
export function emfFromLengths(En: number, l1: number, l1prime: number): number {
  return (En * l1prime) / l1;
}
