import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';

export interface OrganizerStatsTotals {
  events: number;
  registrations: number;
  confirmed: number;
  pendingPayment: number;
  tickets: number;
  checkedIn: number;
  checkInRate: number;
}

export interface OrganizerEventStats {
  id: number;
  title: string;
  startsAt: string | null;
  capacity: number;
  remainingPlaces: number;
  registrations: number;
  confirmed: number;
  pendingPayment: number;
  tickets: number;
  checkedIn: number;
  checkInRate: number;
  lastCheckedInAt: string | null;
}

export interface OrganizerStats {
  totals: OrganizerStatsTotals;
  events: OrganizerEventStats[];
}

export class StatsError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'StatsError';
  }
}

@Injectable({ providedIn: 'root' })
export class StatsService {
  private readonly http = inject(HttpClient);

  getStats(): Observable<OrganizerStats> {
    return this.http
      .get<OrganizerStats>('/api/organizer/stats')
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => this.mapError(error))));
  }

  private mapError(error: HttpErrorResponse): StatsError {
    if (error.status === 0) {
      return new StatsError(0, 'API injoignable. Vérifiez votre connexion puis réessayez.');
    }
    if (error.status === 403) {
      return new StatsError(403, 'Accès réservé aux comptes organisation.');
    }
    return new StatsError(error.status, 'Impossible de charger les statistiques.');
  }
}
