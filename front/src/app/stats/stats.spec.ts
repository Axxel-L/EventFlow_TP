import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { Stats } from './stats';
import { OrganizerStats, StatsError, StatsService } from './stats.service';

const STATS: OrganizerStats = {
  totals: {
    events: 1,
    registrations: 2,
    confirmed: 1,
    pendingPayment: 1,
    tickets: 1,
    checkedIn: 1,
    checkInRate: 1,
  },
  events: [
    {
      id: 1,
      title: 'Concert test',
      startsAt: '2026-12-11T20:00:00+00:00',
      capacity: 100,
      remainingPlaces: 60,
      registrations: 2,
      confirmed: 1,
      pendingPayment: 1,
      tickets: 1,
      checkedIn: 1,
      checkInRate: 1,
      lastCheckedInAt: '2026-12-11T20:15:00+00:00',
    },
  ],
};

function render(getStats: () => Observable<OrganizerStats>): HTMLElement {
  TestBed.configureTestingModule({
    imports: [Stats],
    providers: [provideRouter([]), { provide: StatsService, useValue: { getStats } }],
  });

  const fixture = TestBed.createComponent(Stats);
  fixture.detectChanges();

  return fixture.nativeElement as HTMLElement;
}

describe('Stats', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('affiche les cartes et les événements', () => {
    const element = render(() => of(STATS));

    expect(element.textContent).toContain('Billets contrôlés');
    expect(element.textContent).toContain('Concert test');
    expect(element.textContent).toContain('100');
  });

  it('affiche l’état vide', () => {
    const element = render(() =>
      of({
        totals: {
          events: 0,
          registrations: 0,
          confirmed: 0,
          pendingPayment: 0,
          tickets: 0,
          checkedIn: 0,
          checkInRate: 0,
        },
        events: [],
      }),
    );

    expect(element.textContent).toContain('Aucun événement');
  });

  it('affiche une erreur lisible', () => {
    const element = render(() =>
      throwError(() => new StatsError(403, 'Accès réservé aux comptes organisation.')),
    );

    expect(element.textContent).toContain('Accès réservé aux comptes organisation.');
  });
});
