import { defineDevice, quantize } from '../../engine';

export const ammeter = defineDevice({
  type: 'ammeter',
  title: 'Амперметр',
  ports: { '+': { domain: 'electric' }, '-': { domain: 'electric' } },
  params: {
    R: { label: 'Внутрішній опір', unit: 'Ohm', default: 0.01, min: 0 },
    noise: { label: 'Шум (σ)', unit: 'mA', default: 0.5, min: 0 },
    resolution: { label: 'Роздільна здатність', unit: 'mA', default: 1, min: 0 },
  },
  readings: { current: { label: 'Струм', unit: 'A' } },
  electric(ctx, { p }) {
    ctx.resistor(ctx.port('+'), ctx.port('-'), p.R);
  },
  observe: (ctx, { p }) => ({ current: (ctx.voltage('+') - ctx.voltage('-')) / p.R }),
  measure: (r, { p }, rng) => ({ current: quantize(r.current + rng.gaussian(p.noise), p.resolution) }),
});
