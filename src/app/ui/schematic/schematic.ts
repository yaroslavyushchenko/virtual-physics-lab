import { Component, computed, inject, signal } from '@angular/core';
import { CatSwitch } from '../catalyst/switch';
import { parseAddress, type DeviceSnapshot } from '../../engine';
import { LabSession } from '../bench/lab-session';
import '../instruments';
import { findView, type Direction, type Point } from '../instruments/view-registry';
import { LabSymbol, symbolHalfSize, symbolPins, type SymbolPin } from './symbols';

/** Bench coordinates are shrunk by this factor: symbols are far smaller than instruments. */
const SCALE = 0.62;
const GRID = 10;
const STUB = 16;
const MARGIN = 60;

const DIR_VEC: Record<Direction, Point> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/** Rotation (multiples of 90°) and optional horizontal mirror of a symbol. */
interface Orientation {
  readonly rot: 0 | 90 | 180 | 270;
  readonly mirror: boolean;
}

const ORIENTATIONS: readonly Orientation[] = ([0, 90, 180, 270] as const).flatMap((rot) => [
  { rot, mirror: false },
  { rot, mirror: true },
]);

function orient(p: Point, o: Orientation): Point {
  const x = o.mirror ? -p.x : p.x;
  const y = p.y;
  switch (o.rot) {
    case 0:
      return { x, y };
    case 90:
      return { x: -y, y: x };
    case 180:
      return { x: -x, y: -y };
    case 270:
      return { x: y, y: -x };
  }
}

function orientDir(d: Direction, o: Orientation): Direction {
  const v = orient(DIR_VEC[d], o);
  return v.x > 0.5 ? 'right' : v.x < -0.5 ? 'left' : v.y > 0.5 ? 'down' : 'up';
}

interface PlacedSymbol {
  readonly device: DeviceSnapshot;
  readonly at: Point;
  readonly o: Orientation;
  readonly pins: Readonly<Record<string, SymbolPin>>;
  readonly transform: string;
  readonly label: { x: number; y: number; anchor: 'middle' | 'start'; main: string; sub: string };
}

/**
 * Circuit diagram generated from the lab itself: each device becomes its standard symbol, placed where
 * the instrument stands on the bench and turned so its pins face the way the bench terminals do.
 * Each wire is routed orthogonally along a minimum spanning tree of its pins, with dots at junctions.
 */
@Component({
  selector: 'lab-schematic',
  imports: [LabSymbol, CatSwitch],
  host: { class: 'relative block' },
  template: `
    <div class="absolute top-4 right-4 flex items-center gap-2" title="Показувати положення ключів, перемикача й повзунка такими, як вони стоять на столі">
      <button catSwitch color="emerald" aria-label="Синхронізувати зі столом" [(checked)]="live"></button>
      <span class="text-sm/6 text-zinc-950 dark:text-white">Синхронізувати зі столом</span>
    </div>
    @if (diagram(); as d) {
      <svg
        [attr.viewBox]="d.box.x + ' ' + d.box.y + ' ' + d.box.w + ' ' + d.box.h"
        class="mx-auto block size-full max-h-full text-zinc-900 dark:text-zinc-100"
        role="img"
        [attr.aria-label]="'Електрична схема: ' + session.lab()?.title"
      >
        <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
          @for (w of d.wires; track w.key) {
            <path [attr.d]="w.d" />
          }
        </g>
        @for (j of d.junctions; track j.key) {
          <circle [attr.cx]="j.x" [attr.cy]="j.y" r="3.2" fill="currentColor" />
        }
        @for (s of d.symbols; track s.device.id) {
          <g [attr.transform]="s.transform">
            <g labSymbol [device]="s.device" [live]="live()" />
          </g>
          <text
            [attr.x]="s.label.x"
            [attr.y]="s.label.y"
            [attr.text-anchor]="s.label.anchor"
            font-size="15"
            font-style="italic"
            font-family="Georgia, 'Times New Roman', serif"
            fill="currentColor"
          >
            {{ s.label.main }}<tspan baseline-shift="sub" font-size="11">{{ s.label.sub }}</tspan>
          </text>
        }
      </svg>
    }
  `,
})
export class LabSchematic {
  protected readonly session = inject(LabSession);
  /** Off: a textbook diagram (switches open). On: switches and the contact follow the bench. */
  protected readonly live = signal(false);

