import { Component, input } from '@angular/core';
import type { DeviceSnapshot } from '../../../engine';
import { LabPlate } from './plate';
import { LabTerminal } from './terminal';

/** Body of a digital meter shared by the voltmeter and ammeter views. */
@Component({
  selector: 'g[labDigitalMeter]',
  imports: [LabTerminal, LabPlate],
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="0" width="150" height="120" rx="12" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="0" width="150" height="120" rx="12" fill="#facc15" />
    <svg:rect x="6" y="6" width="138" height="108" rx="9" fill="url(#lab-bakelite)" />
    <svg:rect x="16" y="16" width="118" height="40" rx="4" fill="#a3b18a" stroke="#1c1917" />
    <svg:text x="126" y="45" text-anchor="end" font-size="20" fill="#1c1917" font-family="ui-monospace, monospace">
      {{ display() }}
    </svg:text>
    <svg:g labPlate [x]="53" [y]="62" [width]="44" [text]="label()" [device]="device()" />
    <svg:g labTerminal [x]="45" [y]="102" sign="+" [labelDx]="-20" [labelDy]="5" />
    <svg:g labTerminal [x]="105" [y]="102" sign="-" [labelDx]="20" [labelDy]="5" />
  `,
})
export class LabDigitalMeter {
  readonly display = input.required<string>();
  readonly label = input.required<string>();
  readonly device = input<DeviceSnapshot>();
}
