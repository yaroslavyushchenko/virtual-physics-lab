import { Component, computed, input } from '@angular/core';
import type { DeviceSnapshot } from '../../engine';
import type { Direction, Point } from '../instruments/view-registry';

/** A symbol pin in the symbol's own frame (drawn horizontally, centred on 0,0). */
export interface SymbolPin extends Point {
  readonly dir: Direction;
}

/** Ends of the rheochord body; its pins sit RHEO_LEAD further out. */
const RHEO_HALF = 70;
const RHEO_LEAD = 20;

/**
 * Pins of the circuit symbol (ДСТУ / ЄСКД style) for each device type, or null when there is no symbol.
 * The rheochord slider pin follows the contact position.
 */
export function symbolPins(device: DeviceSnapshot, live = true): Readonly<Record<string, SymbolPin>> | null {
  switch (device.type) {
    case 'battery':
    case 'standard-cell':
      return { '+': { x: -30, y: 0, dir: 'left' }, '-': { x: 30, y: 0, dir: 'right' } };
    case 'galvanometer':
    case 'voltmeter':
    case 'ammeter':
      return { '+': { x: -30, y: 0, dir: 'left' }, '-': { x: 30, y: 0, dir: 'right' } };
    case 'resistor':
    case 'resistance-box':
    case 'key':
      return { a: { x: -30, y: 0, dir: 'left' }, b: { x: 30, y: 0, dir: 'right' } };
    case 'selector-switch':
      return {
        common: { x: -30, y: 0, dir: 'left' },
        '1': { x: 30, y: -12, dir: 'right' },
        '2': { x: 30, y: 12, dir: 'right' },
      };
    case 'rheochord':
      return {
        A: { x: -RHEO_HALF - RHEO_LEAD, y: 0, dir: 'left' },
        B: { x: RHEO_HALF + RHEO_LEAD, y: 0, dir: 'right' },
        slider: { x: live ? rheoSliderX(device) : 0, y: -30, dir: 'up' },
      };
    default:
      return null;
  }
}

function rheoSliderX(d: DeviceSnapshot): number {
  const L = d.params['L'] ?? 0.3;
  const x = Math.min(1, Math.max(0, (d.controls['position'] ?? 0) / L));
  return -RHEO_HALF + 2 * RHEO_HALF * x;
}

/** Half-extent of the drawn symbol, for fitting badges and keeping labels clear of it. */
export function symbolHalfSize(type: string): { w: number; h: number } {
  if (type === 'rheochord') return { w: RHEO_HALF + RHEO_LEAD, h: 30 };
  if (type === 'selector-switch') return { w: 30, h: 16 };
  if (type === 'galvanometer' || type === 'voltmeter' || type === 'ammeter') return { w: 30, h: 15 };
  return { w: 30, h: 15 };
}

/**
 * Circuit symbol drawn in currentColor. Usage: `<svg:g labSymbol [device]="d" />`.
 * By default it is drawn as in a textbook (switches open, contact in the middle);
 * with [live]="true" switches show their current state and the rheochord shows where the contact is.
 */
