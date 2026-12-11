import { booleanAttribute, computed, Directive, input } from '@angular/core';

@Directive({
  selector: 'hr[catDivider]',
  host: { role: 'presentation', '[class]': 'classes()' },
})
export class CatDivider {
  readonly soft = input(false, { transform: booleanAttribute });
  protected readonly classes = computed(
    () =>
      'w-full border-t ' +
      (this.soft() ? 'border-zinc-950/5 dark:border-white/5' : 'border-zinc-950/10 dark:border-white/10'),
  );
}
