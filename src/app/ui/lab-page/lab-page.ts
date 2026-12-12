import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getDevice, toSI, type Unit } from '../../engine';
import { findLab } from '../../labs/lab-registry';
import { LabBench } from '../bench/bench';
import { LabSession } from '../bench/lab-session';
import { labStorage } from '../bench/lab-storage';
import { LabSchematic } from '../schematic/schematic';
import { LabFaults } from './lab-faults';
import { LabNotices } from './lab-notices';
import { CatButton } from '../catalyst/button';
import { CatDialog, CatDialogActions, CatDialogBody, CatDialogDescription, CatDialogTitle } from '../catalyst/dialog';
import { CatDivider } from '../catalyst/divider';
import { CatHeading, CatSubheading } from '../catalyst/heading';
import { CatNavbar, CatNavbarDivider, CatNavbarItem, CatNavbarSection } from '../catalyst/navbar';
import { CatInput, CatInputControl } from '../catalyst/input';
import { CatSwitch } from '../catalyst/switch';
import { CatText } from '../catalyst/text';
import { formatNumber, formatValue, unitLabel } from '../format';

/** Variants are numbered 1…MAX_SEED, short enough to hand out to a group. */
const MAX_SEED = 999;

type Tab = 'bench' | 'schematic' | 'passport' | 'about';

@Component({
  selector: 'lab-page',
  providers: [LabSession],
  host: { class: 'block' },
  imports: [
    RouterLink,
    LabBench,
    LabSchematic,
    LabNotices,
    LabFaults,
    CatButton,
    CatDialog,
    CatDialogActions,
    CatDialogBody,
    CatDialogDescription,
    CatDialogTitle,
    CatDivider,
    CatHeading,
    CatInput,
    CatInputControl,
    CatNavbar,
    CatNavbarDivider,
    CatNavbarItem,
    CatNavbarSection,
    CatSubheading,
    CatSwitch,
    CatText,
  ],
  templateUrl: './lab-page.html',
})
export class LabPage {
  readonly id = input.required<string>();
  /** Variant number from the URL (?variant=123), so a reload or a shared link keeps it. */
  readonly variant = input<string>();

  protected readonly session = inject(LabSession);
  private readonly router = inject(Router);
  protected readonly lab = computed(() => findLab(this.id()) ?? null);
  /** A lab without wires has no circuit to draw. */
  protected readonly tabs = computed(() => {
    const all: readonly { id: Tab; label: string }[] = [
      { id: 'bench', label: 'Стіл' },
      { id: 'schematic', label: 'Схема' },
      { id: 'passport', label: 'Паспорт приладів' },
      { id: 'about', label: 'Опис' },
    ];
    return (this.lab()?.wires.length ?? 0) > 0 ? all : all.filter((t) => t.id !== 'schematic');
  });
  protected readonly tab = signal<Tab>('bench');
  protected readonly isString = (v: unknown): v is string => typeof v === 'string';
  protected readonly checkOpen = signal(false);

  /** Journal columns: one per measured quantity. */
  protected readonly columns = computed(() => {
    const lab = this.session.lab();
    if (!lab) return [];
    return this.session.series().map((s) => {
      const spec = lab.journal[s.key]!;
      return {
        key: s.key,
        label: spec.label,
        unit: unitLabel(spec.unit),
        hint: spec.hint ?? '',
        cells: s.values.map((v) => (v === null ? '' : formatNumber(v, spec.unit))),
      };
    });
  });

  protected readonly rowIndexes = computed(() => Array.from({ length: this.session.trials() }, (_, i) => i));

  /** Fields for the student's own results: value and absolute error, in the answer's display unit. */
  protected readonly answers = computed(() => {
    const lab = this.session.lab();
    if (!lab) return [];
    const saved = this.session.answers();
    return Object.entries(lab.answer).map(([key, spec]) => {
      const unit = displayUnit(spec.unit);
      const a = saved[key];
      const text = (v: number | null | undefined) => (v === null || v === undefined ? '' : formatNumber(v, unit, 6));
      return { key, label: spec.label, unit, unitText: unitLabel(unit), value: text(a?.value), error: text(a?.error) };
    });
  });

