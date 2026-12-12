import { Component, computed, inject, input, OnDestroy } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { LabSession } from '../bench/lab-session';
import type { InstrumentView } from './view-registry';

const W = 520;
const H = 400;
/** Centre line of the flask; its bottom stands on y = H. */
const CX = 130;
/** The tap's plug; its outlet opens upwards. */
const TAP_Y = 52;
/** Bent glass outlet through the stopper: up from the stopper, then right to its end at OUTLET. */
const OUTLET = { x: CX + 44, y: 80 };
/** The feed tube from the compressor comes up through the bottom here. */
const INLET_X = CX + 43.5;
/** A hand cannot flick the handle faster than this, ms. */
const MIN_OPEN_MS = 80;

/**
 * Glass flask: a rubber stopper with a tap and a bent outlet on top, a feed tube through the bottom.
 * Press and hold the tap's handle to open it, let go to close it.
 */
@Component({
  selector: 'svg[labGasFlask]',
  host: { overflow: 'visible' },
  template: `
    <!-- Bent glass outlet; the tube to the manometer goes on its end. -->
    <svg:path [attr.d]="outlet" fill="none" stroke="#e0f2fe" stroke-opacity="0.85" stroke-width="7" stroke-linejoin="round" />
    <svg:path [attr.d]="outlet" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="2" stroke-linejoin="round" />

    <!-- Glass flask with a feed tube from the compressor through its bottom. -->
    <svg:rect [attr.x]="CX - 112" [attr.y]="H - 10" width="224" height="10" rx="3" fill="#292524" />
    <svg:path [attr.d]="jar" fill="#bfdbfe" fill-opacity="0.18" stroke="#e0f2fe" stroke-opacity="0.85" stroke-width="2.5" />
    <svg:path [attr.d]="'M ' + (CX - 82) + ' 190 Q ' + (CX - 90) + ' 280 ' + (CX - 80) + ' 360'" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="6" stroke-linecap="round" />
    <svg:rect [attr.x]="INLET_X - 3.5" [attr.y]="H - 60" width="7" height="52" rx="2" fill="#e0f2fe" fill-opacity="0.35" stroke="#e0f2fe" stroke-opacity="0.8" stroke-width="1" />

    <!-- Rubber stopper. -->
    <svg:path [attr.d]="'M ' + (CX - 34) + ' 96 H ' + (CX + 34) + ' L ' + (CX + 28) + ' 124 H ' + (CX - 28) + ' Z'" fill="#3f3f46" stroke="#18181b" stroke-width="1" />

    <!-- Tap: a glass stem with a ground plug and a handle across it. -->
    <svg:rect [attr.x]="CX - 5" y="18" width="10" height="80" rx="3" fill="#e0f2fe" fill-opacity="0.45" stroke="#e0f2fe" stroke-opacity="0.9" stroke-width="1" />
    <svg:g
      class="outline-none"
      [class.cursor-pointer]="true"
      role="button"
      tabindex="0"
      aria-label="Кран: натисніть і утримуйте, щоб відкрити"
      [attr.aria-pressed]="open()"
      (pointerdown)="press($event)"
      (pointerup)="release()"
      (pointercancel)="release()"
      (lostpointercapture)="release()"
      (keydown)="onKey($event, true)"
      (keyup)="onKey($event, false)"
    >
      <svg:title>Натисніть і одразу відпустіть: колба на мить з’єднається з атмосферою</svg:title>
      <svg:rect [attr.x]="CX - 70" [attr.y]="TAP_Y - 30" width="140" height="60" fill="transparent" />
      <svg:circle [attr.cx]="CX" [attr.cy]="TAP_Y" r="15" fill="url(#lab-metal)" stroke="#44403c" stroke-width="1" />
      <svg:g [attr.transform]="'rotate(' + (open() ? 25 : 0) + ' ' + CX + ' ' + TAP_Y + ')'">
        <svg:rect [attr.x]="CX - 58" [attr.y]="TAP_Y - 5" width="116" height="10" rx="5" fill="url(#lab-bakelite)" stroke="#000" stroke-opacity="0.4" />
        <svg:circle [attr.cx]="CX - 54" [attr.cy]="TAP_Y" r="8" fill="url(#lab-bakelite)" />
      </svg:g>
      <svg:circle [attr.cx]="CX" [attr.cy]="TAP_Y" r="5" fill="#a8a29e" />
    </svg:g>
    <svg:text [attr.x]="CX + 72" [attr.y]="TAP_Y + 5" font-size="15" font-weight="600" fill="#f5f5f4" stroke="#1c1917" stroke-opacity="0.55" stroke-width="3" paint-order="stroke" font-family="Georgia, serif">Кран</svg:text>
  `,
})
export class GasFlaskView implements OnDestroy {
  readonly device = input.required<DeviceSnapshot>();
  private readonly session = inject(LabSession);

  protected readonly W = W;
  protected readonly H = H;
  protected readonly CX = CX;
  protected readonly TAP_Y = TAP_Y;
  protected readonly INLET_X = INLET_X;
  protected readonly outlet = `M ${CX + 18} 100 V ${OUTLET.y} H ${OUTLET.x}`;
  protected readonly open = computed(() => this.device().controls['valve'] === 1);

  /** Flask outline: neck, shoulders, a round-cornered body standing on the plate. */
  protected readonly jar = (() => {
    const l = CX - 100;
    const r = CX + 100;
    const b = H - 10;
    return [
      `M ${CX - 26} 104 V 126`,
      `C ${CX - 26} 150, ${l} 150, ${l} 186`,
      `V ${b - 24} Q ${l} ${b} ${l + 24} ${b} H ${r - 24} Q ${r} ${b} ${r} ${b - 24}`,
      `V 186 C ${r} 150, ${CX + 26} 150, ${CX + 26} 126 V 104`,
    ].join(' ');
  })();

  private openedAt = 0;
  /** The hand is on the handle; the snapshot shows the tap open only from the next frame. */
  private holding = false;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;

  protected press(e: PointerEvent): void {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    e.preventDefault();
    this.openTap();
  }

  protected release(): void {
    if (!this.holding || this.closeTimer) return;
    const left = MIN_OPEN_MS - (performance.now() - this.openedAt);
    if (left > 0) this.closeTimer = setTimeout(() => this.closeTap(), left);
    else this.closeTap();
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (down && !e.repeat) this.openTap();
    else if (!down) this.release();
  }

  private openTap(): void {
    clearTimeout(this.closeTimer);
    this.closeTimer = undefined;
    this.openedAt = performance.now();
    this.holding = true;
    this.session.setControl(this.device().id, 'valve', 1);
  }

  private closeTap(): void {
    this.closeTimer = undefined;
    this.holding = false;
    this.session.setControl(this.device().id, 'valve', 0);
  }

  ngOnDestroy(): void {
    clearTimeout(this.closeTimer);
  }
}

export const gasFlaskView: InstrumentView = {
  type: 'gas-flask',
  component: GasFlaskView,
  size: { w: W, h: H },
  terminals: () => ({
    inlet: { x: INLET_X, y: H, dir: 'down' },
    outlet: { ...OUTLET, dir: 'right' },
  }),
};
