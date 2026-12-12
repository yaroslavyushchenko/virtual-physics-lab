import { clamp, defineDevice, fromSI, type Values } from '../../engine';

/** Depth of a prism clamp from its knife edge outwards, m. */
export const PRISM_DEPTH = 0.01;

type PendulumParam =
  | 'L'
  | 'rodLength'
  | 'rodTop'
  | 'rodMass'
  | 'm1'
  | 'm2'
  | 'weightRadius'
  | 'weightThickness'
  | 'b2'
  | 'scaleZero'
  | 'prismMass'
  | 'g'
  | 'rodDiameter'
  | 'gateDepth'
  | 'decay'
  | 'positionError';

/**
 * Range of the movable weight on the rod's scale, m: the scale starts `scaleZero` beyond the knife edge of O₁,
 * and the weight stops at the prism and at the rod end.
 */
export function weightRange(p: Values<PendulumParam>): { min: number; max: number } {
  const half = p.weightThickness / 2;
  return { min: PRISM_DEPTH + half + 0.001 - p.scaleZero, max: p.rodTop - half - 0.002 - p.scaleZero };
}

/**
 * Mass, distance from the pivot to the centre of mass and moment of inertia about the pivot.
 * Coordinates run along the rod from the knife edge of O₁ (y = 0) towards O₂ (y = L).
 * B₁ sits outside O₁ at y = −(scaleZero + X), X being its mark on the rod's scale, B₂ inside at y = L − b₂. The weights are discs threaded on the rod:
 * about an axis across the rod a disc has I = m(r²/4 + h²/12).
 */
export function pendulumBody(p: Values<PendulumParam>, X: number, prism: number): { M: number; a: number; I: number } {
  const disc = (m: number) => m * (p.weightRadius ** 2 / 4 + p.weightThickness ** 2 / 12);
  const half = PRISM_DEPTH / 2;
  const parts = [
    { m: p.rodMass, y: p.rodLength / 2 - p.rodTop, I: (p.rodMass * p.rodLength ** 2) / 12 },
    { m: p.m1, y: -(p.scaleZero + X), I: disc(p.m1) },
    { m: p.m2, y: p.L - p.b2, I: disc(p.m2) },
    { m: p.prismMass, y: -half, I: 0 },
    { m: p.prismMass, y: p.L + half, I: 0 },
  ];
  const pivot = prism === 2 ? p.L : 0;
  const M = parts.reduce((s, q) => s + q.m, 0);
  const yc = parts.reduce((s, q) => s + q.m * q.y, 0) / M;
  const I = parts.reduce((s, q) => s + q.I + q.m * (q.y - pivot) ** 2, 0);
  return { M, a: Math.abs(yc - pivot), I };
}

/** Small-angle period T = 2π √(I / (M g a)). */
export function smallAnglePeriod(p: Values<PendulumParam>, X: number, prism: number): number {
  const { M, a, I } = pendulumBody(p, X, prism);
  return 2 * Math.PI * Math.sqrt(I / (M * p.g * a));
}

/**
 * Reversible (Kater's) pendulum: a steel rod with two knife-edge prisms O₁, O₂ at a distance L and two
 * weights, B₂ fixed and B₁ movable along the rod. It hangs on either prism and swings as a physical
 * pendulum, I·θ'' = −M g a·sin θ, with weak air damping. While held, it stays at the angle of the hand.
 * The stand has a mounting point for a photogate `gateDepth` under the pivot: the rod crosses its beam on
 * each pass, and the clearance between the beam and the rod's surface is what a gate clamped there sees.
 * With errors enabled a clamped weight sits slightly askew: its centre is off the mark by `positionError`,
 * drawn again each time it is moved, and a hand moves it by uneven steps.
 */
