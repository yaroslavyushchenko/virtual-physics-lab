import { Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { fromSI, toSI, type DeviceSnapshot } from '../../engine';
import { LabSession } from '../bench/lab-session';
import { formatValue } from '../format';
import { LabPlate } from './shared/plate';
import { toLocal } from './shared/svg-pointer';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

const W = 900;
const H = 176;
/** Magnifier under the carriage: shows ±LOUPE_HALF cm of the scale at LOUPE_PX_PER_CM. */
const LOUPE_W = 300;
const LOUPE_H = 46;
const LOUPE_X = (W - LOUPE_W) / 2;
const LOUPE_Y = 122;
const LOUPE_PX_PER_CM = 120;
const X0 = 60;
const X1 = 840;
const WIRE_Y = 62;

/** 1, 2 or 5 times a power of ten, nearest to x from above. */
function niceStep(x: number): number {
  const p = 10 ** Math.floor(Math.log10(x));
  return ([1, 2, 5, 10].find((m) => m * p >= x * 0.999) ?? 10) * p;
}

const sliderX = (d: DeviceSnapshot): number => {
  const L = d.params['L'] ?? 0.3;
  return X0 + ((d.controls['position'] ?? 0) / L) * (X1 - X0);
};

/**
 * Drag the carriage, use « ‹ › » for coarse/fine steps, or arrow keys (Shift = coarse).
 * There is no digital readout: the student reads the millimetre scale, helped by a magnifier.
 */
@Component({
  selector: 'svg[labRheochord]',
  imports: [LabTerminal, LabPlate],
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="28" [attr.width]="W" [attr.height]="H - 28" rx="8" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="28" [attr.width]="W" [attr.height]="H - 28" rx="8" fill="url(#lab-wood)" />
    <svg:rect x="0" y="28" [attr.width]="W" [attr.height]="H - 28" rx="8" fill="url(#lab-grain)" />

    <svg:rect x="8" y="36" width="46" height="46" rx="5" fill="url(#lab-bakelite)" />
    <svg:rect [attr.x]="W - 54" y="36" width="46" height="46" rx="5" fill="url(#lab-bakelite)" />
    <svg:text x="31" y="78" text-anchor="middle" font-size="11" fill="#d6d3d1" font-family="Georgia, serif">A</svg:text>
    <svg:text [attr.x]="W - 31" y="78" text-anchor="middle" font-size="11" fill="#d6d3d1" font-family="Georgia, serif">B</svg:text>

    <!-- The plate straddles the top edge; the carriage is drawn later, so it passes over it. -->
    <svg:g labPlate [x]="X0 + 20" [y]="17" align="start" [text]="device().label" [device]="device()" />

    <svg:rect [attr.x]="X0 - 8" y="82" [attr.width]="X1 - X0 + 16" height="30" rx="2" fill="#f4ecd6" stroke="#b9a678" stroke-width="0.8" />
    @for (t of ticks(); track t.x) {
      <svg:line [attr.x1]="t.x" y1="82" [attr.x2]="t.x" [attr.y2]="82 + t.h" stroke="#292524" [attr.stroke-width]="t.w" />
      @if (t.label) {
        <svg:text [attr.x]="t.x" y="108" text-anchor="middle" font-size="9" fill="#292524" font-family="Georgia, serif">
          {{ t.label }}
        </svg:text>
      }
    }

    <svg:line [attr.x1]="X0 - 6" [attr.y1]="WIRE_Y" [attr.x2]="X1 + 6" [attr.y2]="WIRE_Y" stroke="#7c5a2a" stroke-width="2.6" />
    <svg:line [attr.x1]="X0 - 6" [attr.y1]="WIRE_Y - 0.8" [attr.x2]="X1 + 6" [attr.y2]="WIRE_Y - 0.8" stroke="#e8c48a" stroke-width="0.8" />

    <svg:g
      [attr.transform]="'translate(' + x() + ' 0)'"
      class="cursor-ew-resize outline-none"
      role="slider"
      tabindex="0"
      aria-label="Повзунок реохорда"
      [attr.aria-valuetext]="reading()"
      (pointerdown)="startDrag($event)"
      (pointermove)="drag($event)"
      (pointerup)="endDrag($event)"
      (pointercancel)="endDrag($event)"
      (keydown)="onKey($event)"
    >
      <svg:rect x="-24" y="30" width="48" height="56" fill="transparent" />
      <svg:rect
        x="-19"
        y="34"
        width="38"
        height="36"
        rx="4"
        fill="url(#lab-metal)"
        stroke="#44403c"
        stroke-width="0.8"
      />
      <svg:rect x="-12" y="40" width="24" height="8" rx="2" fill="#1c1917" opacity="0.65" />
      <svg:path d="M -6 70 L 6 70 L 0 82 Z" fill="#b91c1c" />
      <svg:line x1="0" y1="82" x2="0" y2="98" stroke="#b91c1c" stroke-width="0.6" />
    </svg:g>
    <svg:g labTerminal [x]="x()" [y]="20" sign="C" [labelDx]="18" [labelDy]="4" />

    @for (b of buttons; track b.label) {
      <svg:g class="cursor-pointer" role="button" [attr.aria-label]="b.aria" (click)="nudge(b.dir, b.size)">
        <svg:rect [attr.x]="b.x" y="130" width="30" height="24" rx="4" fill="url(#lab-bakelite)" stroke="#000" stroke-opacity="0.3" />
        <svg:text [attr.x]="b.x + 15" y="147" text-anchor="middle" font-size="13" font-weight="700" fill="#e7e5e4">{{ b.label }}</svg:text>
      </svg:g>
    }

    <svg:clipPath [attr.id]="clipId">
      <svg:rect [attr.x]="LOUPE_X" [attr.y]="LOUPE_Y" [attr.width]="LOUPE_W" [attr.height]="LOUPE_H" rx="6" />
    </svg:clipPath>
    <svg:rect [attr.x]="LOUPE_X - 3" [attr.y]="LOUPE_Y - 3" [attr.width]="LOUPE_W + 6" [attr.height]="LOUPE_H + 6" rx="8" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.8" />
    <svg:g [attr.clip-path]="'url(#' + clipId + ')'">
      <svg:rect [attr.x]="LOUPE_X" [attr.y]="LOUPE_Y" [attr.width]="LOUPE_W" [attr.height]="LOUPE_H" fill="#f4ecd6" />
      @for (t of loupeTicks(); track t.mm) {
        <svg:line [attr.x1]="t.x" [attr.y1]="LOUPE_Y" [attr.x2]="t.x" [attr.y2]="LOUPE_Y + t.h" stroke="#292524" [attr.stroke-width]="t.w" />
        @if (t.label !== null) {
          <svg:text [attr.x]="t.x" [attr.y]="LOUPE_Y + LOUPE_H - 5" text-anchor="middle" font-size="12" fill="#292524" font-family="Georgia, serif">
            {{ t.label }}
          </svg:text>
        }
      }
      <svg:line [attr.x1]="W / 2" [attr.y1]="LOUPE_Y" [attr.x2]="W / 2" [attr.y2]="LOUPE_Y + LOUPE_H" stroke="#b91c1c" stroke-width="1.2" />
      <svg:rect [attr.x]="LOUPE_X" [attr.y]="LOUPE_Y" [attr.width]="LOUPE_W" [attr.height]="LOUPE_H" fill="url(#lab-glass)" pointer-events="none" />
    </svg:g>


    <svg:g labTerminal [x]="31" [y]="52" />
    <svg:g labTerminal [x]="W - 31" [y]="52" />
  `,
})
export class RheochordView {
  readonly device = input.required<DeviceSnapshot>();
  private readonly session = inject(LabSession);
  private readonly host: SVGSVGElement = inject(ElementRef).nativeElement;

  protected readonly W = W;
  protected readonly H = H;
  protected readonly X0 = X0;
  protected readonly X1 = X1;
  protected readonly WIRE_Y = WIRE_Y;
  protected readonly LOUPE_X = LOUPE_X;
  protected readonly LOUPE_Y = LOUPE_Y;
  protected readonly LOUPE_W = LOUPE_W;
  protected readonly LOUPE_H = LOUPE_H;
  protected readonly clipId = `lab-loupe-${Math.random().toString(36).slice(2, 8)}`;
  protected readonly dragging = signal(false);

  protected readonly x = computed(() => sliderX(this.device()));
  /** Screen reader text: as coarse as an eye without the magnifier (whole millimetres). */
  protected readonly reading = computed(() => `≈ ${formatValue(this.device().controls['position'] ?? 0, 'cm', 1)}`);

  protected readonly buttons = [
    { label: '«', x: 60, dir: -1, size: 'coarse', aria: 'Ліворуч грубо' },
    { label: '‹', x: 96, dir: -1, size: 'fine', aria: 'Ліворуч точно' },
    { label: '›', x: 774, dir: 1, size: 'fine', aria: 'Праворуч точно' },
    { label: '»', x: 810, dir: 1, size: 'coarse', aria: 'Праворуч грубо' },
  ] as const;

  protected readonly loupeTicks = computed(() => {
    const Lcm = this.lengthCm();
    const pos = fromSI(this.device().controls['position'] ?? 0, 'cm');
    const half = LOUPE_W / 2 / LOUPE_PX_PER_CM;
    const from = Math.max(0, Math.ceil((pos - half) * 10));
    const to = Math.min(Math.round(Lcm * 10), Math.floor((pos + half) * 10));
    const ticks = [];
    for (let mm = from; mm <= to; mm++) {
      const cm = mm % 10 === 0;
      const five = mm % 5 === 0;
      ticks.push({
        mm,
        x: W / 2 + (mm / 10 - pos) * LOUPE_PX_PER_CM,
        h: cm ? 22 : five ? 15 : 9,
        w: cm ? 1.4 : 0.8,
        label: cm ? String(mm / 10) : null,
      });
    }
    return ticks;
  });

  private readonly lengthCm = computed(() => fromSI(this.device().params['L'] ?? 0.3, 'cm'));

  /**
   * Scale ticks for any wire length: the smallest step of 1, 2 or 5 × 10ⁿ mm that stays at least 2.5 px apart,
   * with longer ticks every 5 and 10 steps and about six numbers along the scale.
   */
  protected readonly ticks = computed(() => {
    const Lcm = this.lengthCm();
    const mmPerPx = (Lcm * 10) / (X1 - X0);
    const step = niceStep(2.5 * mmPerPx);
    const labelEvery = niceStep(Lcm / 6) * 10;
    const n = Math.floor((Lcm * 10) / step + 1e-9);
    return Array.from({ length: n + 1 }, (_, i) => {
      const mm = i * step;
      const isLabel = Math.abs(mm / labelEvery - Math.round(mm / labelEvery)) < 1e-9;
      return {
        x: X0 + (mm / 10 / Lcm) * (X1 - X0),
        h: isLabel ? 16 : i % 10 === 0 ? 11 : i % 5 === 0 ? 7 : 4,
        w: isLabel || i % 10 === 0 ? 1 : 0.4,
        label: isLabel ? (mm / 10).toLocaleString('uk-UA') : null,
      };
    });
  });

  protected nudge(dir: 1 | -1, size: 'coarse' | 'fine'): void {
    this.session.nudge(this.device().id, 'position', dir, size);
  }

  protected startDrag(e: PointerEvent): void {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    this.dragging.set(true);
    this.drag(e);
  }

  protected drag(e: PointerEvent): void {
    if (!this.dragging()) return;
    const d = this.device();
    const Lcm = fromSI(d.params['L'] ?? 0.3, 'cm');
    const cm = ((toLocal(this.host, e).x - X0) / (X1 - X0)) * Lcm;
    this.session.setControl(d.id, 'position', toSI(cm, 'cm'));
  }

  protected endDrag(e: PointerEvent): void {
    (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    this.dragging.set(false);
  }

  protected onKey(e: KeyboardEvent): void {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    this.nudge(dir, e.shiftKey ? 'coarse' : 'fine');
  }
}

export const rheochordView: InstrumentView = {
  type: 'rheochord',
  component: RheochordView,
  size: { w: W, h: H },
  terminals: (d) => ({ A: { x: 31, y: 52, dir: 'up' }, B: { x: W - 31, y: 52, dir: 'up' }, slider: { x: sliderX(d), y: 20, dir: 'up' } }),
};