  protected readonly diagram = computed(() => {
    const lab = this.session.lab();
    const live = this.live();
    // The static diagram only needs to be rebuilt when the lab changes, not on every frame.
    const snap = live ? this.session.snapshot() : this.session.passportSnapshot();
    if (!lab || !snap) return null;

    const symbols = new Map<string, PlacedSymbol>();
    for (const device of Object.values(snap.devices)) {
      const pins = symbolPins(device, live);
      const view = findView(device.type);
      const at = lab.layout?.[device.id];
      if (!pins || !view || !at) continue;
      const bench = view.terminals(device);
      const o = bestOrientation(pins, bench);
      const center = {
        x: snap1((at.x + view.size.w / 2) * SCALE),
        y: snap1((at.y + view.size.h / 2) * SCALE),
      };
      const placed: Record<string, SymbolPin> = {};
      for (const [port, pin] of Object.entries(pins)) {
        const p = orient(pin, o);
        placed[port] = { x: center.x + p.x, y: center.y + p.y, dir: orientDir(pin.dir, o) };
      }
      const half = symbolHalfSize(device.type);
      const vertical = o.rot === 90 || o.rot === 270;
      const scaleX = o.mirror ? -1 : 1;
      symbols.set(device.id, {
        device,
        at: center,
        o,
        pins: placed,
        transform: `translate(${center.x} ${center.y}) rotate(${o.rot}) scale(${scaleX} 1)`,
        label: {
          ...(vertical
            ? { x: center.x + half.h + 10, y: center.y + 5, anchor: 'start' as const }
            : // The rheochord's slider lead comes from above, so its name goes underneath.
              device.type === 'rheochord'
              ? { x: center.x, y: center.y + half.h + 12, anchor: 'middle' as const }
              : { x: center.x, y: center.y - half.h - 12, anchor: 'middle' as const }),
          ...splitLabel(device.label),
        },
      });
    }

    const boxes = [...symbols.values()].map(symbolBox);
    const wires: { key: string; d: string }[] = [];
    const junctions: { key: string; x: number; y: number }[] = [];
    lab.wires.forEach((wire, index) => {
      const ends = wire.flatMap((address) => {
        const { deviceId, portId } = parseAddress(address);
        const pin = symbols.get(deviceId)?.pins[portId];
        return pin ? [{ address, pin }] : [];
      });
      const degree = new Map<number, number>();
      for (const [i, j] of manhattanTree(ends.map((e) => stubEnd(e.pin)))) {
        const a = ends[i]!;
        const b = ends[j]!;
        wires.push({ key: `${index}:${a.address}|${b.address}`, d: route(a.pin, b.pin, boxes) });
        degree.set(i, (degree.get(i) ?? 0) + 1);
        degree.set(j, (degree.get(j) ?? 0) + 1);
      }
      // A stub shared by two or more branches is a junction of three or more conductors.
      for (const [i, n] of degree) {
        if (n < 2) continue;
        const p = stubEnd(ends[i]!.pin);
        junctions.push({ key: `${index}:${i}`, x: p.x, y: p.y });
      }
    });

    const xs: number[] = [];
    const ys: number[] = [];
    for (const s of symbols.values()) {
      const half = symbolHalfSize(s.device.type);
      const r = Math.max(half.w, half.h) + 30;
      xs.push(s.at.x - r, s.at.x + r);
      ys.push(s.at.y - r, s.at.y + r);
    }
    if (xs.length === 0) return null;
    const box = {
      x: Math.min(...xs) - MARGIN,
      y: Math.min(...ys) - MARGIN,
      w: Math.max(...xs) - Math.min(...xs) + 2 * MARGIN,
      h: Math.max(...ys) - Math.min(...ys) + 2 * MARGIN,
    };
    return { symbols: [...symbols.values()], wires, junctions, box };
  });
}

function snap1(v: number): number {
  return Math.round(v / GRID) * GRID;
}

