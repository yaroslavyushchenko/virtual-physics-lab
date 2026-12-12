import { UnionFind } from '../../core/union-find';
import type { AnyDevice } from '../../device/types';

/** A wire joins two or more terminals: ['E.+', 'K1.b'] or ['AB.A', 'K1.a', 'En.+', 'Ex.+']. */
export type Wire = readonly [string, string, ...string[]];

export interface PortAddress {
  readonly deviceId: string;
  readonly portId: string;
}

/** "device.port": the device id has no dots, everything after the first dot is the port. */
export function parseAddress(address: string): PortAddress {
  const dot = address.indexOf('.');
  if (dot <= 0 || dot === address.length - 1) {
    throw new Error(`Address "${address}" must look like "device.port"`);
  }
  return { deviceId: address.slice(0, dot), portId: address.slice(dot + 1) };
}

export interface Netlist {
  readonly netCount: number;
  netOf(deviceId: string, portId: string): number;
  readonly members: readonly (readonly string[])[];
  readonly warnings: readonly string[];
}

export function buildNetlist(devices: ReadonlyMap<string, AnyDevice>, wires: readonly Wire[]): Netlist {
  const keys: string[] = [];
  const index = new Map<string, number>();
  for (const [deviceId, def] of devices) {
    for (const [portId, spec] of Object.entries(def.ports)) {
      if (spec.domain !== 'electric') continue;
      index.set(`${deviceId}.${portId}`, keys.length);
      keys.push(`${deviceId}.${portId}`);
    }
  }

  const resolve = (address: string): number => {
    const { deviceId, portId } = parseAddress(address);
    const def = devices.get(deviceId);
    if (!def) throw new Error(`Wire refers to unknown device "${deviceId}" (${address})`);
    if (def.ports[portId] && def.ports[portId].domain !== 'electric') {
      throw new Error(`Port ${address} is ${def.ports[portId].domain}, a wire needs an electric port`);
    }
    const i = index.get(address);
    if (i === undefined) {
      throw new Error(`Device "${deviceId}" (${def.type}) has no port "${portId}". Ports: ${Object.keys(def.ports).join(', ')}`);
    }
    return i;
  };

  const uf = new UnionFind(keys.length);
  const connected = new Set<string>();
  for (const wire of wires) {
    const ends = wire.map(resolve);
    for (const e of ends) uf.union(ends[0]!, e);
    for (const address of wire) connected.add(address);
  }

  const netIds = new Map<number, number>();
  const netOfPort = keys.map((_, i) => {
    const root = uf.find(i);
    if (!netIds.has(root)) netIds.set(root, netIds.size);
    return netIds.get(root)!;
  });

  const members: string[][] = Array.from({ length: netIds.size }, () => []);
  keys.forEach((key, i) => members[netOfPort[i]!]!.push(key));

  return {
    netCount: netIds.size,
    members,
    warnings: keys.filter((k) => !connected.has(k)).map((k) => `Port ${k} is not connected`),
    netOf(deviceId, portId) {
      const i = index.get(`${deviceId}.${portId}`);
      if (i === undefined) throw new Error(`Device "${deviceId}" has no port "${portId}"`);
      return netOfPort[i]!;
    },
  };
}
