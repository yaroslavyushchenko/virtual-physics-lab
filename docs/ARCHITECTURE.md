# Architecture

A lab is **data**, not code: which devices stand on the bench, how their terminals are wired,
which parameters are random or hidden, what the student records and how the answer is computed.
Physics lives in **devices** (each describes only itself) and in **domain solvers** (the electric
circuit is assembled from the wires and solved as a whole). A missing device is added as a new
file; the engine and the other devices do not change. The ground rules are in [PRINCIPLES.md](PRINCIPLES.md).

```
src/app/
  engine/            pure TypeScript, no @angular imports
    core/            seeded rng, RK4, oscillator, units (SI inside), noise, events
    device/          DeviceDefinition + registry
    domains/electric netlist (terminals → nodes) + MNA solver
    lab/             LabDefinition, variant generation, LabRuntime
  devices/           one device per file (models only)
  labs/<id>/         <id>.lab.ts (description), theory.ts (textbook formulas), specs
  ui/
    catalyst/        Catalyst (Tailwind Plus) components ported to Angular — app-only, see its README
    instruments/     one SVG view per device type + view registry
    bench/           generic bench (layout, flexible wires) and LabSession (signals + rAF loop)
    home-page/       list of labs
    lab-page/        full-screen lab: tabs (bench / instrument passport / description), side panel with
                     journal, result, events; the variant number lives in the URL (?variant=123)
```

## Device

```ts
defineDevice({
  type: 'rheochord',
  title: 'Реохорд',                       // UI text is Ukrainian
  ports: { A: { domain: 'electric' }, B: …, slider: … },
  params: { L: { label: 'Довжина дроту', unit: 'cm', default: 30 }, … },
  controls: (p) => ({ position: { kind: 'continuous', unit: 'cm', min: 0, max: …, steps: { coarse: 0.1, fine: 0.01 } } }),
  electric(ctx, { p, c }) { ctx.resistor(ctx.port('A'), ctx.port('slider'), p.R * c.position / p.L); … },
  observe(ctx, x) { … },        // true readings from the solution
  perturb(x, rng) { … },        // real control values during a measurement (contact play)
  measure(r, x, rng) { … },     // shown readings (noise, readout resolution)
  dynamics: { initial, derivative, constrain },   // needle, pendulum, … (RK4)
  faults: { burnout: { severity: 'critical', title: 'Рамка перегоріла', message: '…' } },
  rules(r, x) { … },            // protection: r.fault('burnout'), r.emit(…), parameter drift
});
```

Faults: `r.fault(code)` raises one of the device's own `faults`. A `warning` is active while the rules keep
raising it (shown over the bench, the device works on). A `critical` one breaks the device: its rules stop,
its `electric`/`observe`/… see `x.broken` (the fault code) and decide how a broken device behaves. It stays
broken until the student presses «Замінити» on it (`LabRuntime.replace(id)`): a fresh one of the same passport
takes its place, with the controls where they were, so if the cause is still there it breaks again. Snapshots carry `warnings`, `breakdown`, `replaced`, and
`Snapshot.faults` lists what was raised, broken and replaced during the step.

Stamping API: `resistor` (R ≤ 0 is an ideal connection), `short`, `voltageSource`, `internal` nodes.
Ideal connections merge nodes, and every connected part of the circuit gets its own reference node,
so the solver stays exact and open branches carry no current.

## Connections

- **Wires** (`domain: 'electric'`): undirected; one wire may join several terminals,
  `['E.+', 'K1.b']` or `['AB.A', 'K1.a', 'En.+', 'Ex.+']`. Validated on assembly: unknown
  device/port, domain mismatch; unconnected ports become warnings. On the bench a multi-terminal wire is
  chained along its shortest spanning tree; wires are drawn beneath instruments, each in its own colour,
  leaving a terminal in the direction its view declares (`dir`).
- **Links**: directed signals `['Pendulum.angle', 'Gate.input']`, delivered with a one-step delay.
- **Port captions**: a device labels its ports neutrally; a lab may caption them for its scene with
  `portLabels` on the device entry (`{ inlet: 'до колби' }`), and views read `DeviceSnapshot.portLabels`.

A new physical domain is a new folder in `engine/domains` with its own solver.

## Lab

See `src/app/labs/emf-compensation/emf-compensation.lab.ts`: devices with fixed or `uniform(a, b)`
parameters (in the parameter's unit), wires, constraints on the variant, journal entries that capture
a control or reading, answer formulas, hints, bench layout. Same seed → same variant and same noise.

## Adding a lab

1. Check `src/app/devices`; add missing devices (model + SVG view in `ui/instruments` + registry lines).
2. Write `src/app/labs/<id>/<id>.lab.ts` and, if the manual has analytic formulas, `theory.ts`
   plus a test that compares the solver with the theory.
3. Add the lab to `src/app/labs/lab-registry.ts`.

## Conventions

- Code comments in English and only where they explain something non-obvious (mostly physics).
- Everything shown to the user is Ukrainian (i18n comes later).
- One device per file, one instrument view per file.
- Units in code are ASCII keys (`cm`, `mA`, `Ohm`); `ui/format.ts` maps them to Ukrainian labels.
