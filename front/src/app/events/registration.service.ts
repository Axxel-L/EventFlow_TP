import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

/** Inscription renvoyée par l'API (voir api/src/Entity/Registration.php). */
export interface RegistrationItem {
  id: number;
  eventId: number;
  status: string;
  createdAt: string;
  checkoutUrl?: string | null;
}

/** Collection au format JSON-LD / Hydra renvoyée par API Platform. */
interface HydraCollection<T> {
  member: T[];
  totalItems: number;
}

@Injectable({ providedIn: 'root' })
export class RegistrationService {
  private readonly http = inject(HttpClient);

  listMine(): Observable<RegistrationItem[]> {
    return this.http
      .get<HydraCollection<RegistrationItem>>('/api/me/registrations')
      .pipe(map((collection) => collection.member));
  }

  register(eventId: number): Observable<RegistrationItem> {
    return this.http.post<RegistrationItem>(`/api/events/${eventId}/registrations`, {});
  }

  cancel(eventId: number): Observable<void> {
    return this.http.delete<void>(`/api/events/${eventId}/registrations`);
  }

  downloadTicket(registrationId: number): Observable<Blob> {
    return this.http.get(`/api/me/registrations/${registrationId}/ticket`, {
      responseType: 'blob',
    });
  }
}
