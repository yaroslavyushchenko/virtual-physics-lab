import '../devices';
import {
  applyStops,
  createRng,
  defineDevice,
  defineLab,
  generateVariant,
  integrate,
  LabRuntime,
  oscillatorDerivative,
  registerDevice,
  solveCircuit,
  uniform,
} from './index';
import { needleLimit } from '../devices/electric/galvanometer';

describe('rng', () => {
  it('same seed gives the same sequence, different seeds differ', () => {
    const a = createRng(123);
    const b = createRng(123);
    const c = createRng(124);
    const sa = Array.from({ length: 10 }, () => a.next());
    expect(sa).toEqual(Array.from({ length: 10 }, () => b.next()));
    expect(sa).not.toEqual(Array.from({ length: 10 }, () => c.next()));
  });

  it('gaussian has mean ≈ 0 and the requested σ', () => {
    const r = createRng(5);
    const xs = Array.from({ length: 20000 }, () => r.gaussian(2));
    const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length);
    expect(Math.abs(mean)).toBeLessThan(0.05);
    expect(sd).toBeCloseTo(2, 1);
  });
});

describe('MNA', () => {
  it('voltage divider', () => {
    const s = solveCircuit({
      nodeCount: 3,
      resistors: [
        { a: 1, b: 2, ohms: 1000 },
        { a: 2, b: 0, ohms: 3000 },
      ],
      shorts: [],
      sources: [{ plus: 1, minus: 0, emf: 10, name: 'V' }],
    });
    expect(s.voltage(1) - s.voltage(0)).toBeCloseTo(10, 12);
    expect(s.voltage(2) - s.voltage(0)).toBeCloseTo(7.5, 12);
    expect(s.sourceCurrent('V')).toBeCloseTo(-10 / 4000, 15);
  });

  it('parallel ideal connections do not make the system singular', () => {
    const s = solveCircuit({
      nodeCount: 3,
      resistors: [{ a: 1, b: 2, ohms: 5 }],
      shorts: [
        [2, 0],
        [2, 0],
        [0, 2],
      ],
      sources: [{ plus: 1, minus: 0, emf: 1, name: 'V' }],
    });
    expect(s.sourceCurrent('V')).toBeCloseTo(-0.2, 12);
  });

  it('a short-circuited source gives a clear error', () => {
    expect(() =>
      solveCircuit({ nodeCount: 2, resistors: [], shorts: [[0, 1]], sources: [{ plus: 1, minus: 0, emf: 1, name: 'V' }] }),
    ).toThrow(/short-circuited/);
  });
});

describe('Circuit assembly', () => {
  const base = { journal: {}, answer: {} } as const;

  it('unknown port lists the available ports', () => {
    const lab = defineLab({ ...base, id: 't', title: 't', devices: { R: { type: 'resistor' } }, wires: [['R.x', 'R.a']] });
    expect(() => new LabRuntime(lab, { seed: 1 })).toThrow(/no port "x".*a, b/);
  });

  it('unknown device in a wire', () => {
    const lab = defineLab({ ...base, id: 't', title: 't', devices: { R: { type: 'resistor' } }, wires: [['Q.a', 'R.a']] });
    expect(() => new LabRuntime(lab, { seed: 1 })).toThrow(/unknown device "Q"/);
  });

  it('unknown device type', () => {
    const lab = defineLab({ ...base, id: 't', title: 't', devices: { X: { type: 'flux-capacitor' } }, wires: [] });
    expect(() => new LabRuntime(lab, { seed: 1 })).toThrow(/Unknown device type/);
  });

  it('one wire can join several terminals', () => {
    const lab = defineLab({
      ...base,
      id: 't',
      title: 't',
      devices: {
        E: { type: 'battery', params: { emf: 3, r: 0 } },
        R1: { type: 'resistor', params: { R: 10 } },
        R2: { type: 'resistor', params: { R: 10 } },
      },
      wires: [
        ['E.+', 'R1.a', 'R2.a'],
        ['E.-', 'R1.b', 'R2.b'],
      ],
    });
    const rt = new LabRuntime(lab, { seed: 1, noise: false });
    expect(rt.netlist.warnings).toHaveLength(0);
    expect(rt.compute().devices['E']!.readings['current']).toBeCloseTo(0.6, 12);
  });

  it('unconnected ports become warnings', () => {
    const lab = defineLab({ ...base, id: 't', title: 't', devices: { R: { type: 'resistor' } }, wires: [] });
    expect(new LabRuntime(lab, { seed: 1 }).netlist.warnings).toHaveLength(2);
  });

  it('battery + ammeter + resistor + voltmeter', () => {
    const lab = defineLab({
      ...base,
      id: 't',
      title: 't',
      devices: {
        E: { type: 'battery', params: { emf: 2, r: 1 } },
        A: { type: 'ammeter', params: { R: 0 } },
        R: { type: 'resistor', params: { R: 9 } },
        V: { type: 'voltmeter' },
      },
      wires: [
        ['E.+', 'A.+'],
        ['A.-', 'R.a'],
        ['R.b', 'E.-'],
        ['V.+', 'R.a'],
        ['V.-', 'R.b'],
      ],
    });
    const snap = new LabRuntime(lab, { seed: 1, noise: false }).compute();
    expect(snap.devices['V']!.readings['voltage']).toBeCloseTo(1.8, 5);
    expect(snap.devices['E']!.readings['current']).toBeCloseTo(0.2, 5);
  });
});

