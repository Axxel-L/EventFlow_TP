import 'fake-indexeddb/auto';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../core/auth.service';
import { CheckInService } from './checkin.service';
import { OfflineQueue, QueuedScan } from './offline-queue';

const DB_NAME = 'eventflow-checkin';
const STORE = 'queue';
const SCANNER = 'scanner@eventflow.test';
const TICKET = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const EVENT = { id: 12, title: 'Concert', startsAt: '2026-12-11T20:00:00+00:00' };

function token(email: string, roles: string[]): string {
  const payload = btoa(JSON.stringify({ username: email, roles, exp: Date.now() / 1000 + 3600 }));
  return `header.${payload}.signature`;
}

function entry(overrides: Partial<QueuedScan> = {}): QueuedScan {
  return {
    scanId: '11111111-1111-4111-8111-111111111111',
    ticketUuid: TICKET,
    scannedAt: '2026-12-11T20:15:00.000Z',
    scanner: SCANNER,
    status: 'pending',
    createdAt: '2026-12-11T20:15:00.000Z',
    ...overrides,
  };
}

function clearDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: 'scanId' });
      store.createIndex('scanner', 'scanner');
      store.createIndex('status', 'status');
    };
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).clear();
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
      transaction.onerror = () => {
        database.close();
        reject(transaction.error);
      };
    };
    request.onerror = () => reject(request.error);
  });
}

