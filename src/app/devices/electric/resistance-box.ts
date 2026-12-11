import { defineDevice } from '../../engine';

export interface ResistanceRange {
  readonly value: number;
  readonly unit: string;
  readonly factor: string;
}

/** Range switch positions: the multiplier in ohms, shown as a unit plus a small factor. */
export const RESISTANCE_RANGES: readonly ResistanceRange[] = [
  { value: 1, unit: 'Ом', factor: '×1' },
  { value: 10, unit: 'Ом', factor: '×10' },
  { value: 100, unit: 'Ом', factor: '×100' },
  { value: 1e3, unit: 'кОм', factor: '×1' },
  { value: 1e4, unit: 'кОм', factor: '×10' },
  { value: 1e5, unit: 'кОм', factor: '×100' },
  { value: 1e6, unit: 'МОм', factor: '×1' },
];

const SCALE_MAX = 10;

/** Controls that give `ohms`: the lowest range that still reaches it, and the slider position. */
export function resistanceControls(ohms: number): { range: number; value: number } {
  const target = Math.max(0, ohms);
  const range =
    RESISTANCE_RANGES.find((r) => target <= r.value * SCALE_MAX)?.value ?? RESISTANCE_RANGES.at(-1)!.value;
  return { range, value: Math.min(SCALE_MAX, target / range) };
}

/** Variable resistance box: one 0…10 slider and a range multiplier, R = value × range. */
export const resistanceBox = defineDevice({
  type: 'resistance-box',
  title: 'Магазин опорів',
  ports: { a: { domain: 'electric' }, b: { domain: 'electric' } },
  params: {},
  controls: () => ({
    range: {
      kind: 'discrete',
      label: 'Діапазон',
      options: RESISTANCE_RANGES.map((r) => ({ value: r.value, label: `${r.factor} ${r.unit}` })),
      default: RESISTANCE_RANGES.at(-1)!.value,
    },
    value: {
      kind: 'continuous',
      label: 'Положення повзунка',
      unit: '',
      min: 0,
      max: SCALE_MAX,
      default: SCALE_MAX,
      steps: { coarse: 0.5, fine: 0.01 },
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
