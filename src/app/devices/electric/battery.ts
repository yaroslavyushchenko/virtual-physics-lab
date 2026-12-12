import { defineDevice } from '../../engine';

/**
 * Ideal EMF in series with internal resistance r:  (−) ──[EMF]── n ──[r]── (+)
 * With errors enabled a loaded cell slowly runs down (`discharge`) and its EMF wanders at random (`wander`),
 * so balance positions found minutes apart differ.
 */
export const battery = defineDevice({
  type: 'battery',
  title: 'Гальванічний елемент',
  ports: { '+': { domain: 'electric', polarity: 'positive' }, '-': { domain: 'electric', polarity: 'negative' } },
  params: {
    emf: { label: 'ЕРС', unit: 'V', default: 1.5, min: 0 },
    r: { label: 'Внутрішній опір', unit: 'Ohm', default: 0.5, min: 0 },
    discharge: { label: 'Розряд під навантаженням, %/хв', unit: '', default: 0, min: 0 },
    wander: { label: 'Нестабільність ЕРС, %/√хв', unit: '', default: 0, min: 0 },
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
  rules(r, { p, noise }) {
    if (!noise || (p.discharge === 0 && p.wander === 0)) return;
    const minutes = r.dt / 60;
    const loaded = Math.abs(r.readings.current) > 1e-3 ? 1 : 0;
    const relative = -loaded * (p.discharge / 100) * minutes + (p.wander / 100) * Math.sqrt(minutes) * r.rng.gaussian();
    r.setParam('emf', p.emf * (1 + relative));
  },
});
