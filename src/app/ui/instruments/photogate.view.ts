import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import type { InstrumentView } from './view-registry';

const W = 46;
const H = 70;

/**
 * Photogate fork, its beam at the origin of the view: the indicator dot is lit while light gets through
 * and blinks dark when a body crosses the beam. The cable leaves from the bottom.
 */
@Component({
  selector: 'svg[labPhotogate]',
  host: { overflow: 'visible' },
  template: `
    <svg:rect transform="translate(3 5)" [attr.x]="-W / 2" [attr.y]="-H / 2" [attr.width]="W" [attr.height]="H" rx="5" fill="#000" opacity="0.22" />
    <svg:rect [attr.x]="-W / 2" [attr.y]="-H / 2" [attr.width]="W" [attr.height]="H" rx="5" fill="url(#lab-bakelite)" />
    <svg:circle cx="0" cy="0" r="3.5" [attr.fill]="lit() ? '#ef4444' : '#450a0a'" [attr.filter]="lit() ? 'url(#lab-glow)' : null" />
    <svg:text x="0" [attr.y]="H / 2 - 8" text-anchor="middle" font-size="9" fill="#a8a29e" font-family="ui-sans-serif, system-ui">ФД</svg:text>
  `,
})
export class PhotogateView {
  readonly device = input.required<DeviceSnapshot>();

  protected readonly W = W;
  protected readonly H = H;
  protected readonly lit = computed(() => (this.device().readings['indicator'] ?? 1) > 0);
}

export const photogateView: InstrumentView = {
  type: 'photogate',
  component: PhotogateView,
  size: { w: W, h: H },
  terminals: () => ({
    mount: { x: 0, y: 0, dir: 'up' },
    out: { x: 0, y: H / 2, dir: 'down' },
  }),
};
