import { Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { fromSI, toSI, type DeviceSnapshot } from '../../engine';
import { LabSession } from '../bench/lab-session';
import { toLocal } from './shared/svg-pointer';
import type { InstrumentView } from './view-registry';

const W = 1020;
const H = 930;
/** Pixels per millimetre of the pendulum and its stand. */
const PX = 1.2;
/** The support pad under the knife edge. */
const PIV_X = 360;
const PIV_Y = 200;
const POST_X = 18;
const BASE_Y = 880;
/** Angle scale: an arc this far under the pivot, ±ARC_SPAN degrees. */
const ARC_R = 200 * PX;
const ARC_SPAN = 20;

/** Height of a prism clamp along the rod, mm. */
const CLAMP_H = 10;

const PANEL_X = 680;
const PANEL_Y = 40;
const PANEL_W = 320;
const PANEL_H = 306;
/** Magnifier: ±LOUPE_W/2 px of the rod scale around the weight's pointer at LOUPE_PX_PER_MM. */
const LOUPE_X = PANEL_X + 16;
const LOUPE_Y = PANEL_Y + 40;
const LOUPE_W = PANEL_W - 32;
const LOUPE_H = 54;
const LOUPE_PX_PER_MM = 8;

const deg = (rad: number) => (rad * 180) / Math.PI;

/** Point on the angle scale at radius r, angle a in degrees (positive to the right). */
const arcPoint = (r: number, a: number) => ({
  x: PIV_X + r * Math.sin((a * Math.PI) / 180),
  y: PIV_Y + r * Math.cos((a * Math.PI) / 180),
});

/**
 * Stand with a bracket, an angle scale and the pendulum hanging on it. Drag the rod sideways to deflect it,
 * let go to release it. The weight B₁ is moved with « ‹ › » and read through the magnifier; moving it and
 * changing the pivot point need the pendulum at rest.
 */
@Component({
  selector: 'svg[labReversiblePendulum]',
  host: { overflow: 'visible' },
  template: `
    <!-- Stand: base, post and the bracket with the support pad. -->
    <svg:rect transform="translate(4 6)" x="0" [attr.y]="BASE_Y" width="330" height="40" rx="6" fill="#000" opacity="0.22" />
    <svg:rect x="0" [attr.y]="BASE_Y" width="330" height="40" rx="6" fill="url(#lab-bakelite)" />
    <svg:rect [attr.x]="POST_X" y="24" width="26" [attr.height]="BASE_Y - 20" rx="3" fill="url(#lab-steel-rod)" />
    <svg:rect [attr.x]="POST_X - 6" [attr.y]="PIV_Y - 22" width="38" height="44" rx="4" fill="url(#lab-bakelite)" />
    <svg:rect [attr.x]="POST_X + 30" [attr.y]="PIV_Y + 2" [attr.width]="PIV_X - POST_X - 6" height="14" rx="2" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.8" />
    <svg:rect [attr.x]="PIV_X - 22" [attr.y]="PIV_Y" width="44" height="6" rx="1" fill="#292524" />

    <!-- Bracket from the post for the photogate; the gate is clamped at its end, on the rod's path. -->
    <svg:rect [attr.x]="POST_X + 26" [attr.y]="gateY() - 6" [attr.width]="PIV_X - POST_X - 50" height="12" rx="2" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.6" />

    <!-- Angle scale on a bar from the post. -->
    <svg:rect [attr.x]="POST_X + 26" [attr.y]="arcLeft.y - 5" [attr.width]="arcLeft.x - POST_X - 20" height="10" rx="2" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.6" />
    <svg:path [attr.d]="arcBand" fill="#f4ecd6" stroke="#b9a678" stroke-width="0.8" />
    @for (t of arcTicks; track t.a) {
      <svg:line [attr.x1]="t.x1" [attr.y1]="t.y1" [attr.x2]="t.x2" [attr.y2]="t.y2" stroke="#292524" [attr.stroke-width]="t.major ? 1.1 : 0.6" />
      @if (t.label) {
        <svg:text [attr.x]="t.lx" [attr.y]="t.ly" text-anchor="middle" font-size="11" fill="#292524" font-family="Georgia, serif">{{ t.label }}</svg:text>
      }
    }

    <!-- The pendulum, drawn in millimetres from the knife edge of O₁. -->
    <svg:g
      [attr.transform]="rodTransform()"
      class="outline-none"
      [class.cursor-grab]="!dragging()"
      [class.cursor-grabbing]="dragging()"
      role="slider"
      tabindex="0"
      aria-label="Маятник: перетягніть убік і відпустіть"
      [attr.aria-valuetext]="angleText()"
      (pointerdown)="startDrag($event)"
      (pointermove)="drag($event)"
      (pointerup)="endDrag($event)"
      (pointercancel)="endDrag($event)"
      (keydown)="onKey($event)"
    >
      <svg:title>Перетягніть маятник убік і відпустіть</svg:title>
      <svg:rect [attr.x]="-geo().r - 10" [attr.y]="-geo().top - 10" [attr.width]="2 * geo().r + 20" [attr.height]="geo().length + 20" fill="transparent" />
      <svg:rect x="-6" [attr.y]="-geo().top" width="12" [attr.height]="geo().length" rx="3" fill="url(#lab-steel-rod)" stroke="#44403c" stroke-width="0.4" />
      @for (t of rodTicks(); track t.y) {
        <svg:line x1="-6" [attr.y1]="t.y" [attr.x2]="-6 + t.len" [attr.y2]="t.y" stroke="#1c1917" [attr.stroke-width]="t.major ? 0.6 : 0.35" />
      }

      <!-- Prisms: a clamp around the rod with a steel knife edge facing the other prism. -->
      @for (k of knives(); track k.y) {
        <svg:rect x="-15" [attr.y]="k.clampY" width="30" [attr.height]="CLAMP_H" rx="2.5" fill="url(#lab-metal)" stroke="#292524" stroke-width="0.6" />
        <svg:path [attr.d]="k.blade" fill="url(#lab-steel-rod)" stroke="#292524" stroke-width="0.6" stroke-linejoin="round" />
      }

      <!-- Weights: biconical discs with a clamping sleeve and a screw. -->
      @for (w of weights(); track w.name) {
        <svg:path [attr.d]="lens()" [attr.transform]="'translate(0 ' + w.y + ')'" [attr.fill]="w.fill" [attr.stroke]="w.stroke" stroke-width="0.6" />
        <svg:path [attr.d]="'M ' + -geo().r + ' ' + w.y + ' H ' + geo().r" [attr.stroke]="w.stroke" stroke-opacity="0.5" stroke-width="0.6" />
        <svg:rect x="-10" [attr.y]="w.y - geo().h / 2 - 5" width="20" [attr.height]="geo().h + 10" rx="2" [attr.fill]="w.fill" [attr.stroke]="w.stroke" stroke-width="0.6" />
        <svg:rect x="10" [attr.y]="w.y - 2.5" width="6" height="5" rx="1" fill="url(#lab-metal)" stroke="#292524" stroke-width="0.4" />
      }
    </svg:g>

    <!-- Names of the prisms and weights, upright beside them. -->
    @for (l of labels(); track l.text) {
      <svg:text [attr.x]="l.x" [attr.y]="l.y" font-size="17" font-weight="600" fill="#f5f5f4" stroke="#1c1917" stroke-opacity="0.55" stroke-width="3" paint-order="stroke" font-family="Georgia, serif" pointer-events="none">{{ l.text }}</svg:text>
    }

    <!-- Control panel. -->
    <svg:rect transform="translate(4 6)" [attr.x]="PANEL_X" [attr.y]="PANEL_Y" [attr.width]="PANEL_W" [attr.height]="PANEL_H" rx="10" fill="#000" opacity="0.22" />
    <svg:rect [attr.x]="PANEL_X" [attr.y]="PANEL_Y" [attr.width]="PANEL_W" [attr.height]="PANEL_H" rx="10" fill="url(#lab-wood)" />
    <svg:rect [attr.x]="PANEL_X" [attr.y]="PANEL_Y" [attr.width]="PANEL_W" [attr.height]="PANEL_H" rx="10" fill="url(#lab-grain)" />
    <svg:text [attr.x]="PANEL_X + 16" [attr.y]="PANEL_Y + 26" font-size="12" fill="#fdf6e3" font-family="Georgia, serif">Лупа: шкала X біля тягарця B₁, мм</svg:text>

    <svg:clipPath [attr.id]="clipId">
      <svg:rect [attr.x]="LOUPE_X" [attr.y]="LOUPE_Y" [attr.width]="LOUPE_W" [attr.height]="LOUPE_H" rx="6" />
    </svg:clipPath>
    <svg:rect [attr.x]="LOUPE_X - 3" [attr.y]="LOUPE_Y - 3" [attr.width]="LOUPE_W + 6" [attr.height]="LOUPE_H + 6" rx="8" fill="url(#lab-metal)" stroke="#44403c" stroke-width="0.8" />
    <svg:g [attr.clip-path]="'url(#' + clipId + ')'">
      <svg:rect [attr.x]="LOUPE_X" [attr.y]="LOUPE_Y" [attr.width]="LOUPE_W" [attr.height]="LOUPE_H" fill="#d6d3d1" />
      @for (t of loupeTicks(); track t.mm) {
        <svg:line [attr.x1]="t.x" [attr.y1]="LOUPE_Y" [attr.x2]="t.x" [attr.y2]="LOUPE_Y + t.h" stroke="#1c1917" [attr.stroke-width]="t.w" />
        @if (t.label !== null) {
          <svg:text [attr.x]="t.x" [attr.y]="LOUPE_Y + LOUPE_H - 6" text-anchor="middle" font-size="12" fill="#1c1917" font-family="Georgia, serif">{{ t.label }}</svg:text>
        }
      }
      <svg:path [attr.d]="pointerPath" fill="#b91c1c" />
      <svg:rect [attr.x]="LOUPE_X" [attr.y]="LOUPE_Y" [attr.width]="LOUPE_W" [attr.height]="LOUPE_H" fill="url(#lab-glass)" pointer-events="none" />
    </svg:g>

    <svg:text [attr.x]="PANEL_X + PANEL_W / 2" [attr.y]="PANEL_Y + 124" text-anchor="middle" font-size="12" fill="#fdf6e3" font-family="Georgia, serif">Тягарець B₁</svg:text>
    @for (b of moveButtons; track b.label) {
      <svg:g
        role="button"
        [attr.aria-label]="b.aria"
        [attr.aria-disabled]="!canMove(b.dir)"
        [class.cursor-pointer]="canMove(b.dir)"
        [attr.opacity]="canMove(b.dir) ? 1 : 0.45"
        (click)="move(b.dir, b.size)"
      >
        <svg:title>{{ swinging() ? 'Спершу зупиніть маятник' : b.aria }}</svg:title>
        <svg:rect [attr.x]="PANEL_X + b.x" [attr.y]="PANEL_Y + 134" width="56" height="32" rx="6" fill="url(#lab-bakelite)" stroke="#000" stroke-opacity="0.3" />
        <svg:text [attr.x]="PANEL_X + b.x + 28" [attr.y]="PANEL_Y + 156" text-anchor="middle" font-size="16" font-weight="700" fill="#e7e5e4">{{ b.label }}</svg:text>
      </svg:g>
    }

    <svg:text [attr.x]="PANEL_X + PANEL_W / 2" [attr.y]="PANEL_Y + 192" text-anchor="middle" font-size="12" fill="#fdf6e3" font-family="Georgia, serif">Точка підвісу</svg:text>
    <svg:rect [attr.x]="PANEL_X + 14" [attr.y]="PANEL_Y + 200" [attr.width]="PANEL_W - 28" height="36" rx="7" fill="#1c1917" opacity="0.35" />
    @for (o of pivotOptions; track o.value) {
      <svg:g
        role="radio"
        [attr.aria-checked]="prism() === o.value"
        [attr.aria-disabled]="swinging() && prism() !== o.value"
        [class.cursor-pointer]="!swinging() && prism() !== o.value"
        [attr.opacity]="swinging() && prism() !== o.value ? 0.45 : 1"
        (click)="choosePivot(o.value)"
      >
        <svg:title>{{ swinging() && prism() !== o.value ? 'Спершу зупиніть маятник' : 'Підвісити маятник на призму ' + o.prism }}</svg:title>
        <svg:rect [attr.x]="PANEL_X + o.x" [attr.y]="PANEL_Y + 202" width="136" height="32" rx="6" [attr.fill]="prism() === o.value ? '#f4ecd6' : 'url(#lab-bakelite)'" stroke="#000" stroke-opacity="0.3" />
        <svg:text [attr.x]="PANEL_X + o.x + 68" [attr.y]="PANEL_Y + 223" text-anchor="middle" font-size="13" [attr.fill]="prism() === o.value ? '#1c1917' : '#e7e5e4'">{{ o.label }}</svg:text>
      </svg:g>
    }

    <svg:g
      role="button"
      aria-label="Зупинити"
      [attr.aria-disabled]="!swinging()"
      [class.cursor-pointer]="swinging()"
      [attr.opacity]="swinging() ? 1 : 0.45"
      (click)="swinging() && stop()"
    >
      <svg:title>Зупинити маятник рукою</svg:title>
      <svg:rect [attr.x]="PANEL_X + PANEL_W / 2 - 68" [attr.y]="PANEL_Y + 254" width="136" height="32" rx="6" fill="url(#lab-bakelite)" stroke="#000" stroke-opacity="0.3" />
      <svg:text [attr.x]="PANEL_X + PANEL_W / 2" [attr.y]="PANEL_Y + 275" text-anchor="middle" font-size="13" fill="#e7e5e4">Зупинити</svg:text>
    </svg:g>
  `,
})
export class ReversiblePendulumView {
  readonly device = input.required<DeviceSnapshot>();
  protected readonly gateY = computed(() => gateY(this.device()));
  private readonly session = inject(LabSession);
  private readonly host: SVGSVGElement = inject(ElementRef).nativeElement;

  protected readonly W = W;
  protected readonly BASE_Y = BASE_Y;
  protected readonly POST_X = POST_X;
  protected readonly PIV_X = PIV_X;
  protected readonly PIV_Y = PIV_Y;
  protected readonly PANEL_X = PANEL_X;
  protected readonly PANEL_Y = PANEL_Y;
  protected readonly PANEL_W = PANEL_W;
  protected readonly PANEL_H = PANEL_H;
  protected readonly LOUPE_X = LOUPE_X;
  protected readonly LOUPE_Y = LOUPE_Y;
  protected readonly LOUPE_W = LOUPE_W;
  protected readonly LOUPE_H = LOUPE_H;
  protected readonly clipId = `lab-pendulum-loupe-${Math.random().toString(36).slice(2, 8)}`;
  protected readonly dragging = signal(false);

  protected readonly arcLeft = arcPoint(ARC_R, -ARC_SPAN);
  protected readonly arcBand = (() => {
    const a = arcPoint(ARC_R - 10, -ARC_SPAN);
    const b = arcPoint(ARC_R - 10, ARC_SPAN);
    const c = arcPoint(ARC_R + 16, ARC_SPAN);
    const d = arcPoint(ARC_R + 16, -ARC_SPAN);
    return `M ${a.x} ${a.y} A ${ARC_R - 10} ${ARC_R - 10} 0 0 0 ${b.x} ${b.y} L ${c.x} ${c.y} A ${ARC_R + 16} ${ARC_R + 16} 0 0 1 ${d.x} ${d.y} Z`;
  })();
  protected readonly arcTicks = Array.from({ length: 2 * ARC_SPAN + 1 }, (_, i) => {
    const a = i - ARC_SPAN;
    const major = a % 5 === 0;
    const p1 = arcPoint(ARC_R - 10, a);
    const p2 = arcPoint(ARC_R - 10 + (major ? 12 : 6), a);
    const l = arcPoint(ARC_R + 11, a);
    return { a, major, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, lx: l.x, ly: l.y + 3, label: major ? String(Math.abs(a)) : null };
  });

  protected readonly prism = computed(() => this.device().controls['prism'] ?? 1);
  protected readonly swinging = computed(() => this.device().controls['released'] === 1);

  /** Pendulum geometry in millimetres; y runs along the rod from O₁ towards O₂. */
  protected readonly geo = computed(() => {
    const p = this.device().params;
    const mm = (key: string, fallback: number) => fromSI(p[key] ?? toSI(fallback, 'mm'), 'mm');
    const L = mm('L', 400);
    const X = fromSI(this.device().controls['position'] ?? 0.01, 'mm');
    return {
      L,
      top: mm('rodTop', 120),
      length: mm('rodLength', 580),
      r: mm('weightRadius', 50),
      h: mm('weightThickness', 16),
      zero: mm('scaleZero', 10),
      b1y: -(mm('scaleZero', 10) + X),
      b2y: L - mm('b2', 100),
    };
  });

  protected readonly rodTransform = computed(() => {
    const theta = deg(this.device().state['theta'] ?? 0);
    const flip = this.prism() === 2 ? ` rotate(180) translate(0 ${-this.geo().L})` : '';
    return `translate(${PIV_X} ${PIV_Y}) rotate(${-theta}) scale(${PX})${flip}`;
  });

  /** Engraved scale of X on the rod from its zero to the end, every 5 mm, longer every 10 mm. */
  protected readonly rodTicks = computed(() => {
    const { top, zero } = this.geo();
    return Array.from({ length: Math.floor((top - zero) / 5) + 1 }, (_, i) => ({
      y: -zero - i * 5,
      major: i % 2 === 0,
      len: i % 2 === 0 ? 6 : 3.5,
    }));
  });

  protected readonly CLAMP_H = CLAMP_H;

  /** Knife edges at y = 0 (O₁) and y = L (O₂), each in a clamp on the side away from the other prism. */
  protected readonly knives = computed(() => {
    const L = this.geo().L;
    return [
      { y: 0, clampY: -CLAMP_H, blade: 'M -22 -5 L 22 -5 L 0 4 Z' },
      { y: L, clampY: L, blade: `M -22 ${L + 5} L 22 ${L + 5} L 0 ${L - 4} Z` },
    ];
  });

  protected readonly weights = computed(() => [
    { name: 'B₁', y: this.geo().b1y, fill: 'url(#lab-bronze)', stroke: '#3b2508' },
    { name: 'B₂', y: this.geo().b2y, fill: 'url(#lab-steel-rod)', stroke: '#292524' },
  ]);

  /** Where a point of the pendulum (mm, in its own frame) is on the bench, following the rod's transform. */
  private place(x: number, y: number): { x: number; y: number } {
    const flipped = this.prism() === 2;
    const lx = (flipped ? -x : x) * PX;
    const ly = (flipped ? this.geo().L - y : y) * PX;
    const a = -(this.device().state['theta'] ?? 0);
    return { x: PIV_X + lx * Math.cos(a) - ly * Math.sin(a), y: PIV_Y + lx * Math.sin(a) + ly * Math.cos(a) };
  }

  protected readonly labels = computed(() => {
    const { L, r, b1y, b2y } = this.geo();
    const beside = (y: number, dx: number, text: string) => {
      const p = this.place(0, y);
      return { x: p.x + dx, y: p.y + 6, text };
    };
    return [
      beside(0, 34, 'O₁'),
      beside(L, 34, 'O₂'),
      beside(b1y, r * PX + 10, 'B₁'),
      beside(b2y, r * PX + 10, 'B₂'),
    ];
  });

  /** A biconical weight around the rod, centred at 0. */
  protected readonly lens = computed(() => {
    const { r, h } = this.geo();
    const hub = 10;
    return `M ${-r} 0 L ${-hub} ${-h / 2} L ${hub} ${-h / 2} L ${r} 0 L ${hub} ${h / 2} L ${-hub} ${h / 2} Z`;
  });

  protected readonly angleText = computed(() => `${Math.round(deg(this.device().state['theta'] ?? 0))}°`);

  /** The rod's scale of X under the magnifier; its zero is `scaleZero` beyond O₁. */
  protected readonly loupeTicks = computed(() => {
    const X = fromSI(this.device().controls['position'] ?? 0, 'mm');
    const { top, zero } = this.geo();
    const centre = LOUPE_X + LOUPE_W / 2;
    const half = LOUPE_W / 2 / LOUPE_PX_PER_MM;
    const from = Math.max(0, Math.ceil(X - half));
    const to = Math.min(Math.floor(top - zero), Math.floor(X + half));
    const ticks = [];
    for (let mm = from; mm <= to; mm++) {
      const ten = mm % 10 === 0;
      const five = mm % 5 === 0;
      ticks.push({ mm, x: centre + (mm - X) * LOUPE_PX_PER_MM, h: ten ? 24 : five ? 16 : 10, w: ten ? 1.4 : 0.8, label: ten ? String(mm) : null });
    }
    return ticks;
  });

  /** The weight's pointer mark, fixed in the middle of the magnifier. */
  protected readonly pointerPath = (() => {
    const x = LOUPE_X + LOUPE_W / 2;
    return `M ${x - 0.8} ${LOUPE_Y} H ${x + 0.8} V ${LOUPE_Y + 34} H ${x - 0.8} Z`;
  })();

  protected readonly moveButtons = [
    { label: '«', x: 24, dir: -1 as const, size: 'coarse' as const, aria: 'Ближче до призми O₁ на 10 мм' },
    { label: '‹', x: 90, dir: -1 as const, size: 'fine' as const, aria: 'Ближче до призми O₁ на 1 мм' },
    { label: '›', x: 174, dir: 1 as const, size: 'fine' as const, aria: 'Далі від призми O₁ на 1 мм' },
    { label: '»', x: 240, dir: 1 as const, size: 'coarse' as const, aria: 'Далі від призми O₁ на 10 мм' },
  ];

  protected readonly pivotOptions = [
    { value: 1, x: 16, label: 'Перша (O₁)', prism: 'O₁' },
    { value: 2, x: 168, label: 'Друга (O₂)', prism: 'O₂' },
  ];

  protected canMove(dir: 1 | -1): boolean {
    if (this.swinging()) return false;
    const spec = this.session.continuousSpec(this.device().id, 'position');
    const X = this.device().controls['position'] ?? 0;
    return dir > 0 ? X < toSI(spec.max, 'mm') - 1e-9 : X > toSI(spec.min, 'mm') + 1e-9;
  }

  protected move(dir: 1 | -1, size: 'coarse' | 'fine'): void {
    if (!this.canMove(dir)) return;
    this.session.nudge(this.device().id, 'position', dir, size);
  }

  protected choosePivot(prism: number): void {
    if (this.swinging() || this.prism() === prism) return;
    const id = this.device().id;
    this.session.setControl(id, 'angle', 0);
    this.session.setControl(id, 'prism', prism);
  }

  protected stop(): void {
    const id = this.device().id;
    this.session.setControl(id, 'angle', 0);
    this.session.setControl(id, 'released', 0);
  }

  protected startDrag(e: PointerEvent): void {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    this.dragging.set(true);
    this.session.setControl(this.device().id, 'released', 0);
    this.drag(e);
  }

  protected drag(e: PointerEvent): void {
    if (!this.dragging()) return;
    const p = toLocal(this.host, e);
    const dy = p.y - PIV_Y;
    if (dy < 20) return;
    const spec = this.session.continuousSpec(this.device().id, 'angle');
    const angle = Math.max(spec.min, Math.min(spec.max, deg(Math.atan2(p.x - PIV_X, dy))));
    this.session.setControl(this.device().id, 'angle', toSI(angle, 'deg'));
  }

  protected endDrag(e: PointerEvent): void {
    if (!this.dragging()) return;
    (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    this.dragging.set(false);
    this.session.setControl(this.device().id, 'released', 1);
  }

  /** ← → deflect by a degree while holding, Enter or Space lets go. */
  protected onKey(e: KeyboardEvent): void {
    const id = this.device().id;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const current = this.swinging() ? 0 : (this.device().controls['angle'] ?? 0);
      this.session.setControl(id, 'released', 0);
      this.session.setControl(id, 'angle', current + toSI(e.key === 'ArrowRight' ? 1 : -1, 'deg'));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.session.setControl(id, 'released', this.swinging() ? 0 : 1);
    }
  }
}

/** Height of the photogate's beam on the stand, from the stand's own parameter. */
function gateY(device: DeviceSnapshot): number {
  return PIV_Y + fromSI(device.params['gateDepth'] ?? 0.36, 'mm') * PX;
}

export const reversiblePendulumView: InstrumentView = {
  type: 'reversible-pendulum',
  component: ReversiblePendulumView,
  size: { w: W, h: H },
  terminals: (device) => ({ gate: { x: PIV_X, y: gateY(device), dir: 'up' } }),
};
