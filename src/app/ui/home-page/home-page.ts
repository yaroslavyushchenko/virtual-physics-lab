import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LABS } from '../../labs/lab-registry';
import { CatButton } from '../catalyst/button';
import { CatHeading, CatSubheading } from '../catalyst/heading';
import { SiteHeader } from '../site-header';

@Component({
  selector: 'home-page',
  imports: [RouterLink, CatButton, CatHeading, CatSubheading, SiteHeader],
  template: `
    <div class="min-h-svh bg-zinc-100 dark:bg-zinc-950">
      <site-header section="labs" />

      <main class="mx-auto max-w-6xl px-6 py-12">
        <h1 catHeading>Лабораторні роботи</h1>

        <ul class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (lab of labs; track lab.id) {
            <li
              class="flex flex-col overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-zinc-950/5 dark:bg-zinc-900 dark:ring-white/10"
            >
              <a [routerLink]="['/labs', lab.id]" class="relative block aspect-[16/9] overflow-hidden bg-[#2f4a3f]" tabindex="-1" aria-hidden="true">
                @if (lab.photo) {
                  <img [src]="lab.photo" alt="" class="absolute inset-0 size-full object-cover" loading="lazy" />
                } @else {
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
                }
              </a>
              <div class="flex flex-1 flex-col p-6">
                @if (lab.number) {
                  <p class="text-sm/6 text-zinc-500 dark:text-zinc-400">Лаб. {{ lab.number }}</p>
                }
                <h2 catSubheading class="flex-1 text-pretty">{{ lab.title }}</h2>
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
