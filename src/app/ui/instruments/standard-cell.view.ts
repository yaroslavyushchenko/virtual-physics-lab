import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { formatValue } from '../format';
import { LabPlate } from './shared/plate';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

/** Weston cell: wooden case, H-shaped glass vessel with mercury behind a window. */
@Component({
  selector: 'svg[labStandardCell]',
  imports: [LabTerminal, LabPlate],
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="22" width="150" height="98" rx="6" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="22" width="150" height="98" rx="6" fill="url(#lab-wood)" />
    <svg:rect x="0" y="22" width="150" height="98" rx="6" fill="url(#lab-grain)" />

    <svg:rect x="12" y="40" width="70" height="70" rx="4" fill="#1f1a14" />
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
    <svg:rect x="12" y="40" width="70" height="70" rx="4" fill="url(#lab-glass)" />

    <svg:rect x="88" y="44" width="54" height="62" rx="3" fill="#f3ead2" stroke="#b9a678" stroke-width="0.8" />
    <svg:text x="115" y="60" text-anchor="middle" font-size="9" fill="#3b2f15" font-family="Georgia, serif">НЕ</svg:text>
    <svg:text x="115" y="78" text-anchor="middle" font-size="10" font-weight="700" fill="#3b2f15" font-family="Georgia, serif">
      {{ emf() }}
    </svg:text>
    <svg:text x="115" y="96" text-anchor="middle" font-size="8" fill="#6b5b33" font-family="Georgia, serif">
      I ≤ {{ safe() }}
    </svg:text>

    <svg:g labPlate [x]="53" [y]="-6" [width]="44" [text]="device().label" />
    <svg:g labTerminal [x]="35" [y]="20" sign="+" [labelDx]="-20" [labelDy]="-6" />
    <svg:g labTerminal [x]="115" [y]="20" sign="-" [labelDx]="20" [labelDy]="-6" />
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
  size: { w: 150, h: 120 },
  terminals: () => ({ '+': { x: 35, y: 20, dir: 'up' }, '-': { x: 115, y: 20, dir: 'up' } }),
};
