import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

function token(roles: string[]): string {
  const payload = btoa(
    JSON.stringify({ username: 'user@eventflow.test', roles, exp: Date.now() / 1000 + 3600 }),
  );
  return `header.${payload}.signature`;
}

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('reconnaît un participant ROLE_USER', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_USER']));
    const auth = TestBed.inject(AuthService);

    expect(auth.isParticipant()).toBe(true);
    expect(auth.isScanner()).toBe(false);
    expect(auth.homeRoute()).toBe('/events');
  });

  it('reconnaît un scanner sans ROLE_USER', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_SCANNER']));
    const auth = TestBed.inject(AuthService);

    expect(auth.isParticipant()).toBe(false);
    expect(auth.isScanner()).toBe(true);
    expect(auth.homeRoute()).toBe('/controle');
  });

  it('reconnaît un admin participant et scanner', () => {
    localStorage.setItem('eventflow.token', token(['ROLE_ADMIN', 'ROLE_USER']));
    const auth = TestBed.inject(AuthService);

    expect(auth.isAdmin()).toBe(true);
    expect(auth.isParticipant()).toBe(true);
    expect(auth.isScanner()).toBe(true);
    expect(auth.homeRoute()).toBe('/events');
  });
});
