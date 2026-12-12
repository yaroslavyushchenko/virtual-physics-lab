import { Component, computed, inject, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { LabSession } from '../bench/lab-session';
import { LabPlate } from './shared/plate';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

const W = 160;
const H = 164;
const CX = W / 2;
const CY = 74;
/** Terminals: the common one in the middle, 1 and 2 symmetric about it. */
const TY = 146;
const TX = { 1: 30, common: CX, 2: W - 30 } as const;
const ARM = 44;
const POSITIONS = [
  { value: 1, angle: -60, label: '1' },
  { value: 0, angle: 0, label: '0' },
  { value: 2, angle: 60, label: '2' },
] as const;

const polar = (angle: number, r: number) => {
  const a = (angle * Math.PI) / 180;
  return { x: CX + r * Math.sin(a), y: CY - r * Math.cos(a) };
};

/** Rotary switch with a neutral position; the arm rides above the contacts, clicking a contact turns it there. */
@Component({
  selector: 'svg[labSelector]',
  imports: [LabTerminal, LabPlate],
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="0" [attr.width]="W" [attr.height]="H" rx="10" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="0" [attr.width]="W" [attr.height]="H" rx="10" fill="url(#lab-bakelite)" />
    <svg:circle [attr.cx]="CX" [attr.cy]="CY" r="56" fill="#1a1714" stroke="#000" stroke-opacity="0.4" />

    @for (p of positions; track p.value) {
      <svg:g
        class="cursor-pointer outline-none"
        role="radio"
        tabindex="0"
        [attr.aria-checked]="position() === p.value"
        [attr.aria-label]="'Положення ' + p.label"
        (click)="select(p.value)"
        (keydown.enter)="select(p.value)"
      >
        <svg:circle [attr.cx]="p.stud.x" [attr.cy]="p.stud.y" r="14" fill="transparent" />
        <svg:circle [attr.cx]="p.stud.x" [attr.cy]="p.stud.y" r="6" fill="url(#lab-brass)" stroke="#5c4310" stroke-width="0.8" />
        <svg:text [attr.x]="p.text.x" [attr.y]="p.text.y + 4" text-anchor="middle" font-size="12" font-weight="600" fill="#e7e5e4">
          {{ p.label }}
        </svg:text>
      </svg:g>
    }

    <svg:g
      [style.transform]="'rotate(' + angle() + 'deg)'"
      [style.transform-origin]="CX + 'px ' + CY + 'px'"
      style="transform-box: view-box; transition: transform 150ms ease-out"
      pointer-events="none"
    >
      <svg:rect [attr.x]="CX - 1" [attr.y]="CY - ARM + 2" width="8" [attr.height]="ARM + 2" rx="3" fill="#000" opacity="0.35" />
      <svg:rect [attr.x]="CX - 4" [attr.y]="CY - ARM - 4" width="8" [attr.height]="ARM + 4" rx="3" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.6" />
      <svg:circle [attr.cx]="CX" [attr.cy]="CY - ARM" r="5" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.6" />
      <svg:circle [attr.cx]="CX" [attr.cy]="CY" r="17" fill="url(#lab-knob)" stroke="#0c0a09" stroke-width="1" />
      <svg:line [attr.x1]="CX" [attr.y1]="CY - 14" [attr.x2]="CX" [attr.y2]="CY - 4" stroke="#fafaf9" stroke-width="2" stroke-linecap="round" />
    </svg:g>

    <svg:g labPlate [x]="0" [y]="-11" [width]="W" [text]="device().label" [device]="device()" />
    <svg:g labTerminal [x]="TX[1]" [y]="TY" sign="1" [labelDx]="-18" [labelDy]="5" />
    <svg:g labTerminal [x]="TX.common" [y]="TY" />
    <svg:g labTerminal [x]="TX[2]" [y]="TY" sign="2" [labelDx]="18" [labelDy]="5" />
  `,
})
export class SelectorSwitchView {
  readonly device = input.required<DeviceSnapshot>();
  private readonly session = inject(LabSession);
  protected readonly W = W;
  protected readonly H = H;
  protected readonly TX = TX;
  protected readonly TY = TY;
  protected readonly CX = CX;
  protected readonly CY = CY;
  protected readonly ARM = ARM;
  protected readonly positions = POSITIONS.map((p) => ({ ...p, stud: polar(p.angle, ARM), text: polar(p.angle, 30) }));
  protected readonly position = computed(() => this.device().controls['position'] ?? 0);
  protected readonly angle = computed(() => POSITIONS.find((p) => p.value === this.position())?.angle ?? 0);

  protected select(value: number): void {
    this.session.setControl(this.device().id, 'position', value);
  }
}

export const selectorSwitchView: InstrumentView = {
  type: 'selector-switch',
  component: SelectorSwitchView,
  size: { w: W, h: H },
  terminals: () => ({
    '1': { x: TX[1], y: TY, dir: 'down' },
    common: { x: TX.common, y: TY, dir: 'down' },
    '2': { x: TX[2], y: TY, dir: 'down' },
  }),
};
