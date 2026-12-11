import { Component, Directive } from '@angular/core';

/** Dense Catalyst table (no bleed/grid/striped variants). */
@Component({
  selector: 'cat-table',
  host: { class: 'block' },
  template: `<div class="flow-root">
    <div class="-mx-(--gutter) overflow-x-auto whitespace-nowrap">
      <div class="inline-block min-w-full align-middle sm:px-(--gutter)">
        <table class="min-w-full text-left text-sm/6 text-zinc-950 dark:text-white"><ng-content /></table>
      </div>
    </div>
  </div>`,
})
export class CatTable {}

@Directive({ selector: 'thead[catThead]', host: { class: 'text-zinc-500 dark:text-zinc-400' } })
export class CatThead {}

@Directive({
  selector: 'th[catTh]',
  host: {
    class:
      'border-b border-b-zinc-950/10 px-4 py-2 font-medium first:pl-(--gutter,--spacing(2)) last:pr-(--gutter,--spacing(2)) dark:border-b-white/10 sm:first:pl-1 sm:last:pr-1',
  },
})
export class CatTh {}

@Directive({
  selector: 'td[catTd]',
  host: {
    class:
      'relative px-4 first:pl-(--gutter,--spacing(2)) last:pr-(--gutter,--spacing(2)) border-b border-zinc-950/5 dark:border-white/5 py-2.5 sm:first:pl-1 sm:last:pr-1',
  },
})
export class CatTd {}
