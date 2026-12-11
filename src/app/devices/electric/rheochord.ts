import { clamp, defineDevice, fromSI } from '../../engine';

/**
 * Uniform wire AB of length L and resistance R with a sliding contact C:
 *   R_AC = R·l/L,  R_CB = R·(L − l)/L.
 * During a measurement the real contact position jitters around the set one (`noisePosition`).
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
    noisePosition: { label: 'Люфт контакту (σ)', unit: 'cm', default: 0.02, min: 0 },
  },
  controls: (p) => ({
    position: {
      kind: 'continuous',
      label: 'Положення контакту l',
      unit: 'cm',
      min: 0,
      max: fromSI(p.L, 'cm'),
      default: fromSI(p.L, 'cm') / 2,
      steps: { coarse: 0.1, fine: 0.01 },
    },
  }),
  electric(ctx, { p, c }) {
    const x = clamp(c.position / p.L, 0, 1);
    ctx.resistor(ctx.port('A'), ctx.port('slider'), p.R * x);
    ctx.resistor(ctx.port('slider'), ctx.port('B'), p.R * (1 - x));
  },
  perturb: ({ p, c }, rng) => ({ position: clamp(c.position + rng.gaussian(p.noisePosition), 0, p.L) }),
});
