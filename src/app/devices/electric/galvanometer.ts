import { applyStops, defineDevice, oscillatorDerivative, quantize } from '../../engine';

/** The needle stop sits slightly beyond the last scale division. */
export const needleLimit = (fullScale: number): number => fullScale * 1.08;

/** Deflection the needle is driven towards: S·I plus tremor. */
function drive(x: { p: { sensitivity: number }; memory: Readonly<Record<string, number>> }, current: number): number {
  return x.p.sensitivity * current + (x.memory['tremor'] ?? 0);
}

/** Below this speed (div/s) a needle held by friction counts as standing still. */
const REST_SPEED = 0.5;

/**
 * Centre-zero moving-coil galvanometer. Electrically a resistor R; reads the current from + to −.
 * The needle is a damped oscillator whose steady-state deflection is θ = S·I (S — sensitivity).
 * With errors enabled the pivot has dry friction: a needle at rest does not move until the drive
 * differs from its position by more than `stiction`, and a moving needle stops anywhere within that band.
 * A small random tremor (vibration of the table, air currents) is added to the drive.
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
    stiction: { label: 'Поріг чутливості (тертя в опорах)', unit: 'div', default: 0.4, min: 0 },
    tremor: { label: 'Тремтіння стрілки (σ)', unit: 'div', default: 0.12, min: 0 },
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
    derivative(s, x, r) {
      const { p } = x;
      const omega0 = 2 * Math.PI * p.frequency;
      const target = drive(x, r.current);
      const friction = x.noise ? p.stiction : 0;
      if (friction > 0 && s.omega === 0 && Math.abs(target - s.theta) <= friction) return { theta: 0, omega: 0 };
      const [theta, omega] = oscillatorDerivative(s.theta, s.omega, target, { omega0, zeta: p.damping });
      return { theta, omega: omega - omega0 * omega0 * friction * Math.tanh(s.omega / REST_SPEED) };
    },
    constrain(s, x, r) {
      const [theta, omega] = applyStops(s.theta, s.omega, needleLimit(x.p.fullScale));
      const stuck =
        x.noise && Math.abs(omega) < REST_SPEED && Math.abs(drive(x, r.current) - theta) <= x.p.stiction;
      return { theta, omega: stuck ? 0 : omega };
    },
  },
  rules(r, { p, noise }) {
    // Ornstein–Uhlenbeck tremor with a correlation time of about half a second.
    const tau = 0.5;
    const prev = r.memory['tremor'] ?? 0;
    r.memory['tremor'] = noise
      ? prev - (prev * r.dt) / tau + p.tremor * Math.sqrt((2 * r.dt) / tau) * r.rng.gaussian()
      : 0;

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
