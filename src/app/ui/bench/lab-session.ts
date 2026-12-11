import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import {
  LabRuntime,
  type AnswerResult,
  type AnyLab,
  type ContinuousControl,
  type ControlSpec,
  type JournalSeries,
  type LabEvent,
  type Snapshot,
} from '../../engine';
import { labStorage, type SavedVariant } from './lab-storage';

const MAX_FRAME_DT = 0.05;
/** Controls are written to storage at most this often while the student is working. */
const SAVE_INTERVAL_MS = 1000;

/** Wraps LabRuntime in signals and drives simulated time with requestAnimationFrame. */
@Injectable()
export class LabSession {
  private runtime: LabRuntime | null = null;
  private frame = 0;
  private lastTime = 0;
  private dirty = false;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  readonly lab = signal<AnyLab | null>(null);
  readonly seed = signal(1);
  readonly snapshot = signal<Snapshot | null>(null);
  readonly events = signal<readonly LabEvent[]>([]);
  readonly series = signal<readonly JournalSeries[]>([]);
  readonly trials = signal(0);
  readonly results = signal<readonly AnswerResult[]>([]);
  readonly hints = signal<readonly string[]>([]);
  readonly measurement = signal<Snapshot | null>(null);
  /** Snapshot refreshed only on start and on events: for data that rarely changes (passport). */
  readonly passportSnapshot = signal<Snapshot | null>(null);
  readonly noise = signal(true);
  readonly error = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      this.flush();
    });
  }

  start(lab: AnyLab, seed: number): void {
    cancelAnimationFrame(this.frame);
    this.flush();
    try {
      this.runtime = new LabRuntime(lab, { seed, noise: this.noise() });
      this.error.set(null);
    } catch (e) {
      this.runtime = null;
      this.error.set(e instanceof Error ? e.message : String(e));
      return;
    }
    this.restore(lab.id, seed);
    labStorage.saveLastSeed(lab.id, seed);
    this.lab.set(lab);
    this.seed.set(seed);
    this.events.set([]);
    this.measurement.set(null);
    this.syncJournal();
    const snap = this.runtime.compute();
    this.snapshot.set(snap);
    this.passportSnapshot.set(snap);
    this.hints.set(this.runtime.hints());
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

  nudge(deviceId: string, key: string, direction: 1 | -1, size: 'coarse' | 'fine'): void {
    this.rt().nudge(deviceId, key, direction, size);
    this.markDirty();
  }

  measure(): void {
    this.measurement.set(this.rt().measure());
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
    this.results.set(rt.results());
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
    if (!rt || !lab || lab.id !== rt.lab.id) return;
    this.dirty = false;
    const snap = rt.snapshot();
    const data: SavedVariant = {
      trials: rt.trials,
      journal: Object.fromEntries(Object.entries(rt.journal).map(([k, row]) => [k, [...row]])),
      controls: Object.fromEntries(Object.values(snap.devices).map((d) => [d.id, { ...d.controls }])),
      savedAt: Date.now(),
    };
    labStorage.saveVariant(lab.id, this.seed(), data);
  }

  private rt(): LabRuntime {
    if (!this.runtime) throw new Error('No lab is running');
    return this.runtime;
  }

  private tick(now: number): void {
    const rt = this.runtime;
    if (!rt) return;
    const dt = Math.min((now - this.lastTime) / 1000, MAX_FRAME_DT);
    this.lastTime = now;
    const snap = rt.step(dt);
    this.snapshot.set(snap);
    if (snap.events.length > 0) {
      this.events.update((list) => [...snap.events, ...list]);
      this.passportSnapshot.set(snap);
    }
    const hints = rt.hints();
    if (hints.join('\n') !== this.hints().join('\n')) this.hints.set(hints);
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }
}
