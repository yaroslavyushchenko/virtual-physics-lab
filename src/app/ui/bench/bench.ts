import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { parseAddress } from '../../engine';
import '../instruments';
import { LabDefs } from '../instruments/shared/defs';
import { findView, type Direction, type TerminalAnchor } from '../instruments/view-registry';
import { LabSession } from './lab-session';

const WIRE_COLORS = ['#dc2626', '#1f2937', '#2563eb', '#ca8a04', '#16a34a', '#9333ea', '#0891b2'];
const UNIT: Record<Direction, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/**
 * Lab bench: places instruments from the lab layout and draws flexible wires between terminals.
 * Wires are drawn beneath the instruments so they never cover dials, knobs or labels.
 */
@Component({
  selector: 'lab-bench',
  imports: [NgComponentOutlet, LabDefs],
  host: { class: 'block' },
  template: `
    @if (size(); as s) {
      <svg
        [attr.viewBox]="'0 0 ' + s.w + ' ' + s.h"
        class="block h-auto w-full touch-none rounded-xl shadow-inner ring-1 ring-zinc-950/10 select-none"
        role="img"
        [attr.aria-label]="'Лабораторний стіл: ' + session.lab()?.title"
      >
        <defs labDefs />
        <rect [attr.width]="s.w" [attr.height]="s.h" fill="url(#lab-bench-texture)" />

        <g pointer-events="none">
          @for (w of wires(); track w.key) {
            <path [attr.d]="w.d" transform="translate(3 5)" fill="none" stroke="#000" stroke-opacity="0.22" stroke-width="6" stroke-linecap="round" />
            <path [attr.d]="w.d" fill="none" [attr.stroke]="w.color" stroke-width="4.5" stroke-linecap="round" />
            <path [attr.d]="w.d" fill="none" stroke="#fff" stroke-opacity="0.22" stroke-width="1.3" stroke-linecap="round" />
          }
        </g>

        @for (item of placed(); track item.id) {
          <g [attr.transform]="'translate(' + item.x + ' ' + item.y + ')'">
            <ng-container *ngComponentOutlet="item.component; inputs: { device: item.device }" />
          </g>
        }
      </svg>
    }
  `,
})
export class LabBench {
  protected readonly session = inject(LabSession);

  protected readonly size = computed(() => {
    const lab = this.session.lab();
    return lab ? { w: lab.bench?.width ?? 1200, h: lab.bench?.height ?? 800 } : null;
  });

  protected readonly placed = computed(() => {
    const lab = this.session.lab();
    const snap = this.session.snapshot();
    if (!lab || !snap) return [];
    return Object.values(snap.devices).flatMap((device) => {
      const view = findView(device.type);
      const at = lab.layout?.[device.id];
      if (!view || !at) return [];
      return [{ id: device.id, x: at.x, y: at.y, component: view.component, device, view }];
    });
  });

  /** Wires of one net share a colour. */
  private readonly netColors = computed(() => {
    const lab = this.session.lab();
    const parent = new Map<string, string>();
    const find = (k: string): string => {
      const p = parent.get(k) ?? k;
      if (p === k) return k;
      const root = find(p);
      parent.set(k, root);
      return root;
    };
    for (const [a, b] of lab?.wires ?? []) parent.set(find(a), find(b));
    const colors = new Map<string, string>();
    return (address: string): string => {
      const net = find(address);
      if (!colors.has(net)) colors.set(net, WIRE_COLORS[colors.size % WIRE_COLORS.length]!);
      return colors.get(net)!;
    };
  });

  protected readonly wires = computed(() => {
    const lab = this.session.lab();
    if (!lab) return [];
    const byId = new Map(this.placed().map((p) => [p.id, p]));
    const anchor = (address: string): TerminalAnchor | null => {
      const { deviceId, portId } = parseAddress(address);
      const item = byId.get(deviceId);
      const t = item?.view.terminals(item.device)[portId];
      return item && t ? { x: item.x + t.x, y: item.y + t.y, dir: t.dir } : null;
    };
    const color = this.netColors();
    return lab.wires.flatMap(([from, to]) => {
      const a = anchor(from);
      const b = anchor(to);
      return a && b ? [{ key: `${from}|${to}`, d: flexibleWire(a, b), color: color(from) }] : [];
    });
  });
}

/**
 * A flexible wire: it leaves each terminal along the terminal's direction,
 * then hangs a little under gravity between the two ends.
 */
function flexibleWire(a: TerminalAnchor, b: TerminalAnchor): string {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const reach = Math.min(160, Math.max(45, dist * 0.35));
  const sag = Math.min(60, dist * 0.08);
  const [ax, ay] = UNIT[a.dir];
  const [bx, by] = UNIT[b.dir];
  const c1 = { x: a.x + ax * reach, y: a.y + ay * reach + sag };
  const c2 = { x: b.x + bx * reach, y: b.y + by * reach + sag };
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
}
