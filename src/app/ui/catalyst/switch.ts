import { booleanAttribute, Component, computed, input, model } from '@angular/core';
import { CatHeadless } from './headless';

const SWITCH_FIELD_CLASSES = [
  // Base layout
  'grid grid-cols-[1fr_auto] gap-x-8 gap-y-1 sm:grid-cols-[1fr_auto]',
  // Control layout
  '*:data-[slot=control]:col-start-2 *:data-[slot=control]:self-start sm:*:data-[slot=control]:mt-0.5',
  // Label layout
  '*:data-[slot=label]:col-start-1 *:data-[slot=label]:row-start-1',
  // Description layout
  '*:data-[slot=description]:col-start-1 *:data-[slot=description]:row-start-2',
  // With description
  'has-data-[slot=description]:**:data-[slot=label]:font-medium',
].join(' ');

const colors = {
  'dark/zinc': [
    '[--switch-bg-ring:var(--color-zinc-950)]/90 [--switch-bg:var(--color-zinc-900)] dark:[--switch-bg-ring:transparent] dark:[--switch-bg:var(--color-white)]/25',
    '[--switch-ring:var(--color-zinc-950)]/90 [--switch-shadow:var(--color-black)]/10 [--switch:white] dark:[--switch-ring:var(--color-zinc-700)]/90',
  ],
  emerald: [
    '[--switch-bg-ring:var(--color-emerald-600)]/90 [--switch-bg:var(--color-emerald-500)] dark:[--switch-bg-ring:transparent]',
    '[--switch:white] [--switch-ring:var(--color-emerald-600)]/90 [--switch-shadow:var(--color-emerald-900)]/20',
  ],
} as const;

export type SwitchColor = keyof typeof colors;

const base = [
  // Base styles
  'group relative isolate inline-flex h-6 w-10 cursor-default rounded-full p-[3px] sm:h-5 sm:w-8',
  // Transitions
  'transition duration-0 ease-in-out data-changing:duration-200',
  // Outline and background color in forced-colors mode so switch is still visible
  'forced-colors:outline forced-colors:[--switch-bg:Highlight] dark:forced-colors:[--switch-bg:Highlight]',
  // Unchecked
  'bg-zinc-200 ring-1 ring-black/5 ring-inset dark:bg-white/5 dark:ring-white/15',
  // Checked
  'data-checked:bg-(--switch-bg) data-checked:ring-(--switch-bg-ring) dark:data-checked:bg-(--switch-bg) dark:data-checked:ring-(--switch-bg-ring)',
  // Focus
  'focus:not-data-focus:outline-hidden data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-blue-500',
  // Hover
  'data-hover:ring-black/15 data-hover:data-checked:ring-(--switch-bg-ring)',
  'dark:data-hover:ring-white/25 dark:data-hover:data-checked:ring-(--switch-bg-ring)',
  // Disabled
  'data-disabled:bg-zinc-200 data-disabled:opacity-50 data-disabled:data-checked:bg-zinc-200 data-disabled:data-checked:ring-black/5',
  'dark:data-disabled:bg-white/15 dark:data-disabled:data-checked:bg-white/15 dark:data-disabled:data-checked:ring-white/15',
].join(' ');

const knob = [
  // Basic layout
  'pointer-events-none relative inline-block size-4.5 rounded-full sm:size-3.5',
  // Transition
  'translate-x-0 transition duration-200 ease-in-out',
  // Invisible border so the switch is still visible in forced-colors mode
  'border border-transparent',
  // Unchecked
  'bg-white shadow-sm ring-1 ring-black/5',
  // Checked
  'group-data-checked:bg-(--switch) group-data-checked:shadow-(--switch-shadow) group-data-checked:ring-(--switch-ring)',
  'group-data-checked:translate-x-4 sm:group-data-checked:translate-x-3',
  // Disabled
  'group-data-checked:group-data-disabled:bg-white group-data-checked:group-data-disabled:shadow-sm group-data-checked:group-data-disabled:ring-black/5',
].join(' ');

@Component({
  selector: 'button[catSwitch]',
  hostDirectives: [CatHeadless],
  host: {
    type: 'button',
    role: 'switch',
    'data-slot': 'control',
    '[class]': 'classes()',
    '[attr.aria-checked]': 'checked()',
    '[attr.data-checked]': 'checked() ? "" : null',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[disabled]': 'disabled()',
    '(click)': 'checked.set(!checked())',
  },
  template: `<span aria-hidden="true" [class]="knob"></span>`,
})
export class CatSwitch {
  readonly checked = model(false);
  readonly color = input<SwitchColor>('dark/zinc');
  readonly disabled = input(false, { transform: booleanAttribute });
  protected readonly knob = knob;
  protected readonly classes = computed(() => `${base} ${colors[this.color()].join(' ')}`);
}

@Component({
  selector: '[catSwitchField]',
  host: {
    'data-slot': 'field',
    '[class]': 'classes',
  },
  template: '<ng-content />',
})
export class CatSwitchField {
  protected readonly classes = SWITCH_FIELD_CLASSES;
}
