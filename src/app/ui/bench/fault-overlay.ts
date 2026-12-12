import { Component, computed, inject, input } from '@angular/core';
import { getDevice, type DeviceSnapshot } from '../../engine';
import { LabSession } from './lab-session';

/** How long a freshly replaced device glows, s of simulated time. */
const FLASH = 3;

/** Deterministic crack pattern for a device, so it does not jump between frames. */
function cracks(id: string, w: number, h: number): string {
  let seed = [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
  const cx = w * (0.35 + 0.3 * rand());
  const cy = h * (0.3 + 0.25 * rand());
  const reach = Math.min(w, h) * 0.45;
  const paths: string[] = [];
  for (let i = 0; i < 7; i++) {
    let a = (i / 7) * 2 * Math.PI + rand() * 0.6;
    let x = cx;
    let y = cy;
    let d = `M ${cx.toFixed(1)} ${cy.toFixed(1)}`;
    const segments = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < segments; j++) {
      a += (rand() - 0.5) * 0.9;
      const len = (reach / segments) * (0.6 + rand() * 0.8);
      x = Math.max(4, Math.min(w - 4, x + Math.cos(a) * len));
      y = Math.max(4, Math.min(h - 4, y + Math.sin(a) * len));
      d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    paths.push(d);
  }
  return paths.join(' ');
}

/**
 * What a device's faults look like on the bench: an amber outline and tag while a warning lasts;
 * a broken device darkened, cracked and smoking, taking no clicks, with a button to replace it; a replaced
 * device glows for a moment and keeps a small "replaced" badge.
 */
@Component({
  selector: 'g[labFaultOverlay]',
  styles: `
    @keyframes lab-smoke {
      from {
        transform: translate(0, 0) scale(0.6);
        opacity: 0;
      }
      20% {
        opacity: 0.55;
      }
      to {
        transform: translate(var(--drift), -70px) scale(1.8);
        opacity: 0;
      }
    }
    @keyframes lab-fault-pulse {
      50% {
        opacity: 0.35;
      }
    }
    .smoke {
      transform-box: fill-box;
      transform-origin: center;
      animation: lab-smoke 2.4s ease-out infinite;
    }
    .pulse {
      animation: lab-fault-pulse 1.2s ease-in-out infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .smoke,
      .pulse {
        animation: none;
      }
    }
  `,
  template: `
    @let w = size().w;
    @let h = size().h;
    @if (broken(); as b) {
      <svg:g pointer-events="all" (pointerdown)="$event.stopPropagation()" (click)="$event.stopPropagation()">
        <svg:rect x="-2" y="-2" [attr.width]="w + 4" [attr.height]="h + 4" rx="18" fill="#0c0a09" opacity="0.55" />
        <svg:path [attr.d]="crackPath()" fill="none" stroke="#fafaf9" stroke-opacity="0.75" stroke-width="1.4" stroke-linejoin="round" />
        <svg:path [attr.d]="crackPath()" fill="none" stroke="#000" stroke-opacity="0.4" stroke-width="1" transform="translate(1 1)" />
        @for (s of smoke; track $index) {
          <svg:circle
            class="smoke"
            [attr.cx]="w / 2 + s.dx"
            [attr.cy]="h * 0.35"
            [attr.r]="s.r"
            fill="#a8a29e"
            [style.animation-delay.s]="s.delay"
            [style.--drift]="s.drift + 'px'"
          />
        }
        <svg:rect x="-2" y="-2" [attr.width]="w + 4" [attr.height]="h + 4" rx="18" fill="none" stroke="#ef4444" stroke-width="3" />
        <!-- Wider than a narrow device, so the tag may overhang it. -->
        <svg:foreignObject [attr.x]="w / 2 - 110" [attr.y]="h / 2 - 50" width="220" height="100">
          <div xmlns="http://www.w3.org/1999/xhtml" class="flex h-full items-center justify-center">
            <div
              class="flex flex-col items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-center font-sans text-white shadow-lg ring-1 ring-black/20"
              [title]="b.message"
            >
              <div class="text-sm font-semibold leading-tight">{{ b.title }}</div>
              <button
                type="button"
                class="cursor-pointer rounded-md bg-white px-2.5 py-1 text-sm font-semibold text-red-700 shadow-sm transition-colors hover:bg-red-50 focus:outline-2 focus:outline-offset-2 focus:outline-white"
                (click)="replace()"
              >
                Замінити
              </button>
            </div>
          </div>
        </svg:foreignObject>
      </svg:g>
    } @else {
      @if (warnings().length > 0) {
        <svg:rect
          class="pulse"
          x="-6"
          y="-6"
          [attr.width]="w + 12"
          [attr.height]="h + 12"
          rx="22"
          fill="none"
          stroke="#f59e0b"
          stroke-width="3"
          pointer-events="none"
        />
        <svg:foreignObject x="0" y="-38" [attr.width]="w" height="30" pointer-events="none">
          <div xmlns="http://www.w3.org/1999/xhtml" class="flex h-full items-center justify-center">
            <div class="flex items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-1 font-sans text-xs font-semibold text-amber-950 shadow-md">
              <svg viewBox="0 0 20 20" fill="currentColor" class="size-4" aria-hidden="true">
                <path
                  fill-rule="evenodd"
                  d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                  clip-rule="evenodd"
                />
              </svg>
              {{ warnings().join(' · ') }}
            </div>
          </div>
        </svg:foreignObject>
      }
      @if (fresh()) {
        <svg:rect
          class="pulse"
          x="-6"
          y="-6"
          [attr.width]="w + 12"
          [attr.height]="h + 12"
          rx="22"
          fill="none"
          stroke="#22c55e"
          stroke-width="3"
          pointer-events="none"
        />
      }
      @if (device().replaced > 0) {
        <svg:foreignObject [attr.x]="w - 150" [attr.y]="h + 6" width="150" height="26">
          <div xmlns="http://www.w3.org/1999/xhtml" class="flex h-full items-center justify-end">
            <span
              class="rounded-full bg-zinc-900/80 px-2 py-0.5 font-sans text-xs font-medium text-zinc-100 ring-1 ring-white/15"
              [class.!bg-green-600]="fresh()"
              [title]="replacedNote()"
            >
              {{ device().replaced > 1 ? 'Замінено ×' + device().replaced : 'Замінено' }}
            </span>
          </div>
        </svg:foreignObject>
      }
    }
  `,
})
export class LabFaultOverlay {
  readonly device = input.required<DeviceSnapshot>();
  readonly size = input.required<{ readonly w: number; readonly h: number }>();
  /** Current simulated time. */
  readonly time = input.required<number>();

  private readonly session = inject(LabSession);
  protected readonly smoke = [
    { dx: -18, r: 9, delay: 0, drift: -14 },
    { dx: 6, r: 11, delay: 0.8, drift: 10 },
    { dx: 20, r: 8, delay: 1.6, drift: 22 },
  ];

  private readonly faults = computed(() => getDevice(this.device().type).faults ?? {});

  protected readonly warnings = computed(() => this.device().warnings.map((code) => this.faults()[code]?.title ?? code));

  protected readonly broken = computed(() => {
    const b = this.device().breakdown;
    if (!b) return null;
    const spec = this.faults()[b.code];
    return { title: spec?.title ?? b.code, message: spec?.message ?? '' };
  });

  protected replace(): void {
    this.session.replace(this.device().id);
  }

  protected readonly crackPath = computed(() => cracks(this.device().id, this.size().w, this.size().h));

  protected readonly fresh = computed(() => {
    const at = this.device().replacedAt;
    return at !== null && this.time() - at < FLASH;
  });

  protected readonly replacedNote = computed(() => {
    const n = this.device().replaced;
    if (n <= 1) return 'Прилад вийшов з ладу й був замінений новим';
    const times = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'рази' : 'разів';
    return `Прилад виходив з ладу й був замінений ${n} ${times}`;
  });
}
