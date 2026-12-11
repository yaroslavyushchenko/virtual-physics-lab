import { Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { RESISTANCE_RANGES } from '../../devices/electric/resistance-box';
import type { DeviceSnapshot, Unit } from '../../engine';
import { LabSession } from '../bench/lab-session';
import { formatValue } from '../format';
import { LabPlate } from './shared/plate';
import { toLocal } from './shared/svg-pointer';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

const W = 420;
const H = 170;
const PILL_X = 22;
const PILL_PITCH = 54;
const TRACK_X0 = 40;
const TRACK_X1 = 380;
const TRACK_Y = 116;
const SCALE_MAX = 10;

/** Range switch (unit with a grey multiplier) plus one 0…10 slider; R = slider × range. */
@Component({
  selector: 'svg[labResistanceBox]',
  imports: [LabTerminal, LabPlate],
  host: { overflow: 'visible' },
  template: `
    <svg:rect x="5" y="24" [attr.width]="W" [attr.height]="H - 14" rx="9" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="18" [attr.width]="W" [attr.height]="H - 18" rx="8" fill="url(#lab-wood)" />
    <svg:rect x="0" y="18" [attr.width]="W" [attr.height]="H - 18" rx="8" fill="url(#lab-grain)" />
    <svg:rect x="10" y="44" [attr.width]="W - 20" [attr.height]="H - 54" rx="6" fill="url(#lab-bakelite)" />

    @for (r of ranges; track r.value; let i = $index) {
      <svg:g
        class="cursor-pointer outline-none"
        role="radio"
        tabindex="0"
        [attr.aria-checked]="range() === r.value"
        [attr.aria-label]="r.factor + ' ' + r.unit"
        (click)="setRange(r.value)"
        (keydown.enter)="setRange(r.value)"
      >
        <svg:rect
          [attr.x]="PILL_X + i * PILL_PITCH"
          y="54"
          width="50"
          height="28"
          rx="5"
          [attr.fill]="range() === r.value ? '#57534e' : '#292524'"
          [attr.stroke]="range() === r.value ? '#fde68a' : '#0c0a09'"
          stroke-width="1"
        />
        <svg:text [attr.x]="PILL_X + i * PILL_PITCH + 25" y="72" text-anchor="middle">
          <svg:tspan font-size="11" font-weight="600" [attr.fill]="range() === r.value ? '#fde68a' : '#e7e5e4'">{{ r.unit }}</svg:tspan>
          <svg:tspan font-size="9" dx="3" fill="#a8a29e">{{ r.factor }}</svg:tspan>
        </svg:text>
      </svg:g>
    }

    <svg:line [attr.x1]="TRACK_X0" [attr.y1]="TRACK_Y" [attr.x2]="TRACK_X1" [attr.y2]="TRACK_Y" stroke="#0c0a09" stroke-width="7" stroke-linecap="round" />
    <svg:line [attr.x1]="TRACK_X0" [attr.y1]="TRACK_Y" [attr.x2]="thumbX()" [attr.y2]="TRACK_Y" stroke="#86efac" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round" />
    @for (t of ticks; track t.v) {
      <svg:line [attr.x1]="t.x" [attr.y1]="TRACK_Y + 9" [attr.x2]="t.x" [attr.y2]="TRACK_Y + (t.label ? 15 : 12)" stroke="#a8a29e" stroke-width="0.8" />
      @if (t.label) {
        <svg:text [attr.x]="t.x" [attr.y]="TRACK_Y + 26" text-anchor="middle" font-size="9" fill="#a8a29e">{{ t.v }}</svg:text>
      }
    }

    <svg:g
      class="cursor-ew-resize outline-none"
      role="slider"
      tabindex="0"
      [attr.aria-label]="'Додатковий опір ' + device().label"
      [attr.aria-valuetext]="reading()"
      (pointerdown)="startDrag($event)"
      (pointermove)="drag($event)"
      (pointerup)="endDrag($event)"
      (pointercancel)="endDrag($event)"
      (wheel)="onWheel($event)"
      (keydown)="onKey($event)"
    >
      <svg:rect [attr.x]="TRACK_X0 - 12" [attr.y]="TRACK_Y - 16" [attr.width]="TRACK_X1 - TRACK_X0 + 24" height="32" fill="transparent" />
      <svg:rect [attr.x]="thumbX() - 7" [attr.y]="TRACK_Y - 12" width="14" height="24" rx="3" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.8" />
      <svg:line [attr.x1]="thumbX()" [attr.y1]="TRACK_Y - 7" [attr.x2]="thumbX()" [attr.y2]="TRACK_Y + 7" stroke="#44403c" stroke-width="1" />
    </svg:g>

    <svg:rect x="236" y="22" width="132" height="18" rx="3" fill="#0f0d0b" />
    <svg:text x="360" y="35" text-anchor="end" font-size="11" fill="#86efac" font-family="ui-monospace, monospace">
      {{ reading() }}
    </svg:text>

    <svg:g labPlate [x]="150" [y]="-6" [width]="60" [text]="device().label" [device]="device()" />
    <svg:g labTerminal [x]="26" [y]="20" />
    <svg:g labTerminal [x]="W - 26" [y]="20" />
  `,
})
export class ResistanceBoxView {
  readonly device = input.required<DeviceSnapshot>();
  private readonly session = inject(LabSession);
  private readonly host: SVGSVGElement = inject(ElementRef).nativeElement;
  private readonly dragging = signal(false);

  protected readonly W = W;
  protected readonly H = H;
  protected readonly PILL_X = PILL_X;
  protected readonly PILL_PITCH = PILL_PITCH;
  protected readonly TRACK_X0 = TRACK_X0;
  protected readonly TRACK_X1 = TRACK_X1;
  protected readonly TRACK_Y = TRACK_Y;
  protected readonly ranges = RESISTANCE_RANGES;
  protected readonly ticks = Array.from({ length: 21 }, (_, i) => ({
    v: i / 2,
    x: TRACK_X0 + (i / 20) * (TRACK_X1 - TRACK_X0),
    label: i % 2 === 0,
  }));

  protected readonly range = computed(() => this.device().controls['range'] ?? 1);
  private readonly value = computed(() => this.device().controls['value'] ?? 0);
  protected readonly thumbX = computed(() => TRACK_X0 + (this.value() / SCALE_MAX) * (TRACK_X1 - TRACK_X0));

  protected readonly reading = computed(() => {
    const R = this.device().readings['R'] ?? 0;
    const unit: Unit = R >= 1e6 ? 'MOhm' : R >= 1e3 ? 'kOhm' : 'Ohm';
    return `R = ${formatValue(R, unit)}`;
  });

  protected setRange(value: number): void {
    this.session.setControl(this.device().id, 'range', value);
  }

  protected startDrag(e: PointerEvent): void {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    this.dragging.set(true);
    this.drag(e);
  }

  protected drag(e: PointerEvent): void {
    if (!this.dragging()) return;
    const x = toLocal(this.host, e).x;
    const value = Math.round(((x - TRACK_X0) / (TRACK_X1 - TRACK_X0)) * SCALE_MAX * 100) / 100;
    this.session.setControl(this.device().id, 'value', value);
  }

  protected endDrag(e: PointerEvent): void {
    (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    this.dragging.set(false);
  }

  protected onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.session.nudge(this.device().id, 'value', e.deltaY < 0 ? 1 : -1, 'fine');
  }

  protected onKey(e: KeyboardEvent): void {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    this.session.nudge(this.device().id, 'value', dir, e.shiftKey ? 'coarse' : 'fine');
  }
}

export const resistanceBoxView: InstrumentView = {
  type: 'resistance-box',
  component: ResistanceBoxView,
  size: { w: W, h: H },
  terminals: () => ({ a: { x: 26, y: 20, dir: 'up' }, b: { x: W - 26, y: 20, dir: 'up' } }),
};
