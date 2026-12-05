import { Component } from '@angular/core';

@Component({
  selector: 'app-brand',
  template: `
    <span
      class="flex size-9 items-center justify-center rounded-[11px] bg-navy text-white ring-1 ring-navy/10"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class="size-5 text-coral"
      >
        <path
          d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-12v.75m0 3v.75m0 3v.75m0 3V18M3.375 6.75A2.625 2.625 0 0 1 6 4.125h12A2.625 2.625 0 0 1 20.625 6.75v1.5a2.625 2.625 0 0 0 0 5.25v1.5a2.625 2.625 0 0 1-2.625 2.625H6a2.625 2.625 0 0 1-2.625-2.625v-1.5a2.625 2.625 0 0 0 0-5.25v-1.5Z"
        />
      </svg>
    </span>
  `,
})
export class Brand {}
