import { defineDevice } from '../../engine';

export interface ResistanceRange {
  readonly value: number;
  readonly unit: string;
  readonly factor: string;
}

export const RESISTANCE_DEFAULTS = { rangeMin: 1, rangeMax: 1e6, scaleMax: 10 } as const;

/** Range switch positions: every power of ten from rangeMin to rangeMax ohms. */
export function resistanceRanges(p: { rangeMin: number; rangeMax: number } = RESISTANCE_DEFAULTS): readonly number[] {
  const from = Math.round(Math.log10(Math.max(p.rangeMin, 1e-3)));
  const to = Math.max(from, Math.round(Math.log10(Math.max(p.rangeMax, p.rangeMin))));
  return Array.from({ length: to - from + 1 }, (_, i) => 10 ** (from + i));
}

/** A range shown as a unit plus a small factor: 1e4 → "кОм", "×10". */
export function rangeLabel(value: number): ResistanceRange {
  const [base, unit] = value >= 1e6 ? [1e6, 'МОм'] : value >= 1e3 ? [1e3, 'кОм'] : [1, 'Ом'];
  return { value, unit, factor: `×${Math.round((value / base) * 1000) / 1000}` };
}

/** Controls that give `ohms`: the lowest range that still reaches it, and the slider position. */
export function resistanceControls(
  ohms: number,
  p: { rangeMin: number; rangeMax: number; scaleMax: number } = RESISTANCE_DEFAULTS,
): { range: number; value: number } {
  const target = Math.max(0, ohms);
  const ranges = resistanceRanges(p);
  const range = ranges.find((r) => target <= r * p.scaleMax) ?? ranges.at(-1)!;
  return { range, value: Math.min(p.scaleMax, target / range) };
}

/** Variable resistance box: one 0…scaleMax slider and a decade range multiplier, R = value × range. */
export const resistanceBox = defineDevice({
  type: 'resistance-box',
  title: 'Магазин опорів',
  ports: { a: { domain: 'electric' }, b: { domain: 'electric' } },
  params: {
    rangeMin: { label: 'Найменший множник', unit: 'Ohm', default: RESISTANCE_DEFAULTS.rangeMin, min: 0 },
    rangeMax: { label: 'Найбільший множник', unit: 'Ohm', default: RESISTANCE_DEFAULTS.rangeMax, min: 0 },
    scaleMax: { label: 'Межа шкали повзунка', unit: '', default: RESISTANCE_DEFAULTS.scaleMax, min: 0 },
  },
  controls: (p) => ({
    range: {
      kind: 'discrete',
      label: 'Діапазон',
      options: resistanceRanges(p).map((value) => {
        const r = rangeLabel(value);
        return { value, label: `${r.factor} ${r.unit}` };
      }),
      default: resistanceRanges(p).at(-1)!,
    },
    value: {
      kind: 'continuous',
      label: 'Положення повзунка',
      unit: '',
      min: 0,
      max: p.scaleMax,
      default: p.scaleMax,
      steps: { coarse: p.scaleMax / 20, fine: p.scaleMax / 1000 },
    },
  }),
  readings: {
    R: { label: 'Опір', unit: 'Ohm' },
  },
  electric(ctx, { c }) {
    ctx.resistor(ctx.port('a'), ctx.port('b'), c.value * c.range);
  },
  observe: (_ctx, { c }) => ({ R: c.value * c.range }),
});
