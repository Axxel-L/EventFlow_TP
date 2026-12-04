import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, CUSTOM_ELEMENTS_SCHEMA, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { EventItem, EventService } from './event.service';
import { RegistrationService } from './registration.service';

type EventFilter = 'all' | 'available' | 'registered';

@Component({
  selector: 'app-event-list',
  imports: [DatePipe, Icon, Reveal],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <section class="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <div [appReveal]="0" class="max-w-2xl">
        <span
          class="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600 shadow-sm backdrop-blur"
        >
          <app-icon name="sparkles" class="size-3.5" />
          Billetterie associative
        </span>

        <h1
          class="mt-5 text-[clamp(2.5rem,5vw,3.8rem)] font-semibold leading-[1.02] tracking-[-0.045em]"
        >
          Vos prochains<br />
          <span
            class="bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 bg-clip-text text-transparent"
            >rendez-vous.</span
          >
        </h1>

        <p class="mt-4 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">
          Parcourez les événements de l'association, réservez votre place et gérez vos inscriptions
          depuis un seul espace.
        </p>

        <div class="mt-6 flex flex-wrap gap-2.5">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-3.5 py-2 text-[13px] font-medium text-ink-soft shadow-sm backdrop-blur"
          >
            <app-icon name="ticket" class="size-4 text-indigo-500" />
            {{ eventCount() }} {{ eventCount() === 1 ? 'événement' : 'événements' }}
          </span>
          <span
            class="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-3.5 py-2 text-[13px] font-medium text-ink-soft shadow-sm backdrop-blur"
          >
            <app-icon name="users" class="size-4 text-indigo-500" />
            {{ availablePlaces() }}
            {{ availablePlaces() === 1 ? 'place disponible' : 'places disponibles' }}
          </span>
        </div>
      </div>

      <div
        [appReveal]="80"
        class="mt-9 flex flex-col gap-3 border-t border-black/5 pt-6 sm:flex-row sm:items-center sm:justify-between"
      >
        <lg-segmented label="Filtrer les événements" value="all" (change)="onFilterChange($event)">
          <button value="all">Tous</button>
          <button value="available">Disponibles</button>
          <button value="registered">Inscrit</button>
        </lg-segmented>

        <p class="text-[13px] text-muted">
          {{ visibleEvents().length }}
          {{ visibleEvents().length === 1 ? 'résultat' : 'résultats' }}
        </p>
      </div>

      @if (paymentNotice(); as notice) {
        <div
          class="mt-6 flex items-start gap-3 rounded-2xl border px-4 py-3 text-[13px] font-medium"
          [class.border-emerald-200]="notice.tone === 'success'"
          [class.bg-emerald-50]="notice.tone === 'success'"
          [class.text-emerald-800]="notice.tone === 'success'"
          [class.border-amber-200]="notice.tone === 'cancel'"
          [class.bg-amber-50]="notice.tone === 'cancel'"
          [class.text-amber-800]="notice.tone === 'cancel'"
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
          class="mt-8 flex flex-col items-start gap-4 rounded-[26px] border border-rose-200 bg-rose-50/80 p-6 text-rose-800 shadow-sm sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <div class="flex items-start gap-3">
            <app-icon name="exclamation-triangle" class="mt-0.5 size-5 flex-none" />
            <p class="text-sm font-medium leading-relaxed">{{ error() }}</p>
          </div>
          <button
            type="button"
            (click)="reload()"
            class="inline-flex h-10 items-center gap-2 rounded-full bg-rose-600 px-4 text-[13px] font-semibold text-white transition hover:bg-rose-700 motion-safe:active:scale-[0.97]"
          >
            <app-icon name="arrow-path" class="size-4" />
            Réessayer
          </button>
        </div>
      } @else if (events() === null) {
        <ul class="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          @for (item of skeletons; track item) {
            <li
              class="overflow-hidden rounded-[26px] border border-white/80 bg-white/60 shadow-glass"
            >
              <div
                class="h-36 animate-shimmer bg-[linear-gradient(100deg,#eef0f4_20%,#f8f9fb_40%,#eef0f4_60%)] bg-[length:200%_100%]"
              ></div>
              <div class="space-y-3 p-5">
                <div
                  class="h-3 w-2/5 animate-shimmer rounded-full bg-[#eef0f4] bg-[length:200%_100%]"
                ></div>
                <div
                  class="h-5 w-4/5 animate-shimmer rounded-full bg-[#eef0f4] bg-[length:200%_100%]"
                ></div>
                <div
                  class="h-3 w-3/5 animate-shimmer rounded-full bg-[#eef0f4] bg-[length:200%_100%]"
                ></div>
                <div
                  class="h-11 w-full animate-shimmer rounded-full bg-[#eef0f4] bg-[length:200%_100%]"
                ></div>
              </div>
            </li>
          }
        </ul>
      } @else if (visibleEvents().length === 0) {
        <div
          class="mt-8 flex flex-col items-center rounded-[28px] border border-white/80 bg-white/65 px-6 py-16 text-center shadow-glass backdrop-blur"
        >
          <span
            class="flex size-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 ring-1 ring-indigo-100"
          >
            <app-icon name="ticket" class="size-7" />
          </span>
          <h2 class="mt-5 text-xl font-semibold tracking-tight">{{ emptyTitle() }}</h2>
          <p class="mt-2 max-w-sm text-sm leading-relaxed text-muted">{{ emptyText() }}</p>
        </div>
      } @else {
        @if (actionError()) {
          <p
            role="alert"
            class="mt-6 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700"
          >
            <app-icon name="exclamation-triangle" class="mt-0.5 size-4" />
            {{ actionError() }}
          </p>
        }

        <ul class="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          @for (event of visibleEvents(); track event.id; let index = $index) {
            <li
              [appReveal]="index * 55"
              data-lg-backdrop=""
              [style.background-image]="cardBackground(event)"
              class="group relative flex flex-col overflow-hidden rounded-[26px] border border-white/80 shadow-glass ring-1 ring-black/[0.03] motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-lift"
            >
              <div
                class="relative h-36 overflow-hidden"
                [style.background-image]="coverBackground(event)"
              >
                <app-icon
                  name="ticket"
                  class="absolute -right-5 -top-5 size-32 rotate-12 text-white/30"
                />
                <div
                  class="pointer-events-none absolute -bottom-16 left-8 size-40 rounded-full bg-white/20 blur-2xl"
                  aria-hidden="true"
                ></div>

                <div
                  class="absolute left-4 top-4 flex items-end gap-2 rounded-2xl border border-white/70 bg-white/65 px-3 py-2 shadow-sm backdrop-blur-md"
                >
                  <span class="text-2xl font-semibold leading-none tracking-tight text-ink">{{
                    event.startsAt | date: 'd'
                  }}</span>
                  <span
                    class="pb-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft"
                    >{{ event.startsAt | date: 'MMM' }}</span
                  >
                </div>

                <div class="absolute right-4 top-4 flex flex-col items-end gap-1.5">
                  @if (event.remainingPlaces === 0) {
                    <span
                      class="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm"
                    >
                      <app-icon name="x-mark" class="size-3" />
                      Complet
                    </span>
                  }
                  @if (isPending(event.id)) {
                    <span
                      class="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm"
                    >
                      <app-icon name="clock" class="size-3" />
                      En attente
                    </span>
                  } @else if (isRegistered(event.id)) {
                    <span
                      class="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm"
                    >
                      <app-icon name="check" class="size-3" />
                      Inscrit
                    </span>
                  }
                </div>
              </div>

              <div class="flex flex-1 flex-col p-5">
                <p
                  class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-indigo-600"
                >
                  <app-icon name="calendar" class="size-3.5" />
                  {{ event.startsAt | date: 'EEEE d MMMM · HH:mm' }}
                </p>

                <h2 class="mt-2 text-[21px] font-semibold leading-[1.2] tracking-[-0.025em]">
                  {{ event.title }}
                </h2>

                <p class="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted">
                  <app-icon name="map-pin" class="size-4" />
                  {{ event.location }}
                </p>

                <p class="mt-1.5 flex items-center gap-1.5 text-[13px]">
                  <app-icon
                    name="ticket"
                    class="size-4"
                    [class.text-indigo-500]="event.priceCents > 0"
                  />
                  @if (event.priceCents > 0) {
                    <span class="font-semibold text-indigo-600">{{ priceLabel(event) }}</span>
                  } @else {
                    <span class="text-muted">Entrée gratuite</span>
                  }
                </p>

                @if (event.description) {
                  <p class="mt-3 line-clamp-2 text-[13px] leading-relaxed text-muted">
                    {{ event.description }}
                  </p>
                }

                <div class="mt-auto pt-5">
                  <div class="flex items-center justify-between text-[12px]">
                    <span class="flex items-center gap-1.5 font-medium text-ink-soft">
                      <app-icon name="users" class="size-4 text-muted" />
                      {{ placesLabel(event) }}
                    </span>
                    <span class="text-muted">sur {{ event.capacity }}</span>
                  </div>

                  <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
                    <div
                      class="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-[width] duration-500 ease-out"
                      [style.width.%]="fillPercent(event)"
                    ></div>
                  </div>

                  <div class="mt-4">
                    <lg-button
                      class="is-block"
                      [attr.tone]="isRegistered(event.id) ? 'light' : 'tinted'"
                      [attr.disabled]="actionDisabled(event) ? '' : null"
                      (click)="toggle(event)"
                    >
                      <app-icon
                        [name]="isRegistered(event.id) ? 'x-mark' : 'bolt'"
                        class="size-4"
                      />
                      <span>{{ actionLabel(event) }}</span>
                    </lg-button>

                    @if (isConfirmed(event.id)) {
                      <button
                        type="button"
                        (click)="downloadTicket(event)"
                        class="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-black/10 bg-white/70 px-4 text-[13px] font-semibold text-ink-soft transition duration-150 hover:bg-white motion-safe:active:scale-[0.97]"
                      >
                        <app-icon name="ticket" class="size-4 text-indigo-500" />
                        Télécharger mon billet
                      </button>
                    }
                  </div>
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
  protected readonly filter = signal<EventFilter>('all');

  protected readonly eventCount = computed(() => this.events()?.length ?? 0);
  protected readonly availablePlaces = computed(
    () => this.events()?.reduce((total, event) => total + event.remainingPlaces, 0) ?? 0,
  );
  protected readonly visibleEvents = computed(() => {
    const events = this.events();
    if (!events) {
      return [];
    }
    const registered = this.registeredEventIds();
    return events.filter((event) => {
      if (this.filter() === 'available') {
        return event.remainingPlaces > 0;
      }
      if (this.filter() === 'registered') {
        return registered.has(event.id);
      }
      return true;
    });
  });

  constructor() {
    this.readPaymentReturn();
    this.reload();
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

  protected onFilterChange(event: Event): void {
    const value = (event as CustomEvent<{ value: string }>).detail?.value;
    if (value === 'all' || value === 'available' || value === 'registered') {
      this.filter.set(value);
    }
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
      return event.priceCents > 0 ? 'Redirection…' : 'Inscription…';
    }
    return event.priceCents > 0 ? `Payer ${this.priceLabel(event)}` : "S'inscrire";
  }

  protected priceLabel(event: EventItem): string {
    return this.euro.format(event.priceCents / 100);
  }

  protected placesLabel(event: EventItem): string {
    if (event.remainingPlaces === 0) {
      return 'Complet';
    }
    return `${event.remainingPlaces} ${event.remainingPlaces === 1 ? 'place restante' : 'places restantes'}`;
  }

  protected fillPercent(event: EventItem): number {
    if (event.capacity <= 0) {
      return 0;
    }
    return Math.min(100, Math.max(0, Math.round((event.remainingPlaces / event.capacity) * 100)));
  }

  protected cardBackground(event: EventItem): string {
    return `linear-gradient(180deg, #ffffff 0%, hsl(${this.hue(event)} 70% 98%) 100%)`;
  }

  protected coverBackground(event: EventItem): string {
    const hue = this.hue(event);
    return `linear-gradient(135deg, hsl(${hue} 82% 92%) 0%, hsl(${hue + 22} 78% 84%) 100%)`;
  }

  protected emptyTitle(): string {
    return this.filter() === 'registered'
      ? 'Aucune inscription pour le moment'
      : 'Aucun événement à afficher';
  }

  protected emptyText(): string {
    return this.filter() === 'registered'
      ? 'Réservez une place depuis la liste des événements : elle apparaîtra ici avec votre badge Inscrit.'
      : 'Revenez bientôt, de nouvelles dates seront publiées par l’association.';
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

  private hue(event: EventItem): number {
    return 216 + ((event.id * 29) % 64);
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
