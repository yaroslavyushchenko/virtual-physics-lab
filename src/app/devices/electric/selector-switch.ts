import { defineDevice } from '../../engine';

/** Two-way switch with a neutral position: 0 — common is open, 1/2 — common is connected to that port. */
export const selectorSwitch = defineDevice({
  type: 'selector-switch',
  title: 'Перемикач',
  ports: {
    common: { domain: 'electric' },
    '1': { domain: 'electric' },
    '2': { domain: 'electric' },
  },
  bridges: [['common', '1', '2']],
  params: {},
  controls: () => ({
    position: {
      kind: 'discrete',
      label: 'Положення',
      options: [
        { value: 0, label: 'нейтраль' },
        { value: 1, label: '1' },
        { value: 2, label: '2' },
      ],
      default: 0,
    },
  }),
  electric(ctx, { c }) {
    if (c.position === 1 || c.position === 2) ctx.short(ctx.port('common'), ctx.port(String(c.position)));
  },
});
