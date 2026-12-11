# Architecture

## Stack

- API : Symfony 7.4 LTS + API Platform 5, PHP 8.4, FrankenPHP.
- Front : Angular 22, composants standalone, signals, templates inline.
- Données : PostgreSQL 16 (`main`) ou SQLite (branche `sqlite`).
- Asynchrone : RabbitMQ 4 + Messenger, worker séparé.
- Mail de dev : Mailpit.
- Moteur local : Docker Compose (Docker Desktop, Docker Engine, ou Kiri sur macOS/Linux/Windows beta). Voir `docs/docker.md` et `docs/kiri.md`.

## Trajet d'une requête

1. Le navigateur charge le front Angular sur `http://localhost:4200`.
2. Le serveur Angular relaie `/api/*` vers `http://api:8000` (`front/proxy.conf.js`), donc pas de CORS en dev.
3. Le firewall `api` de `api/config/packages/security.yaml` valide le JWT `Authorization: Bearer …`.
4. API Platform sérialise la ressource et applique la `security` déclarée sur l'opération.
5. Doctrine lit/écrit dans PostgreSQL.

`POST /api/login` est public : `json_login` vérifie email/mot de passe et renvoie `{ "token": "..." }`. Le front stocke le JWT et l'intercepteur l'ajoute aux appels `/api`.

## Trajet du contrôle des billets

1. Le bénévole ouvre `/controle` (route lazy, guard `scannerGuard` qui gère aussi l'authentification).
2. La page demande la caméra après un geste utilisateur (`getUserMedia`, `facingMode: environment`).
3. La lecture utilise `BarcodeDetector` si disponible, sinon `@zxing/browser` chargé dynamiquement.
4. L'UUID est extrait du QR (UUID brut ou dernier segment d'une URL) ; tout autre contenu est ignoré sans appel API.
5. Le scan est d'abord écrit dans IndexedDB (`eventflow-checkin`, store `queue`, clé `scanId`), puis envoyé à `POST /api/tickets/{uuid}/check-in` si le téléphone est en ligne.
6. `TicketCheckInController` vérifie `ROLE_SCANNER`/`ROLE_ADMIN`, valide le corps (`scanId`, `scannedAt`) et délègue à `TicketCheckInService`.
7. Le service exécute un `UPDATE ticket ... WHERE checked_in_at IS NULL` atomique via DBAL (aucun `SELECT ... FOR UPDATE`). La base garantit l'unicité du premier scan, y compris avec plusieurs scanners.
8. Une lecture jointe (`TicketRepository::findOneByUuidWithEvent`) renvoie l'événement sans N+1 ; la réponse JSON ne contient jamais l'inscription ni l'email du scanner.
9. Hors ligne, le scan reste `pending`. Le bouton « Synchroniser » rejoue les entrées dans l'ordre avec leur `scanId` d'origine : `200` valide, `409` conflit, `404` inconnu, `422` invalide, `401` arrêt et conservation de la file, `5xx`/réseau arrêt et conservation.

La synchronisation est volontairement manuelle : l'écouteur `online` ne fait que rafraîchir l'interface et le compteur. Deux téléphones hors ligne peuvent scanner le même billet ; le premier qui synchronise gagne, l'autre reçoit `409`.

## Rôles et statistiques organisation

- `ROLE_USER` est un rôle participant explicite, stocké en base. `User::getRoles()` ne l'ajoute plus implicitement.
- Participant : `ROLE_USER` (concerts, inscription, annulation, téléchargement du billet).
- Scanner : `ROLE_SCANNER` seul (statistiques + contrôle), jamais `ROLE_USER`.
- Admin : `ROLE_ADMIN` + `ROLE_USER` (gestion, statistiques, contrôle et parcours participant).
- La migration de données `Version20261211113000` normalise les anciens comptes (`[]` → `ROLE_USER`, `ROLE_ADMIN` → `ROLE_ADMIN` + `ROLE_USER`) et retire `ROLE_USER` d'un éventuel scanner. Le seed corrige les comptes de démo à chaque démarrage, sans réinitialiser leur mot de passe.
- Un JWT émis avant la migration conserve ses anciens rôles jusqu'à expiration : il faut se reconnecter avec le compte scanner.

`GET /api/organizer/stats` est une route read-only protégée par `IsGranted` (`ROLE_SCANNER` ou `ROLE_ADMIN`). `OrganizerStatsService` fait trois requêtes agrégées (événements, inscriptions par statut, billets/contrôles), fusionne en PHP par `eventId`, trie les événements à venir par date croissante puis les passés par date décroissante, et renvoie uniquement des compteurs et des taux. Aucune PII, aucun UUID de billet, aucun cache API.

Côté front, `/statistiques` est lazy, protégée par `scannerGuard`, et n'appelle l'API que sur le réseau. `participantGuard` protège `/events` ; un scanner pur y est redirigé vers `/controle`, un anonyme vers `/login`.

## PWA et hors-ligne

