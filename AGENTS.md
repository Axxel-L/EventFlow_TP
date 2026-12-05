# EventFlow

Billetterie associative (TP) : API Symfony 7.4 + API Platform 5, front Angular 22, PostgreSQL 16, RabbitMQ, Mailpit. Les tickets sont dans `docs/tickets/` et se traitent **un par un**.

## Lire d'abord

- `README.md` : démarrage, commandes, dépannage (lire seulement la section utile).
- `docs/agents/architecture.md` : trajet d'une requête, flux asynchrone, carte du code.
- `docs/agents/workflow.md` : branches, PR, CI, définition de « terminé ».
- `docs/agents/testing.md` : PHPUnit, Vitest, tests d'API et pièges.
- `docs/agents/conventions.md` : conventions PHP/Symfony, Angular, sécurité, asynchrone.
- `docs/agents/context-tools.md` : repomix, ast-grep, `tools/context_map.py`.
- `docs/kiri.md` : lancer la stack avec Kiri (macOS, Linux, Windows beta).
- `docs/docker.md` : Docker Desktop/Engine sur macOS, Linux et Windows, commandes sans `make`.

## Commandes utiles

- `make up` / `make down` / `make reset` — stack complète.
- `bun run up` / `bun run down` / `bun run reset` (ou `npm run ...`) — mêmes commandes via le `package.json` racine.
- `make test` / `make test-api` / `make test-front` — tests.
- `make lint` / `make ci` — qualité et vérifications locales.
- `make sf c="debug:router"` / `make entity n=Registration` / `make migration && make migrate`.
- `make logs s=worker` / `make mail-test` / `make failed`.
- `make doctor` — diagnostic OS, Docker, contexte, `make`, `awk`, `jq`.
- Kiri installé : démarrer Kiri (application macOS/Windows, `sudo systemctl start kiri` sur Linux), puis `docker context use kiri` si le contexte existe. Sinon, garder le contexte existant (`default` sur Linux, `desktop-linux` avec Docker Desktop) ; les commandes `docker compose` ne changent pas.

## Commits

Un commit raconte une étape cohérente. Format :

```text
<type>: <titre en français>

<explication courte : pourquoi ce changement, ce qu'il apporte, ce qui reste à faire>
```

Types autorisés :

- `core:` socle technique, configuration, entité/domaine partagé, outillage.
- `feat:` nouvelle fonctionnalité visible (API ou front).
- `fix:` correction de bug ou de règle métier.
- `docs:` documentation, `AGENTS.md`, tickets.
- `test:` ajout ou correction de tests seuls.
- `chore:` maintenance (dépendances, scripts, CI) sans impact fonctionnel.

Exemple :

```text
feat: inscription avec gestion de la jauge

Ajoute Registration, le compteur de places restantes, l'inscription/annulation
et les tests PHPUnit associés.
```

Un commit par étape, message en français, jamais de secret ni de fichier généré (`vendor/`, `node_modules/`, `var/`).

## Règles non négociables

- Une branche par ticket, PR vers `dev`, puis `dev` → `main` ; jamais de merge sans CI verte.
- Chaque ticket : au moins un test automatisé de la règle métier principale, CI `api` + `front` + `smoke` verte, démo depuis un clone propre.
- Ne jamais commiter de secret : `api/.env.local`, `.env` racine, clés JWT, clés Stripe.
- Toute modification de schéma Doctrine doit être accompagnée d'une migration commitée.
- Les règles métier vont dans les State Processors/services/entités, pas dans les contrôleurs ; les erreurs métier sont des 4xx explicites.
- PDF, mails et autres traitements longs passent par Messenger/RabbitMQ, jamais dans la requête HTTP.
- Le code doit être optimisé, fluide, compact et surtout sécurisé.
- Pas de commentaires dans les fichiers, sauf la documentation humaine/IA : docblocks `@param`, `@return`, `@throws`, etc.
- Ne pas lire `api/config/reference.php` (généré, ~28k tokens), `vendor/`, `node_modules/`, les fichiers `.lock` ni les `.env`.
- Chercher avec `rg`, `ast-grep` ou `python3 tools/context_map.py` avant de lire un fichier entier.
