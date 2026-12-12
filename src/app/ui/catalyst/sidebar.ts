import { booleanAttribute, Component, Directive, input } from '@angular/core';
import { CatHeadless } from './headless';

@Directive({ selector: '[catSidebar]', host: { class: 'flex h-full min-h-0 flex-col' } })
export class CatSidebar {}

@Directive({
  selector: '[catSidebarHeader]',
  host: {
    class:
  'flex flex-col border-b border-zinc-950/5 p-4 dark:border-white/5 [&>[data-slot=section]+[data-slot=section]]:mt-2.5',
  },
})
export class CatSidebarHeader {}

@Directive({
  selector: '[catSidebarBody]',
  host: { class: 'flex flex-1 flex-col overflow-y-auto p-4 [&>[data-slot=section]+[data-slot=section]]:mt-8' },
})
export class CatSidebarBody {}

@Directive({
  selector: '[catSidebarFooter]',
  host: {
    class:
  'flex flex-col border-t border-zinc-950/5 p-4 dark:border-white/5 [&>[data-slot=section]+[data-slot=section]]:mt-2.5',
  },
})
export class CatSidebarFooter {}

@Directive({ selector: '[catSidebarSection]', host: { 'data-slot': 'section', class: 'flex flex-col gap-0.5' } })
export class CatSidebarSection {}

@Directive({
  selector: '[catSidebarHeading]',
  host: { class: 'mb-1 px-2 text-xs/6 font-medium text-zinc-500 dark:text-zinc-400' },
})
export class CatSidebarHeading {}

@Directive({ selector: '[catSidebarSpacer]', host: { 'aria-hidden': 'true', class: 'mt-8 flex-1' } })
export class CatSidebarSpacer {}

@Directive({ selector: '[catSidebarLabel]', host: { class: 'truncate' } })
export class CatSidebarLabel {}

const itemClasses = [
  // Base
  'flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-base/6 font-medium text-zinc-950 sm:py-2 sm:text-sm/5',
  // Leading icon/icon-only
  '*:data-[slot=icon]:size-6 *:data-[slot=icon]:shrink-0 *:data-[slot=icon]:fill-zinc-500 sm:*:data-[slot=icon]:size-5',
  // Trailing icon (down chevron or similar)
  '*:last:data-[slot=icon]:ml-auto *:last:data-[slot=icon]:size-5 sm:*:last:data-[slot=icon]:size-4',
  // Hover
  'data-hover:bg-zinc-950/5 data-hover:*:data-[slot=icon]:fill-zinc-950',
  // Active
  'data-active:bg-zinc-950/5 data-active:*:data-[slot=icon]:fill-zinc-950',
  // Current
  'data-current:*:data-[slot=icon]:fill-zinc-950',
  // Dark mode
  'dark:text-white dark:*:data-[slot=icon]:fill-zinc-400',
  'dark:data-hover:bg-white/5 dark:data-hover:*:data-[slot=icon]:fill-white',
  'dark:data-active:bg-white/5 dark:data-active:*:data-[slot=icon]:fill-white',
  'dark:data-current:*:data-[slot=icon]:fill-white',
].join(' ');

/** Usage: `<a catSidebarItem routerLink="…" [current]="…">`. */
@Component({
  selector: 'a[catSidebarItem], button[catSidebarItem]',
  hostDirectives: [CatHeadless],
  host: {
    '[class]': 'classes',
    '[attr.data-current]': 'current() ? "true" : null',
  },
  template: `@if (current()) {
      <span class="absolute inset-y-2 -left-4 w-0.5 rounded-full bg-zinc-950 dark:bg-white"></span>
    }
    <span
      class="absolute top-1/2 left-1/2 size-[max(100%,2.75rem)] -translate-x-1/2 -translate-y-1/2 pointer-fine:hidden"
      aria-hidden="true"
    ></span>
    <ng-content />`,
})
export class CatSidebarItem {
  protected readonly classes = 'relative ' + itemClasses;
  readonly current = input(false, { transform: booleanAttribute });
}
