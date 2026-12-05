import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Icon, Reveal],
  template: `
    <div
      class="mx-auto grid max-w-6xl items-stretch gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-16"
    >
      <section
        [appReveal]="0"
        class="hero-band hidden min-h-[34rem] flex-col justify-between lg:flex"
      >
        <div class="relative z-10">
          <a
            routerLink="/events"
            class="brand font-display text-2xl font-bold tracking-tight text-white"
          >
            EventFlow<span class="text-coral">.</span>
          </a>

          <p class="eyebrow eyebrow-light mt-9">Billetterie associative</p>

          <h1 class="mt-4 font-display text-5xl font-bold leading-tight text-white">
            Chaque place.<br />
            Une expérience<br />
            <span class="text-coral">fluide.</span>
          </h1>

          <p class="mt-5 max-w-md text-[15px] leading-relaxed text-white/70">
            Découvrez les événements, réservez votre place et gérez vos inscriptions depuis un
            espace clair, rapide et pensé pour le mobile.
          </p>
        </div>

        <div class="relative z-10 mt-10 grid gap-3 sm:grid-cols-3">
          <div class="rounded-2xl border border-white/15 bg-white/10 p-4">
            <app-icon name="bolt" class="size-5 text-coral" />
            <p class="mt-3 text-[13px] font-semibold text-white">Inscription en un geste</p>
            <p class="mt-1 text-[11px] leading-relaxed text-white/60">
              Une place réservée en quelques secondes.
            </p>
          </div>
          <div class="rounded-2xl border border-white/15 bg-white/10 p-4">
            <app-icon name="users" class="size-5 text-coral" />
            <p class="mt-3 text-[13px] font-semibold text-white">Places en temps réel</p>
            <p class="mt-1 text-[11px] leading-relaxed text-white/60">
              La jauge se met à jour instantanément.
            </p>
          </div>
          <div class="rounded-2xl border border-white/15 bg-white/10 p-4">
            <app-icon name="check-circle" class="size-5 text-coral" />
            <p class="mt-3 text-[13px] font-semibold text-white">Zéro friction</p>
            <p class="mt-1 text-[11px] leading-relaxed text-white/60">
              Annulez ou suivez vos inscriptions.
            </p>
          </div>
        </div>
      </section>

      <section class="mx-auto flex w-full max-w-md items-center" [appReveal]="90">
        <div class="w-full rounded-[28px] border border-line bg-white p-6 sm:p-8">
          <a
            routerLink="/events"
            class="brand font-display text-2xl font-bold tracking-tight text-navy"
          >
            EventFlow<span class="text-coral">.</span>
          </a>

          <h1 class="mt-6 font-display text-3xl font-bold tracking-tight">Connexion</h1>
          <p class="mt-1.5 text-sm leading-relaxed text-slate">
            Accédez à votre espace pour réserver vos prochaines places.
          </p>

          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-7 space-y-5">
            <div>
              <label for="email" class="mb-2 block text-[13px] font-medium text-navy">Email</label>
              <div class="relative">
                <span
                  class="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center text-slate"
                >
                  <app-icon name="envelope" class="size-[18px]" />
                </span>
                <input
                  id="email"
                  type="email"
                  formControlName="email"
                  autocomplete="username"
                  class="h-12 w-full rounded-xl border border-line bg-white pl-11 pr-4 text-[15px] text-navy transition placeholder:text-slate/60 hover:border-slate focus:border-coral focus:outline-none focus:ring-4 focus:ring-coral/15"
                />
              </div>
            </div>

            <div>
              <label for="password" class="mb-2 block text-[13px] font-medium text-navy"
                >Mot de passe</label
              >
              <div class="relative">
                <span
                  class="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center text-slate"
                >
                  <app-icon name="lock-closed" class="size-[18px]" />
                </span>
                <input
                  id="password"
                  type="password"
                  formControlName="password"
                  autocomplete="current-password"
                  class="h-12 w-full rounded-xl border border-line bg-white pl-11 pr-4 text-[15px] text-navy transition placeholder:text-slate/60 hover:border-slate focus:border-coral focus:outline-none focus:ring-4 focus:ring-coral/15"
                />
              </div>
            </div>

            @if (error()) {
              <p
                role="alert"
                class="alert-error flex items-start gap-2 px-3.5 py-3 text-[13px] font-medium"
              >
                <app-icon name="exclamation-triangle" class="mt-0.5 size-4" />
                {{ error() }}
              </p>
            }

            <button
              type="submit"
              class="btn btn-coral w-full"
              [disabled]="form.invalid || loading()"
            >
              <app-icon name="lock-closed" class="size-4" />
              <span>{{ loading() ? 'Connexion…' : 'Se connecter' }}</span>
            </button>
          </form>

          <div
            class="mt-6 rounded-2xl border border-line bg-mist px-3.5 py-3 text-[12px] leading-relaxed text-slate"
          >
            <p class="flex items-center gap-1.5 font-semibold text-navy">
              <app-icon name="information-circle" class="size-4 text-coral" />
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
