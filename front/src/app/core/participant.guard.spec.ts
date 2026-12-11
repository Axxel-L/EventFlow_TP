import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { AuthService } from './auth.service';
import { participantGuard } from './participant.guard';

function token(roles: string[]): string {
  const payload = btoa(
    JSON.stringify({
      username: 'user@eventflow.test',
      roles,
      exp: Date.now() / 1000 + 3600,
    }),
  );
  return `header.${payload}.signature`;
}

function runGuard(url = '/events'): boolean | UrlTree {
  return TestBed.runInInjectionContext(() =>
    participantGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  ) as boolean | UrlTree;
}

describe('participantGuard', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }])],
    });
  });

  afterEach(() => TestBed.resetTestingModule());

  it('redirige un visiteur anonyme vers la connexion', () => {
    const result = runGuard();

    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/login?returnUrl=%2Fevents');
  });

  it('autorise ROLE_USER', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_USER']));

    expect(runGuard()).toBe(true);
  });

  it('redirige un scanner vers le contrôle', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_SCANNER']));

    const result = runGuard();

    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/controle');
  });

  it('autorise un admin qui possède ROLE_USER', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_ADMIN', 'ROLE_USER']));

    expect(runGuard()).toBe(true);
  });

  it('redirige un compte authentifié sans rôle vers la connexion', () => {
    localStorage.setItem('eventflow.token', token([]));

    const result = runGuard();

    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/login');
  });

  it('utilise AuthService pour lire le rôle', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_USER']));

    expect(TestBed.inject(AuthService).isParticipant()).toBe(true);
  });
});
