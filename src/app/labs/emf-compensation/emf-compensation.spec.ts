import '../../devices';
import { rangeLabel, resistanceControls, resistanceRanges } from '../../devices/electric/resistance-box';
import { LabRuntime, type Overrides } from '../../engine';
import { wireColors } from '../../ui/bench/wire-colors';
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

      b.rt.setTrials(1);
      b.rt.record('l1', 0, l1);
      b.rt.record('l1p', 0, l1p);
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

  it('the answer uses the series means and propagates their errors', () => {
    const { rt } = setup(1);
    expect(rt.trials).toBe(5);
    rt.record('l1', 0, 0.08);
    expect(rt.results()[0]!.value).toBeNull();
    const l1 = [0.0801, 0.0799, 0.0803, 0.0797, 0.08];
    const l1p = [0.1, 0.1002, 0.0998, 0.1001, 0.0999];
    l1.forEach((v, i) => rt.record('l1', i, v));
    l1p.forEach((v, i) => rt.record('l1p', i, v));
    const [r] = rt.results();
    const En = rt.params('En.emf');
    expect(r!.value).toBeCloseTo((En * 0.1) / 0.08, 12);
    // ε = √(ε₁² + ε₁′²), each Δ = √((t·S)² + Δприл²).
    const [s1, s2] = rt.series().map((s) => s.stats!);
    const eps = Math.hypot(s1!.total / s1!.mean, s2!.total / s2!.mean);
    expect(r!.error! / r!.value!).toBeCloseTo(eps, 6);
    expect(s1!.instrument).toBeCloseTo(0.0005, 12);
    expect(s1!.t).toBeCloseTo(2.78, 12);
  });

  it('the journal grows and shrinks, keeping filled rows', () => {
    const { rt } = setup(1);
    rt.record('l1', 1, 0.07);
    rt.setTrials(8);
    expect(rt.journal['l1']).toHaveLength(8);
    rt.setTrials(2);
    expect(rt.journal['l1']).toEqual([null, 0.07]);
    rt.setTrials(100);
    expect(rt.trials).toBe(15);
  });

  it('without errors coarse steps keep the fine offset of the slider', () => {
    const { rt } = setup(1);
    rt.setControl('AB', 'position', 0.15);
    for (let i = 0; i < 6; i++) rt.nudge('AB', 'position', -1, 'fine');
    for (let i = 0; i < 3; i++) rt.nudge('AB', 'position', 1, 'coarse');
    expect(rt.read('AB.position') * 100).toBeCloseTo(16.2, 9);
  });

  it('Eₓ is hidden from the student', () => {
    const snap = setup(1).rt.compute();
    expect(snap.devices['Ex']!.params['emf']).toBeUndefined();
    expect(snap.devices['Ex']!.params['r']).toBeDefined();
    expect(snap.devices['En']!.params['emf']).toBeCloseTo(1.0183, 10);
  });

  it('R_d = 0 far from balance spoils the standard cell within a second', () => {
    const { rt, current } = setup(1);
    current(0.25, 0);
    const faults = [];
    for (let i = 0; i < 100; i++) faults.push(...rt.step(0.01).faults);
    expect(faults.filter((f) => f.deviceId === 'En' && f.phase === 'broken')).toEqual([
      expect.objectContaining({ code: 'spoiled' }),
    ]);
    expect(rt.snapshot().devices['En']!.breakdown?.code).toBe('spoiled');
  });

  it('a spoiled cell is replaced by a fresh one of the same passport', () => {
    const { rt, current } = setup(1);
    current(0.25, 0);
    for (let i = 0; i < 100; i++) rt.step(0.01);
    // Take the cell out of the circuit so the fresh one is not spoiled again.
    rt.setControl('K2', 'position', 2);
    const emf = rt.params('En.emf');
    for (let i = 0; i < 100; i++) rt.step(0.01);
    expect(rt.snapshot().devices['En']!.breakdown).not.toBeNull();
    rt.replace('En');
    const replaced = [];
    for (let i = 0; i < 10; i++) replaced.push(...rt.step(0.01).faults.filter((f) => f.deviceId === 'En' && f.phase === 'replaced'));
    expect(replaced).toHaveLength(1);
    const snap = rt.snapshot().devices['En']!;
    expect(snap.breakdown).toBeNull();
    expect(snap.replaced).toBe(1);
    expect(rt.currentParam('En', 'emf')).toBeCloseTo(emf, 12);
  });

  it('searching with R_d = max for several seconds does not damage the cell', () => {
    const { rt, w, p, current } = setup(1);
    const lStar = balancePosition(w, p('En.emf'));
    const events = [];
    for (const offset of [0.03, 0.015, 0.005, 0.001]) {
      current(lStar + offset, 500);
      for (let i = 0; i < 100; i++) events.push(...rt.step(0.01).faults);
    }
    expect(events.map((e) => e.code)).not.toContain('spoiled');
  });

  it('R_d = max right at balance never damages the cell', () => {
    const { rt, w, p, current } = setup(1);
    current(balancePosition(w, p('En.emf')) + 0.0001, 500);
    const events = [];
    for (let i = 0; i < 1000; i++) events.push(...rt.step(0.01).events, ...rt.step(0).faults);
    expect(events).toHaveLength(0);
  });

  it('galvanometer over-scale is a warning that lasts while the current does', () => {
    const { rt, current } = setup(1);
    current(0.3, 0);
    expect(rt.step(0.01).faults).toContainEqual(expect.objectContaining({ deviceId: 'G', code: 'overload', phase: 'raised' }));
    const next = rt.step(0.01);
    expect(next.faults.map((f) => f.code)).not.toContain('overload');
    expect(next.devices['G']!.warnings).toEqual(['overload']);
    current(balancePosition({ E: rt.params('E.emf'), r0: rt.params('E.r'), R: rt.params('AB.R'), L: rt.params('AB.L') }, rt.params('En.emf')), 500);
    expect(rt.step(0.01).devices['G']!.warnings).toEqual([]);
  });

  it('a large current through the galvanometer burns its coil out and opens the circuit', () => {
    const { rt, current } = setup(1, { 'G.burnoutCurrent': 1e-3 });
    current(0.3, 0);
    for (let i = 0; i < 90; i++) rt.step(0.01);
    expect(rt.snapshot().devices['G']!.breakdown).toBeNull();
    for (let i = 0; i < 20; i++) rt.step(0.01);
    expect(rt.snapshot().devices['G']!.breakdown?.code).toBe('burnout');
    expect(current(0.3, 0)).toBe(0);
    expect(rt.compute().devices['En']!.readings['current']).toBeCloseTo(0, 12);
  });
});

