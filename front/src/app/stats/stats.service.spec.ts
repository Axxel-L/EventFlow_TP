import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { OrganizerStats, StatsError, StatsService } from './stats.service';

const STATS: OrganizerStats = {
  totals: {
    events: 1,
    registrations: 3,
    confirmed: 2,
    pendingPayment: 1,
    tickets: 2,
    checkedIn: 1,
    checkInRate: 0.5,
  },
  events: [
    {
      id: 1,
      title: 'Concert',
      startsAt: '2026-12-11T20:00:00+00:00',
      capacity: 100,
      remainingPlaces: 60,
      registrations: 3,
      confirmed: 2,
      pendingPayment: 1,
      tickets: 2,
      checkedIn: 1,
      checkInRate: 0.5,
      lastCheckedInAt: '2026-12-11T20:15:00+00:00',
    },
  ],
};

describe('StatsService', () => {
  let service: StatsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(StatsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
  });

  it('charge les statistiques depuis l’API', async () => {
    const promise = firstValueFrom(service.getStats());
    const request = http.expectOne('/api/organizer/stats');

    expect(request.request.method).toBe('GET');
    request.flush(STATS);

    await expect(promise).resolves.toEqual(STATS);
  });

  it('expose un refus 403 lisible', async () => {
    const promise = firstValueFrom(service.getStats());

    http
      .expectOne('/api/organizer/stats')
      .flush({ detail: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });

    await expect(promise).rejects.toMatchObject({
      status: 403,
      message: 'Accès réservé aux comptes organisation.',
    });
  });

  it('expose une erreur réseau lisible', async () => {
    const promise = firstValueFrom(service.getStats());

    http.expectOne('/api/organizer/stats').error(new ProgressEvent('error'));

    await expect(promise).rejects.toBeInstanceOf(StatsError);
    await expect(promise).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('API injoignable'),
    });
  });
});