- `front/public/manifest.webmanifest` : nom, icônes 192/512 et maskable, `start_url: /events`, raccourcis `/controle` et `/statistiques`.
- `front/ngsw-config.json` : app shell, JS/CSS (y compris le chunk lazy `/controle`) et assets en `prefetch` ; aucun `dataGroup`, donc aucune réponse `/api` mise en cache.
- `front/src/app/app.config.ts` : `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), ... })` : le service worker n'existe qu'en production.
- `front/serve-pwa.mjs` (`npm run start:pwa`) : sert `dist/front/browser`, relaie `/api` vers l'API et applique le fallback SPA.
- `front/src/app/checkin/offline-queue.ts` : wrapper IndexedDB natif, file par scanner (`scanner = auth.email()`), jamais vidée par une simple déconnexion.
- `front/src/app/checkin/checkin.service.ts` : `submit` (écriture avant réseau, pas de doublon par billet sur l'appareil) et `syncPending` (séquentiel, anti-concurrence via signal `syncing`).

## Trajet asynchrone

1. Une requête HTTP dépose un message Messenger dans le transport `async`.
2. En dev, `async` est RabbitMQ (`amqp://guest:guest@rabbitmq:5672/%2f/messages`).
3. Le service `worker` exécute `messenger:consume async`.
4. Le handler envoie le mail à Mailpit, ou génère le PDF (ticket 3).
5. Après épuisement des retries, le message va dans le transport `failed` (Doctrine).

Conséquences à connaître :

- Si le worker est arrêté, les messages restent dans RabbitMQ et sont consommés au redémarrage.
- Si un handler change, il faut `docker compose restart worker`.
- Un message doit être idempotent : un retry ou un doublon ne doit pas créer deux billets.

## Carte du code

| Chemin | Rôle |
|---|---|
| `api/src/Entity/Event.php` | Entité métier, capacité, places restantes, opérations API Platform et `security`. |
| `api/src/Entity/Registration.php` | Inscription utilisateur/événement, unicité `(user, event)`, statut prévu pour le paiement. |
| `api/src/Entity/User.php` | Utilisateur JWT, non exposé par API Platform. |
| `api/src/Entity/Ticket.php` | Billet, UUID du QR, `checkedInAt`, scanner, `checkInScanId`. |
| `api/src/Controller/TicketCheckInController.php` | Route de contrôle, sécurité scanner/admin, mapping 200/409/404. |
| `api/src/Controller/OrganizerStatsController.php` | `GET /api/organizer/stats`, sécurité scanner/admin. |
| `api/src/Service/OrganizerStatsService.php` | Agrégats portables PostgreSQL/SQLite, sans N+1 ni PII. |
| `api/src/Ticket/TicketCheckInService.php` | Mise à jour atomique, idempotence, garde inscription confirmée. |
| `api/src/Service/RegistrationService.php` | Règles d'inscription/annulation, transaction, verrou pessimiste et jauge. |
| `api/src/State/` | Processors API Platform pour l'inscription et l'annulation. |
| `api/src/Doctrine/CurrentUserRegistrationExtension.php` | Filtre `/api/me/registrations` sur l'utilisateur courant. |
| `api/src/Command/SeedCommand.php` | Données de démo idempotentes (`app:seed`). |
| `api/src/Command/MailTestCommand.php` | Test de la chaîne mail asynchrone (`app:mail:test`). |
| `api/src/Controller/HealthController.php` | `/health`, à enrichir pour la robustesse. |
| `api/config/packages/security.yaml` | Firewalls, routes publiques, JWT. |
| `api/config/packages/messenger.yaml` | Transports, retries, file `failed`, routage. |
| `api/config/packages/api_platform.yaml` | Swagger, formats, comportement par défaut. |
| `api/migrations/` | Migrations Doctrine (à commiter). |
| `api/tests/Api/ApiTestCase.php` | Base SQLite jetable + helpers d'authentification. |
| `api/tests/Api/EventTest.php` | Exemple de test d'API à imiter. |
| `front/src/app/core/` | `AuthService`, intercepteur JWT, guards `authGuard`/`participantGuard`/`scannerGuard`. |
| `front/src/app/checkin/` | Page `/controle`, file IndexedDB, service de scan/synchronisation. |
| `front/src/app/stats/` | Page `/statistiques`, service d'agrégats et états hors-ligne/erreur. |
| `front/src/app/events/` | Liste des événements et `EventService`. |
| `front/src/app/login/` | Page de connexion. |
| `front/ngsw-config.json` | Cache PWA (app shell et chunks, jamais `/api`). |
| `front/serve-pwa.mjs` | Serveur du build PWA avec proxy `/api`. |
| `scripts/checkin-concurrency.sh` | Preuve de concurrence du contrôle. |
| `compose.yaml` | Tous les services et les variables d'environnement. |
| `.github/workflows/ci.yml` | Jobs `api`, `front`, `smoke`. |

## Domaine actuel

- `Event` : `title`, `description`, `startsAt`, `location`, `capacity`, `remainingPlaces` (compteur maintenu dans la même transaction que l'inscription).
- `Registration` : `user`, `event`, `status` (`confirmed`, `pending_payment` prévu pour le ticket 2), `createdAt` ; unicité `(user, event)` en base.
- `Ticket` : `uuid` (contenu du QR), `registration` (OneToOne, cascade), `createdAt`, `checkedInAt` (heure du premier scan, source de vérité), `checkInRecordedAt` (heure serveur), `checkedInBy` (`ON DELETE SET NULL`) et `checkInScanId` (idempotence). Pas d'entité `CheckIn` séparée.
- `User` : `email`, `roles` explicites, `password`, non exposé dans l'API ; `ROLE_SCANNER` est global, `ROLE_USER` est participant, `ROLE_ADMIN` peut aussi contrôler et conserver le parcours participant.

## Où intervenir

- Règle métier d'inscription/jauge : State Processor ou service dédié + contrainte DB, pas le contrôleur.
- Accès API : attribut `security` de l'opération API Platform + `access_control` si la route est publique.
- Schema : entité Doctrine puis `make migration && make migrate`, migration commitée.
- Asynchrone : message + handler + routage dans `messenger.yaml`, worker redémarré.
- Front : composant standalone + service `HttpClient`, erreurs API affichées lisiblement.
