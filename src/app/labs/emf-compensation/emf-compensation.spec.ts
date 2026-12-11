import '../../devices';
import { resistanceControls } from '../../devices/electric/resistance-box';
import { LabRuntime, type Overrides } from '../../engine';
import { emfCompensationLab } from './emf-compensation.lab';
import { balancePosition, galvanometerCurrent, thevenin, type WorkingCircuit } from './theory';

/** Noise off, K1 closed, K2 at position k. */
function setup(k: 1 | 2, overrides: Overrides = {}, seed = 7) {
  const rt = new LabRuntime(emfCompensationLab, { seed, noise: false, overrides });
  rt.setControl('K1', 'closed', 1);
  rt.setControl('K2', 'position', k);
  const p = rt.params;
  const w: WorkingCircuit = { E: p('E.emf'), r0: p('E.r'), R: p('AB.R'), L: p('AB.L') };
  const cell = k === 1 ? 'En' : 'Ex';
  const branch = (Rd: number) => ({ Ek: p(`${cell}.emf`), rk: p(`${cell}.r`), Rg: p('G.R'), Rd });
  const current = (l: number, Rd = rt.read('Rd.R')) => {
    rt.setControl('AB', 'position', l);
    setResistance(rt, Rd);
    return rt.compute().devices['G']!.readings['current']!;
  };
  return { rt, p, w, branch, current, cell };
}

function setResistance(rt: LabRuntime, ohms: number): void {
  const { range, value } = resistanceControls(ohms);
  rt.setControl('Rd', 'range', range);
  rt.setControl('Rd', 'value', value);
}

