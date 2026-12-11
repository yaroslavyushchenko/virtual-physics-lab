import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { formatValue } from '../format';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

@Component({
  selector: 'svg[labResistor]',
  imports: [LabTerminal],
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="20" width="140" height="44" rx="6" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="20" width="140" height="44" rx="6" fill="url(#lab-bakelite)" />
    <svg:line x1="20" y1="42" x2="120" y2="42" stroke="#a8a29e" stroke-width="2" />
    <svg:rect x="44" y="33" width="52" height="18" rx="8" fill="#d6c3a1" stroke="#7c6a48" />
    <svg:rect x="54" y="33" width="4" height="18" fill="#7c2d12" />
    <svg:rect x="64" y="33" width="4" height="18" fill="#111" />
    <svg:rect x="74" y="33" width="4" height="18" fill="#b45309" />
    <svg:text x="70" y="78" text-anchor="middle" font-size="11" fill="#e7e5e4">{{ device().label }} · {{ value() }}</svg:text>
    <svg:g labTerminal [x]="14" [y]="42" />
    <svg:g labTerminal [x]="126" [y]="42" />
  `,
})
export class ResistorView {
  readonly device = input.required<DeviceSnapshot>();
  protected readonly value = computed(() => formatValue(this.device().params['R'] ?? 0, 'Ohm'));
}

export const resistorView: InstrumentView = {
  type: 'resistor',
  component: ResistorView,
  size: { w: 140, h: 84 },
  terminals: () => ({ a: { x: 14, y: 42, dir: 'left' }, b: { x: 126, y: 42, dir: 'right' } }),
};
