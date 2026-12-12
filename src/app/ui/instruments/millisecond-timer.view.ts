import { Component, computed, inject, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import { LabSession } from '../bench/lab-session';
import type { InstrumentView } from './view-registry';

const BOX_X = 0;
const BOX_Y = 0;
const BOX_W = 300;
const BOX_H = 190;
/** The photogate cable's jack on the left side of the case. */
const JACK = { x: 0, y: 150 };

/**
 * Timer case: two red displays (periods N and time t, s), three buttons and a jack for the photogate.
 * The power button latches; «Скидання» and «Стоп» are momentary.
 */
@Component({
  selector: 'svg[labMillisecondTimer]',
  host: { overflow: 'visible' },
  template: `
    <!-- Case. -->
    <svg:rect transform="translate(4 6)" [attr.x]="BOX_X" [attr.y]="BOX_Y" [attr.width]="BOX_W" [attr.height]="BOX_H" rx="12" fill="#000" opacity="0.22" />
    <svg:rect [attr.x]="BOX_X" [attr.y]="BOX_Y" [attr.width]="BOX_W" [attr.height]="BOX_H" rx="12" fill="#d6d3d1" />
    <svg:rect [attr.x]="BOX_X + 6" [attr.y]="BOX_Y + 6" [attr.width]="BOX_W - 12" [attr.height]="BOX_H - 12" rx="9" fill="url(#lab-bakelite)" />
    <svg:text [attr.x]="BOX_X + 22" [attr.y]="BOX_Y + 30" font-size="12" fill="#e7e5e4" font-family="ui-sans-serif, system-ui">Мілісекундомір</svg:text>

    @for (f of fields(); track f.label) {
      <svg:text [attr.x]="BOX_X + f.x" [attr.y]="BOX_Y + 52" font-size="10" fill="#a8a29e" font-family="ui-sans-serif, system-ui">{{ f.label }}</svg:text>
      <svg:rect [attr.x]="BOX_X + f.x" [attr.y]="BOX_Y + 58" [attr.width]="f.w" height="46" rx="4" fill="#1a0505" stroke="#000" />
      <svg:text
        [attr.x]="BOX_X + f.x + f.w - 10"
        [attr.y]="BOX_Y + 92"
        text-anchor="end"
        font-size="28"
        fill="#ff3b30"
        font-family="ui-monospace, 'SFMono-Regular', Menlo, monospace"
        [attr.filter]="on() ? 'url(#lab-glow)' : null"
      >
        {{ f.text }}
      </svg:text>
    }

    @for (b of buttons(); track b.id) {
      <svg:g class="cursor-pointer outline-none" role="button" tabindex="0" [attr.aria-label]="b.label" [attr.aria-pressed]="b.pressed" (click)="b.run()" (keydown.enter)="b.run()" (keydown.space)="b.run(); $event.preventDefault()">
        <svg:title>{{ b.title }}</svg:title>
        <svg:circle [attr.cx]="BOX_X + b.x" [attr.cy]="BOX_Y + 138" r="15" fill="#0c0a09" />
        <svg:circle [attr.cx]="BOX_X + b.x" [attr.cy]="BOX_Y + 138" r="12" [attr.fill]="b.color" stroke="#000" stroke-opacity="0.4" />
        <svg:circle [attr.cx]="BOX_X + b.x - 3" [attr.cy]="BOX_Y + 134" r="4" fill="#fff" opacity="0.25" />
        <svg:text [attr.x]="BOX_X + b.x" [attr.y]="BOX_Y + 170" text-anchor="middle" font-size="9" fill="#d6d3d1" font-family="ui-sans-serif, system-ui">{{ b.label }}</svg:text>
      </svg:g>
    }
    <svg:rect [attr.x]="JACK.x - 6" [attr.y]="JACK.y - 7" width="10" height="14" rx="2" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.6" />
    <svg:circle [attr.cx]="BOX_X + 76" [attr.cy]="BOX_Y + 124" r="3" [attr.fill]="on() ? '#22c55e' : '#14532d'" [attr.filter]="on() ? 'url(#lab-glow)' : null" />
  `,
})
export class MillisecondTimerView {
  readonly device = input.required<DeviceSnapshot>();
  private readonly session = inject(LabSession);

  protected readonly JACK = JACK;
  protected readonly BOX_X = BOX_X;
  protected readonly BOX_Y = BOX_Y;
  protected readonly BOX_W = BOX_W;
  protected readonly BOX_H = BOX_H;

  protected readonly on = computed(() => this.device().controls['power'] === 1);

  protected readonly fields = computed(() => {
    const r = this.device().readings;
    const on = this.on();
    return [
      { label: 'N', x: 22, w: 76, text: on ? String(Math.round(r['periods'] ?? 0)) : '' },
      { label: 't, с', x: 110, w: 166, text: on ? (r['time'] ?? 0).toFixed(3) : '' },
    ];
  });

  protected readonly buttons = computed(() => {
    const id = this.device().id;
    const on = this.on();
    return [
      {
        id: 'power',
        x: 52,
        label: 'Мережа',
        title: on ? 'Вимкнути прилад' : 'Увімкнути прилад',
        color: '#b91c1c',
        pressed: on,
        run: () => this.session.setControl(id, 'power', on ? 0 : 1),
      },
      {
        id: 'reset',
        x: 150,
        label: 'Скидання',
        title: 'Обнулити покази; відлік почнеться з наступного перетину променя',
        color: '#57534e',
        pressed: null,
        run: () => this.session.press(id, 'reset'),
      },
      {
        id: 'stop',
        x: 240,
        label: 'Стоп',
        title: 'Зупинити відлік наприкінці поточного періоду',
        color: '#57534e',
        pressed: null,
        run: () => this.session.press(id, 'stop'),
      },
    ];
  });
}

export const millisecondTimerView: InstrumentView = {
  type: 'millisecond-timer',
  component: MillisecondTimerView,
  size: { w: BOX_X + BOX_W, h: BOX_H },
  terminals: () => ({ gate: { x: JACK.x - 6, y: JACK.y, dir: 'left' } }),
};
