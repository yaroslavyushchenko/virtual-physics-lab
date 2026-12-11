import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getDevice, toSI, type Unit } from '../../engine';
import { findLab } from '../../labs/lab-registry';
import { LabBench } from '../bench/bench';
import { LabSession } from '../bench/lab-session';
import { labStorage } from '../bench/lab-storage';
import { LabSchematic } from '../schematic/schematic';
import { CatBadge } from '../catalyst/badge';
import { CatButton } from '../catalyst/button';
import { CatDescriptionDetails, CatDescriptionList, CatDescriptionTerm } from '../catalyst/description-list';
import { CatDialog, CatDialogActions, CatDialogBody, CatDialogDescription, CatDialogTitle } from '../catalyst/dialog';
import { CatDivider } from '../catalyst/divider';
import { CatHeading, CatSubheading } from '../catalyst/heading';
import { CatNavbar, CatNavbarDivider, CatNavbarItem, CatNavbarSection, CatNavbarSpacer } from '../catalyst/navbar';
import { CatInput, CatInputControl } from '../catalyst/input';
import { CatSwitch } from '../catalyst/switch';
import { CatStrong, CatText } from '../catalyst/text';
import { formatNumber, formatValue, unitLabel } from '../format';

const MAX_SEED = 1_000_000;

type Tab = 'bench' | 'schematic' | 'passport' | 'about';

@Component({
  selector: 'lab-page',
  providers: [LabSession],
  host: { class: 'block' },
  imports: [
    RouterLink,
    LabBench,
    LabSchematic,
    CatBadge,
    CatButton,
    CatDescriptionDetails,
    CatDescriptionList,
    CatDescriptionTerm,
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
    CatNavbarSpacer,
    CatStrong,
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
  protected readonly tabs: readonly { id: Tab; label: string }[] = [
    { id: 'bench', label: 'Стіл' },
    { id: 'schematic', label: 'Схема' },
    { id: 'passport', label: 'Паспорт приладів' },
    { id: 'about', label: 'Опис' },
  ];
  protected readonly tab = signal<Tab>('bench');
  protected readonly showHints = signal(false);
  protected readonly checkOpen = signal(false);

  /** Journal columns: one per measured quantity. */
  protected readonly columns = computed(() => {
    const lab = this.session.lab();
    if (!lab) return [];
    return this.session.series().map((s) => {
      const spec = lab.journal[s.key]!;
      const st = s.stats;
      const f = (v: number, digits = 3) => formatNumber(v, spec.unit, digits);
      return {
        key: s.key,
        label: spec.label,
        unit: unitLabel(spec.unit),
        hint: spec.hint ?? '',
        cells: s.values.map((v) => (v === null ? '' : formatNumber(v, spec.unit))),
        stats: st && {
          n: st.n,
          mean: f(st.mean),
          sd: st.n > 1 ? f(st.sdMean) : '—',
          t: st.n > 1 ? st.t.toLocaleString('uk-UA') : '—',
          random: st.n > 1 ? f(st.random) : '—',
          instrument: f(st.instrument),
          total: f(st.total),
        },
      };
    });
  });

  protected readonly statRows = [
    { key: 'n', label: 'n', title: 'Кількість дослідів' },
    { key: 'mean', label: 'Середнє', title: 'Середнє арифметичне' },
    { key: 'sd', label: 'S', title: 'Середнє квадратичне відхилення середнього' },
    { key: 't', label: 't', title: 'Коефіцієнт Стьюдента' },
    { key: 'random', label: 'Δвип = t·S', title: 'Випадкова похибка' },
    { key: 'instrument', label: 'Δприл', title: 'Приладова похибка (половина ціни поділки)' },
    { key: 'total', label: 'Δ', title: '√(Δвип² + Δприл²)' },
  ] as const;

  protected readonly rowIndexes = computed(() => Array.from({ length: this.session.trials() }, (_, i) => i));

  protected readonly results = computed(() =>
    this.session.results().map((r) => {
      const deviation = r.value !== null && r.expected ? Math.abs(r.value - r.expected) / Math.abs(r.expected) : null;
      const relative = r.value !== null && r.error !== null && r.value !== 0 ? r.error / Math.abs(r.value) : null;
      const percent = (x: number) => `${(x * 100).toLocaleString('uk-UA', { maximumFractionDigits: 2 })} %`;
      return {
        ...r,
        valueText: r.value === null ? '—' : formatValue(r.value, r.unit, 4),
        errorText: r.error === null ? '—' : `± ${formatValue(r.error, r.unit, 4)}`,
        relativeText: relative === null ? '—' : percent(relative),
        expectedText: r.expected === null ? '—' : formatValue(r.expected, r.unit, 4),
        deviationText: deviation === null ? '—' : percent(deviation),
        /** Whether the true value lies inside value ± error. */
        inside: r.value !== null && r.error !== null && r.expected !== null ? Math.abs(r.value - r.expected) <= r.error : null,
      };
    }),
  );

  protected readonly readingRows = computed(() => {
    const snap = this.session.measurement();
    if (!snap) return [];
    return Object.values(snap.devices).flatMap((d) =>
      Object.entries(getDevice(d.type).readings ?? {})
        .filter(([, spec]) => spec.unit !== '')
        .map(([key, spec]) => ({
          key: `${d.id}.${key}`,
          label: `${d.label}: ${spec.label.toLowerCase()}`,
          value: formatValue(d.shown[key] ?? 0, displayUnit(spec.unit)),
        })),
    );
  });

  protected readonly passport = computed(() => {
    const snap = this.session.passportSnapshot();
    if (!snap) return [];
    return Object.values(snap.devices).map((d) => {
      const def = getDevice(d.type);
      return {
        id: d.id,
        title: `${d.label} — ${def.title}`,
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
    const trimmed = text.trim().replace(',', '.');
    const value = Number.parseFloat(trimmed);
    this.session.record(key, trial, trimmed === '' || !Number.isFinite(value) ? null : toSI(value, lab.journal[key]!.unit));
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

  protected formatTime(seconds: number): string {
    return `${seconds.toLocaleString('uk-UA', { maximumFractionDigits: 1 })} с`;
  }
}

function randomSeed(): number {
  return Math.floor(Math.random() * MAX_SEED);
}

/** Tiny currents read better in microamperes. */
function displayUnit(unit: Unit): Unit {
  return unit === 'A' ? 'uA' : unit;
}
