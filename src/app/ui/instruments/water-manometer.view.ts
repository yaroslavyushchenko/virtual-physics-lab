import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import type { InstrumentView } from './view-registry';

const W = 400;
const H = 760;
/** Legs of the U-tube and the zero of the scale; the scale runs ±SCALE_MM at PX_PER_MM. */
const LX = 90;
const RX = 150;
const Y0 = 380;
const PX_PER_MM = 2;
const SCALE_MM = 150;
const BEND_Y = 700;
/** Top of the rubber sleeve on the left leg; the tube from the flask goes on here. */
const INLET_Y = 2;

/** Magnifier windows over each meniscus: ±LOUPE_MM around it at LOUPE_PX_PER_MM. */
const PANEL_X = 236;
const PANEL_Y = 190;
const PANEL_W = 156;
const WIN_X = PANEL_X + 14;
const WIN_W = PANEL_W - 28;
const WIN_H = 130;
const LOUPE_PX_PER_MM = 10;
const LOUPE_MM = 6.5;

interface Loupe {
  readonly title: string;
  readonly y: number;
  readonly clip: string;
  readonly ticks: readonly { mm: number; y: number; len: number; w: number; label: string | null }[];
}

/**
 * Open U-tube water manometer on a scale board, zero in the middle and millimetres both ways.
 * The left leg is joined to the flask, the right one is open. A magnifier beside it shows both menisci up close.
 */
@Component({
  selector: 'svg[labWaterManometer]',
  host: { overflow: 'visible' },
  template: `
    <!-- Case and scale board. -->
    <svg:rect transform="translate(4 6)" x="20" y="10" width="200" [attr.height]="H - 10" rx="8" fill="#000" opacity="0.22" />
    <svg:rect x="20" y="10" width="200" [attr.height]="H - 10" rx="8" fill="#a8a29e" />
    <svg:rect x="32" y="56" width="176" [attr.height]="H - 76" rx="4" fill="#fafaf9" />

    @for (t of scaleTicks; track t.mm) {
      <svg:line x1="100" [attr.y1]="t.y" [attr.x2]="100 + t.len" [attr.y2]="t.y" stroke="#1c1917" [attr.stroke-width]="t.w" />
      <svg:line [attr.x1]="140 - t.len" [attr.y1]="t.y" x2="140" [attr.y2]="t.y" stroke="#1c1917" [attr.stroke-width]="t.w" />
      @if (t.label !== null) {
        <svg:text x="120" [attr.y]="t.y + 3" text-anchor="middle" font-size="8" fill="#1c1917" font-family="ui-sans-serif, system-ui">{{ t.label }}</svg:text>
      }
    }
    <svg:text x="120" [attr.y]="H - 6" text-anchor="middle" font-size="10" fill="#292524" font-family="ui-sans-serif, system-ui">мм вод. ст.</svg:text>

    <!-- Glass U-tube with water. -->
    <svg:path [attr.d]="tube" fill="none" stroke="#cbd5e1" stroke-width="12" stroke-opacity="0.7" />
    <svg:path [attr.d]="water()" fill="none" stroke="#2563eb" stroke-opacity="0.75" stroke-width="7" />
    <svg:path [attr.d]="tube" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="2" transform="translate(-3 0)" />

    <!-- A rubber sleeve on the left leg takes the tube; the right leg is open to the room. -->
    <svg:rect [attr.x]="LX - 6" [attr.y]="INLET_Y" width="12" [attr.height]="68 - INLET_Y" rx="2" fill="#7c2d12" stroke="#431407" stroke-width="0.8" />
    <svg:rect [attr.x]="LX - 8" y="56" width="16" height="12" rx="2" fill="#7c2d12" stroke="#431407" stroke-width="0.8" />
    <svg:path [attr.d]="'M ' + (RX - 6) + ' 28 L ' + (RX - 9) + ' 22 H ' + (RX + 9) + ' L ' + (RX + 6) + ' 28'" fill="#e2e8f0" fill-opacity="0.8" stroke="#94a3b8" stroke-width="0.8" />
    <svg:text x="30" y="30" font-size="11" fill="#1c1917" font-family="ui-sans-serif, system-ui">{{ inlet() }}</svg:text>
    <svg:text [attr.x]="RX + 14" y="27" font-size="11" fill="#1c1917" font-family="ui-sans-serif, system-ui">відкрите</svg:text>

    <!-- Magnifier over the menisci. -->
    <svg:rect transform="translate(4 6)" [attr.x]="PANEL_X" [attr.y]="PANEL_Y" [attr.width]="PANEL_W" height="370" rx="10" fill="#000" opacity="0.22" />
    <svg:rect [attr.x]="PANEL_X" [attr.y]="PANEL_Y" [attr.width]="PANEL_W" height="370" rx="10" fill="url(#lab-wood)" />
    <svg:rect [attr.x]="PANEL_X" [attr.y]="PANEL_Y" [attr.width]="PANEL_W" height="370" rx="10" fill="url(#lab-grain)" />
    @for (l of loupes(); track l.title) {
      <svg:text [attr.x]="WIN_X" [attr.y]="l.y - 10" font-size="12" fill="#fdf6e3" font-family="Georgia, serif">{{ l.title }}</svg:text>
      <svg:clipPath [attr.id]="l.clip">
        <svg:rect [attr.x]="WIN_X" [attr.y]="l.y" [attr.width]="WIN_W" [attr.height]="WIN_H" rx="6" />
      </svg:clipPath>
      <svg:rect [attr.x]="WIN_X - 3" [attr.y]="l.y - 3" [attr.width]="WIN_W + 6" [attr.height]="WIN_H + 6" rx="8" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.8" />
      <svg:g [attr.clip-path]="'url(#' + l.clip + ')'">
        <svg:rect [attr.x]="WIN_X" [attr.y]="l.y" [attr.width]="WIN_W" [attr.height]="WIN_H" fill="#fafaf9" />
        @for (t of l.ticks; track t.mm) {
          <svg:line [attr.x1]="WIN_X" [attr.y1]="t.y" [attr.x2]="WIN_X + t.len" [attr.y2]="t.y" stroke="#1c1917" [attr.stroke-width]="t.w" />
          @if (t.label !== null) {
            <svg:text [attr.x]="WIN_X + 30" [attr.y]="t.y + 4" font-size="12" fill="#1c1917" font-family="ui-sans-serif, system-ui">{{ t.label }}</svg:text>
          }
        }
        <svg:rect [attr.x]="WIN_X + 62" [attr.y]="l.y" width="44" [attr.height]="WIN_H" fill="#cbd5e1" fill-opacity="0.5" />
        <svg:path [attr.d]="meniscus(l.y)" fill="#2563eb" fill-opacity="0.6" />
        <svg:rect [attr.x]="WIN_X" [attr.y]="l.y" [attr.width]="WIN_W" [attr.height]="WIN_H" fill="url(#lab-glass)" pointer-events="none" />
      </svg:g>
    }
  `,
})
export class WaterManometerView {
  readonly device = input.required<DeviceSnapshot>();