describe('CheckInService', () => {
  let service: CheckInService;
  let queue: OfflineQueue;
  let http: HttpTestingController;

  const expectRequest = (ticketUuid: string): Promise<TestRequest> =>
    vi.waitFor(() => http.expectOne(`/api/tickets/${ticketUuid}/check-in`));

  beforeEach(async () => {
    await clearDatabase();
    localStorage.clear();
    localStorage.setItem('eventflow.token', token(SCANNER, ['ROLE_SCANNER']));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    http = TestBed.inject(HttpTestingController);
    queue = TestBed.inject(OfflineQueue);
    service = TestBed.inject(CheckInService);
    TestBed.inject(AuthService);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('enregistre un scan valide puis vide la file', async () => {
    const promise = service.submit(TICKET);
    const request = await expectRequest(TICKET);

    expect(request.request.body).toMatchObject({
      scanId: expect.any(String),
      scannedAt: expect.any(String),
    });

    request.flush({
      status: 'valid',
      ticket: TICKET,
      event: EVENT,
      checkedInAt: '2026-12-11T20:15:03+00:00',
      recordedAt: '2026-12-11T20:15:04+00:00',
      idempotent: false,
    });

    await expect(promise).resolves.toMatchObject({ status: 'valid', idempotent: false });
    expect(await queue.countPending(SCANNER)).toBe(0);
    expect(service.pendingCount()).toBe(0);
  });

  it('signale un billet déjà utilisé', async () => {
    const promise = service.submit(TICKET);
    const request = await expectRequest(TICKET);

    request.flush(
      {
        status: 'already_used',
        ticket: TICKET,
        event: EVENT,
        firstCheckedInAt: '2026-12-11T20:10:00+00:00',
      },
      { status: 409, statusText: 'Conflict' },
    );

    await expect(promise).resolves.toMatchObject({
      status: 'already_used',
      firstCheckedInAt: '2026-12-11T20:10:00+00:00',
    });
    expect(await queue.countPending(SCANNER)).toBe(0);
  });

  it('signale un billet inconnu', async () => {
    const promise = service.submit(TICKET);
    const request = await expectRequest(TICKET);

    request.flush({ status: 'unknown' }, { status: 404, statusText: 'Not Found' });

    await expect(promise).resolves.toMatchObject({ status: 'unknown' });
    expect(await queue.countPending(SCANNER)).toBe(0);
  });

  it('supprime un scan refusé en 422', async () => {
    const promise = service.submit(TICKET);
    const request = await expectRequest(TICKET);

    request.flush({ detail: 'invalide' }, { status: 422, statusText: 'Unprocessable' });

    await expect(promise).resolves.toMatchObject({ status: 'invalid' });
    expect(await queue.countPending(SCANNER)).toBe(0);
  });

  it('conserve la file quand le token a expiré', async () => {
    const promise = service.submit(TICKET);
    const request = await expectRequest(TICKET);

    request.flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(promise).resolves.toMatchObject({ status: 'auth' });
    expect(await queue.countPending(SCANNER)).toBe(1);
  });

  it('conserve la file sur une erreur réseau ou serveur', async () => {
    const serverPromise = service.submit(TICKET);
    const serverRequest = await expectRequest(TICKET);
    serverRequest.flush(null, { status: 503, statusText: 'Unavailable' });
    await expect(serverPromise).resolves.toMatchObject({ status: 'retryable' });
    expect(await queue.countPending(SCANNER)).toBe(1);

    const networkTicket = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const networkPromise = service.submit(networkTicket);
    const networkRequest = await expectRequest(networkTicket);
    networkRequest.error(new ProgressEvent('error'));
    await expect(networkPromise).resolves.toMatchObject({ status: 'retryable' });
    expect(await queue.countPending(SCANNER)).toBe(2);
  });

  it('ne crée pas de doublon pour le même billet hors ligne', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    const first = await service.submit(TICKET);
    const second = await service.submit(TICKET);

    expect(first).toMatchObject({ status: 'pending' });
    expect(second).toMatchObject({ status: 'pending' });
    expect(second.message).toContain('Déjà scanné');
    expect(await queue.countPending(SCANNER)).toBe(1);
    expect(service.pendingCount()).toBe(1);
  });

  it('rejoue le scanId d’origine lors de la synchronisation', async () => {
    const queued = entry();
    await queue.put(queued);

    const promise = service.syncPending();
    const request = await expectRequest(TICKET);

    expect(request.request.body).toEqual({ scanId: queued.scanId, scannedAt: queued.scannedAt });

    request.flush({
      status: 'valid',
      ticket: TICKET,
      event: EVENT,
      checkedInAt: '2026-12-11T20:15:03+00:00',
      recordedAt: '2026-12-11T20:15:04+00:00',
      idempotent: true,
    });

    const report = await promise;
    expect(report.synced).toBe(1);
    expect(report.conflict).toBe(0);
    expect(await queue.countPending(SCANNER)).toBe(0);
    expect(service.pendingCount()).toBe(0);
  });

  it('compte les conflits, inconnus et invalides pendant la synchronisation', async () => {
    await queue.put(entry({ scanId: '11111111-1111-4111-8111-111111111112' }));
    await queue.put(
      entry({
        scanId: '11111111-1111-4111-8111-111111111113',
        ticketUuid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        createdAt: '2026-12-11T20:16:00.000Z',
      }),
    );
    await queue.put(
      entry({
        scanId: '11111111-1111-4111-8111-111111111114',
        ticketUuid: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        createdAt: '2026-12-11T20:17:00.000Z',
      }),
    );

    const promise = service.syncPending();

    const conflictRequest = await expectRequest(TICKET);
    conflictRequest.flush(
      {
        status: 'already_used',
        ticket: TICKET,
        event: EVENT,
        firstCheckedInAt: '2026-12-11T20:10:00+00:00',
      },
      { status: 409, statusText: 'Conflict' },
    );

    const unknownRequest = await expectRequest('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    unknownRequest.flush({ status: 'unknown' }, { status: 404, statusText: 'Not Found' });

    const invalidRequest = await expectRequest('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
    invalidRequest.flush({ detail: 'invalide' }, { status: 422, statusText: 'Unprocessable' });

    const report = await promise;
    expect(report).toMatchObject({ conflict: 1, unknown: 1, invalid: 1, synced: 0 });
    expect(report.firstConflictAt).toBe('2026-12-11T20:10:00+00:00');
    expect(await queue.countPending(SCANNER)).toBe(0);
  });

  it('arrête la synchronisation après un 401 et conserve le reste', async () => {
    await queue.put(entry({ scanId: '11111111-1111-4111-8111-111111111115' }));
    await queue.put(
      entry({
        scanId: '11111111-1111-4111-8111-111111111116',
        createdAt: '2026-12-11T20:16:00.000Z',
      }),
    );

    const promise = service.syncPending();
    const request = await expectRequest(TICKET);
    request.flush(null, { status: 401, statusText: 'Unauthorized' });

    const report = await promise;
    expect(report.auth).toBe(1);
    expect(report.synced).toBe(0);
    expect(await queue.countPending(SCANNER)).toBe(2);
  });

  it('arrête la synchronisation après une erreur serveur', async () => {
    await queue.put(entry({ scanId: '11111111-1111-4111-8111-111111111117' }));
    await queue.put(
      entry({
        scanId: '11111111-1111-4111-8111-111111111118',
        createdAt: '2026-12-11T20:16:00.000Z',
      }),
    );

    const promise = service.syncPending();
    const request = await expectRequest(TICKET);
    request.flush(null, { status: 503, statusText: 'Unavailable' });

    const report = await promise;
    expect(report.retryable).toBe(1);
    expect(report.message).toContain('réseau');
    expect(await queue.countPending(SCANNER)).toBe(2);
  });

  it('ne synchronise que la file du scanner connecté', async () => {
    await queue.put(entry({ scanId: '11111111-1111-4111-8111-111111111119' }));
    await queue.put(
      entry({
        scanId: '11111111-1111-4111-8111-111111111120',
        scanner: 'autre@eventflow.test',
        ticketUuid: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      }),
    );

    const promise = service.syncPending();
    const request = await expectRequest(TICKET);
    request.flush({
      status: 'valid',
      ticket: TICKET,
      event: EVENT,
      checkedInAt: '2026-12-11T20:15:03+00:00',
      recordedAt: '2026-12-11T20:15:04+00:00',
      idempotent: false,
    });

    expect((await promise).synced).toBe(1);
    expect(await queue.countPending('autre@eventflow.test')).toBe(1);
  });
});
