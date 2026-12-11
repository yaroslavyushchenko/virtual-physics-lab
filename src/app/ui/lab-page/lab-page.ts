import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getDevice, type Unit } from '../../engine';
import { findLab } from '../../labs/lab-registry';
import { LabBench } from '../bench/bench';
import { LabSession } from '../bench/lab-session';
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
import { formatValue } from '../format';

const MAX_SEED = 1_000_000;

type Tab = 'bench' | 'passport' | 'about';

@Component({
  selector: 'lab-page',
  providers: [LabSession],
  host: { class: 'block' },
  imports: [
    RouterLink,
    LabBench,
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
    { id: 'passport', label: 'Паспорт приладів' },
    { id: 'about', label: 'Опис' },
  ];
  protected readonly tab = signal<Tab>('bench');
  protected readonly showHints = signal(false);
  protected readonly checkOpen = signal(false);

  protected readonly journalRows = computed(() => {
    const lab = this.session.lab();
    const journal = this.session.journal();
    if (!lab) return [];
    return Object.entries(lab.journal).map(([key, spec]) => ({
      key,
      label: spec.label,
      hint: spec.hint ?? '',
      value: journal[key] === undefined ? '—' : formatValue(journal[key]!, spec.unit, 2),
    }));
  });

  protected readonly results = computed(() =>
    this.session.results().map((r) => {
      const error = r.value !== null && r.expected ? Math.abs(r.value - r.expected) / Math.abs(r.expected) : null;
      return {
        ...r,
        valueText: r.value === null ? '—' : formatValue(r.value, r.unit),
        expectedText: r.expected === null ? '—' : formatValue(r.expected, r.unit),
        errorText: error === null ? '—' : `${(error * 100).toLocaleString('uk-UA', { maximumFractionDigits: 3 })} %`,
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
        untracked(() => this.goToVariant(randomSeed()));
        return;
      }
      untracked(() => this.session.start(lab, seed));
    });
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
