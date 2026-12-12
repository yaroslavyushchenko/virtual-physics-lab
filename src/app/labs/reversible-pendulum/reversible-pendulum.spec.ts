import '../../devices';
import { smallAnglePeriod } from '../../devices/mechanics/reversible-pendulum';
import { LabRuntime, toSI, type Overrides } from '../../engine';
import { reversiblePendulumLab } from './reversible-pendulum.lab';
import { crossing, gravityFromPeriod, pendulumParams } from './theory';

const DT = 1 / 60;

function setup(noise = false, seed = 7, overrides: Overrides = {}) {
  const rt = new LabRuntime(reversiblePendulumLab, { seed, noise, overrides });
  rt.setControl('T', 'power', 1);
  return { rt, p: pendulumParams(rt.params) };
}

const timer = (rt: LabRuntime) => rt.snapshot().devices['T']!.readings;

/**
 * Hangs the pendulum, lets it go at `angle`° and times `n` periods the way the procedure says.
 * With X = null the weight is left where it is.
 */
function timeOscillations(rt: LabRuntime, prism: 1 | 2, X: number | null, angle = 3, n = 10): number {
  rt.setControl('P', 'released', 0);
  rt.setControl('P', 'prism', prism);
  if (X !== null) rt.setControl('P', 'position', X);
  rt.setControl('P', 'angle', toSI(angle, 'deg'));
  rt.step(DT);
  rt.setControl('P', 'released', 1);
  rt.press('T', 'reset');
  let stopped = false;
  for (let i = 0; i < 60 / DT; i++) {
    rt.step(DT);
    const { periods } = timer(rt);
    if (!stopped && periods! >= n - 1) {
      rt.press('T', 'stop');
      stopped = true;
    }
    if (periods === n) {
      const t = timer(rt)['time']!;
      for (let k = 0; k < 30; k++) rt.step(DT);
      expect(timer(rt)['time']).toBe(t);
      return t;
    }
  }
  throw new Error('the timer did not stop');
}

