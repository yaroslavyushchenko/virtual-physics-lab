/**
 * Damped second-order oscillator:
 *   J·θ'' + b·θ' + k·θ = c·u   ⇔   θ'' + 2ζω₀·θ' + ω₀²·θ = ω₀²·θ_ss
 * ω₀ = √(k/J) is the natural frequency, ζ = b / (2√(kJ)) the damping ratio,
 * θ_ss = (c/k)·u the steady-state deflection.
 * ζ < 1 overshoots and swings, ζ = 1 is critical damping (settles without overshoot).
 */
export interface OscillatorParams {
  readonly omega0: number;
  readonly zeta: number;
}

export function oscillatorDerivative(
  theta: number,
  omega: number,
  target: number,
  { omega0, zeta }: OscillatorParams,
): [dTheta: number, dOmega: number] {
  return [omega, omega0 * omega0 * (target - theta) - 2 * zeta * omega0 * omega];
}

/** Mechanical stops at ±limit: velocity pointing outward is cancelled. */
export function applyStops(theta: number, omega: number, limit: number): [theta: number, omega: number] {
  if (theta > limit) return [limit, Math.min(omega, 0)];
  if (theta < -limit) return [-limit, Math.max(omega, 0)];
  return [theta, omega];
}