/** Balance found by the solver alone (bisection on the sign of the current). */
function solverBalance(current: (l: number) => number, L: number): number {
  let lo = 0;
  let hi = L;
  const signLo = Math.sign(current(lo));
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (Math.sign(current(mid)) === signLo) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

describe('EMF by compensation', () => {
  it('1. at l = l* without noise the galvanometer current is ~0', () => {
    for (const k of [1, 2] as const) {
      const { w, p, current, cell } = setup(k);
      const lStar = balancePosition(w, p(`${cell}.emf`));
      expect(Math.abs(current(lStar, 0))).toBeLessThan(1e-9);
      expect(Math.abs(current(lStar, 500))).toBeLessThan(1e-9);
    }
  });

  it('2. the current changes sign when crossing l*', () => {
    const { w, p, current } = setup(1);
    const lStar = balancePosition(w, p('En.emf'));
    expect(current(lStar - 0.001, 0)).toBeLessThan(0);
    expect(current(lStar + 0.001, 0)).toBeGreaterThan(0);
  });

  it('3. with r0 ≠ 0 the ratio l₁′/l₁ still gives Eₓ exactly', () => {
    for (const seed of [1, 2, 3, 42, 1000]) {
      const a = setup(1, {}, seed);
      expect(a.p('E.r')).toBeGreaterThan(0.09);
      const l1 = solverBalance((l) => a.current(l, 0), a.w.L);
      const b = setup(2, {}, seed);
      const l1p = solverBalance((l) => b.current(l, 0), b.w.L);

      b.rt.record('l1', l1);
      b.rt.record('l1p', l1p);
      const [result] = b.rt.results();
      expect(result!.value).toBeCloseTo(result!.expected!, 9);
      expect(result!.value).toBeCloseTo(b.p('Ex.emf'), 9);
    }
  });

  it('4. lowering R_d increases |I_g| at the same mismatch', () => {
    const { w, p, current } = setup(1);
    const l = balancePosition(w, p('En.emf')) + 0.002;
    const values = [500, 200, 50, 0].map((Rd) => Math.abs(current(l, Rd)));
    for (let i = 1; i < values.length; i++) expect(values[i]!).toBeGreaterThan(values[i - 1]!);
  });

  it('5. E = 3.9365 V, Eₙ = 1.0183 V, L = 30 cm, r0 = 0 → l₁ ≈ 7.76 cm', () => {
    const { w, current } = setup(1, { 'E.emf': 3.9365, 'E.r': 0, 'En.emf': 1.0183, 'AB.L': 0.3 });
    expect(balancePosition(w, 1.0183) * 100).toBeCloseTo(7.7605, 3);
    expect(solverBalance((l) => current(l, 0), w.L) * 100).toBeCloseTo(7.76, 2);
  });

  it('6. the solver matches the Thévenin formula', () => {
    for (const k of [1, 2] as const) {
      const { w, branch, current } = setup(k, {}, 11);
      for (const l of [0, 0.03, 0.08, 0.15, 0.22, 0.3]) {
        for (const Rd of [0, 120, 500]) {
          expect(current(l, Rd)).toBeCloseTo(galvanometerCurrent(w, branch(Rd), l), 12);
        }
      }
    }
  });

  it('K1 open: V_th = 0, only the cell drives the current', () => {
    const { rt, w, branch, current } = setup(1, {}, 5);
    rt.setControl('K1', 'closed', 0);
    expect(thevenin(w, 0.1, false).Vth).toBe(0);
    expect(current(0.1, 100)).toBeCloseTo(galvanometerCurrent(w, branch(100), 0.1, false), 12);
  });

  it('K2 neutral: no current (up to double rounding)', () => {
    const { rt, current } = setup(1);
    rt.setControl('K2', 'position', 0);
    expect(Math.abs(current(0.05, 0))).toBeLessThan(1e-15);
  });

  it('journal captures the rheochord position and the answer uses the formula', () => {
    const { rt } = setup(1);
    rt.setControl('AB', 'position', 0.08);
    expect(rt.capture('l1')).toBeCloseTo(0.08, 12);
    expect(rt.results()[0]!.value).toBeNull();
    rt.setControl('AB', 'position', 0.1);
    rt.capture('l1p');
    expect(rt.results()[0]!.value).toBeCloseTo((rt.params('En.emf') * 0.1) / 0.08, 12);
  });

  it('coarse steps keep the fine offset of the slider', () => {
    const { rt } = setup(1);
    rt.setControl('AB', 'position', 0.15);
    for (let i = 0; i < 6; i++) rt.nudge('AB', 'position', -1, 'fine');
    for (let i = 0; i < 3; i++) rt.nudge('AB', 'position', 1, 'coarse');
    expect(rt.read('AB.position') * 100).toBeCloseTo(15.24, 9);
  });

  it('Eₓ is hidden from the student', () => {
    const snap = setup(1).rt.compute();
    expect(snap.devices['Ex']!.params['emf']).toBeUndefined();
    expect(snap.devices['Ex']!.params['r']).toBeDefined();
    expect(snap.devices['En']!.params['emf']).toBeCloseTo(1.0183, 10);
  });

  it('hints follow the switches', () => {
    const { rt } = setup(1);
    rt.setControl('K1', 'closed', 0);
    expect(rt.hints()[0]).toContain('K₁');
    rt.setControl('K1', 'closed', 1);
    expect(rt.hints()[0]).toContain('l*');
  });
});

describe('Element protection', () => {
  it('R_d = 0 far from balance damages the standard cell within a second', () => {
    const { rt, current } = setup(1);
    current(0.25, 0);
    const before = rt.currentParam('En', 'emf');
    const types: string[] = [];
    for (let i = 0; i < 100; i++) types.push(...rt.step(0.01).events.map((e) => e.type));
    expect(types.filter((t) => t === 'standardCellDamaged')).toHaveLength(1);
    expect(rt.currentParam('En', 'emf')).toBeCloseTo(before - 0.0005, 12);
    expect(rt.params('En.emf')).toBeCloseTo(before, 12);
  });

  it('searching with R_d = max for several seconds does not damage the cell', () => {
    const { rt, w, p, current } = setup(1);
    const lStar = balancePosition(w, p('En.emf'));
    const events = [];
    for (const offset of [0.03, 0.015, 0.005, 0.001]) {
      current(lStar + offset, 500);
      for (let i = 0; i < 100; i++) events.push(...rt.step(0.01).events);
    }
    expect(events.map((e) => e.type)).not.toContain('standardCellDamaged');
  });

  it('R_d = max right at balance never damages the cell', () => {
    const { rt, w, p, current } = setup(1);
    current(balancePosition(w, p('En.emf')) + 0.0001, 500);
    const events = [];
    for (let i = 0; i < 1000; i++) events.push(...rt.step(0.01).events);
    expect(events).toHaveLength(0);
  });

  it('galvanometer overload is reported once per excursion', () => {
    const { rt, current } = setup(1);
    current(0.3, 0);
    expect(rt.step(0.01).events.map((e) => e.type)).toContain('galvanometerOverload');
    expect(rt.step(0.01).events.map((e) => e.type)).not.toContain('galvanometerOverload');
  });
});

describe('Instrument errors', () => {
  it('without noise measure() equals compute()', () => {
    const { rt } = setup(1);
    rt.setControl('AB', 'position', 0.09);
    const exact = rt.compute().devices['G']!.readings['current'];
    expect(rt.measure().devices['G']!.shown['current']).toBe(exact);
  });

  it('with noise readings are quantized and reproducible by seed', () => {
    const run = () => {
      const rt = new LabRuntime(emfCompensationLab, { seed: 3, noise: true });
      rt.setControl('K1', 'closed', 1);
      rt.setControl('K2', 'position', 1);
      rt.setControl('AB', 'position', 0.1);
      return Array.from({ length: 5 }, () => rt.measure().devices['G']!.shown['current']!);
    };
    const a = run();
    expect(a).toEqual(run());
    for (const v of a) expect(Math.abs(v / 1e-6 - Math.round(v / 1e-6))).toBeLessThan(1e-6);
    expect(new Set(a).size).toBeGreaterThan(1);
  });
});