export const reversiblePendulum = defineDevice({
  type: 'reversible-pendulum',
  title: 'Оборотний маятник',
  ports: { gate: { domain: 'mount', label: 'Кріплення фотодатчика', source: 'gateClearance' } },
  params: {
    L: { label: 'Відстань між призмами O₁O₂', unit: 'mm', default: 400, min: 0 },
    rodLength: { label: 'Довжина стрижня', unit: 'mm', default: 580, min: 0 },
    rodTop: { label: 'Від кінця стрижня до призми O₁', unit: 'mm', default: 120, min: 0 },
    rodMass: { label: 'Маса стрижня', unit: 'kg', default: 0.5, min: 0 },
    rodDiameter: { label: 'Діаметр стрижня', unit: 'mm', default: 12, min: 0 },
    m1: { label: 'Маса тягарця B₁', unit: 'kg', default: 1, min: 0 },
    m2: { label: 'Маса тягарця B₂', unit: 'kg', default: 1, min: 0 },
    weightRadius: { label: 'Радіус тягарців', unit: 'mm', default: 50, min: 0 },
    weightThickness: { label: 'Товщина тягарців', unit: 'mm', default: 16, min: 0 },
    b2: { label: 'Від призми O₂ до тягарця B₂', unit: 'mm', default: 100, min: 0 },
    scaleZero: { label: 'Від призми O₁ до нуля шкали X', unit: 'mm', default: 10, min: 0 },
    prismMass: { label: 'Маса призми', unit: 'kg', default: 0.08, min: 0 },
    g: { label: 'Прискорення вільного падіння', unit: 'm/s2', default: 9.81, min: 0 },
    gateDepth: { label: 'Від точки підвісу до променя фотодатчика', unit: 'mm', default: 360, min: 0 },
    decay: { label: 'Час загасання амплітуди', unit: 's', default: 200, min: 0 },
    positionError: { label: 'Перекіс тягарця B₁ у затиску (σ)', unit: 'mm', default: 0.3, min: 0 },
  },
  controls: (p) => {
    const range = weightRange(p);
    return {
      prism: {
        kind: 'discrete',
        label: 'Точка підвісу',
        options: [
          { value: 1, label: 'перша (O₁)' },
          { value: 2, label: 'друга (O₂)' },
        ],
        default: 1,
      },
      position: {
        kind: 'continuous',
        label: 'Положення тягарця B₁, X',
        unit: 'mm',
        min: fromSI(range.min, 'mm'),
        max: fromSI(range.max, 'mm'),
        default: Math.ceil(fromSI(range.min, 'mm') / 10 - 1e-9) * 10,
        steps: { coarse: 10, fine: 1, scatter: 0.3 },
      },
      angle: { kind: 'continuous', label: 'Кут відхилення', unit: 'deg', min: -30, max: 30, default: 0 },
      released: {
        kind: 'discrete',
        label: 'Маятник',
        options: [
          { value: 0, label: 'утримується' },
          { value: 1, label: 'відпущений' },
        ],
        default: 0,
      },
    };
  },
  readings: {
    angle: { label: 'Кут відхилення', unit: 'rad' },
    gateClearance: { label: 'Від променя фотодатчика до стрижня', unit: 'm' },
  },
  perturb: ({ p, c }, rng, changed) => {
    if (changed !== undefined && changed !== 'position') return {};
    const range = weightRange(p);
    return { position: clamp(c.position + rng.gaussian(p.positionError), range.min, range.max) };
  },
  dynamics: {
    initial: ({ c }) => ({ theta: c.angle, omega: 0 }),
    derivative(s, { p, c }) {
      if (c.released !== 1) return { theta: 0, omega: 0 };
      const { M, a, I } = pendulumBody(p, c.position, c.prism);
      return { theta: s.omega, omega: (-M * p.g * a * Math.sin(s.theta)) / I - (2 / p.decay) * s.omega };
    },
    constrain: (s, { c }) => (c.released === 1 ? s : { theta: c.angle, omega: 0 }),
  },
  // Along the horizontal beam the rod's axis is gateDepth·tan θ away and the rod is d / cos θ wide.
  output: (s, { p }) => ({
    angle: s.theta,
    gateClearance: (p.gateDepth * Math.abs(Math.sin(s.theta)) - p.rodDiameter / 2) / Math.cos(s.theta),
  }),
});
