import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon, IconName } from '../shared/icon';
import { Reveal } from '../shared/reveal';

@Component({
  selector: 'app-help',
  imports: [RouterLink, Icon, Reveal],
  template: `
    <section class="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6">
      <section class="hero-band mb-10">
        <div class="relative z-10 max-w-3xl">
          <p class="eyebrow eyebrow-light">Centre d'aide</p>
          <h1
            class="mt-2 text-5xl font-semibold leading-[1.02] tracking-[-0.045em] text-white md:text-6xl"
          >
            Tout comprendre,<br />
            <span class="text-brand">en un clin d'œil.</span>
          </h1>
          <p class="mt-4 max-w-xl text-[15px] leading-relaxed text-white/70">
            Réserver, payer, annuler ou retrouver votre billet : les réponses essentielles sont ici.
            Pas de compte à créer pour consulter cette page.
          </p>

          <div class="mt-6 flex flex-wrap gap-3">
            <a
              routerLink="/events"
              class="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-ink shadow-[0_14px_30px_-16px_rgb(0_0_0/0.7)] transition hover:bg-brand-soft motion-safe:active:scale-[0.98]"
            >
              Voir les concerts
              <app-icon name="arrow-right" class="size-4" />
            </a>
            <a
              href="#guide"
              class="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
            >
              Guide rapide
            </a>
          </div>
        </div>
      </section>

      <section id="guide" class="mb-12 scroll-mt-28">
        <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p class="eyebrow">Guide rapide</p>
            <h2 class="text-3xl font-semibold tracking-[-0.03em]">Les 4 gestes essentiels</h2>
          </div>
          <p class="max-w-sm text-sm leading-relaxed text-muted sm:text-right">
            Tout se passe depuis la fiche d'un concert. Ouvrez une carte pour commencer.
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          @for (step of steps; track step.title; let index = $index) {
            <article
              [appReveal]="index * 60"
              class="glass-chrome flex flex-col rounded-[24px] border border-white/80 p-5 shadow-glass"
            >
              <span class="grid size-11 place-items-center rounded-2xl bg-brand-soft text-brand">
                <app-icon [name]="step.icon" class="size-5" />
              </span>
              <p class="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                {{ step.kicker }}
              </p>
              <h3 class="mt-1 text-lg font-semibold tracking-[-0.01em]">{{ step.title }}</h3>
              <p class="mt-2 text-sm leading-relaxed text-muted">{{ step.text }}</p>
            </article>
          }
        </div>
      </section>

      <section class="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p class="eyebrow">FAQ</p>
          <h2 class="text-3xl font-semibold tracking-[-0.03em]">Les questions fréquentes</h2>

          <div class="mt-5 flex flex-col gap-3">
            @for (item of faqs; track item.question; let index = $index) {
              <details
                [appReveal]="index * 40"
                class="faq group rounded-2xl border border-white/80 bg-white/65 p-5 shadow-glass backdrop-blur transition open:border-brand/25 open:bg-white/85"
              >
                <summary
                  class="flex cursor-pointer list-none items-center justify-between gap-4 text-left font-semibold"
                >
                  {{ item.question }}
                  <span
                    class="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-brand transition-transform duration-200 group-open:rotate-45"
                  >
                    <app-icon name="plus" class="size-4" />
                  </span>
                </summary>
                <p class="mt-3 text-sm leading-relaxed text-muted">{{ item.answer }}</p>
              </details>
            }
          </div>
        </div>

        <aside class="flex flex-col gap-4">
          <div class="glass-chrome rounded-[26px] border border-white/80 p-6 shadow-glass">
            <span class="grid size-12 place-items-center rounded-2xl bg-ink text-brand">
              <app-icon name="envelope" class="size-6" />
            </span>
            <h2 class="mt-4 text-2xl font-semibold tracking-[-0.025em]">Toujours bloqué ?</h2>
            <p class="mt-2 text-sm leading-relaxed text-muted">
              Écrivez à l'organisation qui publie le concert. Précisez le nom du concert et
              l'adresse email utilisée pour l'inscription.
            </p>
            <a href="mailto:contact@eventflow.test" class="btn btn-coral mt-5 w-full">
              Écrire à l'organisation
              <app-icon name="arrow-right" class="size-4" />
            </a>
            <p class="mt-3 text-center text-xs text-muted">
              Adresse de démonstration · réponse sous 48 h
            </p>
          </div>

          <div
            id="demo"
            class="scroll-mt-28 rounded-[26px] border border-white/80 bg-white/60 p-6 shadow-glass backdrop-blur"
          >
            <p class="eyebrow">Comptes de démo</p>
            <p class="text-sm leading-relaxed text-ink-soft">
              <b>user&#64;eventflow.test</b><br />
              <b>admin&#64;eventflow.test</b>
            </p>
            <p class="mt-2 text-xs text-muted">Mot de passe : « password »</p>
          </div>

          <a routerLink="/events" class="link self-start text-sm">
            Retour aux concerts
            <app-icon name="arrow-right" class="size-4" />
          </a>
        </aside>
      </section>
    </section>
  `,
})
export class Help {
  protected readonly steps: readonly {
    icon: IconName;
    kicker: string;
    title: string;
    text: string;
  }[] = [
    {
      icon: 'map-pin',
      kicker: '01 · Choisir',
      title: 'Trouvez votre concert',
      text: 'Filtrez par ville, réservation ou places disponibles, puis ouvrez la fiche du concert.',
    },
    {
      icon: 'ticket',
      kicker: '02 · Réserver',
      title: 'Prenez votre place',
      text: 'Un clic sur « Réserver ma place » suffit. Stripe prend le relais pour les concerts payants.',
    },
    {
      icon: 'check-circle',
      kicker: '03 · Gérer',
      title: 'Suivez votre inscription',
      text: 'La fiche du concert affiche votre statut et permet d’annuler votre place en un geste.',
    },
    {
      icon: 'envelope',
      kicker: '04 · Billet',
      title: 'Récupérez votre billet',
      text: 'Téléchargez le PDF depuis la fiche dès que votre inscription est confirmée.',
    },
  ];

  protected readonly faqs = [
    {
      question: 'Comment réserver une place ?',
      answer:
        'Choisissez un concert, ouvrez sa fiche puis cliquez sur « Réserver ma place ». Votre inscription est immédiate pour un concert gratuit, ou après le paiement Stripe pour un concert payant.',
    },
    {
      question: 'Que se passe-t-il après le paiement Stripe ?',
      answer:
        'Vous revenez sur EventFlow avec une confirmation. La place est validée dès que Stripe confirme le paiement, puis votre billet PDF devient disponible.',
    },
    {
      question: 'Puis-je annuler mon inscription ?',
      answer:
        'Oui. Rouvrez la fiche du concert, puis cliquez sur « Annuler mon inscription ». La place est remise en vente immédiatement.',
    },
    {
      question: 'Où retrouver mon billet ?',
      answer:
        'Depuis la fiche du concert, une fois inscrit, cliquez sur « Télécharger mon billet ». Le fichier PDF contient toutes les informations utiles.',
    },
    {
      question: 'Comment me connecter à la démo ?',
      answer:
        'Utilisez user@eventflow.test ou admin@eventflow.test avec le mot de passe « password ». Le compte user permet de réserver, le compte admin donne accès aux droits d’administration.',
    },
  ];
}
