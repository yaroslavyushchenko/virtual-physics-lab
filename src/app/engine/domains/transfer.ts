import type { AnyDevice, TransferDomain, TransferPortSpec } from '../device/types';
import { parseAddress } from './electric/netlist';

/** Two ports joined by one connection: a tube, a cable, a mount. */
export type Connection = readonly [string, string];

/** A quantity carried from a source reading to a sink input: ['K.pressure', 'F.supply']. */
export type Transfer = readonly [from: string, to: string];

/**
 * Connections that carry one quantity: the port that sets it (`source`) feeds every other port on the
 * connection that feels it (`sink`). A connection without exactly one source is rejected, and so is
 * a second connection on one port.
 */
export function buildTransfers(
  domain: TransferDomain,
  noun: string,
  devices: ReadonlyMap<string, AnyDevice>,
  connections: readonly Connection[],
): Transfer[] {
  const used = new Set<string>();
  const transfers: Transfer[] = [];

  for (const connection of connections) {
    const ends = connection.map((address) => {
      if (used.has(address)) throw new Error(`Port ${address} already has a ${noun} on it`);
      used.add(address);
      return port(domain, noun, devices, address);
    });
    const sources = ends.filter((e) => e.spec.source);
    if (sources.length !== 1) {
      throw new Error(`${capital(noun)} ${connection.join(' — ')} needs exactly one port that sets its value, found ${sources.length}`);
    }
    const source = sources[0]!;
    for (const end of ends) {
      if (end !== source && end.spec.sink) transfers.push([`${source.deviceId}.${source.spec.source}`, `${end.deviceId}.${end.spec.sink}`]);
    }
  }
  return transfers;
}

function port(
  domain: TransferDomain,
  noun: string,
  devices: ReadonlyMap<string, AnyDevice>,
  address: string,
): { deviceId: string; spec: TransferPortSpec } {
  const { deviceId, portId } = parseAddress(address);
  const def = devices.get(deviceId);
  if (!def) throw new Error(`${capital(noun)} refers to unknown device "${deviceId}" (${address})`);
  const spec = def.ports[portId];
  if (!spec) throw new Error(`Device "${deviceId}" (${def.type}) has no port "${portId}"`);
  if (spec.domain !== domain) throw new Error(`Port ${address} is ${spec.domain}, a ${noun} needs a ${domain} port`);
  return { deviceId, spec };
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
