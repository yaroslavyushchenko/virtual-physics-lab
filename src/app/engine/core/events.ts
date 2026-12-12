export type EventSeverity = 'info' | 'warning' | 'danger';

export interface LabEvent {
  readonly type: string;
  readonly deviceId: string;
  readonly time: number;
  readonly message: string;
  readonly severity: EventSeverity;
}

/**
 * A device fault as the runtime reports it. `raised`: a warning became active (it stays in the device
 * snapshot while active); `broken`: a critical fault put the device out of service; `replaced`: the broken
 * device was swapped for a fresh one.
 */
export interface FaultEvent {
  readonly deviceId: string;
  readonly code: string;
  readonly phase: 'raised' | 'broken' | 'replaced';
  readonly time: number;
}
