# Tests et CI

## API : PHPUnit

- Commande : `make test-api` (ou `docker compose exec api php bin/phpunit`).
- Les tests d'API héritent de `App\Tests\Api\ApiTestCase`.
- La base de test est SQLite (`api/var/test.db`) et le schéma est recréé avant chaque test.
- Helpers disponibles :
  - `createUser('alice@eventflow.test')` : participant `ROLE_USER` par défaut.
  - `createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER'])` : staff explicite.
  - `createUser('admin@eventflow.test', 'password', ['ROLE_ADMIN', 'ROLE_USER'])`.
  - `createAuthenticatedClient('alice@eventflow.test')` : passe par le vrai `POST /api/login`.
- Exemples à imiter : `api/tests/Api/EventTest.php`, `RegistrationTest.php` et `TicketCheckInTest.php`.
- Matrice d'accès (`AccessControlTest`) : un scanner reçoit 403 sur les routes participant (`/api/events`, `/api/me/registrations`, inscription, annulation, billet) mais 200 sur `/api/organizer/stats` et le check-in ; un participant reçoit 403 sur les stats ; un anonyme reçoit 401/403 ; un admin passe partout.
- Statistiques (`OrganizerStatsTest`) : totaux exacts, compteurs par événement, `checkInRate`, `lastCheckedInAt`, tri à venir puis passé, absence de PII.
- Rôles (`SeedRolesTest`, `Entity/UserTest`) : le seed crée et corrige les rôles sans réinitialiser le mot de passe ; le scanner n'a jamais `ROLE_USER`.
- Les assertions portent sur le comportement HTTP/JSON, pas sur les détails d'implémentation.
- Contrôle des billets (`TicketCheckInTest`) : 200 valide, 409 avec l'heure du premier scan, rejeu `scanId` idempotent, 404 inconnu, 403 `ROLE_USER`, 200 admin/scanner, 422 entrées invalides, 401 anonyme, inscription non confirmée non validée. Un scanner sans `ROLE_USER` continue de scanner.
- Démonstration de concurrence d'inscription : `scripts/concurrency-check.sh` (N inscriptions parallèles sur une jauge 3 → exactement 3 réussites).
- Démonstration de concurrence du contrôle : `scripts/checkin-concurrency.sh` (N scans simultanés du même billet → exactement 1 `200`, N-1 `409`, une seule ligne `checked_in_at`). Le job `smoke` l'exécute.

Exemple de test de règle métier :

```php
$client = $this->createAuthenticatedClient('alice@eventflow.test');
$client->request('POST', '/api/events/1/registrations');
$this->assertResponseStatusCodeSame(409);
$this->assertJsonContains(['detail' => 'Événement complet']);
```

## Asynchrone en test

- Dans l'environnement `test`, `async` et `failed` sont `in-memory://` (voir `api/config/packages/messenger.yaml`).
- Pour vérifier qu'un message est déposé, utiliser le transport de test de Symfony Messenger, pas le worker réel.
- Pour un handler, tester directement son exécution : PDF non vide, mail avec pièce jointe, idempotence.
- Ne jamais dépendre de RabbitMQ, Mailpit ou d'Internet dans un test PHPUnit.

## Front : Vitest

- Commande : `make test-front` (ou `docker compose exec front npm test -- --watch=false`).
- Lint : `make lint` (ESLint + Prettier pour le front, php-cs-fixer + config Symfony côté API).
- Build de production : `docker compose exec front npm run build`.
- Les tests simulent les appels HTTP ; ne pas dépendre de l'API locale.

## CI

`.github/workflows/ci.yml` lance trois jobs :

1. `api` : style PHP, `lint:yaml`, `lint:container`, `doctrine:schema:validate`, PHPUnit.
2. `front` : ESLint/Prettier, Vitest, build Angular.
3. `smoke` : `docker compose up` sur un runner vierge, login, matrice d'accès participant/scanner/admin (événements et `/api/organizer/stats`), front, mail via RabbitMQ, concurrence du check-in.

Le job `smoke` est la démo finale : s'il est vert, le projet démarre depuis un clone propre.

## Pièges

- Les tests PHPUnit utilisent SQLite, pas PostgreSQL : éviter les requêtes spécifiques à Postgres dans les tests.
- `messenger.yaml` bascule les transports en mémoire en `test` : ne pas tester le worker réel.
- Les clés JWT de test sont générées par `lexik:jwt:generate-keypair --skip-if-exists` dans la CI.
- Un handler modifié n'est pas rechargé par le worker : `docker compose restart worker`.
- Une migration non commitée peut passer en local et casser le clone propre/`smoke`.
