import 'fake-indexeddb/auto';
import { OfflineQueue, QueuedScan } from './offline-queue';

const DB_NAME = 'eventflow-checkin';
const STORE = 'queue';

function scan(overrides: Partial<QueuedScan> = {}): QueuedScan {
  return {
    scanId: '11111111-1111-4111-8111-111111111111',
    ticketUuid: '22222222-2222-4222-8222-222222222222',
    scannedAt: '2026-12-11T20:15:00.000Z',
    scanner: 'scanner@eventflow.test',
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

describe('OfflineQueue', () => {
  let queue: OfflineQueue;

  beforeEach(async () => {
    await clearDatabase();
    queue = new OfflineQueue();
  });

  it('enregistre, lit puis supprime un scan', async () => {
    const entry = scan();

    await queue.put(entry);
    expect(await queue.get(entry.scanId)).toEqual(entry);

    await queue.delete(entry.scanId);
    expect(await queue.get(entry.scanId)).toBeUndefined();
  });

  it('filtre les scans en attente par scanner', async () => {
    await queue.put(scan({ scanId: '33333333-3333-4333-8333-333333333333' }));
    await queue.put(
      scan({
        scanId: '44444444-4444-4444-8444-444444444444',
        scanner: 'autre@eventflow.test',
      }),
    );

    expect(await queue.countPending('scanner@eventflow.test')).toBe(1);
    expect(await queue.countPending('autre@eventflow.test')).toBe(1);
  });

  it('trie les scans par date de création', async () => {
    await queue.put(
      scan({
        scanId: '55555555-5555-4555-8555-555555555555',
        createdAt: '2026-12-11T20:16:00.000Z',
      }),
    );
    await queue.put(
      scan({
        scanId: '66666666-6666-4666-8666-666666666666',
        createdAt: '2026-12-11T20:15:00.000Z',
      }),
    );

    const pending = await queue.getPending('scanner@eventflow.test');
    expect(pending.map((entry) => entry.scanId)).toEqual([
      '66666666-6666-4666-8666-666666666666',
      '55555555-5555-4555-8555-555555555555',
    ]);
  });

  it('retrouve un scan par billet et scanner', async () => {
    const entry = scan();
    await queue.put(entry);

    expect(await queue.findByTicket(entry.scanner, entry.ticketUuid)).toEqual(entry);
    expect(
      await queue.findByTicket(entry.scanner, '99999999-9999-4999-8999-999999999999'),
    ).toBeUndefined();
  });

  it('échoue proprement quand IndexedDB est indisponible', async () => {
    vi.stubGlobal('indexedDB', undefined);

    try {
      await expect(queue.put(scan())).rejects.toThrow(/stockage local/i);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
