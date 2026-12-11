import { Component, input } from '@angular/core';

@Component({
  selector: 'dc-icon',
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      @switch (name()) {
        @case ('target') { <path d="M12 2v6m0 8v6M2 12h6m8 0h6"/><path d="m12 8 4 4-4 4-4-4z" fill="currentColor" stroke="none"/> }
        @case ('arrow') { <path d="M4 12h15m-6-6 6 6-6 6"/> }
        @case ('external') { <path d="M6 18 18 6M7 6h11v11"/> }
        @case ('game') { <path d="M7.2 7h9.6a4 4 0 0 1 3.9 3.2l1 5.1a3 3 0 0 1-5.3 2.4L14.5 15h-5l-1.9 2.7a3 3 0 0 1-5.3-2.4l1-5.1A4 4 0 0 1 7.2 7Z"/><path d="M7 10v4m-2-2h4m6 0h.01m3-1h.01"/> }
        @case ('code') { <path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18"/> }
        @case ('spark') { <path d="M12 2c.8 6 3.9 9.2 10 10-6.1.8-9.2 4-10 10-.8-6-3.9-9.2-10-10 6.1-.8 9.2-4 10-10Z"/> }
        @case ('calendar') { <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4m-8 7h2m4 0h2m-8 3h2"/> }
        @case ('refresh') { <path d="M20 11a8 8 0 1 0-2 6m2-12v6h-6"/> }
        @case ('chevron') { <path d="m6 9 6 6 6-6"/> }
        @case ('search') { <circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/> }
        @case ('close') { <path d="m6 6 12 12M18 6 6 18"/> }
        @case ('play') { <path d="M8 5.5v13l10-6.5z" fill="currentColor" stroke="none"/> }
        @case ('mic') { <rect x="9" y="2" width="6" height="12" rx="3"/><path d="M6 11v1a6 6 0 1 0 12 0v-1m-6 7v4m-3 0h6"/> }
      }
    </svg>
  `,
  styles: [`:host { display: inline-flex; width: var(--icon-size, 20px); height: var(--icon-size, 20px); flex: none; } svg { width: 100%; height: 100%; }`]
})
export class Icon {
  readonly name = input.required<string>();
}