@Component({
  selector: 'g[labSymbol]',
  host: { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' },
  template: `
    @switch (device().type) {
      @case ('battery') {
        <svg:path d="M-30 0 H-4 M4 0 H30" />
        <svg:path d="M-4 -15 V15" />
        <svg:path d="M4 -8 V8" stroke-width="4.5" stroke-linecap="butt" />
        <svg:text x="-14" y="-9" font-size="11" stroke="none" fill="currentColor" text-anchor="middle">+</svg:text>
      }
      @case ('standard-cell') {
        <svg:path d="M-30 0 H-4 M4 0 H30" />
        <svg:path d="M-4 -15 V15" />
        <svg:path d="M4 -8 V8" stroke-width="4.5" stroke-linecap="butt" />
        <svg:text x="-14" y="-9" font-size="11" stroke="none" fill="currentColor" text-anchor="middle">+</svg:text>
      }
      @case ('galvanometer') {
        <svg:path d="M-30 0 H-14 M14 0 H30" />
        <svg:circle r="14" />
        <svg:path d="M-8 8 L8 -8" stroke-width="1.6" />
        <svg:path d="M8 -8 L2.5 -7 M8 -8 L7 -2.5" stroke-width="1.6" />
      }
      @case ('voltmeter') {
        <svg:path d="M-30 0 H-14 M14 0 H30" />
        <svg:circle r="14" />
        <svg:text y="5" font-size="14" stroke="none" fill="currentColor" text-anchor="middle" font-weight="600">V</svg:text>
      }
      @case ('ammeter') {
        <svg:path d="M-30 0 H-14 M14 0 H30" />
        <svg:circle r="14" />
        <svg:text y="5" font-size="14" stroke="none" fill="currentColor" text-anchor="middle" font-weight="600">A</svg:text>
      }
      @case ('resistor') {
        <svg:path d="M-30 0 H-18 M18 0 H30" />
        <svg:rect x="-18" y="-7" width="36" height="14" />
      }
      @case ('resistance-box') {
        <svg:path d="M-30 0 H-18 M18 0 H30" />
        <svg:rect x="-18" y="-7" width="36" height="14" />
        <svg:path d="M-14 13 L14 -13" stroke-width="1.6" />
        <svg:path d="M14 -13 L8 -12 M14 -13 L13 -7" stroke-width="1.6" />
      }
      @case ('key') {
        <svg:path d="M-30 0 H-12 M12 0 H30" />
        <svg:circle cx="-12" r="2.2" fill="currentColor" />
        <svg:circle cx="12" r="2.2" fill="currentColor" />
        <svg:path [attr.d]="closed() ? 'M-12 0 L12 0' : 'M-12 0 L9 -12'" />
      }
      @case ('selector-switch') {
        <svg:path d="M-30 0 H-12 M14 -12 H30 M14 12 H30" />
        <svg:circle cx="-12" r="2.2" fill="currentColor" />
        <svg:circle cx="14" cy="-12" r="2.2" fill="currentColor" />
        <svg:circle cx="14" cy="12" r="2.2" fill="currentColor" />
        <svg:path [attr.d]="bladePath()" />
        <svg:text x="20" y="-17" font-size="9" stroke="none" fill="currentColor">1</svg:text>
        <svg:text x="20" y="25" font-size="9" stroke="none" fill="currentColor">2</svg:text>
      }
      @case ('rheochord') {
        <svg:path [attr.d]="'M' + -pinR + ' 0 H' + -half + ' M' + half + ' 0 H' + pinR" />
        <svg:rect [attr.x]="-half" y="-7" [attr.width]="2 * half" height="14" />
        <svg:path [attr.d]="'M' + sliderX() + ' -30 V-8'" />
        <svg:path [attr.d]="'M' + (sliderX() - 4) + ' -15 L' + sliderX() + ' -8 L' + (sliderX() + 4) + ' -15'" />
        <svg:text [attr.x]="-half + 4" y="22" font-size="11" stroke="none" fill="currentColor" font-style="italic">A</svg:text>
        <svg:text [attr.x]="half - 4" y="22" font-size="11" stroke="none" fill="currentColor" font-style="italic" text-anchor="end">B</svg:text>
        <svg:text [attr.x]="sliderX() + 6" y="-20" font-size="11" stroke="none" fill="currentColor" font-style="italic">C</svg:text>
      }
    }
  `,
})
export class LabSymbol {
  readonly device = input.required<DeviceSnapshot>();
  readonly live = input(false);
  protected readonly half = RHEO_HALF;
  protected readonly pinR = RHEO_HALF + RHEO_LEAD;

  protected readonly closed = computed(() => this.live() && this.device().controls['closed'] === 1);
  protected readonly sliderX = computed(() => (this.live() ? rheoSliderX(this.device()) : 0));
  /** Neutral: the blade stops short of both contacts, so the gap is obvious. */
  protected readonly bladePath = computed(() => {
    const p = this.live() ? this.device().controls['position'] : 0;
    return p === 1 ? 'M-12 0 L14 -12' : p === 2 ? 'M-12 0 L14 12' : 'M-12 0 L2 0';
  });
}