describe('Variant', () => {
  const lab = defineLab({
    id: 'v',
    title: 'v',
    devices: { E: { type: 'battery', params: { emf: uniform(1, 2), r: uniform(0, 1) } } },
    wires: [],
    constraints: [(p) => p('E.emf') > 1.5],
    journal: {},
    answer: {},
  });

  it('is reproducible by seed and satisfies constraints', () => {
    for (let seed = 0; seed < 50; seed++) {
      const v = generateVariant(lab, seed);
      expect(v).toEqual(generateVariant(lab, seed));
      expect(v.values['E']!['emf']).toBeGreaterThan(1.5);
    }
  });

  it('unsatisfiable constraints throw', () => {
    expect(() => generateVariant(lab, 1, { 'E.emf': 1 })).toThrow(/Could not generate/);
  });
});

describe('Needle (damped oscillator)', () => {
  const run = (zeta: number, target: number, seconds: number, limit = Infinity) => {
    const p = { omega0: 2 * Math.PI * 1.2, zeta };
    const trace: number[] = [];
    let y = [0, 0];
    for (let i = 0; i < seconds * 100; i++) {
      y = integrate(
        (_t, [th, om]) => oscillatorDerivative(th!, om!, target, p),
        0,
        y,
        0.01,
        1e-3,
        ([th, om]) => applyStops(th!, om!, limit),
      );
      trace.push(y[0]!);
    }
    return trace;
  };

  it('settles at the steady-state deflection', () => {
    expect(run(0.35, 12, 15).at(-1)).toBeCloseTo(12, 4);
  });

  it('overshoots for ζ < 1 and not for ζ = 1', () => {
    expect(Math.max(...run(0.3, 10, 5))).toBeGreaterThan(10.5);
    expect(Math.max(...run(1, 10, 5))).toBeLessThanOrEqual(10 + 1e-9);
  });

  it('rests on the stop when over scale', () => {
    const trace = run(0.35, 100, 5, needleLimit(30));
    expect(Math.max(...trace)).toBeCloseTo(needleLimit(30), 12);
    expect(trace.at(-1)).toBeCloseTo(needleLimit(30), 12);
  });

  it('galvanometer in a circuit settles at S·I', () => {
    const lab = defineLab({
      id: 'g',
      title: 'g',
      devices: {
        E: { type: 'battery', params: { emf: 0.01, r: 0 } },
        R: { type: 'resistor', params: { R: 80 } },
        G: { type: 'galvanometer', params: { R: 20, sensitivity: 100, fullScale: 30 } },
      },
      wires: [
        ['E.+', 'R.a'],
        ['R.b', 'G.+'],
        ['G.-', 'E.-'],
      ],
      journal: {},
      answer: {},
    });
    const rt = new LabRuntime(lab, { seed: 1, noise: false });
    let snap = rt.step(0.01);
    for (let i = 0; i < 2000; i++) snap = rt.step(0.01);
    // I = 0.01 V / 100 Ω = 0.1 mA → θ = 100 div/mA · 0.1 mA = 10 div
    expect(snap.devices['G']!.state['theta']).toBeCloseTo(10, 4);
    expect(snap.devices['G']!.readings['overScale']).toBe(0);
  });
});

