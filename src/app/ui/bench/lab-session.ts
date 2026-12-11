import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import {
  LabRuntime,
  type AnswerResult,
  type AnyLab,
  type ContinuousControl,
  type ControlSpec,
  type LabEvent,
  type Snapshot,
} from '../../engine';

const MAX_FRAME_DT = 0.05;

/** Wraps LabRuntime in signals and drives simulated time with requestAnimationFrame. */
@Injectable()
export class LabSession {
  private runtime: LabRuntime | null = null;
  private frame = 0;
  private lastTime = 0;

  readonly lab = signal<AnyLab | null>(null);
  readonly seed = signal(1);
  readonly snapshot = signal<Snapshot | null>(null);
  readonly events = signal<readonly LabEvent[]>([]);
  readonly journal = signal<Readonly<Record<string, number>>>({});
  readonly results = signal<readonly AnswerResult[]>([]);
  readonly hints = signal<readonly string[]>([]);
  readonly measurement = signal<Snapshot | null>(null);
  /** Snapshot refreshed only on start and on events: for data that rarely changes (passport). */
  readonly passportSnapshot = signal<Snapshot | null>(null);
  readonly noise = signal(true);
  readonly error = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
  }

  start(lab: AnyLab, seed: number): void {
    cancelAnimationFrame(this.frame);
    try {
      this.runtime = new LabRuntime(lab, { seed, noise: this.noise() });
      this.error.set(null);
    } catch (e) {
      this.runtime = null;
      this.error.set(e instanceof Error ? e.message : String(e));
      return;
    }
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
  }

  nudge(deviceId: string, key: string, direction: 1 | -1, size: 'coarse' | 'fine'): void {
    this.rt().nudge(deviceId, key, direction, size);
  }

  measure(): void {
    this.measurement.set(this.rt().measure());
  }

  capture(key: string): void {
    this.rt().capture(key);
    this.syncJournal();
  }

  private syncJournal(): void {
    const rt = this.rt();
    this.journal.set({ ...rt.journal });
    this.results.set(rt.results());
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
