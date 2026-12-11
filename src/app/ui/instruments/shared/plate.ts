import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../../engine';
import { LabSymbol, symbolHalfSize, symbolPins } from '../../schematic/symbols';

const H = 22;
const PAD = 7;
const GAP = 6;
/** Height the circuit symbol is fitted into. */
const SYMBOL_H = 15;

/**
 * Engraved name plate: the device's letter (E, K₁, G …) and, when `device` is given, its circuit symbol
 * after a thin divider, so the bench and the schematic use the same names and pictures.
 * The plate is centred in the slot [x, x + width] (or starts at x with align="start") and grows to fit.
 */
@Component({
  selector: 'g[labPlate]',
  imports: [LabSymbol],
  template: `
    <svg:g [attr.transform]="'translate(' + left() + ' ' + y() + ')'">
      <svg:rect [attr.width]="layout().w" [attr.height]="H" rx="4" fill="url(#lab-plate)" stroke="#9c8a5a" stroke-width="0.8" />
      <svg:text
        [attr.x]="PAD"
        y="15.5"
        font-size="13"
        font-weight="600"
        fill="#2b2410"
        font-family="Georgia, 'Times New Roman', serif"
      >
        {{ main() }}<svg:tspan baseline-shift="sub" font-size="10">{{ sub() }}</svg:tspan>
      </svg:text>
      @if (layout().symbol; as s) {
        <svg:line [attr.x1]="s.divider" y1="5" [attr.x2]="s.divider" [attr.y2]="H - 5" stroke="#9c8a5a" stroke-width="0.8" />
        <svg:g [attr.transform]="'translate(' + s.cx + ' ' + H / 2 + ') scale(' + s.scale + ')'" style="color: #2b2410">
          <svg:g labSymbol [device]="device()!" />
        </svg:g>
      }
    </svg:g>
  `,
})
export class LabPlate {
  readonly x = input.required<number>();
  readonly y = input.required<number>();
  readonly width = input(44);
  readonly text = input.required<string>();
  readonly device = input<DeviceSnapshot>();
  readonly align = input<'center' | 'start'>('center');

  protected readonly H = H;
  protected readonly PAD = PAD;

  /** "R_д" is drawn as R with a subscript д. */
  protected readonly main = computed(() => this.text().split('_')[0] ?? '');
  protected readonly sub = computed(() => this.text().split('_').slice(1).join('_'));

  protected readonly layout = computed(() => {
    const textW = this.main().length * 8.6 + this.sub().length * 6.2;
    const d = this.device();
    if (!d || !symbolPins(d)) return { w: Math.max(this.width(), textW + 2 * PAD), symbol: null };
    const half = symbolHalfSize(d.type);
    const scale = Math.min(0.55, SYMBOL_H / (2 * half.h));
    const symbolW = 2 * half.w * scale;
    const divider = PAD + textW + GAP;
    return {
      w: divider + GAP + symbolW + PAD,
      symbol: { divider, cx: divider + GAP + symbolW / 2, scale },
    };
  });

  protected readonly left = computed(() =>
    this.align() === 'start' ? this.x() : this.x() + this.width() / 2 - this.layout().w / 2,
  );
}