describe('Cables', () => {
  const source = defineDevice({
    type: 'test-source',
    title: 'Source',
    ports: { plug: { domain: 'signal', source: 'out' } },
    params: { value: { label: 'v', unit: '', default: 3 } },
    readings: { out: { label: 'out', unit: '' } },
    observe: (_ctx, { p }) => ({ out: p.value }),
  });
  const sink = defineDevice({
    type: 'test-sink',
    title: 'Sink',
    ports: { jack: { domain: 'signal', sink: 'in' }, wrong: { domain: 'signal', sink: 'nope' } },
    params: {},
    inputs: ['in'],
    readings: { seen: { label: 'seen', unit: '' } },
    observe: (_ctx, { inputs }) => ({ seen: (inputs['in'] ?? 0) * 2 }),
  });
  registerDevice(source, sink);

  it('pass a reading to an input one substep later, within the same frame', () => {
    const lab = defineLab({
      id: 's',
      title: 's',
      devices: { S: { type: 'test-source' }, T: { type: 'test-sink' } },
      wires: [],
      cables: [['S.plug', 'T.jack']],
      journal: {},
      answer: {},
    });
    const rt = new LabRuntime(lab, { seed: 1 });
    expect(rt.step(0).devices['T']!.readings['seen']).toBe(0);
    expect(rt.step(0).devices['T']!.readings['seen']).toBe(6);
    expect(new LabRuntime(lab, { seed: 1 }).step(0.01).devices['T']!.readings['seen']).toBe(6);
  });

  it('reject a port whose input the device does not have', () => {
    const lab = defineLab({
      id: 's',
      title: 's',
      devices: { S: { type: 'test-source' }, T: { type: 'test-sink' } },
      wires: [],
      cables: [['S.plug', 'T.wrong']],
      journal: {},
      answer: {},
    });
    expect(() => new LabRuntime(lab, { seed: 1 })).toThrow(/no input "nope"/);
  });
});

describe('Tubes', () => {
  const lab = (tubes: readonly (readonly [string, string])[], wires: readonly (readonly [string, string])[] = []) =>
    defineLab({
      id: 'p',
      title: 'p',
      devices: { K: { type: 'micro-compressor', controls: { power: 1 } }, F: { type: 'gas-flask' }, M: { type: 'water-manometer' } },
      wires,
      tubes,
      journal: {},
      answer: {},
    });

  it('carry the pressure from the fitting that sets it to the one that feels it', () => {
    const rt = new LabRuntime(lab([['K.outlet', 'F.inlet'], ['F.outlet', 'M.inlet']]), { seed: 1, noise: false });
    let snap = rt.step(0.01);
    for (let i = 0; i < 3000; i++) snap = rt.step(0.01);
    expect(snap.devices['F']!.readings['pressure']).toBeGreaterThan(1000);
    expect(snap.devices['M']!.readings['difference']).toBeGreaterThan(0.1);
  });

  it('without a tube the flask stays at room pressure', () => {
    const rt = new LabRuntime(lab([['F.outlet', 'M.inlet']]), { seed: 1, noise: false });
    let snap = rt.step(0.01);
    for (let i = 0; i < 500; i++) snap = rt.step(0.01);
    expect(Math.abs(snap.devices['F']!.readings['pressure']!)).toBeLessThan(1e-6);
  });

  it('reject a tube with two fittings that set the pressure', () => {
    expect(() => new LabRuntime(lab([['K.outlet', 'F.outlet']]), { seed: 1 })).toThrow(/exactly one/);
  });

  it('reject a second tube on one fitting', () => {
    expect(() => new LabRuntime(lab([['F.outlet', 'M.inlet'], ['K.outlet', 'M.inlet']]), { seed: 1 })).toThrow(/already has a tube/);
  });

  it('a wire cannot go on a hose fitting', () => {
    expect(() => new LabRuntime(lab([], [['F.outlet', 'M.inlet']]), { seed: 1 })).toThrow(/a wire needs an electric port/);
  });
});

describe('Mounts', () => {
  it('a photogate clamped on the stand goes dark only while the rod crosses its beam', () => {
    const lab = defineLab({
      id: 'm',
      title: 'm',
      devices: { P: { type: 'reversible-pendulum' }, G: { type: 'photogate' } },
      wires: [],
      mounts: [['G.mount', 'P.gate']],
      journal: {},
      answer: {},
    });
    const rt = new LabRuntime(lab, { seed: 1, noise: false });
    rt.setControl('P', 'angle', (5 * Math.PI) / 180);
    rt.step(0.001);
    rt.setControl('P', 'released', 1);
    let dark = 0;
    let light = 0;
    for (let i = 0; i < 2000; i++) {
      const signal = rt.step(0.001).devices['G']!.readings['signal']!;
      if (signal <= 0) dark++;
      else light++;
    }
    expect(dark).toBeGreaterThan(0);
    expect(light).toBeGreaterThan(dark);
  });

  it('a cable cannot go on a mounting point', () => {
    const lab = defineLab({
      id: 'm',
      title: 'm',
      devices: { P: { type: 'reversible-pendulum' }, T: { type: 'millisecond-timer' } },
      wires: [],
      cables: [['P.gate', 'T.gate']],
      journal: {},
      answer: {},
    });
    expect(() => new LabRuntime(lab, { seed: 1 })).toThrow(/a cable needs a signal port/);
  });
});

