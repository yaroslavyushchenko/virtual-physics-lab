import { Component, input } from '@angular/core';
import type { DeviceSnapshot } from '../../../engine';
import { LabPlate } from './plate';
import { LabTerminal } from './terminal';

export const CELL_W = 150;
export const CELL_H = 120;
/** Posts sit near the corners so the name plate fits between them. */
const TX1 = 20;
const TX2 = 130;

/**
 * Common wooden case of every galvanic cell on the bench: lid strip with two posts, a window on the left
 * (projected content) and a paper label on the right. Cells differ only by what is behind the window
 * and by the label, so a student sees at once that E, Eₓ and Eₙ are the same kind of device.
 */
@Component({
  selector: 'g[labCellCase]',
  imports: [LabPlate, LabTerminal],
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="22" [attr.width]="W" [attr.height]="H - 22" rx="6" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="22" [attr.width]="W" [attr.height]="H - 22" rx="6" fill="url(#lab-wood)" />
    <svg:rect x="0" y="22" [attr.width]="W" [attr.height]="H - 22" rx="6" fill="url(#lab-grain)" />
    <svg:rect x="0" y="14" [attr.width]="W" height="16" rx="5" fill="url(#lab-bakelite)" />

    <svg:rect x="12" y="40" width="70" height="70" rx="4" fill="#1f1a14" />
    <ng-content />
    <svg:rect x="12" y="40" width="70" height="70" rx="4" fill="url(#lab-glass)" pointer-events="none" />

    <svg:rect x="88" y="46" width="54" height="58" rx="3" fill="#f3ead2" stroke="#b9a678" stroke-width="0.8" />
    <svg:text x="115" y="64" text-anchor="middle" font-size="9" fill="#3b2f15" font-family="Georgia, serif">{{ title() }}</svg:text>
    <svg:text x="115" y="81" text-anchor="middle" font-size="11" font-weight="700" fill="#3b2f15" font-family="Georgia, serif">
      {{ line1() }}
    </svg:text>
    @if (line2()) {
      <svg:text x="115" y="96" text-anchor="middle" font-size="8" fill="#6b5b33" font-family="Georgia, serif">{{ line2() }}</svg:text>
    }

    <svg:g labPlate [x]="53" [y]="-6" [width]="44" [text]="device().label" [device]="device()" />
    <svg:g labTerminal [x]="TX1" [y]="20" sign="+" [labelDx]="-17" [labelDy]="-6" />
    <svg:g labTerminal [x]="TX2" [y]="20" sign="-" [labelDx]="17" [labelDy]="-6" />
  `,
})
export class LabCellCase {
  readonly device = input.required<DeviceSnapshot>();
  readonly title = input.required<string>();
  readonly line1 = input('');
  readonly line2 = input('');
  protected readonly W = CELL_W;
  protected readonly H = CELL_H;
  protected readonly TX1 = TX1;
  protected readonly TX2 = TX2;
}

export const cellTerminals = () =>
  ({ '+': { x: TX1, y: 20, dir: 'up' }, '-': { x: TX2, y: 20, dir: 'up' } }) as const;
