import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { Brand } from '../shared/brand';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Brand, Icon, Reveal],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div
      class="mx-auto grid max-w-6xl items-stretch gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-12"
    >
      <section
        data-lg-backdrop=""
        [appReveal]="0"
        class="relative hidden min-h-[34rem] overflow-hidden rounded-[36px] border border-white/60 bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-10 text-white shadow-lift lg:flex lg:flex-col lg:justify-between"
      >
        <div
          class="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-white/15 blur-3xl"
          aria-hidden="true"
        ></div>
        <div
          class="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-violet-400/30 blur-3xl"
          aria-hidden="true"
        ></div>

        <div class="relative">
          <a
            routerLink="/events"
            class="inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-white/10 py-1.5 pl-1.5 pr-4 text-[13px] font-medium text-white/90 backdrop-blur-md transition hover:bg-white/15"
          >
            <app-brand />
            EventFlow
          </a>

          <span
            class="mt-9 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-100 backdrop-blur-md"
          >
            <app-icon name="sparkles" class="size-3.5" />
            Billetterie associative
          </span>

          <h1
            class="mt-6 text-[clamp(2.75rem,4.6vw,4.15rem)] font-semibold leading-[1.02] tracking-[-0.04em]"
          >
            Chaque place.<br />
            Une expérience
            <span
              class="bg-gradient-to-r from-white via-indigo-100 to-indigo-300 bg-clip-text text-transparent"
              >fluide.</span
            >
          </h1>

          <p class="mt-5 max-w-md text-[15px] leading-relaxed text-indigo-100/90">
            Découvrez les événements, réservez votre place et gérez vos inscriptions depuis un
            espace clair, rapide et pensé pour le mobile.
          </p>
        </div>

        <div class="relative mt-10 grid gap-3 sm:grid-cols-3">
          <div class="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <app-icon name="bolt" class="size-5 text-indigo-100" />
            <p class="mt-3 text-[13px] font-semibold">Inscription en un geste</p>
            <p class="mt-1 text-[11px] leading-relaxed text-indigo-100/75">
              Une place réservée en quelques secondes.
            </p>
          </div>
          <div class="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <app-icon name="users" class="size-5 text-indigo-100" />
            <p class="mt-3 text-[13px] font-semibold">Places en temps réel</p>
            <p class="mt-1 text-[11px] leading-relaxed text-indigo-100/75">
              La jauge se met à jour instantanément.
            </p>
          </div>
          <div class="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <app-icon name="check-circle" class="size-5 text-indigo-100" />
            <p class="mt-3 text-[13px] font-semibold">Zéro friction</p>
            <p class="mt-1 text-[11px] leading-relaxed text-indigo-100/75">
              Annulez ou suivez vos inscriptions.
            </p>
          </div>
        </div>
      </section>

      <section class="mx-auto flex w-full max-w-md items-center" [appReveal]="90">
        <div
          class="glass-chrome w-full rounded-[30px] border border-white/80 bg-white/75 p-6 shadow-glass backdrop-blur-2xl sm:p-8"
        >
          <h1 class="text-[32px] font-semibold leading-tight tracking-[-0.035em]">Connexion</h1>
          <p class="mt-1.5 text-sm leading-relaxed text-muted">
            Accédez à votre espace pour réserver vos prochaines places.
          </p>

          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-7 space-y-5">
            <div>
              <label for="email" class="mb-2 block text-[13px] font-medium text-ink-soft"
                >Email</label
              >
              <div class="relative">
                <span
                  class="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center text-muted"
                >
                  <app-icon name="envelope" class="size-[18px]" />
                </span>
                <input
                  id="email"
                  type="email"
                  formControlName="email"
                  autocomplete="username"
                  class="h-12 w-full rounded-2xl border border-black/10 bg-white/80 pl-11 pr-4 text-[15px] text-ink shadow-[inset_0_1px_2px_rgb(16_24_40/0.04)] transition placeholder:text-muted/60 hover:border-black/20 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/15"
                />
              </div>
            </div>

            <div>
              <label for="password" class="mb-2 block text-[13px] font-medium text-ink-soft"
                >Mot de passe</label
              >
              <div class="relative">
                <span
                  class="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center text-muted"
                >
                  <app-icon name="lock-closed" class="size-[18px]" />
                </span>
                <input
                  id="password"
                  type="password"
                  formControlName="password"
                  autocomplete="current-password"
                  class="h-12 w-full rounded-2xl border border-black/10 bg-white/80 pl-11 pr-4 text-[15px] text-ink shadow-[inset_0_1px_2px_rgb(16_24_40/0.04)] transition placeholder:text-muted/60 hover:border-black/20 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/15"
                />
              </div>
            </div>

            @if (error()) {
              <p
                role="alert"
                class="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[13px] font-medium text-rose-700"
              >
                <app-icon name="exclamation-triangle" class="mt-0.5 size-4" />
                {{ error() }}
              </p>
            }

            <lg-button
              type="submit"
              tone="tinted"
              class="is-block"
              [attr.disabled]="form.invalid || loading() ? '' : null"
            >
              <app-icon name="lock-closed" class="size-4" />
              <span>{{ loading() ? 'Connexion…' : 'Se connecter' }}</span>
            </lg-button>
          </form>

          <div
            class="mt-6 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-3 text-[12px] leading-relaxed text-indigo-900/80"
          >
            <p class="flex items-center gap-1.5 font-semibold text-indigo-900">
              <app-icon name="information-circle" class="size-4" />
              Comptes de démonstration
            </p>
            <p class="mt-1.5">
              user&#64;eventflow.test ou admin&#64;eventflow.test · mot de passe « password »
            </p>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['user@eventflow.test', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  submit(): void {
    const { email, password } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set(null);

    this.auth.login(email, password).subscribe({
      next: () => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/events';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err: { status?: number }) => {
        this.loading.set(false);
        this.error.set(err.status === 401 ? 'Identifiants invalides.' : 'API injoignable.');
      },
    });
  }
}