/** Noise on, K1 closed, K2 at 1, R_d = 0. */
function noisy(seed = 3) {
  const rt = new LabRuntime(emfCompensationLab, { seed, noise: true });
  rt.setControl('K1', 'closed', 1);
  rt.setControl('K2', 'position', 1);
  setResistance(rt, 0);
  const p = rt.params;
  const lStar = balancePosition({ E: p('E.emf'), r0: p('E.r'), R: p('AB.R'), L: p('AB.L') }, p('En.emf'));
  return { rt, lStar };
}

describe('Sources of scatter', () => {
  it('the contact lands off the pointer mark and stays there until the carriage moves', () => {
    const { rt, lStar } = noisy();
    const currents: number[] = [];
    for (let i = 0; i < 20; i++) {
      rt.setControl('AB', 'position', lStar);
      const a = rt.compute().devices['G']!.readings['current']!;
      expect(rt.compute().devices['G']!.readings['current']).toBe(a);
      currents.push(a);
    }
    // The same mark gives a different contact each time: the needle is not exactly at zero.
    expect(new Set(currents).size).toBeGreaterThan(15);
    expect(Math.max(...currents.map(Math.abs))).toBeGreaterThan(1e-6);
  });

  it('nudges move the carriage by uneven amounts', () => {
    const { rt } = noisy();
    rt.setControl('AB', 'position', 0.1);
    const steps: number[] = [];
    for (let i = 0; i < 10; i++) {
      const before = rt.read('AB.position');
      rt.nudge('AB', 'position', 1, 'fine');
      steps.push(rt.read('AB.position') - before);
    }
    for (const s of steps) {
      expect(s).toBeGreaterThan(0.0005 * 0.3 - 1e-12);
      expect(s).toBeLessThan(0.0005 * 1.7 + 1e-12);
    }
    expect(new Set(steps.map((s) => s.toFixed(9))).size).toBeGreaterThan(5);
  });

  it('the loaded working cell runs down', () => {
    const { rt } = noisy();
    const start = rt.currentParam('E', 'emf');
    for (let i = 0; i < 600; i++) rt.step(0.1);
    const ratio = rt.currentParam('E', 'emf') / start;
    // 0.05 %/min for one minute, plus a random walk of 0.02 %/√min.
    expect(ratio).toBeLessThan(1);
    expect(ratio).toBeGreaterThan(1 - 0.0005 - 0.001);
  });

  it('without errors the working cell is stable and the needle has no friction', () => {
    const rt = new LabRuntime(emfCompensationLab, { seed: 3, noise: false });
    rt.setControl('K1', 'closed', 1);
    const start = rt.currentParam('E', 'emf');
    for (let i = 0; i < 100; i++) rt.step(0.1);
    expect(rt.currentParam('E', 'emf')).toBe(start);
  });

  it('the needle sticks: a drive below the friction threshold does not move it from rest', () => {
    const { rt, lStar } = noisy(5);
    rt.setControl('Rd', 'value', 0);
    const G = rt.snapshot().devices['G']!;
    const stiction = G.params['stiction']!;
    const sensitivity = G.params['sensitivity']!;
    // Find a contact that gives a deflection well inside the dead band, then let the needle settle.
    let theta = 0;
    for (let attempt = 0; attempt < 50; attempt++) {
      rt.setControl('AB', 'position', lStar);
      const target = sensitivity * rt.compute().devices['G']!.readings['current']!;
      if (Math.abs(target) > stiction * 0.5) continue;
      for (let i = 0; i < 300; i++) theta = rt.step(0.01).devices['G']!.state['theta']!;
      // The needle rests within the dead band around the drive, not necessarily on it.
      expect(Math.abs(theta - target)).toBeLessThanOrEqual(stiction + 0.5);
      return;
    }
    throw new Error('no contact position inside the dead band');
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

describe('resistance box ranges come from its parameters', () => {
  it('lists every decade between rangeMin and rangeMax', () => {
    expect(resistanceRanges({ rangeMin: 10, rangeMax: 1e4 })).toEqual([10, 100, 1e3, 1e4]);
    expect(rangeLabel(1e4)).toEqual({ value: 1e4, unit: 'кОм', factor: '×10' });
  });

  it('picks the lowest range that reaches the target for a given slider scale', () => {
    expect(resistanceControls(250, { rangeMin: 1, rangeMax: 1e3, scaleMax: 100 })).toEqual({ range: 10, value: 25 });
  });
});

describe('runtime robustness', () => {
  it('a negative time step leaves the state finite', () => {
    const rt = new LabRuntime(emfCompensationLab, { seed: 42, noise: true });
    rt.setControl('K1', 'closed', 1);
    const snap = rt.step(-0.02);
    expect(Number.isFinite(snap.devices['E']!.params['emf']!)).toBe(true);
    expect(Number.isFinite(rt.step(0.02).devices['G']!.state['theta']!)).toBe(true);
  });
});

describe('wire colours follow the nodes', () => {
  const colors = wireColors(emfCompensationLab);
  const at = (address: string) => colors[emfCompensationLab.wires.findIndex((w) => w.includes(address))]!;

  it('a key does not change the colour: E+ and A are one red node', () => {
    expect(at('E.+')).toBe(at('AB.A'));
    expect(at('E.+')).toBe('#dc2626');
  });

  it('negative poles are blue, the selector joins its three contacts', () => {
    expect(at('E.-')).toBe('#2563eb');
    expect(at('En.-')).toBe(at('Ex.-'));
    expect(at('En.-')).toBe(at('G.+'));
    expect(['#2563eb', '#0891b2', '#4338ca']).toContain(at('En.-'));
  });

  it('wires behind a resistance are neither red nor blue', () => {
    for (const a of ['G.-', 'AB.slider']) expect(['#dc2626', '#ea580c', '#be123c', '#2563eb', '#0891b2', '#4338ca']).not.toContain(at(a));
    expect(at('G.-')).not.toBe(at('AB.slider'));
  });
});

describe('variant parameters look like passport values', () => {
  it('random parameters are rounded to their step', () => {
    for (const seed of [1, 42, 999]) {
      const rt = new LabRuntime(emfCompensationLab, { seed, noise: false });
      const p = rt.snapshot().devices;
      const onGrid = (v: number, step: number) => Math.abs(v / step - Math.round(v / step)) < 1e-6;
      expect(onGrid(p['E']!.params['emf']!, 0.01)).toBe(true);
      expect(onGrid(p['AB']!.params['R']!, 0.01)).toBe(true);
      expect(onGrid(p['En']!.params['r']!, 0.1)).toBe(true);
      expect(String(p['E']!.params['emf']).length).toBeLessThanOrEqual(4);
    }
  });
});
