import { Component, computed, inject, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { LabSession } from '../bench/lab-session';
import { LabPlate } from './shared/plate';
import { LabTerminal } from './shared/terminal';
import type { InstrumentView } from './view-registry';

const HINGE_X = 128;
const HINGE_Y = 46;
const OPEN_ANGLE = 48;

/**
 * Knife switch seen from the side: the blade pivots on the right post and drops into the jaw
 * on the left post from above. The posts stand over the terminals, symmetric about the centre; the jaw's front cheek is drawn over the blade so it looks seated.
 */
@Component({
  selector: 'svg[labKey]',
  imports: [LabTerminal, LabPlate],
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="56" width="150" height="44" rx="8" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="56" width="150" height="44" rx="8" fill="url(#lab-bakelite)" />

    <svg:rect x="11" y="30" width="22" height="30" rx="2" fill="#8a6a22" />
    <svg:rect x="117" y="30" width="22" height="30" rx="2" fill="#8a6a22" />
    <svg:rect x="117" y="40" width="22" height="20" rx="2" fill="url(#lab-brass)" stroke="#5c4310" stroke-width="0.8" />

    <svg:g
      class="cursor-pointer outline-none"
      role="switch"
      tabindex="0"
      [attr.aria-checked]="closed()"
      [attr.aria-label]="'Ключ ' + device().label"
      (click)="toggle()"
      (keydown.enter)="toggle()"
      (keydown.space)="toggle(); $event.preventDefault()"
    >
      <svg:rect x="0" y="-30" width="150" height="130" fill="transparent" />
      <svg:g
        [style.transform]="'rotate(' + (closed() ? 0 : OPEN_ANGLE) + 'deg)'"
        [style.transform-origin]="HINGE_X + 'px ' + HINGE_Y + 'px'"
        style="transform-box: view-box; transition: transform 150ms ease-out"
      >
        <svg:rect x="18" y="42" [attr.width]="HINGE_X - 18" height="8" rx="2" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.6" />
        <svg:rect x="16" y="22" width="12" height="24" rx="5" fill="#7f1d1d" stroke="#450a0a" stroke-width="0.8" />
      </svg:g>
      <svg:circle [attr.cx]="HINGE_X" [attr.cy]="HINGE_Y" r="5" fill="url(#lab-brass)" stroke="#5c4310" stroke-width="0.8" />
    </svg:g>

    <svg:rect x="11" y="40" width="22" height="20" rx="2" fill="url(#lab-brass)" stroke="#5c4310" stroke-width="0.8" pointer-events="none" />

    <svg:g labPlate [x]="53" [y]="62" [width]="44" [text]="device().label" [device]="device()" />
    <svg:g labTerminal [x]="22" [y]="86" />
    <svg:g labTerminal [x]="128" [y]="86" />
  `,
})
export class KeyView {
  readonly device = input.required<DeviceSnapshot>();
  private readonly session = inject(LabSession);
  protected readonly HINGE_X = HINGE_X;
  protected readonly HINGE_Y = HINGE_Y;
  protected readonly OPEN_ANGLE = OPEN_ANGLE;
  protected readonly closed = computed(() => this.device().controls['closed'] === 1);

  protected toggle(): void {
    this.session.setControl(this.device().id, 'closed', this.closed() ? 0 : 1);
  }
}

export const keyView: InstrumentView = {
  type: 'key',
  component: KeyView,
  size: { w: 150, h: 100 },
  terminals: () => ({ a: { x: 22, y: 86, dir: 'down' }, b: { x: 128, y: 86, dir: 'down' } }),
};
