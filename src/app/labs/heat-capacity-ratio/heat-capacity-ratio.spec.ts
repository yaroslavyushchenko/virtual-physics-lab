import '../../devices';
import { LabRuntime, type Overrides } from '../../engine';
import { heatCapacityRatioLab } from './heat-capacity-ratio.lab';
import { gammaFromLevels } from './theory';

const DT = 1 / 60;

function setup(noise = false, seed = 7, overrides: Overrides = {}) {
  return new LabRuntime(heatCapacityRatioLab, { seed, noise, overrides });
}

const levels = (rt: LabRuntime) => rt.snapshot().devices['M']!.readings['difference']!;
const excess = (rt: LabRuntime) => rt.snapshot().devices['F']!.readings['pressure']!;

function run(rt: LabRuntime, seconds: number, dt = DT): void {
  for (let i = 0; i < Math.round(seconds / dt); i++) rt.step(dt);
}

/** Pumps until the levels differ by `pumpTo` (m), waits, reads H; opens the tap for `open` s, waits, reads h. */
function measure(rt: LabRuntime, pumpTo: number, open = 0.15, wait = 120): { H: number; h: number } {
  rt.setControl('K', 'power', 1);
  for (let i = 0; i < 60 / DT && excess(rt) / (998 * 9.81) < pumpTo; i++) rt.step(DT);
  rt.setControl('K', 'power', 0);
  run(rt, wait, 0.05);
  const H = levels(rt);
  rt.setControl('F', 'valve', 1);
  run(rt, open);
  rt.setControl('F', 'valve', 0);
  run(rt, wait, 0.05);
  return { H, h: levels(rt) };
}

describe('Clément–Desormes', () => {
  // Minutes of simulated waiting at 1 ms substeps.
  it('a quick release gives γ of the variant within 1 %', () => {
    for (const seed of [1, 7, 42]) {
      const rt = setup(false, seed);
      const gamma = rt.params('F.gamma');
      for (const pumpTo of [0.08, 0.16]) {
        const { H, h } = measure(rt, pumpTo);
        expect(H).toBeGreaterThan(0.04);
        expect(Math.abs(gammaFromLevels(H, h) / gamma - 1)).toBeLessThan(0.01);
      }
    }
  }, 30_000);

  it('pumped air is warm: the pressure falls as it cools', () => {
    const rt = setup();
    rt.setControl('K', 'power', 1);
    for (let i = 0; i < 60 / DT && excess(rt) < 1200; i++) rt.step(DT);
    rt.setControl('K', 'power', 0);
    run(rt, 1);
    const hot = excess(rt);
    run(rt, 120, 0.05);
    expect(excess(rt)).toBeLessThan(hot * 0.9);
  });

  it('holding the tap open longer lets the air warm at room pressure: h and γ come out smaller', () => {
    const quick = measure(setup(), 0.12, 0.15);
    const slow = measure(setup(), 0.12, 3);
    expect(gammaFromLevels(slow.H, slow.h)).toBeLessThan(gammaFromLevels(quick.H, quick.h) - 0.03);
  });

  it('the manometer swings and settles at Δp / ρg', () => {
    const rt = setup();
    rt.setControl('K', 'power', 1);
    run(rt, 3);
    rt.setControl('K', 'power', 0);
    run(rt, 200, 0.05);
    expect(levels(rt)).toBeCloseTo(excess(rt) / (998 * 9.81), 5);
  });

  it('with errors the closed tap leaks slowly; without them the flask holds', () => {
    for (const noise of [false, true]) {
      const rt = setup(noise);
      rt.setControl('K', 'power', 1);
      run(rt, 3);
      rt.setControl('K', 'power', 0);
      run(rt, 150, 0.05);
      const a = excess(rt);
      run(rt, 60, 0.05);
      const drop = 1 - excess(rt) / a;
      if (noise) expect(drop).toBeGreaterThan(0.005);
      else expect(drop).toBeLessThan(1e-4);
    }
  });

  it('γ is hidden and the lab gives no formula over means', () => {
    const rt = setup();
    expect(rt.results()[0]!.value).toBeNull();
    expect(rt.snapshot().devices['F']!.params['gamma']).toBeUndefined();
  });
});
