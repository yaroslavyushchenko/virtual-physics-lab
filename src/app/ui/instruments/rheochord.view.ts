import { Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { fromSI, toSI, type DeviceSnapshot } from '../../engine';
import { LabSession } from '../bench/lab-session';
import { formatValue } from '../format';
import { LabPlate } from './shared/plate';
import { toLocal } from './shared/svg-pointer';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

const W = 900;
const H = 140;
const X0 = 60;
const X1 = 840;
const WIRE_Y = 62;

const sliderX = (d: DeviceSnapshot): number => {
  const L = d.params['L'] ?? 0.3;
  return X0 + ((d.controls['position'] ?? 0) / L) * (X1 - X0);
};

/** Drag the carriage, use « ‹ › » for coarse/fine steps, or arrow keys (Shift = coarse). */
@Component({
  selector: 'svg[labRheochord]',
  imports: [LabTerminal, LabPlate],
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="28" [attr.width]="W" height="112" rx="8" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="28" [attr.width]="W" height="112" rx="8" fill="url(#lab-wood)" />
    <svg:rect x="0" y="28" [attr.width]="W" height="112" rx="8" fill="url(#lab-grain)" />

    <svg:rect x="8" y="36" width="46" height="46" rx="5" fill="url(#lab-bakelite)" />
    <svg:rect [attr.x]="W - 54" y="36" width="46" height="46" rx="5" fill="url(#lab-bakelite)" />
    <svg:text x="31" y="78" text-anchor="middle" font-size="11" fill="#d6d3d1" font-family="Georgia, serif">A</svg:text>
    <svg:text [attr.x]="W - 31" y="78" text-anchor="middle" font-size="11" fill="#d6d3d1" font-family="Georgia, serif">B</svg:text>

    <svg:rect [attr.x]="X0 - 8" y="82" [attr.width]="X1 - X0 + 16" height="30" rx="2" fill="#f4ecd6" stroke="#b9a678" stroke-width="0.8" />
    @for (t of ticks(); track t.x) {
      <svg:line [attr.x1]="t.x" y1="82" [attr.x2]="t.x" [attr.y2]="82 + t.h" stroke="#292524" [attr.stroke-width]="t.h > 8 ? 1 : 0.6" />
      @if (t.label !== null) {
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
      <svg:path d="M -6 70 L 6 70 L 0 84 Z" fill="#b91c1c" />
      <svg:line x1="0" y1="84" x2="0" y2="94" stroke="#b91c1c" stroke-width="1" />
    </svg:g>
    <svg:g labTerminal [x]="x()" [y]="20" sign="C" [labelDx]="18" [labelDy]="4" />

    @for (b of buttons; track b.label) {
      <svg:g class="cursor-pointer" role="button" [attr.aria-label]="b.aria" (click)="nudge(b.dir, b.size)">
        <svg:rect [attr.x]="b.x" y="116" width="26" height="19" rx="4" fill="url(#lab-bakelite)" stroke="#000" stroke-opacity="0.3" />
        <svg:text [attr.x]="b.x + 13" y="130" text-anchor="middle" font-size="12" font-weight="700" fill="#e7e5e4">{{ b.label }}</svg:text>
      </svg:g>
    }
    <svg:rect x="380" y="115" width="140" height="21" rx="4" fill="#1c1917" />
    <svg:text x="450" y="130" text-anchor="middle" font-size="12" fill="#fde68a" font-family="ui-monospace, monospace">
      l = {{ reading() }}
    </svg:text>

    <svg:g labPlate [x]="120" [y]="-2" [width]="86" [text]="device().label" />
    <svg:g labTerminal [x]="31" [y]="52" />
    <svg:g labTerminal [x]="W - 31" [y]="52" />
  `,
})
export class RheochordView {
  readonly device = input.required<DeviceSnapshot>();
  private readonly session = inject(LabSession);
  private readonly host: SVGSVGElement = inject(ElementRef).nativeElement;

  protected readonly W = W;
  protected readonly X0 = X0;
  protected readonly X1 = X1;
  protected readonly WIRE_Y = WIRE_Y;
  protected readonly dragging = signal(false);

  protected readonly x = computed(() => sliderX(this.device()));
  protected readonly reading = computed(() => formatValue(this.device().controls['position'] ?? 0, 'cm', 2));

  protected readonly buttons = [
    { label: '«', x: 70, dir: -1, size: 'coarse', aria: 'Ліворуч грубо' },
    { label: '‹', x: 100, dir: -1, size: 'fine', aria: 'Ліворуч точно' },
    { label: '›', x: 774, dir: 1, size: 'fine', aria: 'Праворуч точно' },
    { label: '»', x: 804, dir: 1, size: 'coarse', aria: 'Праворуч грубо' },
  ] as const;

  private readonly lengthCm = computed(() => fromSI(this.device().params['L'] ?? 0.3, 'cm'));

  protected readonly ticks = computed(() => {
    const Lcm = this.lengthCm();
    return Array.from({ length: Math.round(Lcm * 2) + 1 }, (_, i) => {
      const cm = i / 2;
      return {
        x: X0 + (cm / Lcm) * (X1 - X0),
        h: cm % 5 === 0 ? 14 : cm % 1 === 0 ? 9 : 5,
        label: cm % 5 === 0 ? String(cm) : null,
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
    const fine = this.session.continuousSpec(d.id, 'position').steps?.fine ?? 0.01;
    const cm = Math.round((((toLocal(this.host, e).x - X0) / (X1 - X0)) * Lcm) / fine) * fine;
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
