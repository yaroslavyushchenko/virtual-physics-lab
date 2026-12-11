import { defineDevice, type ControlSpec } from '../../engine';

const MAX_DECADES = 7;
const DIGITS = Array.from({ length: 10 }, (_, d) => ({ value: d, label: String(d) }));
const DECADE_LABELS = ['×1 Ом', '×10 Ом', '×100 Ом', '×1 кОм', '×10 кОм', '×100 кОм', '×1 МОм'];

export const decadeKey = (i: number): string => `d${i}`;

/** Splits a resistance into decade digits, lowest decade first (clamped to the box range). */
export function decadeDigits(ohms: number, decades: number): number[] {
  const max = 10 ** decades - 1;
  let rest = Math.round(Math.min(max, Math.max(0, ohms)));
  return Array.from({ length: decades }, () => {
    const d = rest % 10;
    rest = Math.floor(rest / 10);
    return d;
  });
}

/** Decade resistance box: one 0…9 knob per decade, R = Σ dᵢ·10ⁱ. */
export const resistanceBox = defineDevice({
  type: 'resistance-box',
  title: 'Магазин опорів',
  ports: { a: { domain: 'electric' }, b: { domain: 'electric' } },
  params: {
    decades: { label: 'Кількість декад', unit: '', default: MAX_DECADES, min: 1, max: MAX_DECADES },
  },
  controls: (p) => {
    const specs: Record<string, ControlSpec> = {};
    for (let i = 0; i < Math.min(MAX_DECADES, p.decades); i++) {
      specs[decadeKey(i)] = { kind: 'discrete', label: DECADE_LABELS[i]!, options: DIGITS, default: 9 };
    }
    return specs;
  },
  readings: {
    R: { label: 'Опір', unit: 'Ohm' },
  },
  electric(ctx, x) {
    ctx.resistor(ctx.port('a'), ctx.port('b'), totalResistance(x.c, x.p.decades));
  },
  observe: (_ctx, x) => ({ R: totalResistance(x.c, x.p.decades) }),
});

function totalResistance(c: Readonly<Record<string, number>>, decades: number): number {
  let R = 0;
  for (let i = 0; i < Math.min(MAX_DECADES, decades); i++) R += (c[decadeKey(i)] ?? 0) * 10 ** i;
  return R;
}
