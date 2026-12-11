import { Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  host: { class: 'inline-block' },
  template: `
    <svg viewBox="0 0 32 32" class="size-full" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#18181b" />
      <path d="M6 20 A10 10 0 0 1 26 20" fill="none" stroke="#fafafa" stroke-width="1.6" />
      <line x1="16" y1="21" x2="21" y2="11" stroke="#ef4444" stroke-width="1.8" stroke-linecap="round" />
      <circle cx="16" cy="21" r="2" fill="#fafafa" />
    </svg>
  `,
})
export class AppLogo {}
