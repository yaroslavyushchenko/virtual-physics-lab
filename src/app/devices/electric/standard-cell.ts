import { defineDevice } from '../../engine';

/**
 * Weston standard cell. Currents above `safeCurrent` wear it out: the excess charge
 * ∫ max(0, |I| − I_safe) dt accumulates, and once it passes `chargeLimit` the EMF shifts by `drift`.
 * With a large series resistance a student can search for balance safely; with R_d = 0
 * far from balance the cell is ruined within a second.
 */
export const standardCell = defineDevice({
  type: 'standard-cell',
  title: 'Нормальний елемент',
  ports: { '+': { domain: 'electric' }, '-': { domain: 'electric' } },
  params: {
    emf: { label: 'ЕРС', unit: 'V', default: 1.0183, min: 0 },
    r: { label: 'Внутрішній опір', unit: 'Ohm', default: 3, min: 0 },
    safeCurrent: { label: 'Допустимий тривалий струм', unit: 'uA', default: 10, min: 0 },
    chargeLimit: { label: 'Допустимий заряд понад норму', unit: 'mC', default: 20, min: 0 },
    drift: { label: 'Зсув ЕРС після пошкодження', unit: 'mV', default: -0.5 },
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
  rules(r, { p }) {
    if (r.memory['damaged']) return;
    const excess = Math.max(0, Math.abs(r.readings.current) - p.safeCurrent);
    r.memory['charge'] = (r.memory['charge'] ?? 0) + excess * r.dt;
    if (r.memory['charge']! <= p.chargeLimit) return;
    r.memory['damaged'] = 1;
    r.setParam('emf', p.emf + p.drift);
    r.emit(
      'standardCellDamaged',
      'Через нормальний елемент пройшов надто великий струм, і його ЕРС змінилася. ' +
        'Шукайте компенсацію з додатковим опором на максимумі й зменшуйте його лише поблизу нуля.',
      'danger',
    );
  },
});
