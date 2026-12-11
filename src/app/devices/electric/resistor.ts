import { defineDevice } from '../../engine';

export const resistor = defineDevice({
  type: 'resistor',
  title: 'Резистор',
  ports: { a: { domain: 'electric' }, b: { domain: 'electric' } },
  params: {
    R: { label: 'Опір', unit: 'Ohm', default: 100, min: 0 },
  },
  electric(ctx, { p }) {
    ctx.resistor(ctx.port('a'), ctx.port('b'), p.R);
  },
});
