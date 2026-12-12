import { Component, computed, input } from '@angular/core';
import { needleLimit } from '../../devices/electric/galvanometer';
import type { DeviceSnapshot } from '../../engine';
import { LabPlate } from './shared/plate';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

const W = 240;
const H = 210;
const CX = 120;
const CY = 138;
const R = 92;
const SPAN = 45;
/** Terminals symmetric about the scale centre. */
const TX = 70;
const TY = 190;

/** 1, 2 or 5 times a power of ten, nearest to x from above. */
function niceStep(x: number): number {
  const p = 10 ** Math.floor(Math.log10(x));
  return ([1, 2, 5, 10].find((m) => m * p >= x * 0.999) ?? 10) * p;
}

/** Point at radius r and angle a (degrees from vertical, clockwise positive). */
const polar = (r: number, a: number) => {
  const rad = (a * Math.PI) / 180;
  return { x: CX + r * Math.sin(rad), y: CY - r * Math.cos(rad) };
};

@Component({
  selector: 'svg[labGalvanometer]',
  imports: [LabTerminal, LabPlate],
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="0" [attr.width]="W" [attr.height]="H" rx="18" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="0" [attr.width]="W" [attr.height]="H" rx="18" fill="url(#lab-bakelite)" />
    <svg:rect x="3" y="3" [attr.width]="W - 6" [attr.height]="H - 6" rx="15" fill="none" stroke="#fff" stroke-opacity="0.08" />

    <svg:rect x="16" y="16" width="208" height="140" rx="10" fill="#14110c" />
    <svg:rect x="20" y="20" width="200" height="132" rx="8" fill="url(#lab-dial)" />
    <svg:path [attr.d]="mirrorArc" fill="none" stroke="url(#lab-mirror)" stroke-width="5" />

    @for (t of ticks(); track t.v) {
      <svg:line
        [attr.x1]="t.x1"
        [attr.y1]="t.y1"
        [attr.x2]="t.x2"
        [attr.y2]="t.y2"
        stroke="#1c1917"
        [attr.stroke-width]="t.major ? 1.4 : 0.7"
      />
      @if (t.label !== null) {
        <svg:text [attr.x]="t.lx" [attr.y]="t.ly" text-anchor="middle" font-size="11" fill="#1c1917" font-family="Georgia, serif">
          {{ t.label }}
        </svg:text>
      }
    }
    <svg:text [attr.x]="CX" y="96" text-anchor="middle" font-size="10" fill="#57534e" font-family="Georgia, serif">
      {{ divisionLabel() }}
    </svg:text>
    <svg:text x="34" y="144" font-size="18" fill="#292524" font-family="Georgia, serif" font-style="italic">G</svg:text>

    <svg:g [attr.transform]="'rotate(' + angle() + ' ' + CX + ' ' + CY + ')'">
      <svg:line [attr.x1]="CX + 1.5" [attr.y1]="CY + 15.5" [attr.x2]="CX + 1.5" [attr.y2]="CY - R + 3.5" stroke="#000" stroke-opacity="0.18" stroke-width="2.4" />
      <svg:line [attr.x1]="CX" [attr.y1]="CY + 14" [attr.x2]="CX" [attr.y2]="CY - 40" stroke="#1c1917" stroke-width="2.2" />
      <svg:line [attr.x1]="CX" [attr.y1]="CY - 40" [attr.x2]="CX" [attr.y2]="CY - R + 2" stroke="#b91c1c" stroke-width="1.1" />
    </svg:g>
    <svg:circle [attr.cx]="CX" [attr.cy]="CY" r="8" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.8" />
    <svg:path d="M24 24 h192 a6 6 0 0 1 4 4 v30 C150 48 80 70 24 96 Z" fill="url(#lab-glass)" pointer-events="none" />

    <svg:circle [attr.cx]="CX - 34" [attr.cy]="TY" r="6" [attr.fill]="over() ? '#ef4444' : '#3f1d1d'" [attr.filter]="over() ? 'url(#lab-glow)' : null" />
    <svg:text [attr.x]="CX - 24" [attr.y]="TY + 3" font-size="9" fill="#a8a29e">зашкалювання</svg:text>

    <svg:g labPlate [x]="0" [y]="-11" [width]="W" [text]="device().label" [device]="device()" />
    <svg:g labTerminal [x]="CX - TX" [y]="TY" sign="+" [labelDx]="-18" [labelDy]="5" />
    <svg:g labTerminal [x]="CX + TX" [y]="TY" sign="-" [labelDx]="18" [labelDy]="5" />
  `,
})
export class GalvanometerView {
  readonly device = input.required<DeviceSnapshot>();
  protected readonly W = W;
  protected readonly H = H;
  protected readonly CX = CX;
  protected readonly CY = CY;
  protected readonly R = R;
  protected readonly TX = TX;
  protected readonly TY = TY;

  private readonly fullScale = computed(() => this.device().params['fullScale'] ?? 30);

  protected readonly angle = computed(() => {
    const fs = this.fullScale();
    const limit = needleLimit(fs);
    const theta = Math.max(-limit, Math.min(limit, this.device().state['theta'] ?? 0));
    return (theta / fs) * SPAN;
  });

  protected readonly over = computed(() => (this.device().readings['overScale'] ?? 0) > 0);

  protected readonly divisionLabel = computed(() => {
    const amperesPerDivision = 1 / (this.device().params['sensitivity'] ?? 1e5);
    const ua = Math.round(amperesPerDivision * 1e6 * 100) / 100;
    return `1 под. = ${ua.toLocaleString('uk-UA')} мкА`;
  });

  protected readonly mirrorArc = (() => {
    const a = polar(R - 16, -SPAN - 3);
    const b = polar(R - 16, SPAN + 3);
    return `M ${a.x} ${a.y} A ${R - 16} ${R - 16} 0 0 1 ${b.x} ${b.y}`;
  })();

  /** Scale from −fullScale to +fullScale: about three labelled divisions per side, ten small ones between labels. */
  protected readonly ticks = computed(() => {
    const fs = this.fullScale();
    const major = niceStep(fs / 3);
    const minor = major / 10;
    const n = Math.round(fs / minor);
    return Array.from({ length: 2 * n + 1 }, (_, i) => {
      const k = i - n;
      const v = k * minor;
      const a = (v / fs) * SPAN;
      const isMajor = k % 10 === 0;
      const isMid = k % 5 === 0;
      const inner = polar(R - (isMajor ? 14 : isMid ? 10 : 7), a);
      const outer = polar(R, a);
      const lp = polar(R + 10, a);
      return {
        v: k,
        major: isMajor || isMid,
        x1: inner.x,
        y1: inner.y,
        x2: outer.x,
        y2: outer.y,
        label: isMajor ? Math.abs(v).toLocaleString('uk-UA') : null,
        lx: lp.x,
        ly: lp.y + 4,
      };
    });
  });
}

export const galvanometerView: InstrumentView = {
  type: 'galvanometer',
  component: GalvanometerView,
  size: { w: W, h: H },
  terminals: () => ({ '+': { x: CX - TX, y: TY, dir: 'down' }, '-': { x: CX + TX, y: TY, dir: 'down' } }),
};
