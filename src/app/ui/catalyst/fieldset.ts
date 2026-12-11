import { Directive } from '@angular/core';

const FIELD_CLASSES = [
  '[&>[data-slot=label]+[data-slot=control]]:mt-3',
  '[&>[data-slot=label]+[data-slot=description]]:mt-1',
  '[&>[data-slot=description]+[data-slot=control]]:mt-3',
  '[&>[data-slot=control]+[data-slot=description]]:mt-3',
  '[&>[data-slot=control]+[data-slot=error]]:mt-3',
  '*:data-[slot=label]:font-medium',
].join(' ');

@Directive({
  selector: '[catField]',
  host: {
    '[class]': 'classes',
  },
})
export class CatField {
  protected readonly classes = FIELD_CLASSES;
}

@Directive({
  selector: '[catLabel]',
  host: {
    'data-slot': 'label',
    class: 'text-base/6 text-zinc-950 select-none data-disabled:opacity-50 sm:text-sm/6 dark:text-white',
  },
})
export class CatLabel {}

@Directive({
  selector: '[catDescription]',
  host: {
    'data-slot': 'description',
    class: 'text-base/6 text-zinc-500 data-disabled:opacity-50 sm:text-sm/6 dark:text-zinc-400',
  },
})
export class CatDescription {}
