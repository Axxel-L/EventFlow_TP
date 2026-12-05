# Workflow

## Principe

- Traiter **un seul ticket** à la fois, dans l'ordre de `docs/tickets/README.md`.
- Ne pas anticiper les tickets suivants : le ticket 2 suppose le statut d'inscription du ticket 1, le ticket 3 suppose le paiement du ticket 2.
- Lire la fiche du ticket en entier avant de coder, puis vérifier chaque critère d'acceptation.

## Branches et PR

- `main` : état stable/démo.
- `dev` : branche d'intégration.
- Une branche par ticket ou par tâche : `ticket-1-inscription`, `ticket-2-stripe`, `chore/agent-context`…
- Ouvrir une PR vers `dev`, puis `dev` → `main` quand la démo est validée.
- Ne jamais merger sans CI verte (`api`, `front`, `smoke`).

## Définition de « terminé »

Un ticket est terminé quand :

1. Tous ses critères d'acceptation sont vérifiés.
2. **Au moins un test automatisé** couvre la règle métier principale (voir `api/tests/Api/EventTest.php`).
3. La CI est verte, y compris le job `smoke`.
4. Ça marche depuis un clone propre : `docker compose down -v && docker compose up` suffit, sans commande manuelle oubliée, et les migrations sont commitées.
5. Aucun secret dans le dépôt : `api/.env.local` et le `.env` racine sont ignorés.
6. Le comportement en cas de panne du service tiers est prévu et démontrable (voir chaque fiche).

## Boucle de travail

1. `git switch dev && git pull` puis créer la branche de travail.
2. Lire la fiche + `docs/agents/architecture.md`.
3. Chercher le code existant avec `rg` ou `ast-grep` avant de lire des fichiers entiers.
4. Coder la règle métier + la migration si besoin.
5. Écrire ou adapter le test qui prouve la règle.
6. `make ci` en local. Pour le rendu final, tester aussi depuis un clone propre.
7. Commit, push, PR vers `dev`, attendre la CI.

## Commandes de vérification

- `make up` : démarre la stack et attend que les services soient prêts.
- `make test` : PHPUnit + Vitest.
- `make lint` : style PHP, config Symfony, mapping Doctrine, ESLint/Prettier.
- `make ci` : lint + tests (hors `smoke`).
- `make logs s=worker` : suivre le worker.
- `make mail-test` : vérifier RabbitMQ → worker → Mailpit.
- `make failed` / `make failed-retry` : file d'échec Messenger.
- `make reset` : repart de zéro (base comprise).

## Docker / Kiri

Le moteur est `docker compose` ; Kiri est une variante cross-platform (macOS, Linux, Windows beta). Vérifier :

```bash
docker context show     # default (Linux), desktop-linux (Docker Desktop), kiri (Kiri)
docker compose version
```

Avec Kiri : démarrer le moteur (application sur macOS/Windows, `sudo systemctl start kiri` sur Linux), puis `docker context use kiri` si le contexte existe ; sinon ne pas changer de contexte. Détails : `docs/docker.md` et `docs/kiri.md`.

## Règles de commit

- Un commit doit raconter une étape cohérente (entité + migration, ou test + correction).
- Format : `<type>: <titre en français>` puis une courte explication du pourquoi et de ce qui reste à faire.
- Types : `core:`, `feat:`, `fix:`, `docs:`, `test:`, `chore:` (voir `AGENTS.md`).
- Ne pas commiter `vendor/`, `node_modules/`, `var/`, les clés JWT, les `.env` locaux ni `.context/`.
- Ne pas modifier `compose.yaml` sans raison : la stack doit rester reproductible.
