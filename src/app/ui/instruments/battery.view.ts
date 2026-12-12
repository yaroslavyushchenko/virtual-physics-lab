import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { formatValue } from '../format';
import { CELL_H, CELL_W, cellTerminals, LabCellCase } from './shared/cell-case';
import type { InstrumentView } from './view-registry';

/** Dry (Leclanché) cell: zinc can with a carbon rod, seen through the window of the common cell case. */
@Component({
  selector: 'svg[labBattery]',
  imports: [LabCellCase],
  host: { overflow: 'visible' },
  template: `
    <svg:g labCellCase [device]="device()" [title]="'Гальванічний|елемент'" [line1]="emf()">
      <svg:rect x="26" y="50" width="42" height="54" rx="5" fill="#9ca3af" />
      <svg:rect x="26" y="50" width="42" height="54" rx="5" fill="url(#lab-metal)" opacity="0.6" />
      <svg:rect x="30" y="56" width="34" height="44" rx="3" fill="#3f3a33" />
      <svg:rect x="44" y="46" width="6" height="50" rx="2" fill="#1c1917" />
      <svg:circle cx="47" cy="46" r="4" fill="url(#lab-brass)" />
    </svg:g>
  `,
})
export class BatteryView {
  readonly device = input.required<DeviceSnapshot>();
  protected readonly emf = computed(() => {
    const emf = this.device().params['emf'];
    return emf === undefined ? 'ЕРС = ?' : `≈ ${formatValue(emf, 'V', 1)}`;
  });
}

export const batteryView: InstrumentView = {
  type: 'battery',
  component: BatteryView,
  size: { w: CELL_W, h: CELL_H },
  terminals: cellTerminals,
};
