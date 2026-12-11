import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  HostListener,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { EventItem, EventService } from './event.service';
import { RegistrationService } from './registration.service';

type ResaFilter = 'all' | 'registered' | 'unregistered';
type SeatsFilter = 'all' | 'available' | 'full';

@Component({
  selector: 'app-event-list',
  imports: [DatePipe, DecimalPipe, Icon, Reveal],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <section class="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6">
      <section class="hero-band mb-8">
        <div class="hero-media" aria-hidden="true">
          @if (cityFilter() === 'all') {
            <div class="hero-mosaic">
              @for (image of mosaicImages; track image) {
                <img [src]="image" alt="" />
              }
            </div>
          } @else if (cityHeroImage(); as image) {
            <img [src]="image" alt="" />
          }
        </div>
        <div class="hero-scrim" aria-hidden="true"></div>

        <div class="relative z-10 max-w-3xl">
          <p class="eyebrow eyebrow-light">Concerts à venir</p>
          <h1
            class="mt-2 text-5xl font-semibold leading-[1.02] tracking-[-0.045em] text-white md:text-6xl"
          >
            À <span class="text-brand">{{ heroCity() }}</span>
          </h1>
          <p class="mt-4 text-[15px] leading-relaxed text-white/70">
            {{ eventCount() }} concerts à venir · {{ artistCount() }} artistes
            @if (cityFilter() === 'all') {
              · {{ cityCount() }} villes
            }
          </p>
          <div class="mt-6 flex flex-wrap gap-2">
            <span
              class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/80 backdrop-blur"
            >
              <app-icon name="calendar" class="size-3.5 text-brand" />
              {{ eventCount() }} dates
            </span>
            <span
              class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/80 backdrop-blur"
            >
              <app-icon name="map-pin" class="size-3.5 text-brand" />
              {{ availablePlaces() | number: '1.0-0' }} places disponibles
            </span>
          </div>
        </div>
      </section>

      <div class="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
        <div class="flex flex-col gap-2">
          <span class="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Réservation
            <span class="ml-1 text-muted/60">{{ eventCount() }}</span>
          </span>
          <lg-segmented label="Filtrer par réservation" value="all" (change)="onResaChange($event)">
            <button value="all">Tous</button>
            <button value="registered">Inscrits</button>
            <button value="unregistered">Non inscrits</button>
          </lg-segmented>
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Places
            <span class="ml-1 text-muted/60">{{ availableCount() }} dispo</span>
          </span>
          <lg-segmented
            label="Filtrer par disponibilité"
            value="all"
            (change)="onSeatsChange($event)"
          >
            <button value="all">Toutes</button>
            <button value="available">Disponibles</button>
            <button value="full">Complets</button>
          </lg-segmented>
        </div>

        <label
          class="glass-chrome flex h-11 items-center gap-2 rounded-full border border-white/80 px-3 shadow-glass sm:ml-auto"
        >
          <app-icon name="map-pin" class="size-4 text-brand" />
          <span class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted"
            >Ville</span
          >
          <select
            (change)="onCityChange($event)"
            class="bg-transparent pr-1 text-sm font-semibold text-ink outline-none"
          >
            <option value="all" [selected]="cityFilter() === 'all'">Toutes</option>
            @for (city of cities(); track city) {
              <option [value]="city" [selected]="cityFilter() === city">{{ city }}</option>
            }
          </select>
        </label>
      </div>

      @if (paymentNotice(); as notice) {
        <div
          class="notice mb-6"
          [class.notice-success]="notice.tone === 'success'"
          [class.notice-cancel]="notice.tone === 'cancel'"
          role="status"
        >
          <app-icon
            [name]="notice.tone === 'success' ? 'check-circle' : 'information-circle'"
            class="mt-0.5 size-4 flex-none"
          />
          <p>{{ notice.text }}</p>
        </div>
      }

      @if (error()) {
        <div
          class="alert-error mb-6 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <div class="flex items-start gap-3">
            <app-icon name="exclamation-triangle" class="mt-0.5 size-5 flex-none" />
            <p class="text-sm font-medium leading-relaxed">{{ error() }}</p>
          </div>
          <button type="button" (click)="reload()" class="btn btn-coral">
            <app-icon name="arrow-path" class="size-4" />
            Réessayer
          </button>
        </div>
      } @else if (events() === null) {
        <ul class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          @for (item of skeletons; track item) {
            <li class="card">
              <div class="skeleton h-[210px]"></div>
              <div class="flex flex-1 flex-col gap-3 p-5">
                <div class="skeleton h-3 w-2/5 rounded-full"></div>
                <div class="skeleton h-5 w-4/5 rounded-full"></div>
                <div class="skeleton h-3 w-3/5 rounded-full"></div>
                <div class="skeleton h-11 w-full rounded-xl"></div>
              </div>
            </li>
          }
        </ul>
      } @else if (visibleEvents().length === 0) {
        <div class="empty">
          <span
            class="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand"
          >
            <app-icon name="ticket" class="size-7" />
          </span>
          <p class="mt-5 text-2xl font-semibold tracking-[-0.02em]">{{ emptyTitle() }}</p>
          <p class="mt-2 text-muted">{{ emptyText() }}</p>
        </div>
      } @else {
        <ul class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (event of visibleEvents(); track event.id; let index = $index) {
            <li
              [appReveal]="index * 45"
              class="card"
              tabindex="0"
              role="button"
              [attr.aria-label]="event.title + ' — ' + event.location"
              (click)="openEvent(event)"
              (keydown)="onCardKeydown($event, event)"
            >
              <div class="card-media">
                @if (event.artistPhoto) {
                  <img
                    [src]="event.artistPhoto"
                    [alt]="event.title"
                    [style.object-position]="event.artistPhotoPosition ?? '50% 20%'"
                    loading="lazy"
                  />
                } @else {
                  <div
                    class="art-fallback absolute inset-0"
                    [style.background]="coverBackground(event)"
                  >
                    <span>{{ initials(event) }}</span>
                  </div>
                }

                <div class="date-chip">
                  <span class="text-[11px] font-bold uppercase text-brand">{{
                    monthLabel(event)
                  }}</span>
                  <span class="text-2xl font-semibold leading-none">{{
                    event.startsAt | date: 'd'
                  }}</span>
                </div>

                <div class="absolute right-3 top-3 z-[2] flex flex-col items-end gap-2">
                  @if (event.remainingPlaces === 0) {
                    <span class="badge badge-navy">Complet</span>
                  }
                  @if (isPending(event.id)) {
                    <span class="badge badge-light">En attente</span>
                  } @else if (isRegistered(event.id)) {
                    <span class="badge badge-coral">
                      <app-icon name="check" class="size-3" />
                      Inscrit
                    </span>
                  } @else if (nearlyFull(event)) {
                    <span class="badge badge-light">Dernières places</span>
                  }
                </div>
              </div>

              <div class="flex flex-1 flex-col gap-3 p-5">
                <div>
                  <h2 class="text-2xl font-semibold leading-tight tracking-[-0.025em]">
                    {{ event.title }}
                  </h2>
                  <p class="text-sm text-muted">{{ event.tour }}</p>
                </div>

                <div class="flex flex-col gap-1 text-sm">
                  <p class="flex items-center gap-2">
                    <app-icon name="map-pin" class="size-4 shrink-0 text-brand/80" />
                    <span class="truncate">{{ event.location }} · {{ event.city }}</span>
                  </p>
                  <p class="flex items-center gap-2 capitalize">
                    <app-icon name="clock" class="size-4 shrink-0 text-brand/80" />
                    {{ event.startsAt | date: 'EEEE' }} · {{ timeLabel(event) }}
                  </p>
                </div>

                <div>
                  <div class="meter" [class.is-full]="event.remainingPlaces === 0">
                    <span [style.width.%]="fillPercent(event)"></span>
                  </div>
                  <p class="mt-2 text-xs text-muted">{{ placesLabel(event) }}</p>
                </div>

                <div
                  class="mt-auto flex items-center justify-between gap-3 border-t border-hairline pt-3"
                >
                  <span class="text-sm text-muted">
                    @if (event.priceCents > 0) {
                      dès <b class="text-base text-ink">{{ priceLabel(event) }}</b>
                    } @else {
                      Entrée libre
                    }
                  </span>

                  <span
                    class="pill"
                    [class.pill-coral]="isRegistered(event.id)"
                    [class.pill-navy]="!isRegistered(event.id) && event.remainingPlaces > 0"
                    [class.pill-muted]="!isRegistered(event.id) && event.remainingPlaces === 0"
                  >
                    {{ cardLabel(event) }}
                  </span>
                </div>
              </div>
            </li>
          }
        </ul>
      }
    </section>

    @if (selectedEvent(); as event) {
      <div class="modal" role="presentation" (click)="closeEvent()" (keydown.escape)="closeEvent()">
        <div class="modal-backdrop"></div>

        <div
          class="modal-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="concert-title"
          (click)="$event.stopPropagation()"
          (keydown)="$event.stopPropagation()"
        >
          <div class="modal-hero">
            @if (heroImage(event); as image) {
              <img
                [src]="image"
                [alt]="event.title"
                [style.object-position]="heroPosition(event)"
              />
            } @else {
              <div
                class="art-fallback absolute inset-0"
                [style.background]="coverBackground(event)"
              >
                <span>{{ initials(event) }}</span>
              </div>
            }
            <div class="modal-shade"></div>

            <button type="button" class="modal-close" aria-label="Fermer" (click)="closeEvent()">
              <app-icon name="x-mark" class="size-5" />
            </button>

            <div class="absolute inset-x-0 bottom-0 z-[2] p-6 text-white md:p-8">
              <div class="mb-3 flex flex-wrap gap-2">
                @if (event.remainingPlaces === 0) {
                  <span class="badge badge-navy">Complet</span>
                }
                @if (isPending(event.id)) {
                  <span class="badge badge-light">Paiement en attente</span>
                } @else if (isRegistered(event.id)) {
                  <span class="badge badge-coral">
                    <app-icon name="check" class="size-3" />
                    Inscrit
                  </span>
                }
              </div>
              <p class="text-sm font-semibold text-white/80">{{ event.tour }}</p>
              <h2
                id="concert-title"
                class="mt-1 text-4xl font-semibold leading-[1.02] tracking-[-0.04em] md:text-5xl"
              >
                {{ event.title }}
              </h2>
            </div>
          </div>

          <div class="grid gap-8 p-6 md:p-8 lg:grid-cols-5">
            <div class="flex min-w-0 flex-col gap-8 lg:col-span-3">
              <dl class="grid grid-cols-2 gap-4">
                <div class="info">
                  <dt><app-icon name="calendar" class="size-3.5" />Date</dt>
                  <dd class="capitalize">{{ event.startsAt | date: 'EEEE d MMMM yyyy' }}</dd>
                </div>
                <div class="info">
                  <dt><app-icon name="clock" class="size-3.5" />Horaires</dt>
                  <dd>Portes {{ doorsLabel(event) }} · Concert {{ timeLabel(event) }}</dd>
                </div>
                <div class="info">
                  <dt><app-icon name="map-pin" class="size-3.5" />Salle</dt>
                  <dd>{{ event.location }}</dd>
                </div>
                <div class="info">
                  <dt><app-icon name="ticket" class="size-3.5" />Places</dt>
                  <dd>
                    @if (event.remainingPlaces === 0) {
                      Complet
                    } @else {
                      {{ event.remainingPlaces | number: '1.0-0' }} restantes sur
                      {{ event.capacity | number: '1.0-0' }}
                    }
                  </dd>
                </div>
              </dl>

              <section>
                <h3 class="section-title">Le lieu</h3>
                <div class="map-box relative">
                  <svg
                    viewBox="0 0 600 270"
                    preserveAspectRatio="xMidYMid slice"
                    class="h-full w-full"
                    aria-hidden="true"
                  >
                    <rect width="600" height="270" fill="#F4F5F9" />
                    <g fill="#E8EAF0">
                      <rect x="18" y="16" width="80" height="44" rx="8" />
                      <rect x="112" y="28" width="62" height="52" rx="8" />
                      <rect x="190" y="14" width="88" height="38" rx="8" />
                      <rect x="198" y="66" width="58" height="46" rx="8" />
                      <rect x="382" y="20" width="92" height="48" rx="8" />
                      <rect x="486" y="34" width="64" height="58" rx="8" />
                      <rect x="58" y="188" width="94" height="52" rx="8" />
                      <rect x="168" y="204" width="70" height="44" rx="8" />
                      <rect x="402" y="190" width="86" height="54" rx="8" />
                      <rect x="502" y="202" width="72" height="46" rx="8" />
                    </g>
                    <path
                      d="M-10 190 C 150 250, 330 120, 610 190"
                      stroke="#CFE0F3"
                      stroke-width="22"
                      fill="none"
                    />
                    <path d="M0 135 H600 M300 0 V270" stroke="#fff" stroke-width="10" />
                    <circle cx="300" cy="135" r="42" fill="#F2543D" opacity=".12" />
                    <circle cx="300" cy="135" r="22" fill="#F2543D" opacity=".18" />
                    <path
                      d="M300 140c0 0 18-15 18-29a18 18 0 1 0-36 0c0 14 18 29 18 29Z"
                      fill="#F2543D"
                      transform="translate(0 -12)"
                    />
                    <circle cx="300" cy="99" r="6.5" fill="#fff" />
                  </svg>
                  <span
                    class="absolute left-1/2 top-[154px] -translate-x-1/2 rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-white shadow-lg"
                  >
                    {{ event.location }}
                  </span>
                </div>
                <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p class="text-sm">
                    <b>{{ event.location }}</b>
                    <br />
                    <span class="text-muted">{{ event.venueAddress }}</span>
                  </p>
                  <a class="btn btn-ghost" [href]="mapsUrl(event)" target="_blank" rel="noopener">
                    Itinéraire
                    <app-icon name="arrow-right" class="size-4" />
                  </a>
                </div>
              </section>

              <section>
                <h3 class="section-title">L'artiste</h3>
                <div class="artist-mini">
                  <div class="avatar size-16">
                    @if (event.artistPhoto) {
                      <img [src]="event.artistPhoto" [alt]="event.title" />
                    } @else {
                      <span
                        class="grid h-full w-full place-items-center text-sm font-bold text-white"
                      >
                        {{ initials(event) }}
                      </span>
                    }
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="text-xl font-semibold">{{ event.title }}</p>
                    <p class="text-sm text-muted">
                      {{ event.artistGenre }} · {{ event.artistOrigin }}
                      @if (event.artistRealName) {
                        · {{ event.artistRealName }}
                      }
                    </p>
                    <p class="mt-3 text-sm leading-relaxed">{{ event.artistBio }}</p>
                    @if (event.artistHits?.length) {
                      <div class="mt-3 flex flex-wrap gap-2">
                        @for (hit of event.artistHits ?? []; track hit) {
                          <span class="tag">{{ hit }}</span>
                        }
                      </div>
                    }
                    @if (event.artistPhotoCredit) {
                      <p class="mt-3 text-xs text-muted">
                        Photo :
                        <a
                          class="underline"
                          [href]="event.artistPhotoCreditUrl ?? '#'"
                          target="_blank"
                          rel="noopener"
                          >{{ event.artistPhotoCredit }}</a
                        >
                      </p>
                    }
                  </div>
                </div>
              </section>
            </div>

            <aside class="min-w-0 lg:col-span-2">
              <div class="panel">
                @if (isRegistered(event.id)) {
                  @if (isPending(event.id)) {
                    <p class="eyebrow">Paiement en attente</p>
                    <h3 class="text-2xl font-semibold tracking-[-0.02em]">
                      Finalisez votre réservation
                    </h3>
                    <p class="mt-2 text-sm leading-relaxed text-muted">
                      Votre place est bloquée quelques minutes. Reprenez le paiement pour la
                      confirmer.
                    </p>
                    <lg-button
                      tone="tinted"
                      class="is-block mt-5"
                      [attr.disabled]="actionDisabled(event) ? '' : null"
                      (click)="toggle(event)"
                    >
                      <app-icon name="ticket" class="size-4" />
                      {{ actionLabel(event) }}
                    </lg-button>
                  } @else {
                    <p class="eyebrow">Votre réservation</p>
                    <h3 class="mb-5 text-2xl font-semibold tracking-[-0.02em]">C'est réservé.</h3>

                    <div class="ticket-mini">
                      <div
                        class="grid size-16 shrink-0 place-items-center rounded-xl bg-white/10 text-brand"
                      >
                        <app-icon name="ticket" class="size-8" />
                      </div>
                      <div class="min-w-0">
                        <p class="text-xs font-semibold uppercase tracking-widest text-white/60">
                          Billet EventFlow
                        </p>
                        <p class="text-xl font-semibold">#{{ registrationId(event.id) }}</p>
                        <p class="mt-1 text-xs capitalize text-white/70">
                          {{ event.startsAt | date: 'EEE d MMM' }} · {{ timeLabel(event) }}
                        </p>
                      </div>
                    </div>

                    <dl class="mt-5 flex flex-col gap-2 text-sm">
                      <div class="row">
                        <dt>Places</dt>
                        <dd>1</dd>
                      </div>
                      <div class="row">
                        <dt>Lieu</dt>
                        <dd>{{ event.location }}</dd>
                      </div>
                      <div class="row font-bold">
                        <dt>Total</dt>
                        <dd>{{ priceLabel(event) }}</dd>
                      </div>
                    </dl>

                    <div class="mt-5 flex flex-col gap-2">
                      <lg-button tone="light" class="is-block" (click)="downloadTicket(event)">
                        <app-icon name="ticket" class="size-4" />
                        Télécharger mon billet
                      </lg-button>

                      @if (confirmCancel()) {
                        <div class="confirm">
                          <p class="font-semibold">Annuler cette réservation ?</p>
                          <p class="mt-1 text-sm text-muted">
                            Votre place sera remise en vente immédiatement.
                          </p>
                          <div class="mt-4 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              class="btn btn-ghost"
                              (click)="confirmCancel.set(false)"
                            >
                              Garder
                            </button>
                            <button type="button" class="btn btn-danger" (click)="cancel(event)">
                              Oui, annuler
                            </button>
                          </div>
                        </div>
                      } @else {
                        <button
                          type="button"
                          class="btn btn-outline-danger"
                          (click)="confirmCancel.set(true)"
                        >
                          Annuler mon inscription
                        </button>
                      }
                    </div>
                  }
                } @else if (event.remainingPlaces === 0) {
                  <p class="eyebrow">Billetterie</p>
                  <h3 class="mb-2 text-2xl font-semibold tracking-[-0.02em]">Complet</h3>
                  <p class="text-sm leading-relaxed text-muted">
                    Toutes les places sont parties pour ce concert.
                  </p>
                } @else {
                  <p class="eyebrow">Billetterie</p>
                  <h3 class="mb-5 text-2xl font-semibold tracking-[-0.02em]">Réserver ma place</h3>

                  <div class="mb-4 flex items-end justify-between border-b border-hairline pb-3">
                    <span class="text-sm text-muted">Prix</span>
                    <span class="text-3xl font-semibold tracking-[-0.03em]">{{
                      priceLabel(event)
                    }}</span>
                  </div>

                  <dl class="flex flex-col gap-2 text-sm">
                    <div class="row">
                      <dt>Places restantes</dt>
                      <dd>
                        {{ event.remainingPlaces | number: '1.0-0' }} /
                        {{ event.capacity | number: '1.0-0' }}
                      </dd>
                    </div>
                    <div class="row">
                      <dt>Annulation</dt>
                      <dd>Gratuite jusqu'à 48 h avant</dd>
                    </div>
                  </dl>

                  <lg-button
                    tone="tinted"
                    class="is-block mt-5"
                    [attr.disabled]="actionDisabled(event) ? '' : null"
                    (click)="toggle(event)"
                  >
                    <app-icon name="ticket" class="size-4" />
                    {{ actionLabel(event) }}
                  </lg-button>

                  <p class="mt-3 text-center text-xs leading-relaxed text-muted">
                    Une place par compte. Le billet est disponible dès la confirmation.
                  </p>
                }

                @if (actionError()) {
                  <p class="alert-error mt-4 px-3 py-2 text-xs">{{ actionError() }}</p>
                }
              </div>
            </aside>
          </div>
        </div>
      </div>
    }

    @if (toast(); as message) {
      <div class="lg-toast-region" aria-live="polite">
        <lg-toast icon="check" tone="light">{{ message }}</lg-toast>
      </div>
    }
  `,
})
export class EventList implements OnDestroy {
  private readonly eventService = inject(EventService);
  private readonly registrationService = inject(RegistrationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  private readonly number = new Intl.NumberFormat('fr-FR');
  private readonly month = new Intl.DateTimeFormat('fr-FR', { month: 'short' });
  private readonly time = new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  private readonly todayStart = new Date(new Date().setHours(0, 0, 0, 0)).getTime();
  private toastTimer: number | null = null;

  protected readonly cityImages = [
    { city: 'Paris', src: '/cities/paris.jpg' },
    { city: 'Lyon', src: '/cities/lyon.jpg' },
    { city: 'Marseille', src: '/cities/marseille.jpg' },
    { city: 'Lille', src: '/cities/lille.jpg' },
    { city: 'Bordeaux', src: '/cities/bordeaux.jpg' },
    { city: 'Bruxelles', src: '/cities/bruxelles.jpg' },
  ];
  protected readonly mosaicImages = this.cityImages.map(
    (entry) => `/cities/mosaic/${entry.city.toLowerCase()}.jpg`,
  );
  protected readonly skeletons = [1, 2, 3, 4, 5, 6];
  protected readonly events = signal<EventItem[] | null>(null);
  protected readonly registeredEventIds = signal<ReadonlySet<number>>(new Set());
  protected readonly pendingEventIds = signal<ReadonlySet<number>>(new Set());
  protected readonly registrationIds = signal<ReadonlyMap<number, number>>(new Map());
  protected readonly paymentNotice = signal<{ tone: 'success' | 'cancel'; text: string } | null>(
    null,
  );
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly pendingEventId = signal<number | null>(null);
  protected readonly resaFilter = signal<ResaFilter>('all');
  protected readonly seatsFilter = signal<SeatsFilter>('all');
  protected readonly cityFilter = signal<string>('Paris');
  protected readonly selectedEventId = signal<number | null>(null);
  protected readonly confirmCancel = signal(false);
  protected readonly toast = signal<string | null>(null);

  protected readonly upcomingEvents = computed(() =>
    (this.events() ?? []).filter((event) => new Date(event.startsAt).getTime() >= this.todayStart),
  );
  protected readonly cities = computed(() =>
    [
      ...new Set(
        this.upcomingEvents()
          .map((event) => event.city)
          .filter((city): city is string => !!city),
      ),
    ].sort((a, b) => a.localeCompare(b, 'fr')),
  );
  protected readonly scopedEvents = computed(() => {
    const city = this.cityFilter();
    return city === 'all'
      ? this.upcomingEvents()
      : this.upcomingEvents().filter((event) => event.city === city);
  });
  protected readonly artistCount = computed(
    () =>
      new Set(
        this.scopedEvents()
          .map((event) => event.artistSlug)
          .filter((slug): slug is string => !!slug),
      ).size,
  );
  protected readonly cityCount = computed(
    () =>
      new Set(
        this.scopedEvents()
          .map((event) => event.city)
          .filter(Boolean),
      ).size,
  );
  protected readonly eventCount = computed(() => this.scopedEvents().length);
  protected readonly availablePlaces = computed(() =>
    this.scopedEvents().reduce((total, event) => total + event.remainingPlaces, 0),
  );
  protected readonly registeredCount = computed(
    () => this.scopedEvents().filter((event) => this.registeredEventIds().has(event.id)).length,
  );
  protected readonly unregisteredCount = computed(() => this.eventCount() - this.registeredCount());
  protected readonly availableCount = computed(
    () => this.scopedEvents().filter((event) => event.remainingPlaces > 0).length,
  );
  protected readonly fullCount = computed(
    () => this.scopedEvents().filter((event) => event.remainingPlaces === 0).length,
  );
  protected readonly visibleEvents = computed(() => {
    const registered = this.registeredEventIds();
    return this.scopedEvents().filter((event) => {
      const resa = this.resaFilter();
      if (resa === 'registered' && !registered.has(event.id)) {
        return false;
      }
      if (resa === 'unregistered' && registered.has(event.id)) {
        return false;
      }

      const seats = this.seatsFilter();
      if (seats === 'available' && event.remainingPlaces === 0) {
        return false;
      }
      if (seats === 'full' && event.remainingPlaces > 0) {
        return false;
      }

      return true;
    });
  });
  protected readonly selectedEvent = computed(() => {
    const id = this.selectedEventId();
    return id === null ? null : (this.events()?.find((event) => event.id === id) ?? null);
  });
  protected readonly heroCity = computed(() =>
    this.cityFilter() === 'all' ? "l'affiche" : this.cityFilter(),
  );

  protected cityHeroImage(): string | null {
    const city = this.cityFilter();
    if (city === 'all') {
      return null;
    }
    return this.cityImages.find((entry) => entry.city === city)?.src ?? null;
  }

  constructor() {
    this.readPaymentReturn();
    this.reload();
  }

  ngOnDestroy(): void {
    document.documentElement.classList.remove('no-scroll');
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.selectedEventId() !== null) {
      this.closeEvent();
    }
  }

  protected onResaChange(event: Event): void {
    const value = (event as CustomEvent<{ value: string }>).detail?.value;
    if (value) {
      this.resaFilter.set(value as ResaFilter);
    }
  }

  protected onSeatsChange(event: Event): void {
    const value = (event as CustomEvent<{ value: string }>).detail?.value;
    if (value) {
      this.seatsFilter.set(value as SeatsFilter);
    }
  }

  protected onCityChange(event: Event): void {
    this.cityFilter.set((event.target as HTMLSelectElement).value);
  }

  protected openEvent(event: EventItem): void {
    this.selectedEventId.set(event.id);
    this.confirmCancel.set(false);
    this.actionError.set(null);
    document.documentElement.classList.add('no-scroll');
  }

  protected closeEvent(): void {
    this.selectedEventId.set(null);
    this.confirmCancel.set(false);
    document.documentElement.classList.remove('no-scroll');
  }

  protected onCardKeydown(event: KeyboardEvent, item: EventItem): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.openEvent(item);
    }
  }

  protected isRegistered(eventId: number): boolean {
    return this.registeredEventIds().has(eventId);
  }

  protected isPending(eventId: number): boolean {
    return this.pendingEventIds().has(eventId);
  }

  protected isConfirmed(eventId: number): boolean {
    return this.isRegistered(eventId) && !this.isPending(eventId);
  }

  protected registrationId(eventId: number): number | string {
    return this.registrationIds().get(eventId) ?? '—';
  }

  protected downloadTicket(event: EventItem): void {
    const registrationId = this.registrationIds().get(event.id);

    if (registrationId === undefined) {
      this.actionError.set('Billet introuvable pour cette inscription.');
      return;
    }

    this.actionError.set(null);
    this.registrationService.downloadTicket(registrationId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'billet-eventflow.pdf';
        link.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.actionError.set('Le téléchargement du billet a échoué.'),
    });
  }

  protected toggle(event: EventItem): void {
    if (this.isRegistered(event.id) && !this.isPending(event.id)) {
      this.cancel(event);
    } else {
      this.register(event);
    }
  }

  protected actionDisabled(event: EventItem): boolean {
    if (this.pendingEventId() === event.id) {
      return true;
    }
    return !this.isRegistered(event.id) && event.remainingPlaces === 0;
  }

  protected actionLabel(event: EventItem): string {
    const pending = this.pendingEventId() === event.id;
    if (this.isPending(event.id)) {
      return pending ? 'Ouverture…' : 'Reprendre le paiement';
    }
    if (this.isRegistered(event.id)) {
      return pending ? 'Annulation…' : 'Annuler mon inscription';
    }
    if (pending) {
      return 'Inscription…';
    }
    return event.priceCents > 0 ? 'Réserver ma place' : "S'inscrire";
  }

  protected cardLabel(event: EventItem): string {
    if (this.isPending(event.id)) {
      return 'Reprendre';
    }
    if (this.isRegistered(event.id)) {
      return 'Voir ma réservation';
    }
    if (event.remainingPlaces === 0) {
      return 'Complet';
    }
    return event.priceCents > 0 ? 'Réserver' : "S'inscrire";
  }

  protected priceLabel(event: EventItem): string {
    return event.priceCents === 0 ? 'Gratuit' : this.euro.format(event.priceCents / 100);
  }

  protected monthLabel(event: EventItem): string {
    return this.month.format(new Date(event.startsAt)).replace('.', '');
  }

  protected timeLabel(event: EventItem): string {
    return this.time.format(new Date(event.startsAt)).replace(':', 'h');
  }

  protected doorsLabel(event: EventItem): string {
    const doors = new Date(new Date(event.startsAt).getTime() - 60 * 60 * 1000);
    return this.time.format(doors).replace(':', 'h');
  }

  protected placesLabel(event: EventItem): string {
    if (event.remainingPlaces === 0) {
      return 'Toutes les places sont parties';
    }
    return `${this.number.format(event.remainingPlaces)} ${event.remainingPlaces === 1 ? 'place restante' : 'places restantes'}`;
  }

  protected fillPercent(event: EventItem): number {
    if (event.capacity <= 0) {
      return 0;
    }
    const sold = event.capacity - event.remainingPlaces;
    return Math.min(100, Math.max(0, Math.round((sold / event.capacity) * 100)));
  }

  protected nearlyFull(event: EventItem): boolean {
    return event.remainingPlaces > 0 && event.capacity > 0 && this.fillPercent(event) >= 90;
  }

  protected initials(event: EventItem): string {
    return (
      event.title
        .replace(/[^A-Za-zÀ-ÿ0-9 ]/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0])
        .join('')
        .toUpperCase() || 'EF'
    );
  }

  protected coverBackground(event: EventItem): string {
    const hue = event.artistHue ?? '#f2543d';
    return `radial-gradient(circle at 82% 12%, rgb(242 84 61 / 0.42), transparent 52%), linear-gradient(140deg, ${hue} 0%, #1b1f3b 100%)`;
  }

  protected heroImage(event: EventItem): string | null {
    return event.bannerImage ?? event.artistPhoto;
  }

  protected heroPosition(event: EventItem): string {
    return (event.bannerImage ? event.bannerPosition : event.artistPhotoPosition) ?? '50% 20%';
  }

  protected mapsUrl(event: EventItem): string {
    return (
      'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(`${event.location}, ${event.venueAddress ?? event.city ?? ''}`)
    );
  }

  protected emptyTitle(): string {
    if (this.resaFilter() === 'registered') {
      return 'Aucune inscription pour le moment';
    }
    if (this.seatsFilter() === 'full') {
      return 'Aucun concert complet';
    }
    return 'Rien à afficher';
  }

  protected emptyText(): string {
    if (this.resaFilter() === 'registered') {
      return 'Réservez une place depuis un concert : il apparaîtra ici avec votre badge Inscrit.';
    }
    if (this.seatsFilter() === 'full') {
      return 'Tous les concerts ont encore des places disponibles.';
    }
    return 'Aucun concert ne correspond à ces filtres. Élargissez votre sélection.';
  }

  protected reload(): void {
    this.error.set(null);
    forkJoin({
      events: this.eventService.list(),
      registrations: this.registrationService.listMine(),
    }).subscribe({
      next: ({ events, registrations }) => {
        this.events.set(events);
        this.registeredEventIds.set(
          new Set(registrations.map((registration) => registration.eventId)),
        );
        this.pendingEventIds.set(
          new Set(
            registrations
              .filter((registration) => registration.status === 'pending_payment')
              .map((registration) => registration.eventId),
          ),
        );
        this.registrationIds.set(
          new Map(registrations.map((registration) => [registration.eventId, registration.id])),
        );

        if (this.cityFilter() !== 'all' && !this.cities().includes(this.cityFilter())) {
          this.cityFilter.set('all');
        }

        if (
          this.selectedEventId() !== null &&
          !events.some((event) => event.id === this.selectedEventId())
        ) {
          this.closeEvent();
        }
      },
      error: (failure: unknown) => {
        if (failure instanceof HttpErrorResponse && failure.status === 403) {
          if (this.auth.isScanner()) {
            this.router.navigateByUrl('/controle');
            return;
          }
          if (!this.auth.isParticipant()) {
            this.router.navigate(['/login'], { queryParams: { returnUrl: '/events' } });
            return;
          }
        }
        if (failure instanceof HttpErrorResponse && failure.status === 0) {
          this.error.set("Impossible de joindre l'API. Vérifiez que la stack est démarrée.");
          return;
        }
        this.error.set(apiErrorMessage(failure, 'Impossible de charger les concerts.'));
      },
    });
  }

  private readPaymentReturn(): void {
    const payment = this.route.snapshot.queryParamMap.get('payment');

    if (payment === 'success') {
      this.paymentNotice.set({
        tone: 'success',
        text: 'Paiement reçu. La confirmation de Stripe arrive, la liste va se mettre à jour.',
      });
      window.setTimeout(() => this.reload(), 2000);
    } else if (payment === 'cancelled') {
      this.paymentNotice.set({
        tone: 'cancel',
        text: 'Paiement annulé. Votre place reste réservée 30 minutes, vous pouvez réessayer.',
      });
    }
  }

  private register(event: EventItem): void {
    this.pendingEventId.set(event.id);
    this.actionError.set(null);

    this.registrationService.register(event.id).subscribe({
      next: (registration) => {
        this.pendingEventId.set(null);
        if (event.priceCents > 0) {
          if (registration.checkoutUrl) {
            window.location.assign(registration.checkoutUrl);
            return;
          }
          this.actionError.set("Le paiement n'a pas pu être lancé. Réessayez dans un instant.");
          return;
        }
        this.registeredEventIds.update((ids) => new Set([...ids, event.id]));
        this.registrationIds.update((ids) => new Map(ids).set(event.id, registration.id));
        this.events.update(
          (events) =>
            events?.map((item) =>
              item.id === event.id
                ? { ...item, remainingPlaces: Math.max(0, item.remainingPlaces - 1) }
                : item,
            ) ?? null,
        );
        this.showToast(`Inscription confirmée pour ${event.title}.`);
      },
      error: (error: unknown) => {
        this.pendingEventId.set(null);
        this.actionError.set(apiErrorMessage(error, "L'inscription a échoué."));
      },
    });
  }

  private cancel(event: EventItem): void {
    this.pendingEventId.set(event.id);
    this.actionError.set(null);

    this.registrationService.cancel(event.id).subscribe({
      next: () => {
        this.pendingEventId.set(null);
        this.confirmCancel.set(false);
        this.registeredEventIds.update((ids) => {
          const next = new Set(ids);
          next.delete(event.id);
          return next;
        });
        this.pendingEventIds.update((ids) => {
          const next = new Set(ids);
          next.delete(event.id);
          return next;
        });
        this.registrationIds.update((ids) => {
          const next = new Map(ids);
          next.delete(event.id);
          return next;
        });
        this.events.update(
          (events) =>
            events?.map((item) =>
              item.id === event.id
                ? { ...item, remainingPlaces: Math.min(item.capacity, item.remainingPlaces + 1) }
                : item,
            ) ?? null,
        );
        this.showToast('Inscription annulée.');
      },
      error: (error: unknown) => {
        this.pendingEventId.set(null);
        this.actionError.set(apiErrorMessage(error, "L'annulation a échoué."));
      },
    });
  }

  private showToast(message: string): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toast.set(message);
    this.toastTimer = window.setTimeout(() => {
      this.toast.set(null);
      this.toastTimer = null;
    }, 2800);
  }
}

function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const detail = (error.error as { detail?: string } | null)?.detail;
    return detail ?? fallback;
  }

  return fallback;
}
