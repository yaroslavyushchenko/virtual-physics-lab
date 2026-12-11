import { booleanAttribute, Component, Directive, input } from '@angular/core';
import { CatHeadless } from './headless';

@Directive({ selector: '[catNavbar]', host: { class: 'flex flex-1 items-center gap-4 py-2.5' } })
export class CatNavbar {}

@Directive({
  selector: '[catNavbarDivider]',
  host: { 'aria-hidden': 'true', class: 'h-6 w-px bg-zinc-950/10 dark:bg-white/10' },
})
export class CatNavbarDivider {}

@Directive({ selector: '[catNavbarSection]', host: { class: 'flex items-center gap-3' } })
export class CatNavbarSection {}

@Directive({ selector: '[catNavbarSpacer]', host: { 'aria-hidden': 'true', class: '-ml-4 flex-1' } })
export class CatNavbarSpacer {}

const ITEM_CLASSES = [
  // Base
  'relative flex min-w-0 items-center gap-3 rounded-lg p-2 text-left text-base/6 font-medium text-zinc-950 sm:text-sm/5',
  // Leading icon/icon-only
  '*:data-[slot=icon]:size-6 *:data-[slot=icon]:shrink-0 *:data-[slot=icon]:fill-zinc-500 sm:*:data-[slot=icon]:size-5',
  // Trailing icon (down chevron or similar)
  '*:not-nth-2:last:data-[slot=icon]:ml-auto *:not-nth-2:last:data-[slot=icon]:size-5 sm:*:not-nth-2:last:data-[slot=icon]:size-4',
  // Hover
  'data-hover:bg-zinc-950/5 data-hover:*:data-[slot=icon]:fill-zinc-950',
  // Active
  'data-active:bg-zinc-950/5 data-active:*:data-[slot=icon]:fill-zinc-950',
  // Dark mode
  'dark:text-white dark:*:data-[slot=icon]:fill-zinc-400',
  'dark:data-hover:bg-white/5 dark:data-hover:*:data-[slot=icon]:fill-white',
  'dark:data-active:bg-white/5 dark:data-active:*:data-[slot=icon]:fill-white',
].join(' ');

/** Usage: `<button catNavbarItem [current]="…">`; the current-item underline is built in. */
@Component({
  selector: 'a[catNavbarItem], button[catNavbarItem]',
  hostDirectives: [CatHeadless],
  host: {
    '[class]': 'classes',
    '[attr.data-current]': 'current() ? "true" : null',
    '[attr.aria-current]': 'current() ? "page" : null',
  },
  template: `@if (current()) {
      <span class="absolute inset-x-2 -bottom-2.5 h-0.5 rounded-full bg-zinc-950 dark:bg-white"></span>
    }
    <span
      class="absolute top-1/2 left-1/2 size-[max(100%,2.75rem)] -translate-x-1/2 -translate-y-1/2 pointer-fine:hidden"
      aria-hidden="true"
    ></span>
    <ng-content />`,
})
export class CatNavbarItem {
  readonly current = input(false, { transform: booleanAttribute });
  protected readonly classes = ITEM_CLASSES + ' cursor-default';
}
