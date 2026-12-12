import { Component, signal } from '@angular/core';
import { CatHeadless } from './headless';

const navbarItem = [
  'relative flex min-w-0 items-center gap-3 rounded-lg p-2 text-left text-base/6 font-medium text-zinc-950 sm:text-sm/5 cursor-default',
  '*:data-[slot=icon]:size-6 *:data-[slot=icon]:shrink-0 *:data-[slot=icon]:fill-zinc-500 sm:*:data-[slot=icon]:size-5',
  'data-hover:bg-zinc-950/5 data-hover:*:data-[slot=icon]:fill-zinc-950',
  'data-active:bg-zinc-950/5 data-active:*:data-[slot=icon]:fill-zinc-950',
  'dark:text-white dark:*:data-[slot=icon]:fill-zinc-400',
  'dark:data-hover:bg-white/5 dark:data-hover:*:data-[slot=icon]:fill-white',
  'dark:data-active:bg-white/5 dark:data-active:*:data-[slot=icon]:fill-white',
].join(' ');

/**
 * Content projection slots: `[sidebar]` (desktop), `[mobileSidebar]` (drawer), `[navbar]` (mobile top bar),
 * default slot for the page. Angular projects each node once, hence two sidebar slots.
 */
@Component({
  selector: 'cat-sidebar-layout',
  imports: [CatHeadless],
  template: `<div
    class="relative isolate flex min-h-svh w-full bg-white max-lg:flex-col lg:bg-zinc-100 dark:bg-zinc-900 dark:lg:bg-zinc-950"
  >
    <div class="fixed inset-y-0 left-0 w-64 max-lg:hidden"><ng-content select="[sidebar]" /></div>

    @if (mobileOpen()) {
      <div class="lg:hidden" role="dialog" aria-modal="true">
        <div class="fixed inset-0 bg-black/30 cat-fade-in" (click)="mobileOpen.set(false)"></div>
        <div class="fixed inset-y-0 w-full max-w-80 p-2 cat-slide-in" (click)="mobileOpen.set(false)">
          <div
            class="flex h-full flex-col rounded-lg bg-white shadow-xs ring-1 ring-zinc-950/5 dark:bg-zinc-900 dark:ring-white/10"
          >
            <div class="-mb-3 px-4 pt-3">
              <button catHeadless type="button" [class]="navbarItem" aria-label="Закрити меню">
                <svg data-slot="icon" viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
                  />
                </svg>
              </button>
            </div>
            <ng-content select="[mobileSidebar]" />
          </div>
        </div>
      </div>
    }

    <header class="flex items-center px-4 lg:hidden">
      <div class="py-2.5">
        <button catHeadless type="button" [class]="navbarItem" aria-label="Відкрити меню" (click)="mobileOpen.set(true)">
          <svg data-slot="icon" viewBox="0 0 20 20" aria-hidden="true">
            <path
              d="M2 6.75C2 6.33579 2.33579 6 2.75 6H17.25C17.6642 6 18 6.33579 18 6.75C18 7.16421 17.6642 7.5 17.25 7.5H2.75C2.33579 7.5 2 7.16421 2 6.75ZM2 13.25C2 12.8358 2.33579 12.5 2.75 12.5H17.25C17.6642 12.5 18 12.8358 18 13.25C18 13.6642 17.6642 14 17.25 14H2.75C2.33579 14 2 13.6642 2 13.25Z"
            />
          </svg>
        </button>
      </div>
      <div class="min-w-0 flex-1"><ng-content select="[navbar]" /></div>
    </header>

    <main class="flex flex-1 flex-col pb-2 lg:min-w-0 lg:pt-2 lg:pr-2 lg:pl-64">
      <div
        class="grow p-6 lg:rounded-lg lg:bg-white lg:p-10 lg:shadow-xs lg:ring-1 lg:ring-zinc-950/5 dark:lg:bg-zinc-900 dark:lg:ring-white/10"
      >
        <div class="mx-auto max-w-7xl"><ng-content /></div>
      </div>
    </main>
  </div>`,
})
export class CatSidebarLayout {
  protected readonly mobileOpen = signal(false);
  protected readonly navbarItem = navbarItem;
}
