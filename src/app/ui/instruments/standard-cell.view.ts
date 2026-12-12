import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { formatValue } from '../format';
import { CELL_H, CELL_W, cellTerminals, LabCellCase } from './shared/cell-case';
import type { InstrumentView } from './view-registry';

/** Weston cell: H-shaped glass vessel with mercury, seen through the window of the common cell case. */
@Component({
  selector: 'svg[labStandardCell]',
  imports: [LabCellCase],
  host: { overflow: 'visible' },
  template: `
    <svg:g labCellCase [device]="device()" [title]="'Нормальний|елемент|Вестона'" [line1]="emf()" [line2]="'I ≤ ' + safe()">
      <svg:path
        d="M28 50 v44 a6 6 0 0 0 12 0 v-24 h14 v24 a6 6 0 0 0 12 0 v-44"
        fill="none"
        stroke="#e7e5e4"
        stroke-opacity="0.75"
        stroke-width="2"
      />
      <svg:path d="M30 50 v38 h8 v-38 Z M56 50 v38 h8 v-38 Z" fill="#a3c4d6" opacity="0.35" />
      <svg:circle cx="34" cy="94" r="5" fill="url(#lab-mercury)" />
      <svg:circle cx="60" cy="94" r="5" fill="#57534e" />
    </svg:g>
  `,
})
export class StandardCellView {
  readonly device = input.required<DeviceSnapshot>();
  protected readonly emf = computed(() => formatValue(this.device().params['emf'] ?? 0, 'V'));
  protected readonly safe = computed(() => formatValue(this.device().params['safeCurrent'] ?? 0, 'uA'));
}

export const standardCellView: InstrumentView = {
  type: 'standard-cell',
  component: StandardCellView,
  size: { w: CELL_W, h: CELL_H },
  terminals: cellTerminals,
};
