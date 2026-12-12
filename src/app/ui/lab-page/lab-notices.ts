import { Component, inject } from '@angular/core';
import { LabSession } from '../bench/lab-session';

/** Rule violations reported by the devices, shown as toasts in the corner of the screen. */
@Component({
  selector: 'lab-notices',
  template: `
    <div class="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:right-auto sm:w-96">
      @for (n of session.notices(); track n.id) {
        <div
          [attr.role]="n.severity === 'danger' ? 'alert' : 'status'"
          class="pointer-events-auto flex items-start gap-3 rounded-xl bg-white p-4 shadow-lg ring-1 ring-zinc-950/10 dark:bg-zinc-800 dark:ring-white/10 transition-[opacity,translate] duration-150 ease-out starting:translate-y-2 starting:opacity-0"
        >
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
            class="mt-0.5 size-5 shrink-0"
            [class]="n.severity === 'danger' ? 'text-red-500' : n.severity === 'warning' ? 'text-amber-500' : 'text-zinc-400'"
          >
            <path
              fill-rule="evenodd"
              d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
              clip-rule="evenodd"
            />
          </svg>
          <div class="min-w-0 flex-1">
            <p class="text-sm/6 font-semibold text-zinc-950 dark:text-white">{{ n.title }}</p>
            <p class="text-sm/6 text-zinc-600 dark:text-zinc-400">{{ n.message }}</p>
          </div>
          <button
            type="button"
            aria-label="Закрити"
            class="-m-1 shrink-0 rounded-md p-1 text-zinc-400 transition-colors hover:text-zinc-700 dark:hover:text-zinc-200 focus:outline-2 focus:outline-blue-500"
            (click)="session.dismiss(n.key)"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5">
              <path
                d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
              />
            </svg>
          </button>
        </div>
      }
    </div>
  `,
})
export class LabNotices {
  protected readonly session = inject(LabSession);
}
