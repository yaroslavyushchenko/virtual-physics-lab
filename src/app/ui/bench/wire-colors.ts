import { getDevice, parseAddress } from '../../engine';

const POSITIVE = ['#dc2626', '#ea580c', '#be123c'];
const NEGATIVE = ['#2563eb', '#0891b2', '#4338ca'];
const NEUTRAL = ['#eab308', '#16a34a', '#9333ea', '#db2777', '#65a30d', '#78716c'];

interface WiredLab {
  readonly devices: Readonly<Record<string, { readonly type: string }>>;
  readonly wires: readonly (readonly string[])[];
}

/**
 * One colour per wire, chosen by the node the wire belongs to. Wires joined through an ideal contact
 * (a device's `bridges`: keys, selectors) are one node and share a colour. A node on a source's positive
 * pole is red, on a negative pole blue, anything else gets a colour that is neither.
 */
export function wireColors(lab: WiredLab): string[] {
  const parent = lab.wires.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  const join = (a: number, b: number) => {
    parent[find(a)] = find(b);
  };

  // Port address → wire; a port bridged to another joins their wires.
  const wireOf = new Map<string, number>();
  lab.wires.forEach((wire, i) => wire.forEach((address) => wireOf.set(address, i)));
  for (const [id, entry] of Object.entries(lab.devices)) {
    for (const group of getDevice(entry.type).bridges ?? []) {
      const wires = group.flatMap((port) => {
        const w = wireOf.get(`${id}.${port}`);
        return w === undefined ? [] : [w];
      });
      for (const w of wires.slice(1)) join(wires[0]!, w);
    }
  }

  const polarity = new Map<number, Set<'positive' | 'negative'>>();
  lab.wires.forEach((wire, i) => {
    for (const address of wire) {
      const { deviceId, portId } = parseAddress(address);
      const type = lab.devices[deviceId]?.type;
      const port = type ? getDevice(type).ports[portId] : undefined;
      const pole = port?.domain === 'electric' ? port.polarity : undefined;
      if (!pole) continue;
      const node = find(i);
      polarity.set(node, (polarity.get(node) ?? new Set()).add(pole));
    }
  });

  const colorOf = new Map<number, string>();
  const used = { positive: 0, negative: 0, neutral: 0 };
  return lab.wires.map((_, i) => {
    const node = find(i);
    const known = colorOf.get(node);
    if (known) return known;
    const poles = polarity.get(node);
    const kind = poles?.size === 1 ? [...poles][0]! : 'neutral';
    const palette = kind === 'positive' ? POSITIVE : kind === 'negative' ? NEGATIVE : NEUTRAL;
    const color = palette[used[kind]++ % palette.length]!;
    colorOf.set(node, color);
    return color;
  });
}
