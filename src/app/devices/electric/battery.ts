import { defineDevice } from '../../engine';

/** Ideal EMF in series with internal resistance r:  (−) ──[EMF]── n ──[r]── (+) */
export const battery = defineDevice({
  type: 'battery',
  title: 'Джерело ЕРС',
  ports: { '+': { domain: 'electric' }, '-': { domain: 'electric' } },
  params: {
    emf: { label: 'ЕРС', unit: 'V', default: 1.5, min: 0 },
    r: { label: 'Внутрішній опір', unit: 'Ohm', default: 0.5, min: 0 },
  },
  readings: {
    current: { label: 'Струм через елемент', unit: 'A' },
  },
  electric(ctx, { p }) {
    const n = ctx.internal('n');
    ctx.voltageSource(n, ctx.port('-'), p.emf, 'emf');
    ctx.resistor(n, ctx.port('+'), p.r);
  },
  observe: (ctx) => ({ current: -ctx.sourceCurrent('emf') }),
});
