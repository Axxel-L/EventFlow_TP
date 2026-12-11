import { Injectable } from '@angular/core';

export interface QueuedScan {
  scanId: string;
  ticketUuid: string;
  scannedAt: string;
  scanner: string;
  status: 'pending';
  createdAt: string;
}

const DB_NAME = 'eventflow-checkin';
const DB_VERSION = 1;
const STORE = 'queue';
const SCANNER_INDEX = 'scanner';
const STATUS_INDEX = 'status';

@Injectable({ providedIn: 'root' })
export class OfflineQueue {
  private database: Promise<IDBDatabase> | null = null;

  async put(scan: QueuedScan): Promise<void> {
    await this.request('readwrite', (store) => store.put(scan));
  }

  async get(scanId: string): Promise<QueuedScan | undefined> {
    return this.request<QueuedScan | undefined>('readonly', (store) => store.get(scanId));
  }

  async delete(scanId: string): Promise<void> {
    await this.request('readwrite', (store) => store.delete(scanId));
  }

  async findByTicket(scanner: string, ticketUuid: string): Promise<QueuedScan | undefined> {
    const scans = await this.byScanner(scanner);
    return scans.find((scan) => scan.ticketUuid === ticketUuid);
  }

  async getPending(scanner: string): Promise<QueuedScan[]> {
    const scans = await this.byScanner(scanner);
    return scans
      .filter((scan) => scan.status === 'pending')
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  }

  async countPending(scanner: string): Promise<number> {
    return (await this.getPending(scanner)).length;
  }

  private async byScanner(scanner: string): Promise<QueuedScan[]> {
    return (
      (await this.request<QueuedScan[]>('readonly', (store) =>
        store.index(SCANNER_INDEX).getAll(scanner),
      )) ?? []
    );
  }

  private request<T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest,
  ): Promise<T> {
    return this.open().then(
      (database) =>
        new Promise<T>((resolve, reject) => {
          const transaction = database.transaction(STORE, mode);
          const request = operation(transaction.objectStore(STORE));
          let result: T;

          request.onsuccess = () => {
            result = request.result as T;
          };
          transaction.oncomplete = () => resolve(result);
          transaction.onerror = () =>
            reject(transaction.error ?? new Error('Écriture locale impossible.'));
          transaction.onabort = () =>
            reject(transaction.error ?? new Error('Écriture locale annulée.'));
        }),
    );
  }

  private open(): Promise<IDBDatabase> {
    this.database ??= new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('Le stockage local est indisponible sur cet appareil.'));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const database = request.result;
        const store = database.objectStoreNames.contains(STORE)
          ? request.transaction!.objectStore(STORE)
          : database.createObjectStore(STORE, { keyPath: 'scanId' });

        if (!store.indexNames.contains(SCANNER_INDEX)) {
          store.createIndex(SCANNER_INDEX, 'scanner');
        }
        if (!store.indexNames.contains(STATUS_INDEX)) {
          store.createIndex(STATUS_INDEX, 'status');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error('Le stockage local est indisponible sur cet appareil.'));
      request.onblocked = () =>
        reject(new Error('Le stockage local est bloqué par un autre onglet.'));
    });

    return this.database.catch((error: unknown) => {
      this.database = null;
      throw error;
    });
  }
}
