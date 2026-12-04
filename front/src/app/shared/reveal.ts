import { afterNextRender, Directive, ElementRef, inject, input } from '@angular/core';
import { animate } from 'motion';

@Directive({ selector: '[appReveal]' })
export class Reveal {
  readonly appReveal = input(0);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const element = this.host.nativeElement;
    element.style.opacity = '0';
    element.style.transform = 'translateY(18px) scale(0.985)';

    afterNextRender(() => {
      animate(
        element,
        { opacity: 1, y: 0, scale: 1 },
        {
          type: 'spring',
          stiffness: 240,
          damping: 26,
          delay: this.appReveal() / 1000,
        },
      );
    });
  }
}
