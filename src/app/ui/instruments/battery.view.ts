import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { formatValue } from '../format';
import { LabPlate } from './shared/plate';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

@Component({
  selector: 'svg[labBattery]',
  imports: [LabTerminal, LabPlate],
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(4 6)" x="4" y="26" width="142" height="74" rx="8" fill="#000" opacity="0.22" />
    <svg:rect x="4" y="26" width="142" height="74" rx="8" fill="url(#lab-cell-body)" />
    <svg:rect x="0" y="18" width="150" height="18" rx="5" fill="url(#lab-bakelite)" />
    <svg:rect x="18" y="46" width="114" height="40" rx="4" fill="#f3ead2" stroke="#b9a678" stroke-width="0.8" />
    <svg:text x="75" y="63" text-anchor="middle" font-size="12" fill="#3b2f15" font-family="Georgia, serif">Елемент</svg:text>
    <svg:text x="75" y="79" text-anchor="middle" font-size="11" fill="#57492a" font-family="Georgia, serif">
      {{ caption() }}
    </svg:text>
    <svg:g labPlate [x]="53" [y]="-6" [width]="44" [text]="device().label" />
    <svg:g labTerminal [x]="35" [y]="20" sign="+" [labelDx]="-20" [labelDy]="-6" />
    <svg:g labTerminal [x]="115" [y]="20" sign="-" [labelDx]="20" [labelDy]="-6" />
  `,
})
export class BatteryView {
  readonly device = input.required<DeviceSnapshot>();
  protected readonly caption = computed(() => {
    const emf = this.device().params['emf'];
    return emf === undefined ? 'ЕРС = ?' : `ЕРС ≈ ${formatValue(emf, 'V', 1)}`;
  });
}

export const batteryView: InstrumentView = {
  type: 'battery',
  component: BatteryView,
  size: { w: 150, h: 100 },
  terminals: () => ({ '+': { x: 35, y: 20, dir: 'up' }, '-': { x: 115, y: 20, dir: 'up' } }),
};