  protected readonly W = W;
  protected readonly H = H;
  protected readonly LX = LX;
  protected readonly RX = RX;
  protected readonly INLET_Y = INLET_Y;
  protected readonly PANEL_X = PANEL_X;
  protected readonly PANEL_Y = PANEL_Y;
  protected readonly PANEL_W = PANEL_W;
  protected readonly WIN_X = WIN_X;
  protected readonly WIN_W = WIN_W;
  protected readonly WIN_H = WIN_H;
  private readonly id = Math.random().toString(36).slice(2, 8);

  protected readonly tube = `M ${LX} 60 V ${BEND_Y} A ${(RX - LX) / 2} ${(RX - LX) / 2} 0 0 0 ${RX} ${BEND_Y} V 28`;

  /** Every millimetre, longer every 5, numbered every 10 from the zero both ways. */
  protected readonly scaleTicks = Array.from({ length: 2 * SCALE_MM + 1 }, (_, i) => {
    const mm = i - SCALE_MM;
    const ten = mm % 10 === 0;
    const five = mm % 5 === 0;
    return { mm, y: Y0 + mm * PX_PER_MM, len: ten ? 10 : five ? 7 : 4, w: ten ? 0.9 : 0.5, label: ten ? String(Math.abs(mm)) : null };
  });

  /** Difference of levels, mm; the left leg goes down by half of it, the right one up. */
  /** What the left leg is connected to, as the lab captions the port. */
  protected readonly inlet = computed(() => (this.device().portLabels['inlet'] ?? '').toLowerCase());

  private readonly difference = computed(() => (this.device().readings['difference'] ?? 0) * 1000);

  protected readonly water = computed(() => {
    const d = this.difference();
    const left = Y0 + (d / 2) * PX_PER_MM;
    const right = Y0 - (d / 2) * PX_PER_MM;
    const r = (RX - LX) / 2;
    return `M ${LX} ${left} V ${BEND_Y} A ${r} ${r} 0 0 0 ${RX} ${BEND_Y} V ${right}`;
  });

  protected readonly loupes = computed((): Loupe[] => {
    const d = this.difference();
    return [
      { title: 'Коліно ' + this.inlet(), y: PANEL_Y + 40, clip: `lab-mano-l-${this.id}`, ticks: this.ticksAround(d / 2, PANEL_Y + 40) },
      { title: 'Відкрите коліно', y: PANEL_Y + 210, clip: `lab-mano-r-${this.id}`, ticks: this.ticksAround(-d / 2, PANEL_Y + 210) },
    ];
  });

  /** Water under a concave meniscus whose bottom is in the middle of the window. */
  protected meniscus(top: number): string {
    const y = top + WIN_H / 2;
    const l = WIN_X + 62;
    const r = l + 44;
    return `M ${l} ${y - 5} Q ${(l + r) / 2} ${y + 5} ${r} ${y - 5} V ${top + WIN_H} H ${l} Z`;
  }

  /** Scale marks around a level `s` mm (positive downwards from the zero). */
  private ticksAround(s: number, top: number): Loupe['ticks'] {
    const centre = top + WIN_H / 2;
    const ticks = [];
    for (let mm = Math.ceil(s - LOUPE_MM); mm <= Math.floor(s + LOUPE_MM); mm++) {
      const ten = mm % 10 === 0;
      const five = mm % 5 === 0;
      ticks.push({
        mm,
        y: centre + (mm - s) * LOUPE_PX_PER_MM,
        len: ten ? 26 : five ? 18 : 10,
        w: ten ? 1.4 : 0.8,
        label: ten || five ? String(Math.abs(mm)) : null,
      });
    }
    return ticks;
  }
}

export const waterManometerView: InstrumentView = {
  type: 'water-manometer',
  component: WaterManometerView,
  size: { w: W, h: H },
  terminals: () => ({ inlet: { x: LX, y: INLET_Y, dir: 'up' } }),
};
