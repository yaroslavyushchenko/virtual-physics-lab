import { fromSI, type Unit } from '../engine';

const UNIT_LABELS: Record<Unit, string> = {
  '': '',
  m: 'м',
  cm: 'см',
  mm: 'мм',
  V: 'В',
  mV: 'мВ',
  uV: 'мкВ',
  A: 'А',
  mA: 'мА',
  uA: 'мкА',
  Ohm: 'Ом',
  kOhm: 'кОм',
  MOhm: 'МОм',
  C: 'Кл',
  mC: 'мКл',
  s: 'с',
  ms: 'мс',
  Hz: 'Гц',
  rad: 'рад',
  deg: '°',
  div: 'под.',
  'div/mA': 'под./мА',
  'm/s2': 'м/с²',
  kg: 'кг',
  g: 'г',
  Pa: 'Па',
  kPa: 'кПа',
  K: 'К',
  L: 'л',
  'kg/m3': 'кг/м³',
};

export function unitLabel(unit: Unit): string {
  return UNIT_LABELS[unit];
}

const LOCALE = 'uk-UA';
const significant = new Intl.NumberFormat(LOCALE, { maximumSignificantDigits: 5 });

/** Number in `unit` without the unit label. */
export function formatNumber(si: number, unit: Unit, digits?: number): string {
  const v = fromSI(si, unit);
  return digits === undefined
    ? significant.format(v)
    : v.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** 0.012345 m, 'cm' → "1,2345 см". */
export function formatValue(si: number, unit: Unit, digits?: number): string {
  const label = unitLabel(unit);
  const text = formatNumber(si, unit, digits);
  return label ? `${text} ${label}` : text;
}
