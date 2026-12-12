import { defineDevice } from '../../engine';

/**
 * Photogate: a fork with a light beam across its gap, clamped on a mounting point. Through the mount it
 * feels the clearance between the beam and the nearest body (negative while a body blocks the beam) and
 * puts it out on its plug as the receiver's signal: positive while light gets through, negative while not.
 * Its indicator stays dark for `indicatorHold` after each interruption, so a quick pass is seen.
 */
export const photogate = defineDevice({
  type: 'photogate',
  title: 'Фотодатчик',
  ports: {
    mount: { domain: 'mount', label: 'Кріплення', sink: 'clearance' },
    out: { domain: 'signal', label: 'Вихід', source: 'signal' },
  },
  params: {
    indicatorHold: { label: 'Тривалість спалаху індикатора', unit: 'ms', default: 100, min: 0 },
  },
  inputs: ['clearance'],
  readings: {
    signal: { label: 'Сигнал приймача', unit: 'm' },
    indicator: { label: 'Індикатор', unit: '' },
  },
  output: (_s, { inputs, memory }) => ({
    signal: inputs['clearance'] ?? 1,
    indicator: (inputs['clearance'] ?? 1) <= 0 || (memory['darkFor'] ?? 0) > 0 ? 0 : 1,
  }),
  rules(r, { p, inputs }) {
    const blocked = (inputs['clearance'] ?? 1) <= 0;
    r.memory['darkFor'] = blocked ? p.indicatorHold : Math.max(0, (r.memory['darkFor'] ?? 0) - r.dt);
  },
});
