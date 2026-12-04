import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { EventItem, EventService } from './event.service';
import { RegistrationService } from './registration.service';

@Component({
  selector: 'app-event-list',
  imports: [DatePipe],
  template: `
    <h1>Événements à venir</h1>

    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    } @else if (events() === null) {
      <p>Chargement…</p>
    } @else {
      @if (actionError()) {
        <p class="error" role="alert">{{ actionError() }}</p>
      }

      <ul class="cards">
        @for (event of events(); track event.id) {
          <li class="card">
            <h2>{{ event.title }}</h2>
            <p>{{ event.startsAt | date: 'EEEE d MMMM y, HH:mm' }} · {{ event.location }}</p>
            <p class="muted">
              {{ event.remainingPlaces }}
              {{ event.remainingPlaces === 1 ? 'place restante' : 'places restantes' }}
              sur {{ event.capacity }}
            </p>

            @if (event.remainingPlaces === 0) {
              <p class="badge full">Complet</p>
            }
            @if (isRegistered(event.id)) {
              <p class="badge registered">Inscrit</p>
            }

            @if (isRegistered(event.id)) {
              <button
                type="button"
                [disabled]="pendingEventId() === event.id"
                (click)="cancel(event)"
              >
                {{ pendingEventId() === event.id ? 'Annulation…' : 'Annuler' }}
              </button>
            } @else {
              <button
                type="button"
                [disabled]="event.remainingPlaces === 0 || pendingEventId() === event.id"
                (click)="register(event)"
              >
                {{ pendingEventId() === event.id ? 'Inscription…' : "S'inscrire" }}
              </button>
            }
          </li>
        } @empty {
          <li>Aucun événement pour le moment.</li>
        }
      </ul>
    }
  `,
})
export class EventList {
  private readonly eventService = inject(EventService);
  private readonly registrationService = inject(RegistrationService);

  protected readonly events = signal<EventItem[] | null>(null);
  protected readonly registeredEventIds = signal<ReadonlySet<number>>(new Set());
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly pendingEventId = signal<number | null>(null);

  constructor() {
    this.reload();
  }

  protected isRegistered(eventId: number): boolean {
    return this.registeredEventIds().has(eventId);
  }

  protected register(event: EventItem): void {
    this.pendingEventId.set(event.id);
    this.actionError.set(null);

    this.registrationService.register(event.id).subscribe({
      next: () => {
        this.pendingEventId.set(null);
        this.registeredEventIds.update((ids) => new Set([...ids, event.id]));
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

  protected cancel(event: EventItem): void {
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

  private reload(): void {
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
      },
      error: () =>
        this.error.set("Impossible de charger les événements. L'API est-elle démarrée ?"),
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