describe('Reversible pendulum', () => {
  it('at the crossing the period is 2π√(L/g) for every variant', () => {
    for (const seed of [1, 2, 3, 42, 500, 999]) {
      const { p } = setup(false, seed);
      const c = crossing(p)!;
      expect(c.X0).toBeGreaterThan(0.03);
      expect(c.X0).toBeLessThan(0.08);
      expect(c.T0).toBeCloseTo(2 * Math.PI * Math.sqrt(p.L / p.g), 9);
      expect(smallAnglePeriod(p, c.X0, 2)).toBeCloseTo(c.T0, 9);
      expect(gravityFromPeriod(p.L, c.T0)).toBeCloseTo(p.g, 9);
    }
  });

  it('the simulated swing and the timer give the small-angle period on both prisms', () => {
    const { rt, p } = setup();
    for (const prism of [1, 2] as const) {
      for (const X of [0.03, 0.08]) {
        const t = timeOscillations(rt, prism, X, 2);
        // T(θ₀) ≈ T(1 + θ₀²/16): +0.008 % at 2°; the clock truncates to 1 ms.
        const A0 = toSI(2, 'deg');
        const T = smallAnglePeriod(p, X, prism) * (1 + A0 ** 2 / 16);
        // The rod has a thickness, so it blocks the beam a little before it passes the vertical: when
        // θ = θb, sin θb = (d/2) / gateDepth. With θ = A sin φ that is φb = asin(θb / A) ahead of the
        // vertical. The swing dies down (A ∝ e^(−t/decay)), so the last pass is blocked earlier than the
        // first and 10 periods come out shorter by (φb(A_end) − φb(A_start)) / ω.
        const blocked = Math.asin(p.rodDiameter / 2 / p.gateDepth);
        const lead = (A: number) => Math.asin(blocked / A) / ((2 * Math.PI) / T);
        const aStart = A0 * Math.exp(-T / 4 / p.decay);
        const aEnd = aStart * Math.exp((-10 * T) / p.decay);
        const expected = 10 * T - (lead(aEnd) - lead(aStart));
        expect(Math.abs(t - expected)).toBeLessThan(0.0015);
      }
    }
  });

  it('the photogate counts every pass even when the screen updates slowly', () => {
    for (const frame of [1 / 60, 1 / 20]) {
      const { rt, p } = setup();
      rt.setControl('P', 'position', 0.06);
      rt.setControl('P', 'angle', toSI(20, 'deg'));
      rt.step(frame);
      rt.setControl('P', 'released', 1);
      rt.press('T', 'reset');
      for (let t = 0; t < 20; t += frame) rt.step(frame);
      const { periods, time } = timer(rt);
      // The swing dies down a little in 20 s, so the period shortens by under 0.8 %.
      expect(Math.abs(periods! - time! / smallAnglePeriod(p, 0.06, 1))).toBeLessThan(1);
    }
  });

  it('a large swing lasts longer than a small one', () => {
    const { rt } = setup();
    const small = timeOscillations(rt, 1, 0.06, 2);
    const large = timeOscillations(rt, 1, 0.06, 20);
    // 1 + θ²/16 at 20° is +0.76 %.
    expect(large / small).toBeGreaterThan(1.006);
    expect(large / small).toBeLessThan(1.009);
  });

  it('a student who follows the procedure without errors finds g within 0.2 %', () => {
    const { rt, p } = setup(false, 11);
    const rows = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((mm) => {
      const X = mm / 1000;
      return { X, T1: timeOscillations(rt, 1, X) / 10, T2: timeOscillations(rt, 2, X) / 10 };
    });
    // Least-squares lines through the points near the crossing, as drawn on the graph.
    const near = rows.filter((r) => Math.abs(r.X - crossing(p)!.X0) < 0.015);
    const line = (key: 'T1' | 'T2') => {
      const xs = near.map((r) => r.X);
      const ys = near.map((r) => r[key]);
      const mx = xs.reduce((a, b) => a + b) / xs.length;
      const my = ys.reduce((a, b) => a + b) / ys.length;
      const b = xs.reduce((s, x, i) => s + (x - mx) * (ys[i]! - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
      return { a: my - b * mx, b };
    };
    const l1 = line('T1');
    const l2 = line('T2');
    expect(l1.b).toBeGreaterThan(l2.b);
    const X0 = (l1.a - l2.a) / (l2.b - l1.b);
    const g = gravityFromPeriod(p.L, l1.a + l1.b * X0);
    expect(Math.abs(g / p.g - 1)).toBeLessThan(0.002);
  });

  it('g is hidden from the student and the lab has no formula over means', () => {
    const { rt } = setup();
    expect(rt.snapshot().devices['P']!.params['g']).toBeUndefined();
    expect(rt.snapshot().devices['P']!.params['L']).toBeCloseTo(0.4, 12);
    const [r] = rt.results();
    expect(r!.value).toBeNull();
    expect(r!.expected).toBe(rt.params('P.g'));
  });

  it('while held the pendulum stays at the angle of the hand', () => {
    const { rt } = setup();
    rt.setControl('P', 'angle', toSI(4, 'deg'));
    for (let i = 0; i < 30; i++) rt.step(DT);
    expect(rt.snapshot().devices['P']!.state['theta']).toBeCloseTo(toSI(4, 'deg'), 12);
    rt.setControl('P', 'released', 1);
    for (let i = 0; i < 20; i++) rt.step(DT);
    expect(rt.snapshot().devices['P']!.state['theta']).toBeLessThan(toSI(4, 'deg'));
  });
});

describe('Millisecond timer', () => {
  it('stays dark when off and does not count', () => {
    const rt = new LabRuntime(reversiblePendulumLab, { seed: 3, noise: false });
    rt.setControl('P', 'angle', toSI(3, 'deg'));
    rt.setControl('P', 'released', 1);
    rt.press('T', 'reset');
    for (let i = 0; i < 200; i++) rt.step(DT);
    expect(timer(rt)).toEqual({ periods: 0, time: 0 });
  });

  it('counts one period per two crossings and shows whole milliseconds', () => {
    const { rt } = setup();
    const t = timeOscillations(rt, 1, 0.05, 3, 4);
    expect(timer(rt)['periods']).toBe(4);
    expect(Math.abs(t * 1000 - Math.round(t * 1000))).toBeLessThan(1e-6);
  });

  it('without «Скидання» after a stop the display holds', () => {
    const { rt } = setup();
    const t = timeOscillations(rt, 1, 0.05, 3, 3);
    for (let i = 0; i < 300; i++) rt.step(DT);
    expect(timer(rt)).toEqual({ periods: 3, time: t });
  });
});

describe('Sources of scatter', () => {
  it('the weight sits off its mark until it is moved again: releasing and flipping keep it', () => {
    const { rt } = setup(true, 5, { 'T.jitter': 0 });
    const first = timeOscillations(rt, 1, 0.07);
    timeOscillations(rt, 2, null);
    for (let i = 0; i < 4; i++) expect(Math.abs(timeOscillations(rt, 1, null) - first)).toBeLessThanOrEqual(0.0011);
  });

  it('moving the weight re-draws its offset, so equal marks give scattered periods', () => {
    const { rt, p } = setup(true, 5, { 'T.jitter': 0 });
    const times = Array.from({ length: 8 }, () => timeOscillations(rt, 1, 0.07));
    const spread = Math.max(...times) - Math.min(...times);
    expect(spread).toBeGreaterThan(0.002);
    // σ = 0.3 mm at ≈2 ms/mm per period: 10 periods scatter by several milliseconds, not by tens.
    expect(spread).toBeLessThan(0.05);
    expect(p.positionError).toBeCloseTo(0.0003, 12);
  });

  it('with errors off repeated measurements agree to the millisecond', () => {
    const { rt } = setup(false);
    const times = Array.from({ length: 4 }, () => timeOscillations(rt, 2, 0.06));
    expect(Math.max(...times) - Math.min(...times)).toBeLessThanOrEqual(0.0011);
  });
});
