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
| `front/src/app/core/` | `AuthService`, intercepteur JWT, guard. |
| `front/src/app/events/` | Liste des événements et `EventService`. |
| `front/src/app/login/` | Page de connexion. |
| `compose.yaml` | Tous les services et les variables d'environnement. |
| `.github/workflows/ci.yml` | Jobs `api`, `front`, `smoke`. |

## Domaine actuel

- `Event` : `title`, `description`, `startsAt`, `location`, `capacity`, `remainingPlaces` (compteur maintenu dans la même transaction que l'inscription).
- `Registration` : `user`, `event`, `status` (`confirmed`, `pending_payment` prévu pour le ticket 2), `createdAt` ; unicité `(user, event)` en base.
- `User` : `email`, `roles`, `password`, non exposé dans l'API.

## Où intervenir

- Règle métier d'inscription/jauge : State Processor ou service dédié + contrainte DB, pas le contrôleur.
- Accès API : attribut `security` de l'opération API Platform + `access_control` si la route est publique.
- Schema : entité Doctrine puis `make migration && make migrate`, migration commitée.
- Asynchrone : message + handler + routage dans `messenger.yaml`, worker redémarré.
- Front : composant standalone + service `HttpClient`, erreurs API affichées lisiblement.
