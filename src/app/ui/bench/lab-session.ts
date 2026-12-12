import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import {
  getDevice,
  LabRuntime,
  type AnyLab,
  type ContinuousControl,
  type ControlSpec,
  type JournalSeries,
  type EventSeverity,
  type FaultEvent,
  type Snapshot,
} from '../../engine';
import { labStorage, type SavedVariant, type StudentAnswer } from './lab-storage';

const MAX_FRAME_DT = 0.05;
/** Controls are written to storage at most this often while the student is working. */
const SAVE_INTERVAL_MS = 1000;
/** How long a notice stays on screen. */
const NOTICE_MS = 8000;

/** A lab event as the student sees it: one per device and event type, gone after a few seconds. */
export interface Notice {
  readonly id: number;
  readonly key: string;
  readonly title: string;
  readonly message: string;
  readonly severity: EventSeverity;
}

/** A device fault as the student sees it: which device, what happened. */
export interface FaultNotice {
  readonly key: string;
  readonly device: string;
  readonly title: string;
  readonly message: string;
}

/** A critical fault: the device broke and stays broken until the student replaces it. */
export type Incident = FaultNotice;

/** Wraps LabRuntime in signals and drives simulated time with requestAnimationFrame. */
@Injectable()
export class LabSession {
  private runtime: LabRuntime | null = null;
  private frame = 0;
  private lastTime = 0;
  private dirty = false;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private noticeId = 0;
  /** Whether the student's work is kept in storage (off for device previews). */
  private persist = true;
  private readonly noticeTimers = new Map<string, ReturnType<typeof setTimeout>>();

  readonly lab = signal<AnyLab | null>(null);
  readonly seed = signal(1);
  readonly snapshot = signal<Snapshot | null>(null);
  readonly notices = signal<readonly Notice[]>([]);
  readonly series = signal<readonly JournalSeries[]>([]);
  readonly trials = signal(0);
  /** Results the student worked out by hand, keyed like the lab's answers. */
  readonly answers = signal<Readonly<Record<string, StudentAnswer>>>({});
  /** Snapshot refreshed only on start and on events: for data that rarely changes (passport). */
  readonly passportSnapshot = signal<Snapshot | null>(null);
  readonly noise = signal(true);
  readonly error = signal<string | null>(null);
  /** The latest breakdown, until the student closes its dialog. */
  readonly incident = signal<Incident | null>(null);

