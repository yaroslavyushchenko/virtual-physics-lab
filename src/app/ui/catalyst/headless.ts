import { Directive, ElementRef, inject } from '@angular/core';

/** Sets the data-hover / data-active / data-focus attributes that Headless UI used to provide. */
@Directive({
  selector: '[catHeadless]',
  host: {
    '(pointerenter)': 'onEnter($event)',
    '(pointerleave)': 'onLeave()',
    '(pointerdown)': 'set("data-active", true)',
    '(pointerup)': 'set("data-active", false)',
    '(focus)': 'onFocus()',
    '(blur)': 'set("data-focus", false)',
  },
})
export class CatHeadless {
  private readonly el: HTMLElement = inject(ElementRef).nativeElement;

  protected onEnter(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.set('data-hover', true);
  }

  protected onLeave(): void {
    this.set('data-hover', false);
    this.set('data-active', false);
  }

  protected onFocus(): void {
    this.set('data-focus', this.el.matches(':focus-visible'));
  }

  protected set(name: string, on: boolean): void {
    this.el.toggleAttribute(name, on);
  }
}
