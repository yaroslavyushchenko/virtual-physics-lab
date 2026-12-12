import { defineDevice } from '../../engine';

/** Micro-compressor: while it runs it keeps a fixed excess pressure at its outlet. */
export const microCompressor = defineDevice({
  type: 'micro-compressor',
  title: 'Мікрокомпресор',
  ports: { outlet: { domain: 'pneumatic', label: 'Вихід', source: 'pressure' } },
  params: {
    maxPressure: { label: 'Найбільший надлишковий тиск', unit: 'Pa', default: 2200, min: 0 },
  },
  controls: () => ({
    power: {
      kind: 'discrete',
      label: 'Компресор',
      options: [
        { value: 0, label: 'вимкнено' },
        { value: 1, label: 'увімкнено' },
      ],
      default: 0,
    },
  }),
  readings: { pressure: { label: 'Надлишковий тиск на виході', unit: 'Pa' } },
  output: (_s, { p, c }) => ({ pressure: c.power === 1 ? p.maxPressure : 0 }),
});
