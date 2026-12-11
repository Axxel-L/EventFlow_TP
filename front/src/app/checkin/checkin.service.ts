import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { OfflineQueue, QueuedScan } from './offline-queue';

export type CheckInStatus =
  'valid' | 'already_used' | 'unknown' | 'pending' | 'retryable' | 'invalid' | 'auth';

export interface CheckInEvent {
  id: number | null;
  title: string | null;
  startsAt: string | null;
}

export interface CheckInDisplayResult {
  status: CheckInStatus;
  ticketUuid: string;
  event?: CheckInEvent;
  checkedInAt?: string | null;
  recordedAt?: string | null;
  firstCheckedInAt?: string | null;
  idempotent?: boolean;
  message?: string;
}

export interface SyncReport {
  synced: number;
  conflict: number;
  unknown: number;
  invalid: number;
  auth: number;
  retryable: number;
  firstConflictAt: string | null;
  message?: string;
}

interface CheckInApiResponse {
  status: 'valid' | 'already_used';
  ticket: string;
  event: CheckInEvent;
  checkedInAt?: string;
  recordedAt?: string;
  firstCheckedInAt?: string;
  idempotent?: boolean;
}

interface Attempt {
  result: CheckInDisplayResult;
  remove: boolean;
}

@Injectable({ providedIn: 'root' })
export class CheckInService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly queue = inject(OfflineQueue);
  private readonly pending = signal(0);
  private readonly syncing = signal(false);

  readonly pendingCount = this.pending.asReadonly();
  readonly isSyncing = this.syncing.asReadonly();

  async refreshPendingCount(): Promise<void> {
    const scanner = this.auth.email();

    if (null === scanner) {
      this.pending.set(0);
      return;
    }

    try {
      this.pending.set(await this.queue.countPending(scanner));
    } catch {
      this.pending.set(0);
    }
  }

  async submit(ticketUuid: string): Promise<CheckInDisplayResult> {
    const scanner = this.auth.email();

    if (null === scanner || !this.auth.isScanner()) {
      return { status: 'auth', ticketUuid };
    }

    const queued = await this.findQueued(scanner, ticketUuid);

    if (null === queued) {
      return { status: 'retryable', ticketUuid, message: 'Le stockage local est indisponible.' };
    }

    if (queued.scan) {
      return {
        status: 'pending',
        ticketUuid,
        message: 'Déjà scanné sur cet appareil, en attente de synchronisation.',
      };
    }

    const scannedAt = new Date().toISOString();
    const entry: QueuedScan = {
      scanId: randomUuid(),
      ticketUuid,
      scannedAt,
      scanner,
      status: 'pending',
      createdAt: scannedAt,
    };

    try {
      await this.queue.put(entry);
    } catch {
      return {
        status: 'retryable',
        ticketUuid,
        message: 'Impossible d’enregistrer le scan sur cet appareil. Réessayez.',
      };
    }

    await this.refreshPendingCount();

    if (!navigator.onLine) {
      return {
        status: 'pending',
        ticketUuid,
        message: 'Hors ligne : le scan sera vérifié lors de la synchronisation.',
      };
    }

    const attempt = await this.attempt(entry);
    await this.cleanup(entry.scanId, attempt.remove);

    return attempt.result;
  }

  async syncPending(): Promise<SyncReport> {
    const report: SyncReport = {
      synced: 0,
      conflict: 0,
      unknown: 0,
      invalid: 0,
      auth: 0,
      retryable: 0,
      firstConflictAt: null,
    };
    const scanner = this.auth.email();

    if (null === scanner || !this.auth.isScanner()) {
      report.auth = 1;
      report.message = 'Session expirée : reconnectez-vous pour synchroniser.';
      return report;
    }

    if (this.syncing()) {
      return report;
    }

    this.syncing.set(true);

    try {
      const entries = await this.queue.getPending(scanner);

      for (const entry of entries) {
        const attempt = await this.attempt(entry);
        await this.cleanup(entry.scanId, attempt.remove);

        switch (attempt.result.status) {
          case 'valid':
            ++report.synced;
            break;
          case 'already_used':
            ++report.conflict;
            report.firstConflictAt ??= attempt.result.firstCheckedInAt ?? null;
            break;
          case 'unknown':
            ++report.unknown;
            break;
          case 'invalid':
            ++report.invalid;
            break;
          case 'auth':
            ++report.auth;
            return report;
          default:
            ++report.retryable;
            report.message = 'Synchronisation interrompue : réseau indisponible.';
            return report;
        }
      }
    } catch {
      ++report.retryable;
      report.message = 'Synchronisation impossible : stockage local indisponible.';
      return report;
    } finally {
      this.syncing.set(false);
      await this.refreshPendingCount();
    }

    return report;
  }

  private async findQueued(
    scanner: string,
    ticketUuid: string,
  ): Promise<{ scan?: QueuedScan } | null> {
    try {
      return { scan: await this.queue.findByTicket(scanner, ticketUuid) };
    } catch {
      return null;
    }
  }

  private async attempt(entry: QueuedScan): Promise<Attempt> {
    try {
      const response = await firstValueFrom(
        this.http.post<CheckInApiResponse>(`/api/tickets/${entry.ticketUuid}/check-in`, {
          scanId: entry.scanId,
          scannedAt: entry.scannedAt,
        }),
      );

      return {
        remove: true,
        result: {
          status: response.status,
          ticketUuid: response.ticket,
          event: response.event,
          checkedInAt: response.checkedInAt ?? null,
          recordedAt: response.recordedAt ?? null,
          idempotent: response.idempotent ?? false,
        },
      };
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      const body = error instanceof HttpErrorResponse ? (error.error as CheckInApiResponse) : null;

      if (409 === status) {
        return {
          remove: true,
          result: {
            status: 'already_used',
            ticketUuid: entry.ticketUuid,
            event: body?.event,
            firstCheckedInAt: body?.firstCheckedInAt ?? null,
          },
        };
      }

      if (404 === status) {
        return { remove: true, result: { status: 'unknown', ticketUuid: entry.ticketUuid } };
      }

      if (401 === status || 403 === status) {
        return { remove: false, result: { status: 'auth', ticketUuid: entry.ticketUuid } };
      }

      if (422 === status) {
        return { remove: true, result: { status: 'invalid', ticketUuid: entry.ticketUuid } };
      }

      return {
        remove: false,
        result: {
          status: 'retryable',
          ticketUuid: entry.ticketUuid,
          message: 'Réseau indisponible : le scan reste en attente.',
        },
      };
    }
  }

  private async cleanup(scanId: string, remove: boolean): Promise<void> {
    if (!remove) {
      await this.refreshPendingCount();
      return;
    }

    try {
      await this.queue.delete(scanId);
    } catch {
      await this.refreshPendingCount();
      return;
    }

    await this.refreshPendingCount();
  }
}

function randomUuid(): string {
  const cryptoApi = globalThis.crypto;

  if (typeof cryptoApi?.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }

  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
