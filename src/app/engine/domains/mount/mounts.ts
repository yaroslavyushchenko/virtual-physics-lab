import type { AnyDevice } from '../../device/types';
import { buildTransfers, type Connection, type Transfer } from '../transfer';

/**
 * A device clamped onto a mounting point of another: ['G.mount', 'P.gate']. The host tells the mounted
 * device what it sees from there (how far the pendulum rod is from a photogate's beam), and the bench
 * draws the mounted device at that point.
 */
export type Mount = Connection;

export function buildMounts(devices: ReadonlyMap<string, AnyDevice>, mounts: readonly Mount[]): Transfer[] {
  return buildTransfers('mount', 'mount', devices, mounts);
}
