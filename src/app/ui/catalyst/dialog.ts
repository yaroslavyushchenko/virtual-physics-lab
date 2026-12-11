import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Component, computed, Directive, input, model } from '@angular/core';

const sizes = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
} as const;

/** Usage: `<cat-dialog [(open)]="flag">…</cat-dialog>`; Escape and backdrop clicks close it. */
@Component({
  selector: 'cat-dialog',
  imports: [CdkTrapFocus],
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: `@if (open()) {
    <div class="relative z-50" role="dialog" aria-modal="true">
      <div
        class="fixed inset-0 flex w-screen justify-center overflow-y-auto bg-zinc-950/25 px-2 py-2 transition duration-100 focus:outline-0 sm:px-6 sm:py-8 lg:px-8 lg:py-16 dark:bg-zinc-950/50 cat-fade-in"
      ></div>
      <div class="fixed inset-0 w-screen overflow-y-auto pt-6 sm:pt-0" (click)="open.set(false)">
        <div class="grid min-h-full grid-rows-[1fr_auto] justify-items-center sm:grid-rows-[1fr_auto_3fr] sm:p-4">
          <div
            cdkTrapFocus
            [cdkTrapFocusAutoCapture]="true"
            (click)="$event.stopPropagation()"
            [class]="panel()"
          >
            <ng-content />
          </div>
        </div>
      </div>
    </div>
  }`,
})
export class CatDialog {
  readonly open = model(false);
  readonly size = input<keyof typeof sizes>('lg');
  protected readonly panel = computed(
    () =>
      `${sizes[this.size()]} row-start-2 w-full min-w-0 rounded-t-3xl bg-white p-(--gutter) shadow-lg ring-1 ring-zinc-950/10 [--gutter:--spacing(8)] sm:mb-auto sm:rounded-2xl dark:bg-zinc-900 dark:ring-white/10 forced-colors:outline cat-pop-in`,
  );
}

@Directive({
  selector: '[catDialogTitle]',
  host: { class: 'text-lg/6 font-semibold text-balance text-zinc-950 sm:text-base/6 dark:text-white' },
})
export class CatDialogTitle {}

@Directive({
  selector: '[catDialogDescription]',
  host: { 'data-slot': 'text', class: 'mt-2 text-pretty text-base/6 text-zinc-500 sm:text-sm/6 dark:text-zinc-400' },
})
export class CatDialogDescription {}

@Directive({ selector: '[catDialogBody]', host: { class: 'mt-6 block' } })
export class CatDialogBody {}

@Directive({
  selector: '[catDialogActions]',
  host: { class: 'mt-8 flex flex-col-reverse items-center justify-end gap-3 *:w-full sm:flex-row sm:*:w-auto' },
})
export class CatDialogActions {}
