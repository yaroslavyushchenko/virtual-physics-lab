import { Component, computed, inject, input } from '@angular/core';
import { decadeKey } from '../../devices/electric/resistance-box';
import type { DeviceSnapshot, Unit } from '../../engine';
import { LabSession } from '../bench/lab-session';
import { formatValue } from '../format';
import { LabPlate } from './shared/plate';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

const W = 420;
const H = 160;
const PITCH = 54;
const FIRST_X = 48;
const KNOB_Y = 92;
const KNOB_R = 19;
const LABELS = ['×1', '×10', '×100', '×1к', '×10к', '×100к', '×1М'];

/** Digit position d on a knob dial: 0…9 spread over 270°. */
const digitAngle = (d: number) => -135 + d * 30;

/** One knob per decade, highest on the left. Click the upper half (or scroll up) to increase. */
@Component({
  selector: 'svg[labResistanceBox]',
  imports: [LabTerminal, LabPlate],
  host: { overflow: 'visible' },
  template: `
    <svg:rect x="5" y="24" [attr.width]="W" [attr.height]="H - 14" rx="9" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="18" [attr.width]="W" [attr.height]="H - 18" rx="8" fill="url(#lab-wood)" />
    <svg:rect x="0" y="18" [attr.width]="W" [attr.height]="H - 18" rx="8" fill="url(#lab-grain)" />
    <svg:rect x="10" y="40" [attr.width]="W - 20" [attr.height]="H - 52" rx="6" fill="url(#lab-bakelite)" />

    @for (k of knobs(); track k.key) {
      <svg:g
        class="cursor-pointer outline-none"
        role="spinbutton"
        tabindex="0"
        [attr.aria-label]="'Декада ' + k.label"
        [attr.aria-valuenow]="k.digit"
        aria-valuemin="0"
        aria-valuemax="9"
        (click)="onClick($event, k.key, k.digit)"
        (wheel)="onWheel($event, k.key, k.digit)"
        (keydown)="onKey($event, k.key, k.digit)"
      >
        <svg:circle [attr.cx]="k.x" [attr.cy]="KNOB_Y" [attr.r]="KNOB_R + 8" fill="#1a1714" />
        @for (t of k.ticks; track t.d) {
          <svg:text [attr.x]="t.x" [attr.y]="t.y + 3" text-anchor="middle" font-size="7" [attr.fill]="t.d === k.digit ? '#fde68a' : '#a8a29e'">
            {{ t.d }}
          </svg:text>
        }
        <svg:circle [attr.cx]="k.x" [attr.cy]="KNOB_Y + 2" [attr.r]="KNOB_R - 4" fill="#000" opacity="0.35" />
        <svg:g
          [style.transform]="'rotate(' + k.angle + 'deg)'"
          [style.transform-origin]="k.x + 'px ' + KNOB_Y + 'px'"
          style="transform-box: view-box; transition: transform 120ms ease-out"
        >
          <svg:circle [attr.cx]="k.x" [attr.cy]="KNOB_Y" [attr.r]="KNOB_R - 5" fill="url(#lab-knob)" stroke="#0c0a09" />
          <svg:line [attr.x1]="k.x" [attr.y1]="KNOB_Y - KNOB_R + 7" [attr.x2]="k.x" [attr.y2]="KNOB_Y - 3" stroke="#fafaf9" stroke-width="2" stroke-linecap="round" />
        </svg:g>
        <svg:text [attr.x]="k.x" [attr.y]="KNOB_Y + KNOB_R + 21" text-anchor="middle" font-size="10" fill="#e7e5e4">{{ k.label }}</svg:text>
      </svg:g>
    }

    <svg:rect [attr.x]="W - 150" y="46" width="132" height="20" rx="3" fill="#0f0d0b" />
    <svg:text [attr.x]="W - 26" y="61" text-anchor="end" font-size="12" fill="#86efac" font-family="ui-monospace, monospace">
      {{ reading() }}
    </svg:text>

    <svg:g labPlate [x]="W / 2 - 30" [y]="-6" [width]="60" [text]="device().label" />
    <svg:g labTerminal [x]="26" [y]="20" />
    <svg:g labTerminal [x]="W - 26" [y]="20" />
  `,
})
export class ResistanceBoxView {
  readonly device = input.required<DeviceSnapshot>();
  private readonly session = inject(LabSession);

  protected readonly W = W;
  protected readonly H = H;
  protected readonly KNOB_Y = KNOB_Y;
  protected readonly KNOB_R = KNOB_R;

  private readonly decades = computed(() => this.device().params['decades'] ?? 7);
  private readonly digitsKey = computed(() =>
    Array.from({ length: this.decades() }, (_, i) => this.device().controls[decadeKey(i)] ?? 0).join(','),
  );

  protected readonly knobs = computed(() => {
    const digits = this.digitsKey().split(',').map(Number);
    const n = digits.length;
    return digits
      .map((digit, i) => {
        const x = FIRST_X + (n - 1 - i) * PITCH;
        const ticks = Array.from({ length: 10 }, (_, d) => {
          const a = (digitAngle(d) * Math.PI) / 180;
          return { d, x: x + (KNOB_R + 3) * Math.sin(a), y: KNOB_Y - (KNOB_R + 3) * Math.cos(a) };
        });
        return { key: decadeKey(i), label: LABELS[i] ?? '', digit, x, angle: digitAngle(digit), ticks };
      })
      .reverse();
  });

  protected readonly reading = computed(() => {
    const R = this.device().readings['R'] ?? 0;
    const unit: Unit = R >= 1e6 ? 'MOhm' : R >= 1e3 ? 'kOhm' : 'Ohm';
    return formatValue(R, unit);
  });

  protected onClick(e: MouseEvent, key: string, digit: number): void {
    const target = e.currentTarget as SVGGraphicsElement;
    const box = target.getBoundingClientRect();
    this.set(key, digit + (e.clientY < box.top + box.height * 0.45 ? 1 : -1));
  }

  protected onWheel(e: WheelEvent, key: string, digit: number): void {
    e.preventDefault();
    this.set(key, digit + (e.deltaY < 0 ? 1 : -1));
  }

  protected onKey(e: KeyboardEvent, key: string, digit: number): void {
    const step = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    this.set(key, digit + step);
  }

  private set(key: string, digit: number): void {
    this.session.setControl(this.device().id, key, Math.max(0, Math.min(9, digit)));
  }
}

export const resistanceBoxView: InstrumentView = {
  type: 'resistance-box',
  component: ResistanceBoxView,
  size: { w: W, h: H },
  terminals: () => ({ a: { x: 26, y: 20, dir: 'up' }, b: { x: W - 26, y: 20, dir: 'up' } }),
};
