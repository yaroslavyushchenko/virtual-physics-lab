import { Component, input } from '@angular/core';

/** Brass binding post. Usage inside an instrument template: `<svg:g labTerminal [x]="35" [y]="20" sign="+" />`. */
@Component({
  selector: 'g[labTerminal]',
  template: `
    <svg:circle [attr.cx]="x()" [attr.cy]="y() + 2" r="11" fill="#000" opacity="0.25" />
    <svg:circle [attr.cx]="x()" [attr.cy]="y()" r="11" fill="url(#lab-brass)" stroke="#5c4310" stroke-width="1" />
    <svg:circle [attr.cx]="x()" [attr.cy]="y()" r="6.5" fill="url(#lab-brass-inner)" stroke="#7a5a18" stroke-width="0.8" />
    <svg:line
      [attr.x1]="x() - 5"
      [attr.y1]="y() + 2"
      [attr.x2]="x() + 5"
      [attr.y2]="y() - 2"
      stroke="#4a3608"
      stroke-width="1.6"
      stroke-linecap="round"
    />
    @if (sign()) {
      <svg:text
        [attr.x]="x() + labelDx()"
        [attr.y]="y() + labelDy()"
        text-anchor="middle"
        font-size="14"
        font-weight="700"
        [attr.fill]="signColor()"
      >
        {{ sign() === '-' ? '−' : sign() }}
      </svg:text>
    }
  `,
})
export class LabTerminal {
  readonly x = input.required<number>();
  readonly y = input.required<number>();
  readonly sign = input('');
  readonly labelDx = input(0);
  readonly labelDy = input(28);

  protected signColor(): string {
    const s = this.sign();
    return s === '+' ? '#ef4444' : s === '-' ? '#93c5fd' : '#e7e5e4';
  }
}