/** The orientation whose pin layout best matches the instrument's terminals on the bench. */
function bestOrientation(pins: Readonly<Record<string, SymbolPin>>, bench: Readonly<Record<string, Point>>): Orientation {
  const ports = Object.keys(pins).filter((p) => bench[p]);
  const normalize = (pts: Point[]): Point[] => {
    const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    const centred = pts.map((p) => ({ x: p.x - cx, y: p.y - cy }));
    const rms = Math.sqrt(centred.reduce((a, p) => a + p.x * p.x + p.y * p.y, 0) / pts.length) || 1;
    return centred.map((p) => ({ x: p.x / rms, y: p.y / rms }));
  };
  const target = normalize(ports.map((p) => bench[p]!));
  let best = ORIENTATIONS[0]!;
  let bestCost = Infinity;
  for (const o of ORIENTATIONS) {
    const cand = normalize(ports.map((p) => orient(pins[p]!, o)));
    // Small preference for unmirrored, unrotated symbols when the fit is a tie.
    const cost =
      cand.reduce((a, p, i) => a + (p.x - target[i]!.x) ** 2 + (p.y - target[i]!.y) ** 2, 0) +
      (o.mirror ? 1e-3 : 0) +
      o.rot * 1e-5;
    if (cost < bestCost) {
      bestCost = cost;
      best = o;
    }
  }
  return best;
}

function stubEnd(pin: SymbolPin): Point {
  const v = DIR_VEC[pin.dir];
  return { x: pin.x + v.x * STUB, y: pin.y + v.y * STUB };
}

/** Minimum spanning tree (Prim) by Manhattan distance. */
function manhattanTree(points: readonly Point[]): [number, number][] {
  if (points.length < 2) return [];
  const inTree = new Set([0]);
  const edges: [number, number][] = [];
  while (inTree.size < points.length) {
    let best: [number, number] = [0, 0];
    let bestDist = Infinity;
    for (const i of inTree) {
      for (let j = 0; j < points.length; j++) {
        if (inTree.has(j)) continue;
        const d = Math.abs(points[i]!.x - points[j]!.x) + Math.abs(points[i]!.y - points[j]!.y);
        if (d < bestDist) {
          bestDist = d;
          best = [i, j];
        }
      }
    }
    edges.push(best);
    inTree.add(best[1]);
  }
  return edges;
}

/** "R_д" → main "R", subscript "д". */
export function splitLabel(label: string): { main: string; sub: string } {
  const i = label.indexOf('_');
  return i < 0 ? { main: label, sub: '' } : { main: label.slice(0, i), sub: label.slice(i + 1) };
}

interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Body of a symbol without its leads, so wires may end at the pins. */
function symbolBox(s: PlacedSymbol): Box {
  const half = symbolHalfSize(s.device.type);
  const w = Math.max(4, half.w - 14);
  const h = half.h;
  const vertical = s.o.rot === 90 || s.o.rot === 270;
  const [hw, hh] = vertical ? [h, w] : [w, h];
  return { x0: s.at.x - hw, y0: s.at.y - hh, x1: s.at.x + hw, y1: s.at.y + hh };
}

/** Whether an axis-parallel segment passes through the box interior. */
function crosses(p: Point, q: Point, b: Box): boolean {
  if (p.y === q.y) {
    const [lo, hi] = p.x < q.x ? [p.x, q.x] : [q.x, p.x];
    return p.y > b.y0 && p.y < b.y1 && hi > b.x0 && lo < b.x1;
  }
  const [lo, hi] = p.y < q.y ? [p.y, q.y] : [q.y, p.y];
  return p.x > b.x0 && p.x < b.x1 && hi > b.y0 && lo < b.y1;
}

/**
 * Pin → short stub along the pin direction → one bend → stub → pin. Of the two possible bends
 * the one that runs through fewer symbols wins; on a tie the wire leaves along the pin direction first.
 */
function route(a: SymbolPin, b: SymbolPin, boxes: readonly Box[]): string {
  const sa = stubEnd(a);
  const sb = stubEnd(b);
  const horizontalFirst = a.dir === 'left' || a.dir === 'right';
  const corners = horizontalFirst
    ? [{ x: sb.x, y: sa.y }, { x: sa.x, y: sb.y }]
    : [{ x: sa.x, y: sb.y }, { x: sb.x, y: sa.y }];
  const hits = (c: Point) => boxes.filter((b) => crosses(sa, c, b) || crosses(c, sb, b)).length;
  const corner = hits(corners[1]!) < hits(corners[0]!) ? corners[1]! : corners[0]!;
  return `M ${a.x} ${a.y} L ${sa.x} ${sa.y} L ${corner.x} ${corner.y} L ${sb.x} ${sb.y} L ${b.x} ${b.y}`;
}
