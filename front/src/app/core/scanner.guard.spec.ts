import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { AuthService } from './auth.service';
import { scannerGuard } from './scanner.guard';

function token(roles: string[]): string {
  const payload = btoa(
    JSON.stringify({
      username: 'scanner@eventflow.test',
      roles,
      exp: Date.now() / 1000 + 3600,
    }),
  );
  return `header.${payload}.signature`;
}

function runGuard(): boolean | UrlTree {
  return TestBed.runInInjectionContext(() =>
    scannerGuard({} as ActivatedRouteSnapshot, { url: '/controle' } as RouterStateSnapshot),
  ) as boolean | UrlTree;
}

describe('scannerGuard', () => {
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
    expect((result as UrlTree).toString()).toBe('/login?returnUrl=%2Fcontrole');
  });

  it('refuse un utilisateur sans rôle scanner', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_USER']));

    const result = runGuard();

    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/events');
  });

  it('autorise ROLE_SCANNER', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_SCANNER']));

    expect(runGuard()).toBe(true);
  });

  it('autorise ROLE_ADMIN', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_ADMIN', 'ROLE_USER']));

    expect(runGuard()).toBe(true);
  });

  it('utilise AuthService pour lire le rôle', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_SCANNER']));

    expect(TestBed.inject(AuthService).isScanner()).toBe(true);
  });
});
