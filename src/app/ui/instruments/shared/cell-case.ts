import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../../engine';
import { LabPlate } from './plate';
import { LabTerminal } from './terminal';

export const CELL_W = 150;
export const CELL_H = 124;
/** Posts sit symmetrically on the lid, signs outside them, the name plate centred on the top edge between them. */
const TX1 = 25;
const TX2 = CELL_W - TX1;
const TY = 17;
const LID_H = 34;
/** Window and paper label share one band under the lid. */
const BAND_Y = 44;
const BAND_H = 70;
const WINDOW_W = 64;
const LABEL_X = 12 + WINDOW_W + 6;
const LABEL_W = CELL_W - 12 - LABEL_X;

/**
 * Common wooden case of every galvanic cell on the bench: a bakelite lid with two posts, a window on the left
 * (projected content, drawn for a 70 × 70 window at (12, 40)) and a paper label on the right. Cells differ only by what
 * is behind the window and by the label, so a student sees at once that E, Eₓ and Eₙ are the same kind of device.
 * Lines of `title` are separated by "|".
 */
@Component({
  selector: 'g[labCellCase]',
  imports: [LabPlate, LabTerminal],
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="0" [attr.width]="W" [attr.height]="H" rx="6" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="0" [attr.width]="W" [attr.height]="H" rx="6" fill="url(#lab-wood)" />
    <svg:rect x="0" y="0" [attr.width]="W" [attr.height]="H" rx="6" fill="url(#lab-grain)" />
    <svg:path [attr.d]="lidPath" fill="url(#lab-bakelite)" />

    <svg:rect x="12" [attr.y]="BAND_Y" [attr.width]="WINDOW_W" [attr.height]="BAND_H" rx="4" fill="#1f1a14" />
    <svg:g [attr.transform]="'translate(' + (WINDOW_W - 70) / 2 + ' ' + (BAND_Y - 40) + ')'"><ng-content /></svg:g>
    <svg:rect x="12" [attr.y]="BAND_Y" [attr.width]="WINDOW_W" [attr.height]="BAND_H" rx="4" fill="url(#lab-glass)" pointer-events="none" />

    <svg:rect [attr.x]="LABEL_X" [attr.y]="BAND_Y" [attr.width]="LABEL_W" [attr.height]="BAND_H" rx="3" fill="#f3ead2" stroke="#b9a678" stroke-width="0.8" />
    @for (l of lines(); track $index) {
      <svg:text
        [attr.x]="LABEL_X + LABEL_W / 2"
        [attr.y]="l.y"
        text-anchor="middle"
        [attr.font-size]="l.size"
        [attr.font-weight]="l.bold ? 700 : null"
        [attr.fill]="l.muted ? '#6b5b33' : '#3b2f15'"
        font-family="Georgia, serif"
      >
        {{ l.text }}
      </svg:text>
    }

    <svg:g labPlate [x]="0" [y]="-11" [width]="W" [text]="device().label" [device]="device()" />
    <svg:g labTerminal [x]="TX1" [y]="TY" sign="+" [labelDx]="-15" [labelDy]="5" />
    <svg:g labTerminal [x]="TX2" [y]="TY" sign="-" [labelDx]="15" [labelDy]="5" />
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
  protected readonly TY = TY;
  protected readonly BAND_Y = BAND_Y;
  protected readonly BAND_H = BAND_H;
  protected readonly WINDOW_W = WINDOW_W;
  protected readonly LABEL_X = LABEL_X;
  protected readonly LABEL_W = LABEL_W;
  protected readonly lidPath = `M0 6 a6 6 0 0 1 6 -6 h${CELL_W - 12} a6 6 0 0 1 6 6 v${LID_H - 6} h${-CELL_W} Z`;

  /** Label lines, centred vertically in the paper label. */
  protected readonly lines = computed(() => {
    const lines = [
      ...this.title()
        .split('|')
        .map((text) => ({ text, size: 8.5, step: 11, bold: false, muted: false })),
      ...(this.line1() ? [{ text: this.line1(), size: 11, step: 16, bold: true, muted: false }] : []),
      ...(this.line2() ? [{ text: this.line2(), size: 8, step: 12, bold: false, muted: true }] : []),
    ];
    const total = lines.reduce((s, l) => s + l.step, 0);
    let y = BAND_Y + (BAND_H - total) / 2;
    return lines.map((l) => {
      y += l.step;
      return { ...l, y: y - l.step * 0.3 };
    });
  });
}

export const cellTerminals = () =>
  ({ '+': { x: TX1, y: TY, dir: 'up' }, '-': { x: TX2, y: TY, dir: 'up' } }) as const;