describe('Faults', () => {
  /** A knob: past `warnAt` it warns, past `breakAt` it breaks; broken, its reading is NaN. */
  const fragile = defineDevice({
    type: 'test-fragile',
    title: 'Fragile',
    ports: { p: { domain: 'electric', label: 'Own caption' } },
    params: { warnAt: { label: 'w', unit: '', default: 1 }, breakAt: { label: 'b', unit: '', default: 2 } },
    controls: () => ({ load: { kind: 'continuous', label: 'load', unit: '', min: 0, max: 5, default: 0 } }),
    faults: {
      strain: { severity: 'warning', title: 'Strain', message: 'strained' },
      snap: { severity: 'critical', title: 'Snap', message: 'snapped' },
    },
    readings: { level: { label: 'level', unit: '' } },
    observe: (_ctx, { c, broken }) => ({ level: broken ? NaN : c.load }),
    rules(r, { p, c }) {
      r.memory['ticks'] = (r.memory['ticks'] ?? 0) + 1;
      if (c.load > p.warnAt) r.fault('strain');
      if (c.load > p.breakAt) r.fault('snap');
    },
  });
  registerDevice(fragile);

  const lab = defineLab({
    id: 'f',
    title: 'f',
    devices: { F: { type: 'test-fragile', params: { breakAt: 3 } } },
    wires: [],
    journal: {},
    answer: {},
  });

  it('a warning lasts while it is raised and is reported once when it starts', () => {
    const rt = new LabRuntime(lab, { seed: 1 });
    rt.setControl('F', 'load', 2);
    const first = rt.step(0.002);
    expect(first.faults).toEqual([expect.objectContaining({ deviceId: 'F', code: 'strain', phase: 'raised' })]);
    expect(first.devices['F']!.warnings).toEqual(['strain']);
    expect(rt.step(0.01).faults).toEqual([]);
    rt.setControl('F', 'load', 0.5);
    expect(rt.step(0.002).devices['F']!.warnings).toEqual([]);
  });

  it('a critical fault breaks the device until the student replaces it', () => {
    const rt = new LabRuntime(lab, { seed: 1 });
    rt.setControl('F', 'load', 4);
    const broke = rt.step(0.001);
    expect(broke.faults.map((f) => f.phase)).toEqual(['broken']);
    const b = broke.devices['F']!;
    expect(b.breakdown).toEqual({ code: 'snap', since: expect.closeTo(0.001, 9) });
    expect(b.warnings).toEqual([]);
    // Readings follow the breakdown from the next substep on.
    expect(rt.step(0).devices['F']!.readings['level']).toBeNaN();

    // Replaced with the load still on, the new one breaks at once.
    rt.replace('F');
    expect(rt.step(0.001).faults.map((f) => f.phase)).toEqual(['replaced', 'broken']);

    rt.setControl('F', 'load', 0);
    for (let i = 0; i < 100; i++) expect(rt.step(0.1).faults).toEqual([]);
    expect(rt.snapshot().devices['F']!.breakdown).not.toBeNull();

    rt.replace('F');
    const back = rt.step(0.1);
    expect(back.faults).toEqual([expect.objectContaining({ deviceId: 'F', phase: 'replaced' })]);
    const d = back.devices['F']!;
    expect(d.breakdown).toBeNull();
    expect(d.replaced).toBe(2);
    expect(d.replacedAt).toBeCloseTo(10.002, 6);
    expect(d.readings['level']).toBe(0);
    expect(d.controls['load']).toBe(0);
    expect(rt.currentParam('F', 'breakAt')).toBe(3);
  });

  it('port captions: the lab over the device, unknown ports rejected', () => {
    const own = new LabRuntime(lab, { seed: 1 }).snapshot().devices['F']!;
    expect(own.portLabels).toEqual({ p: 'Own caption' });
    const captioned = defineLab({ ...lab, devices: { F: { type: 'test-fragile', portLabels: { p: 'to the flask' } } } });
    expect(new LabRuntime(captioned, { seed: 1 }).snapshot().devices['F']!.portLabels).toEqual({ p: 'to the flask' });
    const wrong = defineLab({ ...lab, devices: { F: { type: 'test-fragile', portLabels: { q: 'x' } } } });
    expect(() => new LabRuntime(wrong, { seed: 1 })).toThrow(/no port "q"/);
  });

  it('replacing a working device does nothing', () => {
    const rt = new LabRuntime(lab, { seed: 1 });
    rt.replace('F');
    expect(rt.step(0.01).faults).toEqual([]);
    expect(rt.snapshot().devices['F']!.replaced).toBe(0);
  });

  it('raising an undeclared fault is an error', () => {
    const sloppy = defineDevice({ type: 'test-sloppy', title: 'S', ports: {}, params: {}, rules: (r) => r.fault('nope') });
    registerDevice(sloppy);
    const rt = new LabRuntime(defineLab({ ...lab, devices: { S: { type: 'test-sloppy' } } }), { seed: 1 });
    expect(() => rt.step(0.001)).toThrow(/no fault "nope"/);
  });
});
