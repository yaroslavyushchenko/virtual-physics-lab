import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LABS } from '../../labs/lab-registry';
import { CatBadge } from '../catalyst/badge';
import { CatButton } from '../catalyst/button';
import { CatHeading, CatSubheading } from '../catalyst/heading';
import { CatText } from '../catalyst/text';
import { AppLogo } from '../logo';

@Component({
  selector: 'home-page',
  imports: [RouterLink, CatBadge, CatButton, CatHeading, CatSubheading, CatText, AppLogo],
  template: `
    <div class="min-h-svh bg-zinc-100">
      <header class="border-b border-zinc-950/5 bg-white">
        <div class="mx-auto flex max-w-6xl items-center gap-3 px-6 py-4">
          <app-logo class="size-8" />
          <span class="text-sm/6 font-semibold text-zinc-950">Віртуальна лабораторія</span>
        </div>
      </header>

      <main class="mx-auto max-w-6xl px-6 py-12">
        <h1 catHeading>Лабораторні роботи</h1>
        <p catText class="mt-2 max-w-2xl">
          Оберіть роботу. Прилади на столі працюють як справжні: їх можна перемикати, крутити й пересувати,
          а схема розраховується за законами Кірхгофа.
        </p>

        <ul class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (lab of labs; track lab.id) {
            <li
              class="group flex flex-col overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-zinc-950/5 transition hover:shadow-md"
            >
              <a [routerLink]="['/labs', lab.id]" class="block aspect-[16/9] bg-[#2f4a3f]" tabindex="-1" aria-hidden="true">
                <svg viewBox="0 0 160 90" class="size-full">
                  <rect x="44" y="14" width="72" height="56" rx="8" fill="#241d19" />
                  <rect x="50" y="20" width="60" height="36" rx="4" fill="#f4efe1" />
                  <path d="M58 50 A22 22 0 0 1 102 50" fill="none" stroke="#1c1917" stroke-width="1" />
                  <line x1="80" y1="52" x2="88" y2="30" stroke="#b91c1c" stroke-width="1.5" stroke-linecap="round" />
                  <circle cx="80" cy="52" r="2.5" fill="#57534e" />
                  <circle cx="62" cy="64" r="3" fill="#d9a93f" />
                  <circle cx="98" cy="64" r="3" fill="#d9a93f" />
                  <path d="M62 67 C62 84, 30 80, 22 70" fill="none" stroke="#dc2626" stroke-width="2" />
                  <path d="M98 67 C98 84, 130 80, 138 70" fill="none" stroke="#2563eb" stroke-width="2" />
                </svg>
              </a>
              <div class="flex flex-1 flex-col p-6">
                @if (lab.topic) {
                  <span catBadge color="emerald" class="self-start">{{ lab.topic }}</span>
                }
                <h2 catSubheading class="mt-3">{{ lab.title }}</h2>
                @if (lab.description) {
                  <p catText class="mt-2 flex-1">{{ lab.description }}</p>
                }
                <div class="mt-6">
                  <a catButton [routerLink]="['/labs', lab.id]">Почати роботу</a>
                </div>
              </div>
            </li>
          }
        </ul>
      </main>
    </div>
  `,
})
export class HomePage {
  protected readonly labs = LABS;
}
