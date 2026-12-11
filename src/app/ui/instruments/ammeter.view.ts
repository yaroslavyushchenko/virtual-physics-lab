import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { formatValue } from '../format';
import { LabDigitalMeter } from './shared/digital-meter';
import type { InstrumentView } from './view-registry';

@Component({
  selector: 'svg[labAmmeter]',
  imports: [LabDigitalMeter],
  host: { overflow: 'visible' },
  template: `<svg:g labDigitalMeter [display]="display()" [label]="device().label" [device]="device()" />`,
})
export class AmmeterView {
  readonly device = input.required<DeviceSnapshot>();
  protected readonly display = computed(() => formatValue(this.device().shown['current'] ?? 0, 'mA', 1));
}

export const ammeterView: InstrumentView = {
  type: 'ammeter',
  component: AmmeterView,
  size: { w: 150, h: 120 },
  terminals: () => ({ '+': { x: 45, y: 102, dir: 'down' }, '-': { x: 105, y: 102, dir: 'down' } }),
};
