import { defineDevice } from '../../engine';

const IDLE = 0;
const ARMED = 1;
const COUNTING = 2;

/**
 * Digital millisecond timer with a photogate jack. It fires each time the photogate's beam gets blocked
 * (the signal falls through zero); the moment is interpolated within the step. A pendulum blocks the beam
 * once on each pass, so «Скидання» zeroes the display and arms the timer, the clock starts at the next
 * pass, and every second pass counts one full period. «Стоп» stops the clock at the end of the period
 * under way, so pressing it while N − 1 is shown times N periods.
 * With errors enabled the input fires with a small random delay (`jitter`).
 */
export const millisecondTimer = defineDevice({
  type: 'millisecond-timer',
  title: 'Мілісекундомір',
  ports: { gate: { domain: 'signal', label: 'Вхід датчика', sink: 'signal' } },
  params: {
    resolution: { label: 'Ціна відліку', unit: 'ms', default: 1, min: 0 },
    jitter: { label: 'Розкид моменту спрацювання (σ)', unit: 'ms', default: 0.3, min: 0 },
  },
  controls: () => ({
    power: {
      kind: 'discrete',
      label: 'Мережа',
      options: [
        { value: 0, label: 'вимкнено' },
        { value: 1, label: 'увімкнено' },
      ],
      default: 0,
    },
  }),
  actions: { reset: { label: 'Скидання' }, stop: { label: 'Стоп' } },
  inputs: ['signal'],
  readings: {
    periods: { label: 'Кількість періодів', unit: '' },
    time: { label: 'Час', unit: 's' },
  },
  output: (_s, { p, memory }) => {
    const t = memory['display'] ?? 0;
    // A digital clock truncates: it shows the last whole step it has counted.
    const time = p.resolution > 0 ? Math.floor(t / p.resolution + 1e-9) * p.resolution : t;
    return { periods: memory['periods'] ?? 0, time };
  },
  rules(r, { p, c, inputs, noise }) {
    const m = r.memory;
    // Nothing plugged in: the input sees light, as if the beam were clear.
    const signal = inputs['signal'] ?? 1;
    if (c.power !== 1) {
      for (const key of Object.keys(m)) delete m[key];
      m['prev'] = signal;
      return;
    }
    const zero = () => {
      m['mode'] = ARMED;
      m['periods'] = 0;
      m['display'] = 0;
      m['crossings'] = 0;
      m['stop'] = 0;
    };
    if (!m['on']) {
      m['on'] = 1;
      zero();
    }
    if (r.actions.has('reset')) zero();
    if (r.actions.has('stop')) {
      if (m['mode'] === COUNTING) m['stop'] = 1;
      else if (m['mode'] === ARMED) m['mode'] = IDLE;
    }

    const prev = m['prev'];
    m['prev'] = signal;
    if (prev !== undefined && prev > 0 && signal <= 0) {
      const at = r.time - r.dt + (r.dt * prev) / (prev - signal) + (noise ? r.rng.gaussian(p.jitter) : 0);
      if (m['mode'] === ARMED) {
        m['mode'] = COUNTING;
        m['start'] = at;
        m['crossings'] = 0;
      } else if (m['mode'] === COUNTING) {
        m['crossings'] = (m['crossings'] ?? 0) + 1;
        if (m['crossings'] % 2 === 0) {
          m['periods'] = (m['periods'] ?? 0) + 1;
          if (m['stop']) {
            m['mode'] = IDLE;
            m['display'] = at - m['start']!;
          }
        }
      }
    }
    if (m['mode'] === COUNTING) m['display'] = Math.max(0, r.time - m['start']!);
  },
});
