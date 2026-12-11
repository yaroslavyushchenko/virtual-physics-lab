import { Directive } from '@angular/core';

@Directive({
  selector: '[catHeading]',
  host: { class: 'text-2xl/8 font-semibold text-zinc-950 sm:text-xl/8 dark:text-white' },
})
export class CatHeading {}

@Directive({
  selector: '[catSubheading]',
  host: { class: 'text-base/7 font-semibold text-zinc-950 sm:text-sm/6 dark:text-white' },
})
export class CatSubheading {}
