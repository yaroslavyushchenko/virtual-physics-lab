import type { AnyDevice } from '../../device/types';
import { buildTransfers, type Connection, type Transfer } from '../transfer';

/** A rubber tube between two hose fittings: ['K.outlet', 'F.inlet']. */
export type Tube = Connection;

/**
 * A tube holds a negligible volume of air, so the gauge pressure at both of its ends is the one set by
 * its source fitting. A tube with two sources would need the air flow between them and is rejected.
 */
export function buildTubes(devices: ReadonlyMap<string, AnyDevice>, tubes: readonly Tube[]): Transfer[] {
  return buildTransfers('pneumatic', 'tube', devices, tubes);
}
