import { Component, computed, inject } from '@angular/core';
import { LabSession } from '../bench/lab-session';
import { CatButton } from '../catalyst/button';
import { CatDialog, CatDialogActions, CatDialogBody, CatDialogDescription, CatDialogTitle } from '../catalyst/dialog';

/**
 * Device faults, apart from the ordinary notices: warnings float over the top of the screen for as long
 * as the misuse lasts; a breakdown opens a dialog saying what happened to the device.
 */
@Component({
  selector: 'lab-faults',
  imports: [CatDialog, CatDialogTitle, CatDialogDescription, CatDialogBody, CatDialogActions, CatButton],
  template: `
    <div class="pointer-events-none fixed inset-x-4 top-4 z-40 flex flex-col items-center gap-2" aria-live="polite">
      @for (w of session.warnings(); track w.key) {
        <div
          role="status"
          class="pointer-events-auto flex w-full max-w-lg items-start gap-3 rounded-xl bg-amber-50 p-3 shadow-lg ring-1 ring-amber-500/40 dark:bg-amber-950 dark:ring-amber-400/30 transition-[opacity,translate] duration-150 ease-out starting:-translate-y-2 starting:opacity-0"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-5 shrink-0 text-amber-500">
            <path
              fill-rule="evenodd"
              d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
              clip-rule="evenodd"
            />
          </svg>
          <div class="min-w-0 flex-1">
            <p class="text-sm/6 font-semibold text-amber-950 dark:text-amber-100">{{ w.device }}: {{ w.title.toLowerCase() }}</p>
            <p class="text-sm/6 text-amber-900/80 dark:text-amber-200/80">{{ w.message }}</p>
          </div>
        </div>
      }
    </div>

    <cat-dialog [open]="open()" (openChange)="$event || session.incident.set(null)" size="md">
      @if (session.incident(); as i) {
        <div class="flex items-start gap-4">
          <div class="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/15">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" class="size-6 text-red-600 dark:text-red-400">
              <path stroke-linecap="round" stroke-linejoin="round" d="m13 2-9 12h7l-1 8 9-12h-7l1-8Z" />
            </svg>
          </div>
          <div class="min-w-0">
            <h2 catDialogTitle>{{ i.device }}: {{ i.title.toLowerCase() }}</h2>
            <p catDialogDescription>Прилад вийшов з ладу.</p>
          </div>
        </div>
        <div catDialogBody class="space-y-3 text-sm/6 text-zinc-700 dark:text-zinc-300">
          <p>{{ i.message }}</p>
          <p class="text-zinc-500 dark:text-zinc-400">
            Пошкоджений прилад залишається на столі й не працює. Коли будете готові, натисніть на ньому
            «Замінити»: новий прилад має той самий паспорт, а ручки стоять там, де ви їх залишили. Тож спершу
            з’ясуйте, чому прилад зламався, і змініть те, що його зламало, інакше новий зламається так само.
          </p>
        </div>
        <div catDialogActions>
          <button catButton type="button" (click)="session.incident.set(null)">Зрозуміло</button>
        </div>
      }
    </cat-dialog>
  `,
})
export class LabFaults {
  protected readonly session = inject(LabSession);
  protected readonly open = computed(() => this.session.incident() !== null);
}
