import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { parseAddress } from '../../engine';
import '../instruments';
import { LabDefs } from '../instruments/shared/defs';
import { LabFaultOverlay } from './fault-overlay';
import { findView, type Direction, type TerminalAnchor } from '../instruments/view-registry';
import { LabSession } from './lab-session';
import { wireColors } from './wire-colors';

const UNIT: Record<Direction, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/**
 * Lab bench: places instruments from the lab layout and draws flexible wires between terminals.
 * Wires are drawn beneath the instruments so they never cover dials, knobs or labels; a wire with
 * several terminals is chained along its shortest spanning tree, coloured by its node (see wireColors).
 */
@Component({
  selector: 'lab-bench',
  imports: [NgComponentOutlet, LabDefs, LabFaultOverlay],
  host: { class: 'block overflow-hidden bg-[#2f4a3f] select-none [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent]' },
  template: `
    @if (size(); as s) {
      <svg
        [attr.viewBox]="'0 0 ' + s.w + ' ' + s.h"
        class="block size-full touch-none overflow-visible select-none"
        role="img"
        [attr.aria-label]="'Лабораторний стіл: ' + session.lab()?.title"
      >
        <defs labDefs />
        <rect [attr.x]="-s.w" [attr.y]="-s.h" [attr.width]="3 * s.w" [attr.height]="3 * s.h" fill="url(#lab-bench-texture)" />

        <g pointer-events="none">
          @for (t of tubes(); track t.key) {
            <path [attr.d]="t.d" transform="translate(3 5)" fill="none" stroke="#000" stroke-opacity="0.22" stroke-width="10" stroke-linecap="round" />
            <path [attr.d]="t.d" fill="none" stroke="#7c2d12" stroke-width="9" stroke-linecap="round" />
            <path [attr.d]="t.d" fill="none" stroke="#fff" stroke-opacity="0.18" stroke-width="2" stroke-linecap="round" />
          }
          @for (c of cables(); track c.key) {
            <path [attr.d]="c.d" transform="translate(3 5)" fill="none" stroke="#000" stroke-opacity="0.22" stroke-width="5" stroke-linecap="round" />
            <path [attr.d]="c.d" fill="none" stroke="#1c1917" stroke-width="4" stroke-linecap="round" />
            <path [attr.d]="c.d" fill="none" stroke="#fff" stroke-opacity="0.15" stroke-width="1" stroke-linecap="round" />
          }
          @for (w of wires(); track w.key) {
            <path [attr.d]="w.d" transform="translate(3 5)" fill="none" stroke="#000" stroke-opacity="0.22" stroke-width="6" stroke-linecap="round" />
            <path [attr.d]="w.d" fill="none" [attr.stroke]="w.color" stroke-width="4.5" stroke-linecap="round" />
            <path [attr.d]="w.d" fill="none" stroke="#fff" stroke-opacity="0.22" stroke-width="1.3" stroke-linecap="round" />
          }
        </g>

        @for (item of placed(); track item.id) {
          <g [attr.transform]="'translate(' + item.x + ' ' + item.y + ')'">
            <ng-container *ngComponentOutlet="item.component; inputs: { device: item.device }" />
            <g labFaultOverlay [device]="item.device" [size]="item.view.size" [time]="time()" />
          </g>
        }
      </svg>
    }
  `,
})
export class LabBench {
  protected readonly session = inject(LabSession);

  protected readonly time = computed(() => this.session.snapshot()?.time ?? 0);

  protected readonly size = computed(() => {
    const lab = this.session.lab();
    return lab ? { w: lab.bench?.width ?? 1200, h: lab.bench?.height ?? 800 } : null;
  });

  protected readonly placed = computed(() => {
    const lab = this.session.lab();
    const snap = this.session.snapshot();
    if (!lab || !snap) return [];
    const at = new Map(Object.entries(lab.layout ?? {}).map(([id, p]) => [id, { x: p.x, y: p.y }]));
    // A device clamped on a mounting point sits where the mount puts it, not where the layout does.
    for (const [own, host] of lab.mounts ?? []) {
      const a = parseAddress(own);
      const b = parseAddress(host);
      const hostAt = at.get(b.deviceId);
      const hostDevice = snap.devices[b.deviceId];
      const device = snap.devices[a.deviceId];
      const hostPoint = hostDevice && findView(hostDevice.type)?.terminals(hostDevice)[b.portId];
      const ownPoint = device && findView(device.type)?.terminals(device)[a.portId];
      if (hostAt && hostPoint && ownPoint) at.set(a.deviceId, { x: hostAt.x + hostPoint.x - ownPoint.x, y: hostAt.y + hostPoint.y - ownPoint.y });
    }
    return Object.values(snap.devices).flatMap((device) => {
      const view = findView(device.type);
      const p = at.get(device.id);
      if (!view || !p) return [];
      return [{ id: device.id, x: p.x, y: p.y, component: view.component, device, view }];
    });
  });

