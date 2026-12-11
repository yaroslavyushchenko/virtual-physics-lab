import { defineDevice, quantize } from '../../engine';

export const voltmeter = defineDevice({
  type: 'voltmeter',
  title: 'Вольтметр',
  ports: { '+': { domain: 'electric' }, '-': { domain: 'electric' } },
  params: {
    R: { label: 'Внутрішній опір', unit: 'MOhm', default: 10, min: 0 },
    noise: { label: 'Шум (σ)', unit: 'mV', default: 0.5, min: 0 },
    resolution: { label: 'Роздільна здатність', unit: 'mV', default: 1, min: 0 },
  },
  readings: { voltage: { label: 'Напруга', unit: 'V' } },
  electric(ctx, { p }) {
    ctx.resistor(ctx.port('+'), ctx.port('-'), p.R);
  },
  observe: (ctx) => ({ voltage: ctx.voltage('+') - ctx.voltage('-') }),
  measure: (r, { p }, rng) => ({ voltage: quantize(r.voltage + rng.gaussian(p.noise), p.resolution) }),
});
