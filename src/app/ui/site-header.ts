import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatNavbar, CatNavbarDivider, CatNavbarItem, CatNavbarSection, CatNavbarSpacer } from './catalyst/navbar';
import { AppLogo } from './logo';

export const REPOSITORY_URL = 'https://github.com/yaroslavyushchenko/virtual-physics-lab';

/** Header of the site's pages: the name, the sections and a link to the source code. */
@Component({
  selector: 'site-header',
  imports: [RouterLink, AppLogo, CatNavbar, CatNavbarDivider, CatNavbarItem, CatNavbarSection, CatNavbarSpacer],
  template: `
    <header class="border-b border-zinc-950/5 bg-white dark:border-white/5 dark:bg-zinc-900">
      <nav catNavbar class="mx-auto max-w-6xl px-6">
        <a routerLink="/" class="flex items-center gap-3 rounded-lg text-sm/6 font-semibold text-zinc-950 dark:text-white">
          <app-logo class="size-8" />
          Віртуальна лабораторія
        </a>
        <div catNavbarDivider class="max-sm:hidden"></div>
        <div catNavbarSection>
          <a catNavbarItem routerLink="/" [current]="section() === 'labs'">Роботи</a>
          <a catNavbarItem routerLink="/devices" [current]="section() === 'devices'">Прилади</a>
        </div>
        <div catNavbarSpacer></div>
        <a catNavbarItem [href]="repository" target="_blank" rel="noopener" aria-label="Код на GitHub">
          <svg data-slot="icon" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
            />
          </svg>
          <span class="max-sm:hidden">GitHub</span>
        </a>
      </nav>
    </header>
  `,
})
export class SiteHeader {
  readonly section = input.required<'labs' | 'devices'>();
  protected readonly repository = REPOSITORY_URL;
}
