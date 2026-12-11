import { clamp, defineDevice, fromSI } from '../../engine';

/**
 * Uniform wire AB of length L and resistance R with a sliding contact C:
 *   R_AC = R·l/L,  R_CB = R·(L − l)/L.
 * The knife-edge never touches the wire exactly under the pointer mark: each time the carriage is moved
 * the contact lands at a random offset (`noisePosition`) and stays there until the next move.
 * A hand moves the carriage by uneven amounts, so the nudge steps scatter.
 */
export const rheochord = defineDevice({
  type: 'rheochord',
  title: 'Реохорд',
  ports: {
    A: { domain: 'electric' },
    B: { domain: 'electric' },
    slider: { domain: 'electric', label: 'C' },
  },
  params: {
    L: { label: 'Довжина дроту', unit: 'cm', default: 30, min: 0 },
    R: { label: 'Опір дроту', unit: 'Ohm', default: 10, min: 0 },
    noisePosition: { label: 'Люфт контакту (σ)', unit: 'cm', default: 0.015, min: 0 },
    division: { label: 'Ціна поділки шкали', unit: 'mm', default: 1, min: 0 },
  },
  controls: (p) => ({
    position: {
      kind: 'continuous',
      label: 'Положення контакту l',
      unit: 'cm',
      min: 0,
      max: fromSI(p.L, 'cm'),
      default: fromSI(p.L, 'cm') / 2,
      steps: { coarse: 0.5, fine: 0.05, scatter: 0.7 },
    },
  }),
  electric(ctx, { p, c }) {
    const x = clamp(c.position / p.L, 0, 1);
    ctx.resistor(ctx.port('A'), ctx.port('slider'), p.R * x);
    ctx.resistor(ctx.port('slider'), ctx.port('B'), p.R * (1 - x));
  },
  perturb: ({ p, c }, rng) => ({ position: clamp(c.position + rng.gaussian(p.noisePosition), 0, p.L) }),
});
