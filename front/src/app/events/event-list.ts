import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { EventItem, EventService } from './event.service';
import { RegistrationService } from './registration.service';

type ResaFilter = 'all' | 'registered' | 'unregistered';
type SeatsFilter = 'all' | 'available' | 'full';

@Component({
  selector: 'app-event-list',
  imports: [DatePipe, Icon, Reveal],
  template: `
    <section class="mx-auto max-w-6xl px-6 pb-24 pt-10">
      <section class="hero-band mb-10">
        <div class="relative z-10">
          <p class="eyebrow eyebrow-light">Billetterie associative</p>
          <h1 class="font-display text-5xl font-bold leading-tight text-white md:text-6xl">
            Vos prochains<br />
            <span class="text-coral">rendez-vous.</span>
          </h1>
          <p class="mt-3 text-white/70">
            {{ eventCount() }}
            {{ eventCount() === 1 ? 'événement à venir' : 'événements à venir' }} ·
            {{ availablePlaces() }}
            {{ availablePlaces() === 1 ? 'place disponible' : 'places disponibles' }}
          </p>
        </div>
      </section>

      <div class="mb-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-xs font-bold uppercase tracking-widest text-slate">Réservation</span>
          <div class="seg" role="group" aria-label="Filtrer par réservation">
            <button
              type="button"
              class="seg-btn"
              [class.is-active]="resaFilter() === 'all'"
              [attr.aria-pressed]="resaFilter() === 'all'"
              (click)="setResaFilter('all')"
            >
              Tous <span class="seg-n">{{ eventCount() }}</span>
            </button>
            <button
              type="button"
              class="seg-btn"
              [class.is-active]="resaFilter() === 'registered'"
              [attr.aria-pressed]="resaFilter() === 'registered'"
              (click)="setResaFilter('registered')"
            >
              Inscrit <span class="seg-n">{{ registeredCount() }}</span>
            </button>
            <button
              type="button"
              class="seg-btn"
              [class.is-active]="resaFilter() === 'unregistered'"
              [attr.aria-pressed]="resaFilter() === 'unregistered'"
              (click)="setResaFilter('unregistered')"
            >
              Non inscrit <span class="seg-n">{{ unregisteredCount() }}</span>
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <span class="text-xs font-bold uppercase tracking-widest text-slate">Places</span>
          <div class="seg" role="group" aria-label="Filtrer par disponibilité">
            <button
              type="button"
              class="seg-btn"
              [class.is-active]="seatsFilter() === 'all'"
              [attr.aria-pressed]="seatsFilter() === 'all'"
              (click)="setSeatsFilter('all')"
            >
              Toutes
            </button>
            <button
              type="button"
              class="seg-btn"
              [class.is-active]="seatsFilter() === 'available'"
              [attr.aria-pressed]="seatsFilter() === 'available'"
              (click)="setSeatsFilter('available')"
            >
              Disponibles <span class="seg-n">{{ availableCount() }}</span>
            </button>
            <button
              type="button"
              class="seg-btn"
              [class.is-active]="seatsFilter() === 'full'"
              [attr.aria-pressed]="seatsFilter() === 'full'"
              (click)="setSeatsFilter('full')"
            >
              Complets <span class="seg-n">{{ fullCount() }}</span>
            </button>
          </div>
        </div>
      </div>

      @if (paymentNotice(); as notice) {
        <div
          class="notice mt-6"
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
          class="alert-error mt-8 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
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
        <ul class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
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
        <div class="empty mt-8">
          <span
            class="mx-auto flex size-14 items-center justify-center rounded-2xl bg-mist text-coral"
          >
            <app-icon name="ticket" class="size-7" />
          </span>
          <p class="mt-5 font-display text-2xl font-bold">{{ emptyTitle() }}</p>
          <p class="mt-2 text-slate">{{ emptyText() }}</p>
        </div>
      } @else {
        @if (actionError()) {
          <p
            role="alert"
            class="alert-error mt-6 flex items-start gap-2 px-4 py-3 text-[13px] font-medium"
          >
            <app-icon name="exclamation-triangle" class="mt-0.5 size-4" />
            {{ actionError() }}
          </p>
        }

        <ul class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (event of visibleEvents(); track event.id; let index = $index) {
            <li [appReveal]="index * 55" class="card">
              <div class="card-media" [style.background]="coverBackground(event)">
                <div class="art-fallback absolute inset-0">
                  <span>{{ initials(event) }}</span>
                </div>

                <div class="date-chip">
                  <span class="text-xs font-bold uppercase text-coral">{{
                    monthLabel(event)
                  }}</span>
                  <span class="font-display text-2xl font-bold leading-none">{{
                    event.startsAt | date: 'd'
                  }}</span>
                </div>

                <div class="absolute right-3 top-3 flex flex-col items-end gap-2">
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
                  <h2 class="font-display text-2xl font-bold leading-tight">{{ event.title }}</h2>
                  @if (event.description) {
                    <p class="mt-1 line-clamp-2 text-sm text-slate">{{ event.description }}</p>
                  }
                </div>

                <div class="flex flex-col gap-1 text-sm">
                  <p class="flex items-center gap-2">
                    <app-icon name="map-pin" class="size-4 shrink-0" />
                    <span class="truncate">{{ event.location }}</span>
                  </p>
                  <p class="flex items-center gap-2 capitalize">
                    <app-icon name="calendar" class="size-4 shrink-0" />
                    {{ event.startsAt | date: 'EEEE d MMMM · HH:mm' }}
                  </p>
                </div>

                <div>
                  <div class="meter" [class.is-full]="event.remainingPlaces === 0">
                    <span [style.width.%]="fillPercent(event)"></span>
                  </div>
                  <p class="mt-2 text-xs text-slate">{{ placesLabel(event) }}</p>
                </div>

                <div
                  class="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3"
                >
                  <span class="text-sm text-slate">
                    @if (event.priceCents > 0) {
                      <b class="text-base text-navy">{{ priceLabel(event) }}</b>
                    } @else {
                      Entrée gratuite
                    }
                  </span>

                  <button
                    type="button"
                    class="pill"
                    [class.pill-coral]="isRegistered(event.id)"
                    [class.pill-navy]="!isRegistered(event.id) && event.remainingPlaces > 0"
                    [class.pill-muted]="!isRegistered(event.id) && event.remainingPlaces === 0"
                    [disabled]="actionDisabled(event)"
                    (click)="toggle(event)"
                  >
                    {{ actionLabel(event) }}
                  </button>
                </div>

                <div class="min-h-5">
                  @if (isConfirmed(event.id)) {
                    <button type="button" (click)="downloadTicket(event)" class="link text-sm">
                      <app-icon name="ticket" class="size-4" />
                      Télécharger mon billet
                    </button>
                  }
                </div>
              </div>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class EventList {
  private readonly eventService = inject(EventService);
  private readonly registrationService = inject(RegistrationService);
  private readonly route = inject(ActivatedRoute);
  private readonly euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  private readonly month = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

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

  protected readonly eventCount = computed(() => this.events()?.length ?? 0);
  protected readonly availablePlaces = computed(
    () => this.events()?.reduce((total, event) => total + event.remainingPlaces, 0) ?? 0,
  );
  protected readonly registeredCount = computed(
    () => this.events()?.filter((event) => this.registeredEventIds().has(event.id)).length ?? 0,
  );
  protected readonly unregisteredCount = computed(() => this.eventCount() - this.registeredCount());
  protected readonly availableCount = computed(
    () => this.events()?.filter((event) => event.remainingPlaces > 0).length ?? 0,
  );
  protected readonly fullCount = computed(
    () => this.events()?.filter((event) => event.remainingPlaces === 0).length ?? 0,
  );
  protected readonly visibleEvents = computed(() => {
    const events = this.events();
    if (!events) {
      return [];
    }
    const registered = this.registeredEventIds();
    return events.filter((event) => {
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

  constructor() {
    this.readPaymentReturn();
    this.reload();
  }

  protected setResaFilter(value: ResaFilter): void {
    this.resaFilter.set(value);
  }

  protected setSeatsFilter(value: SeatsFilter): void {
    this.seatsFilter.set(value);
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
      return pending ? 'Ouverture…' : 'Reprendre';
    }
    if (this.isRegistered(event.id)) {
      return pending ? 'Annulation…' : 'Annuler';
    }
    if (pending) {
      return 'Inscription…';
    }
    return event.priceCents > 0 ? 'Réserver' : "S'inscrire";
  }

  protected priceLabel(event: EventItem): string {
    return this.euro.format(event.priceCents / 100);
  }

  protected monthLabel(event: EventItem): string {
    return this.month.format(new Date(event.startsAt)).replace('.', '');
  }

  protected placesLabel(event: EventItem): string {
    if (event.remainingPlaces === 0) {
      return 'Toutes les places sont parties';
    }
    return `${event.remainingPlaces} ${event.remainingPlaces === 1 ? 'place restante' : 'places restantes'}`;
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
    const hue = 218 + ((event.id * 37) % 26);
    return `radial-gradient(circle at 82% 12%, rgb(242 84 61 / 0.42), transparent 52%), linear-gradient(140deg, hsl(${hue} 48% 20%) 0%, hsl(${hue + 20} 56% 32%) 100%)`;
  }

  protected emptyTitle(): string {
    if (this.resaFilter() === 'registered') {
      return 'Aucune inscription pour le moment';
    }
    if (this.seatsFilter() === 'full') {
      return 'Aucun événement complet';
    }
    return 'Rien à afficher';
  }

  protected emptyText(): string {
    if (this.resaFilter() === 'registered') {
      return 'Réservez une place depuis la liste : elle apparaîtra ici avec votre badge Inscrit.';
    }
    if (this.seatsFilter() === 'full') {
      return 'Tous les événements ont encore des places disponibles.';
    }
    return 'Aucun événement ne correspond à ces filtres. Élargissez votre sélection.';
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
      },
      error: () =>
        this.error.set("Impossible de charger les événements. L'API est-elle démarrée ?"),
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
      },
      error: (error: unknown) => {
        this.pendingEventId.set(null);
        this.actionError.set(apiErrorMessage(error, "L'annulation a échoué."));
      },
    });
  }
}

function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const detail = (error.error as { detail?: string } | null)?.detail;
    return detail ?? fallback;
  }

  return fallback;
}
