import { Component, input } from '@angular/core';

/** Engraved name plate (E, K₁, G …). */
@Component({
  selector: 'g[labPlate]',
  template: `
    <svg:rect
      [attr.x]="x()"
      [attr.y]="y()"
      [attr.width]="width()"
      height="22"
      rx="4"
      fill="url(#lab-plate)"
      stroke="#9c8a5a"
      stroke-width="0.8"
    />
    <svg:text
      [attr.x]="x() + width() / 2"
      [attr.y]="y() + 15.5"
      text-anchor="middle"
      font-size="13"
      font-weight="600"
      fill="#2b2410"
      font-family="Georgia, 'Times New Roman', serif"
    >
      {{ text() }}
    </svg:text>
  `,
})
export class LabPlate {
  readonly x = input.required<number>();
  readonly y = input.required<number>();
  readonly width = input(44);
  readonly text = input.required<string>();
}
