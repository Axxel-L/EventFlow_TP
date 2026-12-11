import {
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from './core/auth.service';
import { Brand } from './shared/brand';
import { Icon } from './shared/icon';

type LiquidNavbar = HTMLElement & {
  current?: number;
  links?: HTMLAnchorElement[];
  moveTo?: (index: number, immediate?: boolean) => void;
  setCurrent?: (index: number) => void;
};

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Brand, Icon],
  templateUrl: './app.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class App implements AfterViewInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => afterNextRender(() => this.syncNavbar(), { injector: this.injector }));
  }

  ngAfterViewInit(): void {
    afterNextRender(() => this.syncNavbar(), { injector: this.injector });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  private syncNavbar(): void {
    const navbar = this.elementRef.nativeElement.querySelector('lg-navbar') as LiquidNavbar | null;

    if (!navbar?.links || typeof navbar.setCurrent !== 'function') {
      return;
    }

    const index = navbar.links.findIndex((link) => link.getAttribute('aria-current') === 'page');

    if (index >= 0 && navbar.current !== index) {
      navbar.setCurrent(index);
      navbar.moveTo?.(index, true);
    }
  }
}
