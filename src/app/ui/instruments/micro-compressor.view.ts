import { Component, computed, inject, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { LabSession } from '../bench/lab-session';
import type { InstrumentView } from './view-registry';

const W = 440;
const H = 200;
/** Hose nipple on the top of the case. */
const OUTLET = { x: W / 2, y: 0 };

/** Base case of the setup with the compressor inside: a power button with a lamp and a vent grille. */
@Component({
  selector: 'svg[labMicroCompressor]',
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(4 6)" x="0" y="0" [attr.width]="W" [attr.height]="H" rx="10" fill="#000" opacity="0.22" />
    <svg:rect x="0" y="0" [attr.width]="W" [attr.height]="H" rx="10" fill="#d6d3d1" />
    <svg:rect x="0" y="0" [attr.width]="W" height="12" rx="6" fill="#a8a29e" />
    <svg:rect [attr.x]="OUTLET.x - 6" [attr.y]="OUTLET.y - 8" width="12" height="10" rx="2" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.8" />
    <svg:rect x="10" y="22" [attr.width]="W - 20" [attr.height]="H - 32" rx="6" fill="#e7e5e4" stroke="#a8a29e" stroke-width="0.8" />
    <svg:text x="30" y="52" font-size="15" fill="#292524" font-family="ui-sans-serif, system-ui">Мікрокомпресор</svg:text>

    @for (y of grille; track y) {
      <svg:rect x="270" [attr.y]="y" width="140" height="5" rx="2.5" fill="#57534e" opacity="0.55" />
    }

    <svg:g class="cursor-pointer outline-none" role="switch" tabindex="0" [attr.aria-checked]="on()" aria-label="Компресор" (click)="toggle()" (keydown.enter)="toggle()" (keydown.space)="toggle(); $event.preventDefault()">
      <svg:title>{{ on() ? 'Вимкнути компресор' : 'Увімкнути компресор' }}</svg:title>
      <svg:circle cx="80" cy="120" r="24" fill="#0c0a09" />
      <svg:circle cx="80" cy="120" r="19" [attr.fill]="on() ? '#b91c1c' : '#7f1d1d'" stroke="#000" stroke-opacity="0.4" />
      <svg:circle cx="75" cy="114" r="6" fill="#fff" opacity="0.22" />
      <svg:text x="80" y="166" text-anchor="middle" font-size="12" fill="#292524" font-family="ui-sans-serif, system-ui">Компресор</svg:text>
    </svg:g>
    <svg:circle cx="160" cy="120" r="6" [attr.fill]="on() ? '#22c55e' : '#14532d'" [attr.filter]="on() ? 'url(#lab-glow)' : null" />
    <svg:text x="160" y="166" text-anchor="middle" font-size="12" fill="#292524" font-family="ui-sans-serif, system-ui">Робота</svg:text>
  `,
})
export class MicroCompressorView {
  readonly device = input.required<DeviceSnapshot>();
  private readonly session = inject(LabSession);

  protected readonly W = W;
  protected readonly H = H;
  protected readonly OUTLET = OUTLET;
  protected readonly grille = [70, 84, 98, 112, 126, 140, 154];
  protected readonly on = computed(() => this.device().controls['power'] === 1);

  protected toggle(): void {
    this.session.setControl(this.device().id, 'power', this.on() ? 0 : 1);
  }
}

export const microCompressorView: InstrumentView = {
  type: 'micro-compressor',
  component: MicroCompressorView,
  size: { w: W, h: H },
  terminals: () => ({ outlet: { ...OUTLET, dir: 'up' } }),
};