  protected readonly checks = signal<readonly { key: string; label: string; text: string; ok: boolean | null }[]>([]);

  protected recordAnswer(key: string, field: 'value' | 'error', unit: Unit, text: string): void {
    const v = parseDecimal(text);
    this.session.setAnswer(key, field, v === null ? null : toSI(field === 'error' ? Math.abs(v) : v, unit));
  }

  protected openCheck(): void {
    const percent = (x: number) => `${(x * 100).toLocaleString('uk-UA', { maximumFractionDigits: 1 })} %`;
    this.checks.set(
      this.answers().map((a) => {
        const r = this.session.check(a.key);
        if (!r) return { key: a.key, label: a.label, text: 'Впишіть значення, щоб перевірити.', ok: null };
        const off = `Відхилення від істинного значення ${percent(r.deviation)}.`;
        if (r.inside === null) return { key: a.key, label: a.label, text: `${off} Додайте похибку, щоб перевірити інтервал.`, ok: null };
        return r.inside
          ? { key: a.key, label: a.label, text: `Істинне значення лежить у вашому інтервалі. ${off}`, ok: true }
          : { key: a.key, label: a.label, text: `Істинне значення поза вашим інтервалом. ${off}`, ok: false };
      }),
    );
    this.checkOpen.set(true);
  }

  protected readonly passport = computed(() => {
    const snap = this.session.passportSnapshot();
    if (!snap) return [];
    return Object.values(snap.devices).map((d) => {
      const def = getDevice(d.type);
      return {
        id: d.id,
        // "R_д" is written Rд in plain text; a label equal to the title (Реохорд) is not repeated.
        title: d.label === def.title ? def.title : `${def.title} ${d.label.replace('_', '')}`,
        params: Object.entries(d.params).map(([key, value]) => ({
          key,
          label: def.params[key]!.label,
          value: formatValue(value, def.params[key]!.unit),
        })),
      };
    });
  });

  constructor() {
    effect(() => {
      const lab = this.lab();
      const seed = Number.parseInt(this.variant() ?? '', 10);
      if (!lab) return;
      if (!Number.isFinite(seed)) {
        untracked(() => this.goToVariant(labStorage.loadLastSeed(lab.id) ?? randomSeed()));
        return;
      }
      untracked(() => this.session.start(lab, seed));
    });
  }

  /** Accepts "12,34" as well as "12.34"; an empty cell clears the value. */
  protected recordCell(key: string, trial: number, text: string): void {
    const lab = this.session.lab();
    if (!lab) return;
    const value = parseDecimal(text);
    this.session.record(key, trial, value === null ? null : toSI(value, lab.journal[key]!.unit));
  }

  protected readonly resetOpen = signal(false);

  protected confirmReset(): void {
    this.resetOpen.set(false);
    this.session.reset();
  }

  protected newVariant(): void {
    this.goToVariant(randomSeed());
  }

  protected openVariant(value: string): void {
    const seed = Number.parseInt(value, 10);
    if (Number.isFinite(seed)) this.goToVariant(seed);
  }

  private goToVariant(seed: number): void {
    void this.router.navigate([], { queryParams: { variant: seed }, replaceUrl: true });
  }
}

/** Accepts "12,34" as well as "12.34"; empty or invalid text gives null. */
function parseDecimal(text: string): number | null {
  const trimmed = text.trim().replace(',', '.');
  const value = Number.parseFloat(trimmed);
  return trimmed === '' || !Number.isFinite(value) ? null : value;
}

function randomSeed(): number {
  return 1 + Math.floor(Math.random() * MAX_SEED);
}

/** Tiny currents read better in microamperes. */
function displayUnit(unit: Unit): Unit {
  return unit === 'A' ? 'uA' : unit;
}
