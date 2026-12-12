import { defineDevice } from '../../engine';

export const key = defineDevice({
  type: 'key',
  title: 'Ключ',
  ports: { a: { domain: 'electric' }, b: { domain: 'electric' } },
  bridges: [['a', 'b']],
  params: {},
  controls: () => ({
    closed: {
      kind: 'discrete',
      label: 'Положення',
      options: [
        { value: 0, label: 'розімкнений' },
        { value: 1, label: 'замкнений' },
      ],
      default: 0,
    },
  }),
  electric(ctx, { c }) {
    if (c.closed === 1) ctx.short(ctx.port('a'), ctx.port('b'));
  },
});
