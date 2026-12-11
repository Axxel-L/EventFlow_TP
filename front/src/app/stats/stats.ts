import { DatePipe, DecimalPipe, PercentPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../shared/icon';
import { OrganizerStats, StatsError, StatsService } from './stats.service';

@Component({
  selector: 'app-stats',
  imports: [DatePipe, DecimalPipe, PercentPipe, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6">
      <div class="hero-band mb-8">
        <div class="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div class="max-w-2xl">
            <p class="eyebrow eyebrow-light">Espace organisation</p>
            <h1
              class="mt-2 text-[clamp(2.25rem,4vw,3.5rem)] font-semibold leading-[1.03] tracking-[-0.04em] text-white"
            >
              Statistiques
            </h1>
            <p class="mt-4 text-[15px] leading-relaxed text-white/70">
              Suivi agrégé des inscriptions et des contrôles. Aucune donnée personnelle n’est
              exposée.
            </p>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="btn btn-ghost w-full sm:w-auto sm:min-w-40"
              [attr.disabled]="loading() ? '' : null"
              (click)="reload()"
            >
              <app-icon name="arrow-path" class="size-4" [class.animate-spin]="loading()" />
              Rafraîchir
            </button>
            <a routerLink="/controle" class="btn btn-coral w-full sm:w-auto sm:min-w-40">
              <app-icon name="ticket" class="size-4" />
              Contrôle
            </a>
          </div>
        </div>
      </div>

      @if (isOffline()) {
        <div class="notice notice-cancel mb-6" role="status">
          <app-icon name="information-circle" class="mt-0.5 size-4 flex-none" />
          <p>
            Statistiques indisponibles hors-ligne ; le contrôle des billets reste disponible.
            Reconnectez-vous puis rafraîchissez.
          </p>
        </div>
      } @else if (error(); as failure) {
        <div
          class="alert-error mb-6 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <div class="flex items-start gap-3">
            <app-icon name="exclamation-triangle" class="mt-0.5 size-5 flex-none" />
            <p class="text-sm font-medium leading-relaxed">{{ failure.message }}</p>
          </div>
          <button type="button" class="btn btn-coral" (click)="reload()">
            <app-icon name="arrow-path" class="size-4" />
            Réessayer
          </button>
        </div>
      }

      @if (loading() && stats() === null) {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          @for (item of skeletons; track item) {
            <div class="skeleton h-32 rounded-3xl"></div>
          }
        </div>
      } @else if (stats(); as data) {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <article class="stat-card">
            <p class="stat-label">Événements</p>
            <p class="stat-value">{{ data.totals.events | number }}</p>
            <p class="stat-hint">Tous les concerts, passés et à venir</p>
          </article>

          <article class="stat-card">
            <p class="stat-label">Inscriptions confirmées</p>
            <p class="stat-value">{{ data.totals.confirmed | number }}</p>
            <p class="stat-hint">
              sur {{ data.totals.registrations | number }} inscription{{
                data.totals.registrations > 1 ? 's' : ''
              }}
            </p>
          </article>

          <article class="stat-card">
            <p class="stat-label">Inscriptions en attente</p>
            <p class="stat-value">{{ data.totals.pendingPayment | number }}</p>
            <p class="stat-hint">Paiement non finalisé</p>
          </article>

          <article class="stat-card">
            <p class="stat-label">Billets émis</p>
            <p class="stat-value">{{ data.totals.tickets | number }}</p>
            <p class="stat-hint">QR codes générés</p>
          </article>

          <article class="stat-card">
            <p class="stat-label">Billets contrôlés</p>
            <p class="stat-value">{{ data.totals.checkedIn | number }}</p>
            <p class="stat-hint">Scans validés sur place</p>
          </article>

          <article class="stat-card">
            <p class="stat-label">Taux de contrôle</p>
            <p class="stat-value">{{ data.totals.checkInRate | percent: '1.0-1' }}</p>
            <div
              class="meter mt-3"
              role="progressbar"
              aria-label="Taux de contrôle global"
              aria-valuemin="0"
              aria-valuemax="100"
              [attr.aria-valuenow]="data.totals.checkInRate * 100"
            >
              <span [style.width.%]="data.totals.checkInRate * 100"></span>
            </div>
          </article>
        </div>

        <div class="mt-8 flex items-center justify-between gap-3">
          <h2 class="text-xl font-semibold tracking-[-0.02em]">Par événement</h2>
          <span class="text-xs text-muted">{{ data.events.length }} événement(s)</span>
        </div>

        @if (data.events.length === 0) {
          <div class="empty mt-4">
            <span
              class="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand"
            >
              <app-icon name="calendar" class="size-7" />
            </span>
            <p class="mt-5 text-2xl font-semibold tracking-[-0.02em]">Aucun événement</p>
            <p class="mt-2 text-muted">
              Les statistiques apparaîtront dès le premier concert créé.
            </p>
          </div>
        } @else {
          <div class="stats-table mt-4 hidden lg:block">
            <table class="w-full text-left text-sm">
              <caption class="sr-only">
                Statistiques par événement
              </caption>
              <thead>
                <tr>
                  <th scope="col">Événement</th>
                  <th scope="col">Capacité</th>
                  <th scope="col">Restantes</th>
                  <th scope="col">Confirmées</th>
                  <th scope="col">En attente</th>
                  <th scope="col">Billets</th>
                  <th scope="col">Contrôlés</th>
                  <th scope="col">Taux</th>
                  <th scope="col">Dernier scan</th>
                </tr>
              </thead>
              <tbody>
                @for (event of data.events; track event.id) {
                  <tr>
                    <th scope="row">
                      <span class="block font-semibold text-ink">{{ event.title }}</span>
                      <span class="mt-1 block text-xs font-normal text-muted">
                        {{ event.startsAt ? (event.startsAt | date: 'dd/MM/yyyy HH:mm') : '—' }}
                      </span>
                    </th>
                    <td>{{ event.capacity | number }}</td>
                    <td>{{ event.remainingPlaces | number }}</td>
                    <td>{{ event.confirmed | number }}</td>
                    <td>{{ event.pendingPayment | number }}</td>
                    <td>{{ event.tickets | number }}</td>
                    <td>{{ event.checkedIn | number }}</td>
                    <td class="min-w-32">
                      <span class="font-semibold">{{ event.checkInRate | percent: '1.0-1' }}</span>
                      <div
                        class="meter mt-2"
                        role="progressbar"
                        [attr.aria-label]="'Taux de contrôle de ' + event.title"
                        aria-valuemin="0"
                        aria-valuemax="100"
                        [attr.aria-valuenow]="event.checkInRate * 100"
                      >
                        <span [style.width.%]="event.checkInRate * 100"></span>
                      </div>
                    </td>
                    <td class="whitespace-nowrap text-muted">
                      {{
                        event.lastCheckedInAt ? (event.lastCheckedInAt | date: 'dd/MM HH:mm') : '—'
                      }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <ul class="mt-4 grid gap-4 lg:hidden">
            @for (event of data.events; track event.id) {
              <li class="stat-card">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <h3 class="text-lg font-semibold leading-tight">{{ event.title }}</h3>
                    <p class="mt-1 text-xs text-muted">
                      {{ event.startsAt ? (event.startsAt | date: 'dd/MM/yyyy HH:mm') : '—' }}
                    </p>
                  </div>
                  <span class="badge badge-light">{{ event.checkInRate | percent: '1.0-1' }}</span>
                </div>

                <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div class="row">
                    <dt>Capacité</dt>
                    <dd>{{ event.capacity | number }}</dd>
                  </div>
                  <div class="row">
                    <dt>Restantes</dt>
                    <dd>{{ event.remainingPlaces | number }}</dd>
                  </div>
                  <div class="row">
                    <dt>Confirmées</dt>
                    <dd>{{ event.confirmed | number }}</dd>
                  </div>
                  <div class="row">
                    <dt>En attente</dt>
                    <dd>{{ event.pendingPayment | number }}</dd>
                  </div>
                  <div class="row">
                    <dt>Billets</dt>
                    <dd>{{ event.tickets | number }}</dd>
                  </div>
                  <div class="row">
                    <dt>Contrôlés</dt>
                    <dd>{{ event.checkedIn | number }}</dd>
                  </div>
                </dl>

                <div
                  class="meter mt-4"
                  role="progressbar"
                  [attr.aria-label]="'Taux de contrôle de ' + event.title"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  [attr.aria-valuenow]="event.checkInRate * 100"
                >
                  <span [style.width.%]="event.checkInRate * 100"></span>
                </div>

                <p class="mt-3 text-xs text-muted">
                  Dernier scan :
                  {{
                    event.lastCheckedInAt ? (event.lastCheckedInAt | date: 'dd/MM/yyyy HH:mm') : '—'
                  }}
                </p>
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
  styles: `
    .stat-card {
      border: 1px solid rgb(255 255 255 / 0.8);
      border-radius: 24px;
      background: rgb(255 255 255 / 0.68);
      padding: 1.25rem;
      box-shadow: var(--shadow-glass);
      -webkit-backdrop-filter: blur(18px) saturate(1.5);
      backdrop-filter: blur(18px) saturate(1.5);
    }

    .stat-label {
      color: var(--color-muted);
      font-size: 0.6875rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    .stat-value {
      margin-top: 0.55rem;
      font-size: 2rem;
      font-weight: 600;
      letter-spacing: -0.03em;
      line-height: 1;
    }

    .stat-hint {
      margin-top: 0.45rem;
      color: var(--color-muted);
      font-size: 0.75rem;
    }

    .stats-table {
      overflow-x: auto;
      border: 1px solid rgb(255 255 255 / 0.8);
      border-radius: 24px;
      background: rgb(255 255 255 / 0.72);
      box-shadow: var(--shadow-glass);
    }

    .stats-table table {
      min-width: 760px;
    }

    .stats-table thead {
      background: var(--color-ink);
      color: #fff;
    }

    .stats-table th,
    .stats-table td {
      padding: 0.85rem 0.75rem;
      vertical-align: top;
    }

    .stats-table thead th {
      font-size: 0.6875rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      white-space: nowrap;
    }

    .stats-table tbody tr + tr {
      border-top: 1px solid rgb(27 31 59 / 0.07);
    }
  `,
})
export class Stats implements OnInit {
  private readonly statsService = inject(StatsService);

  protected readonly stats = signal<OrganizerStats | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<StatsError | null>(null);
  protected readonly online = signal(navigator.onLine);
  protected readonly skeletons = [1, 2, 3, 4, 5, 6];

  ngOnInit(): void {
    this.reload();
  }

  @HostListener('window:online')
  protected onOnline(): void {
    this.online.set(true);
  }

  @HostListener('window:offline')
  protected onOffline(): void {
    this.online.set(false);
  }

  protected isOffline(): boolean {
    return !this.online() || this.error()?.status === 0;
  }

  protected reload(): void {
    this.online.set(navigator.onLine);
    this.loading.set(true);
    this.error.set(null);

    this.statsService.getStats().subscribe({
      next: (stats) => {
        this.stats.set(stats);
        this.loading.set(false);
      },
      error: (error: StatsError) => {
        this.error.set(error);
        this.loading.set(false);
      },
    });
  }
}