  /** Warnings active right now, across all devices: they last while the misuse lasts. */
  readonly warnings = computed((): readonly FaultNotice[] => {
    const snap = this.snapshot();
    if (!snap) return [];
    return Object.values(snap.devices).flatMap((d) =>
      d.warnings.map((code) => {
        const spec = getDevice(d.type).faults?.[code];
        return {
          key: `${d.id}:${code}`,
          device: this.deviceTitle(d.id, snap),
          title: spec?.title ?? code,
          message: spec?.message ?? '',
        };
      }),
    );
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      this.flush();
      this.clearNotices();
    });
  }

  start(lab: AnyLab, seed: number, options: { persist?: boolean } = {}): void {
    cancelAnimationFrame(this.frame);
    this.flush();
    this.persist = options.persist ?? true;
    try {
      this.runtime = new LabRuntime(lab, { seed, noise: this.noise() });
      this.error.set(null);
    } catch (e) {
      this.runtime = null;
      this.error.set(e instanceof Error ? e.message : String(e));
      return;
    }
    this.answers.set({});
    if (this.persist) {
      this.restore(lab.id, seed);
      labStorage.saveLastSeed(lab.id, seed);
    }
    this.lab.set(lab);
    this.seed.set(seed);
    this.clearNotices();
    this.incident.set(null);
    this.syncJournal();
    const snap = this.runtime.compute();
    this.snapshot.set(snap);
    this.passportSnapshot.set(snap);
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  setNoise(enabled: boolean): void {
    this.noise.set(enabled);
    this.runtime?.setNoise(enabled);
    this.markDirty();
  }

  controlSpec(deviceId: string, key: string): ControlSpec {
    return this.rt().controlSpec(deviceId, key);
  }

  continuousSpec(deviceId: string, key: string): ContinuousControl {
    const spec = this.controlSpec(deviceId, key);
    if (spec.kind !== 'continuous') throw new Error(`${deviceId}.${key} is not a continuous control`);
    return spec;
  }

  /** The animation loop publishes the new state on the next frame. */
  setControl(deviceId: string, key: string, value: number): void {
    this.rt().setControl(deviceId, key, value);
    this.markDirty();
  }

  /** Swaps a broken device for a fresh one on the next frame. */
  replace(deviceId: string): void {
    this.rt().replace(deviceId);
  }

  /** A device button; the press is handled on the next frame. */
  press(deviceId: string, action: string): void {
    this.rt().press(deviceId, action);
  }

  nudge(deviceId: string, key: string, direction: 1 | -1, size: 'coarse' | 'fine'): void {
    this.rt().nudge(deviceId, key, direction, size);
    this.markDirty();
  }

  /** `value` in SI; null clears the field. */
  setAnswer(key: string, field: keyof StudentAnswer, value: number | null): void {
    const prev = this.answers()[key] ?? { value: null, error: null };
    this.answers.update((a) => ({ ...a, [key]: { ...prev, [field]: value } }));
    this.save();
  }

  /**
   * Compares the student's result with the true value of the variant without revealing it:
   * whether the true value lies in value ± error, and how far the value is from it, relative.
   */
  check(key: string): { inside: boolean | null; deviation: number } | null {
    const answer = this.answers()[key];
    const expected = this.rt()
      .results()
      .find((r) => r.key === key)?.expected;
    if (!answer || answer.value === null || expected === null || expected === undefined || expected === 0) return null;
    const miss = Math.abs(answer.value - expected);
    return { inside: answer.error === null ? null : miss <= answer.error, deviation: miss / Math.abs(expected) };
  }

  /** `value` in SI; null clears the cell. */
  record(key: string, trial: number, value: number | null): void {
    this.rt().record(key, trial, value);
    this.syncJournal();
    this.save();
  }

  setTrials(count: number): void {
    this.rt().setTrials(count);
    this.syncJournal();
    this.save();
  }

  get maxTrials(): number {
    return this.runtime?.maxTrials ?? 1;
  }

  /** Empties the journal and puts the controls back to their initial positions. */
  reset(): void {
    const lab = this.lab();
    if (!lab) return;
    this.dirty = false;
    labStorage.removeVariant(lab.id, this.seed());
    this.start(lab, this.seed());
  }

  private syncJournal(): void {
    const rt = this.rt();
    this.series.set(rt.series());
    this.trials.set(rt.trials);
  }

  private restore(labId: string, seed: number): void {
    const saved = labStorage.loadVariant(labId, seed);
    if (!saved) return;
    const rt = this.rt();
    try {
      rt.setTrials(saved.trials);
      for (const [key, row] of Object.entries(saved.journal)) {
        row.slice(0, rt.trials).forEach((v, i) => {
          if (key in rt.journal) rt.record(key, i, v);
        });
      }
      if (saved.answers) this.answers.set(saved.answers);
      for (const [deviceId, controls] of Object.entries(saved.controls)) {
        for (const [key, value] of Object.entries(controls)) rt.setControl(deviceId, key, value);
      }
    } catch {
      // The lab changed since the save: keep whatever could be restored.
    }
  }

  private markDirty(): void {
    this.dirty = true;
    this.saveTimer ??= setTimeout(() => {
      this.saveTimer = null;
      if (this.dirty) this.save();
    }, SAVE_INTERVAL_MS);
  }

  private flush(): void {
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    if (this.dirty && this.runtime) this.save();
  }

  private save(): void {
    const rt = this.runtime;
    const lab = this.lab();
    this.dirty = false;
    if (!this.persist || !rt || !lab || lab.id !== rt.lab.id) return;
    const snap = rt.snapshot();
    const data: SavedVariant = {
      trials: rt.trials,
      journal: Object.fromEntries(Object.entries(rt.journal).map(([k, row]) => [k, [...row]])),
      controls: Object.fromEntries(Object.values(snap.devices).map((d) => [d.id, { ...d.controls }])),
      answers: this.answers(),
      savedAt: Date.now(),
    };
    labStorage.saveVariant(lab.id, this.seed(), data);
  }

  dismiss(key: string): void {
    clearTimeout(this.noticeTimers.get(key));
    this.noticeTimers.delete(key);
    this.notices.update((list) => list.filter((n) => n.key !== key));
  }

  /** The device's own name, with the lab's label when it differs ('Резистор R1'). */
  private deviceTitle(deviceId: string, snap: Snapshot): string {
    const device = snap.devices[deviceId];
    if (!device) return deviceId;
    const typeTitle = getDevice(device.type).title;
    return device.label === typeTitle || device.label === '' ? typeTitle : `${typeTitle} ${device.label.replace('_', '')}`;
  }

  private onFault(f: FaultEvent, snap: Snapshot): void {
    const device = snap.devices[f.deviceId];
    if (!device) return;
    if (f.phase === 'broken' && device.breakdown) {
      const spec = getDevice(device.type).faults?.[f.code];
      this.incident.set({
        key: `${f.deviceId}:${f.code}`,
        device: this.deviceTitle(f.deviceId, snap),
        title: spec?.title ?? f.code,
        message: spec?.message ?? '',
      });
    } else if (f.phase === 'replaced') {
      this.notify(f.deviceId, 'replaced', 'Пошкоджений прилад замінено новим із тим самим паспортом.', 'info', snap);
    }
  }

  /** A repeat of a notice already on screen moves it to the top and restarts its timer. */
  private notify(deviceId: string, type: string, message: string, severity: EventSeverity, snap: Snapshot): void {
    const key = `${deviceId}:${type}`;
    const title = this.deviceTitle(deviceId, snap);
    const notice: Notice = { id: ++this.noticeId, key, title, message, severity };
    this.notices.update((list) => [notice, ...list.filter((n) => n.key !== key)]);
    clearTimeout(this.noticeTimers.get(key));
    this.noticeTimers.set(
      key,
      setTimeout(() => this.dismiss(key), NOTICE_MS),
    );
  }

  private clearNotices(): void {
    for (const t of this.noticeTimers.values()) clearTimeout(t);
    this.noticeTimers.clear();
    this.notices.set([]);
  }

  private rt(): LabRuntime {
    if (!this.runtime) throw new Error('No lab is running');
    return this.runtime;
  }

  private tick(now: number): void {
    const rt = this.runtime;
    if (!rt) return;
    // The first frame's timestamp can precede the performance.now() taken in start(): never step backwards.
    // The bench stands still while the student reads about a breakdown: nothing else breaks meanwhile.
    const dt = this.incident() ? 0 : Math.max(0, Math.min((now - this.lastTime) / 1000, MAX_FRAME_DT));
    this.lastTime = now;
    const snap = rt.step(dt);
    this.snapshot.set(snap);
    if (snap.events.length > 0 || snap.faults.length > 0) {
      for (const e of snap.events) this.notify(e.deviceId, e.type, e.message, e.severity, snap);
      for (const f of snap.faults) this.onFault(f, snap);
      this.passportSnapshot.set(snap);
    }
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }
}
