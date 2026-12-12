import { defineDevice, type Values } from '../../engine';

/** Molar gas constant, J/(mol·K). */
export const GAS_CONSTANT = 8.314462618;

type FlaskParam = 'volume' | 'roomTemperature' | 'atmosphere' | 'gamma' | 'heatTime' | 'fillTime' | 'ventTime' | 'leakTime';

/** Amount of air in the flask at room pressure and temperature, mol. */
export function roomAmount(p: Values<FlaskParam>): number {
  return (p.atmosphere * p.volume) / (GAS_CONSTANT * p.roomTemperature);
}

/**
 * Glass flask of air with a tap to the room and a hose from a compressor through a check valve.
 * The air is an ideal gas with Cv = R/(γ − 1), Cp = γ Cv. Its energy balance, n Cv dT/dt, takes
 * the enthalpy brought in by inflowing air at room temperature (q·(Cp T₀ − Cv T)), the work of pushing
 * air out (−q R T), and heat exchange with the glass, n Cv (T₀ − T) / heatTime. A quick release is
 * thus adiabatic and the air then warms at constant volume, as in the Clément–Desormes method.
 * Flows are proportional to the pressure difference: through the hose with time constant `fillTime`,
 * through the open tap with `ventTime`; with errors enabled the closed tap also leaks a little.
 */
export const gasFlask = defineDevice({
  type: 'gas-flask',
  title: 'Скляна колба з краном',
  ports: {
    inlet: { domain: 'pneumatic', label: 'Впускний штуцер', sink: 'supply' },
    outlet: { domain: 'pneumatic', label: 'Відбір тиску', source: 'pressure' },
  },
  params: {
    volume: { label: "Об'єм колби", unit: 'L', default: 3, min: 0 },
    roomTemperature: { label: 'Температура в лабораторії', unit: 'K', default: 293.15, min: 0 },
    atmosphere: { label: 'Атмосферний тиск', unit: 'kPa', default: 101.3, min: 0 },
    gamma: { label: 'Показник адіабати повітря γ', unit: '', default: 1.4, min: 1 },
    heatTime: { label: 'Стала часу теплообміну зі стінками', unit: 's', default: 10, min: 0 },
    fillTime: { label: 'Стала часу наповнення через шланг', unit: 's', default: 6, min: 0 },
    ventTime: { label: 'Стала часу випуску через відкритий кран', unit: 's', default: 0.02, min: 0 },
    leakTime: { label: 'Стала часу витоку через закритий кран', unit: 's', default: 3000, min: 0 },
  },
  controls: () => ({
    valve: {
      kind: 'discrete',
      label: 'Кран',
      options: [
        { value: 0, label: 'закритий' },
        { value: 1, label: 'відкритий' },
      ],
      default: 0,
    },
  }),
  inputs: ['supply'],
  readings: { pressure: { label: 'Надлишковий тиск', unit: 'Pa' } },
  dynamics: {
    initial: ({ p }) => ({ n: roomAmount(p), T: p.roomTemperature }),
    derivative(s, { p, c, inputs, noise }) {
      const R = GAS_CONSTANT;
      const cv = R / (p.gamma - 1);
      const cp = p.gamma * cv;
      const n0 = roomAmount(p);
      const excess = (s.n * R * s.T) / p.volume - p.atmosphere;
      const supply = inputs['supply'] ?? 0;
      // Hose with a check valve: air only flows into the flask.
      const fill = supply > excess ? (n0 * (supply - excess)) / (p.atmosphere * p.fillTime) : 0;
      const vent = c.valve === 1 ? (n0 * excess) / (p.atmosphere * p.ventTime) : 0;
      const leak = noise && p.leakTime > 0 ? (n0 * excess) / (p.atmosphere * p.leakTime) : 0;
      const out = vent + leak;
      let heat = fill * (cp * p.roomTemperature - cv * s.T);
      heat += out >= 0 ? -out * R * s.T : -out * (cp * p.roomTemperature - cv * s.T);
      heat += (s.n * cv * (p.roomTemperature - s.T)) / p.heatTime;
      return { n: fill - out, T: heat / (s.n * cv) };
    },
  },
  output: (s, { p }) => ({ pressure: (s.n * GAS_CONSTANT * s.T) / p.volume - p.atmosphere }),
});