  /** Port position on the bench, or null when the device or its view does not show that port. */
  private readonly anchor = computed(() => {
    const byId = new Map(this.placed().map((p) => [p.id, p]));
    return (address: string): TerminalAnchor | null => {
      const { deviceId, portId } = parseAddress(address);
      const item = byId.get(deviceId);
      const t = item?.view.terminals(item.device)[portId];
      return item && t ? { x: item.x + t.x, y: item.y + t.y, dir: t.dir } : null;
    };
  });

  /** Rubber tubes between hose fittings; fittings pushed onto each other need no tube to be seen. */
  protected readonly tubes = computed(() => this.hang(this.session.lab()?.tubes ?? []));

  /** Signal cables from sensors to instruments. */
  protected readonly cables = computed(() => this.hang(this.session.lab()?.cables ?? []));

  private hang(connections: readonly (readonly [string, string])[]): { key: string; d: string }[] {
    const anchor = this.anchor();
    return connections.flatMap(([from, to]) => {
      const a = anchor(from);
      const b = anchor(to);
      if (!a || !b || Math.hypot(b.x - a.x, b.y - a.y) < 1) return [];
      return [{ key: `${from}|${to}`, d: flexibleWire(a, b) }];
    });
  }

  protected readonly wires = computed(() => {
    const lab = this.session.lab();
    if (!lab) return [];
    const anchor = this.anchor();

    const colors = wireColors(lab);
    const segments: { key: string; color: string; from: string; to: string; a: TerminalAnchor; b: TerminalAnchor }[] = [];
    lab.wires.forEach((wire, index) => {
      const ends = wire.flatMap((address) => {
        const a = anchor(address);
        return a ? [{ address, a }] : [];
      });
      const color = colors[index]!;
      for (const [i, j] of spanningTree(ends.map((e) => e.a))) {
        const p = ends[i]!;
        const q = ends[j]!;
        segments.push({ key: `${p.address}|${q.address}`, color, from: p.address, to: q.address, a: p.a, b: q.a });
      }
    });

    // Several segments on one terminal fan out at different distances instead of overlapping.
    const seen = new Map<string, number>();
    const fan = (address: string): number => {
      const n = seen.get(address) ?? 0;
      seen.set(address, n + 1);
      return n;
    };
    return segments.map((s) => ({
      key: s.key,
      color: s.color,
      d: flexibleWire(s.a, s.b, fan(s.from), fan(s.to)),
    }));
  });
}

/** Minimum spanning tree (Prim) over the terminals of one wire: the wire is chained along it. */
function spanningTree(points: readonly TerminalAnchor[]): [number, number][] {
  if (points.length < 2) return [];
  const inTree = new Set([0]);
  const edges: [number, number][] = [];
  while (inTree.size < points.length) {
    let best: [number, number] | null = null;
    let bestDist = Infinity;
    for (const i of inTree) {
      for (let j = 0; j < points.length; j++) {
        if (inTree.has(j)) continue;
        const d = Math.hypot(points[i]!.x - points[j]!.x, points[i]!.y - points[j]!.y);
        if (d < bestDist) {
          bestDist = d;
          best = [i, j];
        }
      }
    }
    edges.push(best!);
    inTree.add(best![1]);
  }
  return edges;
}

/**
 * A flexible wire: it leaves each terminal along the terminal's direction,
 * then hangs a little under gravity between the two ends.
 */
function flexibleWire(a: TerminalAnchor, b: TerminalAnchor, fanA = 0, fanB = 0): string {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const reach = Math.min(160, Math.max(45, dist * 0.35));
  const sag = Math.min(60, dist * 0.08);
  const [ax, ay] = UNIT[a.dir];
  const [bx, by] = UNIT[b.dir];
  const ra = reach * (1 + 0.45 * fanA);
  const rb = reach * (1 + 0.45 * fanB);
  const c1 = { x: a.x + ax * ra, y: a.y + ay * ra + sag };
  const c2 = { x: b.x + bx * rb, y: b.y + by * rb + sag };
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
}
