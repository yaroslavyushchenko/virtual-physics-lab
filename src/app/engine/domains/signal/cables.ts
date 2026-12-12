import type { AnyDevice } from '../../device/types';
import { buildTransfers, type Connection, type Transfer } from '../transfer';

/** A signal cable from a sensor's plug to an instrument's jack: ['G.out', 'T.gate']. */
export type Cable = Connection;

/** A cable passes the sensor's output to the instrument's input as it is. */
export function buildCables(devices: ReadonlyMap<string, AnyDevice>, cables: readonly Cable[]): Transfer[] {
  return buildTransfers('signal', 'cable', devices, cables);
}
