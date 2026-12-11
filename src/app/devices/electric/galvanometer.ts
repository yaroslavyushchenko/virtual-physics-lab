import { applyStops, defineDevice, oscillatorDerivative, quantize } from '../../engine';

/** The needle stop sits slightly beyond the last scale division. */
export const needleLimit = (fullScale: number): number => fullScale * 1.08;

/**
 * Centre-zero moving-coil galvanometer. Electrically a resistor R; reads the current from + to −.
 * The needle is a damped oscillator whose steady-state deflection is θ = S·I (S — sensitivity).
 */
export const galvanometer = defineDevice({
  type: 'galvanometer',
  title: 'Гальванометр',
  ports: { '+': { domain: 'electric' }, '-': { domain: 'electric' } },
  params: {
    R: { label: 'Опір рамки', unit: 'Ohm', default: 20, min: 0 },
    sensitivity: { label: 'Чутливість', unit: 'div/mA', default: 100, min: 0 },
    fullScale: { label: 'Межа шкали', unit: 'div', default: 30, min: 0 },
    overloadCurrent: { label: 'Допустимий струм', unit: 'mA', default: 5, min: 0 },
    noiseCurrent: { label: 'Шум показів (σ)', unit: 'mA', default: 0.0005, min: 0 },
    readoutResolution: { label: 'Ціна відліку', unit: 'mA', default: 0.001, min: 0 },
    frequency: { label: 'Власна частота стрілки', unit: 'Hz', default: 1.2, min: 0 },
    damping: { label: 'Коефіцієнт загасання ζ', unit: '', default: 0.35, min: 0 },
  },
  readings: {
    current: { label: 'Струм', unit: 'A' },
    overScale: { label: 'Зашкалювання', unit: '' },
  },
  electric(ctx, { p }) {
    ctx.resistor(ctx.port('+'), ctx.port('-'), p.R);
  },
  observe(ctx, { p }) {
    const current = (ctx.voltage('+') - ctx.voltage('-')) / p.R;
    return { current, overScale: Math.abs(p.sensitivity * current) > p.fullScale ? 1 : 0 };
  },
  measure: (r, { p }, rng) => ({
    current: quantize(r.current + rng.gaussian(p.noiseCurrent), p.readoutResolution),
    overScale: r.overScale,
  }),
  dynamics: {
    initial: () => ({ theta: 0, omega: 0 }),
    derivative(s, { p }, r) {
      const [theta, omega] = oscillatorDerivative(s.theta, s.omega, p.sensitivity * r.current, {
        omega0: 2 * Math.PI * p.frequency,
        zeta: p.damping,
      });
      return { theta, omega };
    },
    constrain(s, { p }) {
      const [theta, omega] = applyStops(s.theta, s.omega, needleLimit(p.fullScale));
      return { theta, omega };
    },
  },
  rules(r, { p }) {
    const over = Math.abs(r.readings.current) > p.overloadCurrent;
    if (over && !r.memory['overloaded']) {
      r.emit(
        'galvanometerOverload',
        'Струм через гальванометр перевищує допустимий. Збільште додатковий опір.',
        'danger',
      );
    }
    r.memory['overloaded'] = over ? 1 : 0;
  },
});
