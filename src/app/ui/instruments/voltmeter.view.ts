import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { formatValue } from '../format';
import { LabDigitalMeter } from './shared/digital-meter';
import type { InstrumentView } from './view-registry';

@Component({
  selector: 'svg[labVoltmeter]',
  imports: [LabDigitalMeter],
  host: { overflow: 'visible' },
  template: `<svg:g labDigitalMeter [display]="display()" [label]="device().label" [device]="device()" />`,
})
export class VoltmeterView {
  readonly device = input.required<DeviceSnapshot>();
  protected readonly display = computed(() => formatValue(this.device().shown['voltage'] ?? 0, 'V', 3));
}

export const voltmeterView: InstrumentView = {
  type: 'voltmeter',
  component: VoltmeterView,
  size: { w: 150, h: 120 },
  terminals: () => ({ '+': { x: 45, y: 102, dir: 'down' }, '-': { x: 105, y: 102, dir: 'down' } }),
};
