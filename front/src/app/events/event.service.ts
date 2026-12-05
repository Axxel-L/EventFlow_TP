import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

/** Forme d'un Event renvoyé par l'API (voir api/src/Entity/Event.php). */
export interface EventItem {
  id: number;
  title: string;
  description: string | null;
  startsAt: string;
  location: string;
  capacity: number;
  remainingPlaces: number;
  priceCents: number;
  artistSlug: string | null;
  artistRealName: string | null;
  artistOrigin: string | null;
  artistGenre: string | null;
  artistSince: number | null;
  artistBio: string | null;
  artistHits: string[] | null;
  artistPhoto: string | null;
  artistPhotoPosition: string | null;
  artistPhotoCredit: string | null;
  artistPhotoCreditUrl: string | null;
  artistHue: string | null;
  bannerImage: string | null;
  bannerPosition: string | null;
  tour: string | null;
  city: string | null;
  venueAddress: string | null;
}

/** Collection au format JSON-LD / Hydra renvoyée par API Platform. */
interface HydraCollection<T> {
  member: T[];
  totalItems: number;
}

@Injectable({ providedIn: 'root' })
export class EventService {
  private readonly http = inject(HttpClient);

  list(): Observable<EventItem[]> {
    return this.http
      .get<HydraCollection<EventItem>>('/api/events')
      .pipe(map((collection) => collection.member));
  }
}
