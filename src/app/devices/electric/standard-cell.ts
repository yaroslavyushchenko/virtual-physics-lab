import { defineDevice } from '../../engine';

/**
 * Weston standard cell. Currents above `safeCurrent` wear it out: the excess charge
 * ∫ max(0, |I| − I_safe) dt accumulates, and once it passes `chargeLimit` the cell is spoiled:
 * its EMF shifts by `drift` until it is replaced. With a large series resistance the cell survives a long
 * search for balance; drawing a large current ruins it within a second.
 */
export const standardCell = defineDevice({
  type: 'standard-cell',
  title: 'Нормальний елемент Вестона',
  ports: { '+': { domain: 'electric', polarity: 'positive' }, '-': { domain: 'electric', polarity: 'negative' } },
  params: {
    emf: { label: 'ЕРС', unit: 'V', default: 1.0183, min: 0 },
    r: { label: 'Внутрішній опір', unit: 'Ohm', default: 3, min: 0 },
    safeCurrent: { label: 'Допустимий тривалий струм', unit: 'uA', default: 10, min: 0 },
    chargeLimit: { label: 'Допустимий заряд понад норму', unit: 'mC', default: 20, min: 0 },
    drift: { label: 'Зсув ЕРС після пошкодження', unit: 'mV', default: -0.5 },
  },
  faults: {
    spoiled: {
      severity: 'critical',
      title: 'Елемент зіпсовано',
      message:
        'Через елемент тривалий час ішов струм, більший за допустимий. Він поляризувався, і його ЕРС більше не відповідає паспорту.',
    },
  },
  readings: {
    current: { label: 'Струм через елемент', unit: 'A' },
  },
  electric(ctx, { p, broken }) {
    const n = ctx.internal('n');
    ctx.voltageSource(n, ctx.port('-'), broken ? p.emf + p.drift : p.emf, 'emf');
    ctx.resistor(n, ctx.port('+'), p.r);
  },
  observe: (ctx) => ({ current: -ctx.sourceCurrent('emf') }),
  rules(r, { p }) {
    const excess = Math.max(0, Math.abs(r.readings.current) - p.safeCurrent);
    r.memory['charge'] = (r.memory['charge'] ?? 0) + excess * r.dt;
    if (r.memory['charge']! > p.chargeLimit) r.fault('spoiled');
  },
});
