export type EventSeverity = 'info' | 'warning' | 'danger';

export interface LabEvent {
  readonly type: string;
  readonly deviceId: string;
  readonly time: number;
  readonly message: string;
  readonly severity: EventSeverity;
}
