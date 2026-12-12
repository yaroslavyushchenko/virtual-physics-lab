import { defineDevice } from '../../engine';

/**
 * Photogate: a fork with a light beam across its gap, clamped on a mounting point. Through the mount it
 * feels the clearance between the beam and the nearest body (negative while a body blocks the beam) and
 * puts it out on its plug as the receiver's signal: positive while light gets through, negative while not.
 */
export const photogate = defineDevice({
  type: 'photogate',
  title: 'Фотодатчик',
  ports: {
    mount: { domain: 'mount', label: 'Кріплення', sink: 'clearance' },
    out: { domain: 'signal', label: 'Вихід', source: 'signal' },
  },
  params: {},
  inputs: ['clearance'],
  readings: { signal: { label: 'Сигнал приймача', unit: 'm' } },
  output: (_s, { inputs }) => ({ signal: inputs['clearance'] ?? 1 }),
});
