import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { Icon } from '../shared/icon';
import { CheckInDisplayResult, CheckInService, SyncReport } from './checkin.service';

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Component({
  selector: 'app-checkin',
  imports: [DatePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto w-full max-w-3xl px-4 pb-24 pt-6 sm:px-6">
      <header class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="eyebrow">Espace bénévole</p>
          <h1 class="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Contrôle des billets
          </h1>
          <p class="mt-2 max-w-xl text-sm leading-relaxed text-muted">
            Scannez le QR code du billet. Hors ligne, le scan est conservé sur cet appareil puis
            envoyé avec le bouton « Synchroniser ».
          </p>
        </div>

        <span
          class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold"
          [class]="
            online()
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          "
          role="status"
        >
          <span
            class="size-2 rounded-full"
            [class]="online() ? 'bg-emerald-500' : 'bg-amber-500'"
            aria-hidden="true"
          ></span>
          {{ online() ? 'En ligne' : 'Hors ligne' }}
        </span>
      </header>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <p
          class="inline-flex items-center gap-2 rounded-2xl border border-white/80 bg-white/70 px-4 py-3 text-sm font-medium text-ink-soft shadow-sm backdrop-blur"
        >
          <app-icon name="ticket" class="size-4 text-brand" />
          {{ pending() }} scan{{ pending() > 1 ? 's' : '' }} en attente
        </p>

        <button
          type="button"
          class="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-ink-soft disabled:cursor-not-allowed disabled:opacity-40"
          [disabled]="!online() || pending() === 0 || syncing()"
          (click)="sync()"
        >
          <app-icon
            name="arrow-path"
            class="size-4"
            [class.animate-spin]="syncing()"
            aria-hidden="true"
          />
          {{ syncing() ? 'Synchronisation…' : 'Synchroniser' }}
        </button>
      </div>

      @if (report(); as summary) {
        <div class="mt-4 rounded-2xl border border-black/10 bg-white/80 p-4 text-sm shadow-sm">
          <p class="font-semibold">Synchronisation terminée</p>
          <p class="mt-1 text-muted">
            {{ summary.synced }} validé{{ summary.synced > 1 ? 's' : '' }},
            {{ summary.conflict }} conflit{{ summary.conflict > 1 ? 's' : '' }},
            {{ summary.unknown }} inconnu{{ summary.unknown > 1 ? 's' : '' }},
            {{ summary.invalid }} invalide{{ summary.invalid > 1 ? 's' : '' }},
            {{ summary.retryable }} erreur{{ summary.retryable > 1 ? 's' : '' }}.
          </p>
          @if (summary.firstConflictAt) {
            <p class="mt-1 text-amber-800">
              Premier conflit : {{ summary.firstConflictAt | date: 'dd/MM/yyyy HH:mm' }}
            </p>
          }
          @if (summary.message) {
            <p class="mt-1 text-rose-700">{{ summary.message }}</p>
          }
        </div>
      }

      <div class="mt-6 overflow-hidden rounded-[28px] border border-white/70 bg-ink shadow-glass">
        <div class="relative aspect-[3/4] w-full sm:aspect-video">
          <video
            #video
            class="h-full w-full object-cover transition-opacity duration-300"
            [class.opacity-0]="!cameraActive()"
            playsinline
            muted
            aria-label="Aperçu de la caméra"
          ></video>

          @if (processing()) {
            <div
              class="absolute inset-0 grid place-items-center bg-ink/80 p-6 text-center text-white"
            >
              <div>
                <app-icon name="arrow-path" class="mx-auto size-8 animate-spin text-brand" />
                <p class="mt-3 text-sm text-white/80">Vérification du billet…</p>
              </div>
            </div>
          } @else if (!cameraActive()) {
            <div
              class="absolute inset-0 grid place-items-center bg-gradient-to-br from-ink to-ink-soft p-6 text-center text-white"
            >
              <div>
                <app-icon name="ticket" class="mx-auto size-9 text-brand" />
                <p class="mt-3 text-sm text-white/70">
                  {{
                    result()
                      ? 'Scan terminé. Utilisez « Scanner suivant » pour continuer.'
                      : 'La caméra est éteinte.'
                  }}
                </p>
                @if (!result()) {
                  <button
                    type="button"
                    class="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white shadow-lg transition hover:bg-brand-deep"
                    (click)="startCamera()"
                  >
                    Activer la caméra
                  </button>
                }
              </div>
            </div>
          }

          @if (cameraActive()) {
            <div
              class="pointer-events-none absolute inset-6 rounded-[24px] border-2 border-white/60"
              aria-hidden="true"
            ></div>
            <button
              type="button"
              class="absolute bottom-4 right-4 inline-flex h-10 items-center gap-2 rounded-full bg-black/55 px-4 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/70"
              (click)="stopCamera()"
            >
              Arrêter
            </button>
          }
        </div>
      </div>

      @if (cameraError()) {
        <p
          role="alert"
          class="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <app-icon name="exclamation-triangle" class="mt-0.5 size-4" />
          {{ cameraError() }}
        </p>
      }

      <div aria-live="polite">
        @if (result(); as result) {
          <section class="mt-5 rounded-[26px] border p-5 shadow-glass" [class]="tone(result)">
            @switch (result.status) {
              @case ('valid') {
                <div class="flex items-start gap-3">
                  <span
                    class="grid size-10 flex-none place-items-center rounded-full bg-emerald-600 text-white"
                  >
                    <app-icon name="check" class="size-5" />
                  </span>
                  <div class="min-w-0">
                    <p class="text-xs font-bold uppercase tracking-[0.12em]">Billet valide</p>
                    @if (result.idempotent) {
                      <p class="mt-1 text-sm">Même scan déjà enregistré : aucun doublon créé.</p>
                    }
                    @if (result.event; as event) {
                      <p class="mt-2 text-lg font-semibold leading-tight">{{ event.title }}</p>
                      @if (event.startsAt) {
                        <p class="mt-1 text-sm">
                          {{ event.startsAt | date: 'dd/MM/yyyy HH:mm' }}
                        </p>
                      }
                    }
                    @if (result.checkedInAt) {
                      <p class="mt-2 text-sm">
                        Validé le {{ result.checkedInAt | date: 'dd/MM/yyyy HH:mm' }}
                      </p>
                    }
                  </div>
                </div>
              }
              @case ('already_used') {
                <div class="flex items-start gap-3">
                  <span
                    class="grid size-10 flex-none place-items-center rounded-full bg-amber-500 text-white"
                  >
                    <app-icon name="clock" class="size-5" />
                  </span>
                  <div class="min-w-0">
                    <p class="text-xs font-bold uppercase tracking-[0.12em]">Billet déjà utilisé</p>
                    @if (result.event; as event) {
                      <p class="mt-2 text-lg font-semibold leading-tight">{{ event.title }}</p>
                    }
                    @if (result.firstCheckedInAt) {
                      <p class="mt-1 text-sm">
                        Premier scan le {{ result.firstCheckedInAt | date: 'dd/MM/yyyy HH:mm' }}
                      </p>
                    }
                  </div>
                </div>
              }
              @case ('unknown') {
                <div class="flex items-start gap-3">
                  <span
                    class="grid size-10 flex-none place-items-center rounded-full bg-rose-600 text-white"
                  >
                    <app-icon name="x-mark" class="size-5" />
                  </span>
                  <div>
                    <p class="text-xs font-bold uppercase tracking-[0.12em]">Billet inconnu</p>
                    <p class="mt-2 text-sm">
                      QR non reconnu, billet annulé ou inscription non confirmée.
                    </p>
                  </div>
                </div>
              }
              @case ('pending') {
                <div class="flex items-start gap-3">
                  <span
                    class="grid size-10 flex-none place-items-center rounded-full bg-sky-500 text-white"
                  >
                    <app-icon name="clock" class="size-5" />
                  </span>
                  <div>
                    <p class="text-xs font-bold uppercase tracking-[0.12em]">
                      En attente de synchronisation
                    </p>
                    <p class="mt-2 text-sm">
                      {{ result.message ?? 'Le scan sera vérifié à la synchronisation.' }}
                    </p>
                  </div>
                </div>
              }
              @case ('invalid') {
                <div class="flex items-start gap-3">
                  <span
                    class="grid size-10 flex-none place-items-center rounded-full bg-rose-600 text-white"
                  >
                    <app-icon name="exclamation-triangle" class="size-5" />
                  </span>
                  <div>
                    <p class="text-xs font-bold uppercase tracking-[0.12em]">Scan refusé</p>
                    <p class="mt-2 text-sm">
                      Le serveur a refusé ce scan. Il ne sera pas réessayé.
                    </p>
                  </div>
                </div>
              }
              @case ('auth') {
                <div class="flex items-start gap-3">
                  <span
                    class="grid size-10 flex-none place-items-center rounded-full bg-ink text-white"
                  >
                    <app-icon name="lock-closed" class="size-5" />
                  </span>
                  <div>
                    <p class="text-xs font-bold uppercase tracking-[0.12em]">Session expirée</p>
                    <p class="mt-2 text-sm">Reconnectez-vous pour reprendre le contrôle.</p>
                  </div>
                </div>
              }
              @default {
                <div class="flex items-start gap-3">
                  <span
                    class="grid size-10 flex-none place-items-center rounded-full bg-ink-soft text-white"
                  >
                    <app-icon name="arrow-path" class="size-5" />
                  </span>
                  <div>
                    <p class="text-xs font-bold uppercase tracking-[0.12em]">
                      Vérification impossible
                    </p>
                    <p class="mt-2 text-sm">
                      {{ result.message ?? 'Le scan reste en attente sur cet appareil.' }}
                    </p>
                  </div>
                </div>
              }
            }

            <div class="mt-4 flex flex-wrap gap-2">
              @if (result.status === 'retryable') {
                <button
                  type="button"
                  class="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white"
                  [disabled]="!online() || syncing()"
                  (click)="retry()"
                >
                  <app-icon name="arrow-path" class="size-4" />
                  Réessayer
                </button>
              }
              <button
                type="button"
                class="inline-flex h-11 items-center gap-2 rounded-full border border-current/20 bg-white/70 px-5 text-sm font-semibold"
                (click)="scanNext()"
              >
                <app-icon name="arrow-right" class="size-4" />
                Scanner suivant
              </button>
            </div>
          </section>
        }
      </div>
    </section>
  `,
})
export class Checkin {
  private readonly checkIn = inject(CheckInService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');

  protected readonly online = signal(navigator.onLine);
  protected readonly pending = this.checkIn.pendingCount;
  protected readonly syncing = this.checkIn.isSyncing;
  protected readonly processing = signal(false);
  protected readonly cameraActive = signal(false);
  protected readonly cameraError = signal<string | null>(null);
  protected readonly result = signal<CheckInDisplayResult | null>(null);
  protected readonly report = signal<SyncReport | null>(null);

  private stream: MediaStream | null = null;
  private loop: number | null = null;
  private barcodeControls: { stop(): void } | null = null;
  private stopped = true;
  private destroyed = false;
  private lastCode = '';
  private lastCodeAt = 0;
  private starting = false;

  constructor() {
    void this.checkIn.refreshPendingCount();

    fromEvent(window, 'online')
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.online.set(true);
        void this.checkIn.refreshPendingCount();
      });

    fromEvent(window, 'offline')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.online.set(false));

    fromEvent(document, 'visibilitychange')
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (document.hidden) {
          this.stopCamera();
        }
      });

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.stopCamera();
    });
  }

  protected async startCamera(): Promise<void> {
    if (this.starting) {
      return;
    }

    this.starting = true;

    try {
      await this.startCameraInternal();
    } finally {
      this.starting = false;
    }
  }

  private async startCameraInternal(): Promise<void> {
    this.cameraError.set(null);
    this.result.set(null);

    if (!window.isSecureContext) {
      this.cameraError.set('La caméra nécessite HTTPS ou localhost.');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      this.cameraError.set('La caméra nécessite HTTPS ou localhost.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });

      if (this.destroyed) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      this.stream = stream;
      const video = this.video()?.nativeElement;

      if (!video) {
        this.stopCamera();
        return;
      }

      video.srcObject = stream;
      await video.play();
      this.cameraActive.set(true);
      await this.startDetection(video);
    } catch {
      this.cameraError.set('Impossible d’accéder à la caméra. Vérifiez les autorisations.');
      this.stopCamera();
    }
  }

  protected stopCamera(): void {
    this.stopDetection();
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;

    const video = this.video()?.nativeElement;
    if (video) {
      video.srcObject = null;
    }

    this.cameraActive.set(false);
  }

  protected async sync(): Promise<void> {
    this.report.set(null);
    this.report.set(await this.checkIn.syncPending());
  }

  protected async retry(): Promise<void> {
    await this.sync();
  }

  protected scanNext(): void {
    this.result.set(null);
    this.report.set(null);
    this.cameraError.set(null);
    void this.startCamera();
  }

  protected tone(result: CheckInDisplayResult): string {
    switch (result.status) {
      case 'valid':
        return 'border-emerald-200 bg-emerald-50/90 text-emerald-950';
      case 'already_used':
        return 'border-amber-200 bg-amber-50/90 text-amber-950';
      case 'unknown':
      case 'invalid':
        return 'border-rose-200 bg-rose-50/90 text-rose-950';
      case 'pending':
        return 'border-sky-200 bg-sky-50/90 text-sky-950';
      default:
        return 'border-black/10 bg-white/80 text-ink';
    }
  }

  private async startDetection(video: HTMLVideoElement): Promise<void> {
    this.stopped = false;
    const Detector = (globalThis as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
      .BarcodeDetector;

    if (Detector) {
      this.detectWithBarcodeDetector(video, new Detector({ formats: ['qr_code'] }));
      return;
    }

    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser');
      const controls = await new BrowserQRCodeReader().decodeFromVideoElement(video, (scan) => {
        if (scan) {
          void this.handleCode(scan.getText());
        }
      });

      if (this.stopped || this.destroyed) {
        controls.stop();
        return;
      }

      this.barcodeControls = controls;
    } catch {
      this.cameraError.set('La lecture du QR code n’est pas disponible sur ce navigateur.');
      this.stopCamera();
    }
  }

  private detectWithBarcodeDetector(video: HTMLVideoElement, detector: BarcodeDetectorLike): void {
    this.stopped = false;

    const tick = async (): Promise<void> => {
      if (this.stopped || this.destroyed) {
        return;
      }

      const codes = await detector.detect(video).catch((): DetectedBarcode[] => []);

      if (codes.length > 0) {
        void this.handleCode(codes[0].rawValue);
      }

      if (!this.stopped) {
        this.loop = window.setTimeout(() => void tick(), 250);
      }
    };

    void tick();
  }

  private async handleCode(rawValue: string): Promise<void> {
    const ticketUuid = extractTicketUuid(rawValue);

    if (null === ticketUuid) {
      return;
    }

    const now = Date.now();
    if (ticketUuid === this.lastCode && now - this.lastCodeAt < 2000) {
      return;
    }

    this.lastCode = ticketUuid;
    this.lastCodeAt = now;
    this.stopCamera();
    this.processing.set(true);

    try {
      const result = await this.checkIn.submit(ticketUuid);
      if (!this.destroyed) {
        this.result.set(result);
      }
    } catch {
      if (!this.destroyed) {
        this.result.set({
          status: 'retryable',
          ticketUuid,
          message: 'Vérification impossible : le scan reste en attente.',
        });
      }
    } finally {
      this.processing.set(false);
    }
  }

  private stopDetection(): void {
    this.stopped = true;

    if (null !== this.loop) {
      window.clearTimeout(this.loop);
      this.loop = null;
    }

    this.barcodeControls?.stop();
    this.barcodeControls = null;
  }
}

export function extractTicketUuid(rawValue: string): string | null {
  const value = rawValue.trim();

  if (UUID_PATTERN.test(value)) {
    return value.toLowerCase();
  }

  try {
    const segments = new URL(value).pathname.split('/').filter(Boolean);
    const last = segments.at(-1) ?? '';
    return UUID_PATTERN.test(last) ? last.toLowerCase() : null;
  } catch {
    return null;
  }
}
