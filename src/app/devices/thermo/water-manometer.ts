import { defineDevice } from '../../engine';

/**
 * Open U-tube water manometer. The difference of levels x settles at Δp / (ρ g); the column of
 * length `columnLength` swings about it as a damped oscillator, ẍ = ω² (Δp/(ρg) − x) − 2ζω ẋ, ω² = 2g / l.
 */
export const waterManometer = defineDevice({
  type: 'water-manometer',
  title: 'Водяний манометр',
  ports: { inlet: { domain: 'pneumatic', label: 'До об’єкта', sink: 'pressure' } },
  params: {
    density: { label: 'Густина води', unit: 'kg/m3', default: 998, min: 0 },
    g: { label: 'Прискорення вільного падіння', unit: 'm/s2', default: 9.81, min: 0 },
    columnLength: { label: 'Довжина стовпа води', unit: 'mm', default: 600, min: 0 },
    damping: { label: 'Коефіцієнт згасання', unit: '', default: 0.2, min: 0 },
    scale: { label: 'Шкала від нуля в кожен бік', unit: 'mm', default: 200, min: 0 },
  },
  inputs: ['pressure'],
  readings: { difference: { label: 'Різниця рівнів', unit: 'mm' } },
  dynamics: {
    initial: () => ({ x: 0, v: 0 }),
    derivative(s, { p, inputs }) {
      const w = Math.sqrt((2 * p.g) / p.columnLength);
      const target = (inputs['pressure'] ?? 0) / (p.density * p.g);
      return { x: s.v, v: w * w * (target - s.x) - 2 * p.damping * w * s.v };
    },
  },
  output: (s) => ({ difference: s.x }),
});
