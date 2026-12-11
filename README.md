# EventFlow : billetterie associative

Starter du module **Développement intégré** (BUT 3).
Le starter fournit le socle technique : une API, un front, une authentification et l'infrastructure.
Votre travail consiste à **intégrer des briques hétérogènes** (paiement, files de messages, génération de documents, mail...) en suivant les [fiches tickets](docs/tickets/).

![CI](https://shieldcn.dev/github/ci/Axxel-L/EventFlow_TP.svg)
![GitHub stars](https://shieldcn.dev/github/stars/Axxel-L/EventFlow_TP.svg)
![Symfony](https://shieldcn.dev/badge/Symfony-7.4-1f2937.svg)
![Angular](https://shieldcn.dev/badge/Angular-22-dd0031.svg)
![PostgreSQL](https://shieldcn.dev/badge/PostgreSQL-16-4169e1.svg)
![RabbitMQ](https://shieldcn.dev/badge/RabbitMQ-4-ff6600.svg)
![Docker Compose](https://shieldcn.dev/badge/Docker%20Compose-v2-2496ed.svg)
![Kiri](https://shieldcn.dev/badge/Kiri-macOS%20%7C%20Linux%20%7C%20Windows-111827.svg)

| Brique | Techno | URL en local |
|---|---|---|
| Front | Angular 22 | http://localhost:4200 |
| API + doc OpenAPI | Symfony 7.4 LTS + API Platform 5 | http://localhost:8000/api/docs |
| Base de données | PostgreSQL 16 (branche `sqlite` : SQLite) | `localhost:5432` (eventflow / eventflow) |
| File de messages | RabbitMQ 4 | http://localhost:15672 (guest / guest) |
| Boîte mail de dev | Mailpit | http://localhost:8025 |

Comptes de démo : `user@eventflow.test` (participant), `admin@eventflow.test` et `scanner@eventflow.test` (compte organisation : statistiques + contrôle), mot de passe `password`.

## Comptes et permissions

| Compte | Rôles stockés | Accès |
|---|---|---|
| `user@eventflow.test` | `ROLE_USER` | Lister les concerts, s'inscrire, annuler, télécharger son billet |
| `scanner@eventflow.test` | `ROLE_SCANNER` | Statistiques `/statistiques` et contrôle `/controle` uniquement |
| `admin@eventflow.test` | `ROLE_ADMIN`, `ROLE_USER` | Gestion des concerts, statistiques, contrôle et parcours participant |

Le compte scanner est un **compte organisation** : il ne peut ni lister les concerts, ni réserver, ni annuler une inscription, ni télécharger un billet. `ROLE_USER` est désormais un rôle participant explicite ; il n'est plus ajouté automatiquement à tous les comptes.

Après un changement de rôles (mise à jour, migration, seed), **déconnectez-vous puis reconnectez-vous** : un ancien JWT conserve ses rôles jusqu'à son expiration.

### Statistiques organisation

`GET /api/organizer/stats` (JWT `ROLE_SCANNER` ou `ROLE_ADMIN`) renvoie uniquement des agrégats : événements, inscriptions confirmées et en attente, billets émis et contrôlés, taux de contrôle, dernier scan. Aucune donnée personnelle ni UUID de billet. Le front expose la page `/statistiques`, chargée à la demande et protégée par `scannerGuard`.

## Aperçu

<p align="center">
  <img src="docs/screenshots/events.jpg" alt="Liste des concerts" width="49%" />
  <img src="docs/screenshots/login.jpg" alt="Page de connexion" width="49%" />
</p>
<p align="center">
  <img src="docs/screenshots/help.jpg" alt="Centre d'aide" width="49%" />
</p>

---

## Démarrage

Prérequis : **Git** et **Docker Desktop** (macOS/Windows) ou **Docker Engine + Compose v2** (Linux). Rien d'autre : ni PHP, ni Node, ni Postgres sur votre machine.

**Kiri est cross-platform** : il fonctionne sur macOS, Linux et Windows (beta) et remplace Docker Desktop sur les trois OS avec les mêmes commandes `docker compose` ([docs/kiri.md](docs/kiri.md)).

- **macOS** : Docker Desktop, ou [Kiri](docs/kiri.md).
- **Linux** : Docker Engine + plugin Compose v2 (`docker compose`), ou [Kiri](docs/kiri.md).
- **Windows** : Docker Desktop avec backend WSL 2 (clonez le dépôt dans WSL), ou [Kiri](docs/kiri.md) (beta).

Commandes par OS, équivalents sans `make` et diagnostic : [docs/docker.md](docs/docker.md).

```bash
git clone <url-du-depot> eventflow
cd eventflow
docker compose up
```

Le premier lancement prend 3 à 5 minutes (téléchargement des images, `composer install`, `npm ci`).
C'est prêt quand http://localhost:4200 affiche la page de connexion.

Le conteneur `api` prépare tout seul, à chaque démarrage :
dépendances, clés JWT, attente de la base, migrations, files RabbitMQ, données de démo.

### Windows

- Activez le backend **WSL 2** dans Docker Desktop.
- Pour de meilleures performances, clonez le dépôt **dans WSL** (`\\wsl$\Ubuntu\home\...`) plutôt que dans `C:\`.
- Fins de ligne et droits d'exécution : l'image Docker répare elle-même `docker-entrypoint.sh`, et `.gitattributes` force les fins de ligne LF. Récupérez quand même le projet avec **`git clone`** plutôt qu'en ZIP : un ZIP ne permet pas de récupérer les mises à jour (`git pull`) ni de pousser votre travail.
- `make` est optionnel : sans lui, utilisez les commandes `docker compose` de [docs/docker.md](docs/docker.md) ou `npm run up`. `make perms` est réservé à Linux/WSL (pas de `sudo` en Git Bash).

### macOS : base de données capricieuse ? Branche `sqlite`

Si PostgreSQL pose problème (conteneur qui redémarre en boucle, volume corrompu, puce Apple Silicon...), utilisez la branche `sqlite` :

```bash
git checkout sqlite
docker compose down -v      # repart de zéro
docker compose up
```

Sur cette branche, la base est un simple fichier SQLite géré par l'API : il n'y a plus de service `database`. Tout le reste est identique (RabbitMQ, Mailpit, front, CI).
⚠️ **Choisissez une branche et restez-y** : les migrations Doctrine ne sont pas compatibles entre PostgreSQL et SQLite. Pour changer de branche, repartez de zéro avec `docker compose down -v`.

### Ports déjà utilisés ?

Copiez `.env.example` en `.env` (à la racine) et changez les ports concernés.

---

## Architecture

```mermaid
flowchart LR
    B[Navigateur] -->|:4200| F[front<br/>Angular dev server]
    F -->|proxy /api| A[api<br/>Symfony + API Platform<br/>FrankenPHP]
    A --> DB[(database<br/>PostgreSQL)]
    A -->|dépose des messages| Q[[rabbitmq]]
    Q --> W[worker<br/>messenger:consume]
    W -->|SMTP| M[mailpit]
    W --> DB
    S[Stripe] -.->|webhook, via stripe CLI<br/>profil "stripe"| A
```

- **front** : en dev, le serveur Angular relaie `/api/*` vers l'API ([proxy.conf.js](front/proxy.conf.js)), donc pas de souci de CORS.
- **api** : FrankenPHP = serveur web + PHP dans un seul conteneur. Le code est monté depuis `./api`, et les modifications sont prises en compte sans redémarrage.
- **worker** : même image que l'API. Il traite les messages asynchrones (mails, futurs billets PDF...) et redémarre automatiquement s'il plante.
- **Authentification** : `POST /api/login` renvoie un JWT. Le front le stocke et l'[intercepteur](front/src/app/core/auth.interceptor.ts) l'ajoute à chaque appel `/api`. En cas de 401, retour à la page de connexion.

### Où est quoi

```
api/
  src/Entity/Event.php            seule entité métier (+ règles d'accès API Platform)
  src/Entity/Ticket.php           billet, UUID du QR, état du contrôle
  src/Entity/User.php             utilisateur (non exposé dans l'API)
  src/Command/SeedCommand.php     données de démo (app:seed)
  src/Command/MailTestCommand.php test de la chaîne mail asynchrone
  src/Controller/HealthController.php   /health : à enrichir (robustesse)
  src/Controller/TicketCheckInController.php  POST /api/tickets/{uuid}/check-in
  src/Controller/OrganizerStatsController.php GET /api/organizer/stats
  src/Ticket/TicketCheckInService.php  validation atomique, idempotence, 200/409/404
  src/Service/OrganizerStatsService.php agrégats sans N+1 pour le compte organisation
  config/packages/security.yaml   firewalls JWT
  config/packages/messenger.yaml  files async / failed, routage des messages
  migrations/                     migrations Doctrine
  tests/Api/                      tests d'API (exemple à imiter)
front/
  src/app/core/                   AuthService, intercepteur JWT, guards participant/scanner
  src/app/checkin/                page /controle, caméra, file IndexedDB, synchronisation
  src/app/stats/                  page /statistiques et service d'agrégats
  src/app/events/                 liste des événements
  src/app/login/                  page de connexion
  ngsw-config.json                cache du service worker (jamais /api)
  serve-pwa.mjs                   serveur du build PWA + proxy /api
scripts/checkin-concurrency.sh    preuve de concurrence du contrôle
docs/tickets/                     ce que vous devez construire
.github/workflows/ci.yml          pipeline CI
compose.yaml                      tous les services
```

---

## Raccourcis `make`

Un [Makefile](Makefile) regroupe les commandes courantes. Tapez `make` pour la liste complète.

```bash
make up                                  # démarre tout et affiche les URL
make down                                # arrête (les données sont conservées)
make reset                               # ⚠ repart de zéro (base comprise)
make logs s=worker                       # logs d'un service
make entity n=Registration               # crée / modifie une entité
make migration && make migrate           # génère puis applique une migration
make component n=events/event-detail     # crée un composant Angular
make require p=stripe/stripe-php         # ajoute une dépendance PHP
make test                                # tous les tests
make ci                                  # lint + tests, comme la CI
```

**`make` sous Windows** : il n'est pas installé par défaut. Deux options :
- travailler dans **WSL** (recommandé, voir plus haut) : `sudo apt install make` ;
- ou l'installer pour Git Bash : `winget install ezwinports.make`, puis lancer les commandes depuis **Git Bash** (pas PowerShell).

Sans `make`, toutes les commandes restent utilisables telles quelles (section suivante) ; les équivalents `docker compose` sont listés dans [docs/docker.md](docs/docker.md). `bun run up|down|reset` et `npm run up|down|reset` fonctionnent aussi. `make doctor` diagnostique l'environnement.

## Commandes utiles

Toutes les commandes PHP s'exécutent **dans le conteneur** :

```bash
docker compose exec api php bin/console              # liste des commandes Symfony
docker compose exec api php bin/console make:entity  # créer / modifier une entité
docker compose exec api php bin/console make:migration
docker compose exec api php bin/console doctrine:migrations:migrate
docker compose exec api composer require stripe/stripe-php
docker compose exec api php bin/phpunit              # tests API
docker compose exec api vendor/bin/php-cs-fixer fix  # corrige le style PHP

docker compose exec front npm test -- --watch=false  # tests front
docker compose exec front npm run lint               # lint front
docker compose exec front npm install <paquet>       # ajouter une dépendance front

docker compose exec api php bin/console app:mail:test moi@test.fr   # mail via RabbitMQ -> Mailpit
docker compose exec api php bin/console messenger:failed:show       # messages en échec
docker compose exec api tail -f var/log/dev.log                     # logs Symfony

docker compose logs -f worker      # suivre le worker
docker compose stop rabbitmq       # simuler une panne... puis observer !
docker compose down -v             # tout supprimer, base comprise (repartir de zéro)
```

**Autocomplétion dans l'IDE** : `vendor/` vit dans un volume Docker (bien plus rapide). Pour que VS Code / PhpStorm voient les classes Symfony, faites une copie locale : `docker compose cp api:/app/vendor ./api/`. Le dossier est ignoré par Git, refaites la copie après un `composer require`.

### Tester l'API à la main

Swagger UI : http://localhost:8000/api/docs. Appelez `POST /api/login`, copiez le `token`, puis cliquez sur **Authorize**.

```bash
TOKEN=$(sh scripts/api-token.sh)
curl -s localhost:8000/api/events -H "Authorization: Bearer $TOKEN"
```

PowerShell :

```powershell
$TOKEN = ./scripts/api-token.ps1
Invoke-RestMethod localhost:8000/api/events -Headers @{ Authorization = "Bearer $TOKEN" }
```

Variables : `API_URL`, `EMAIL`, `PASSWORD`. `scripts/api-token.sh` utilise `jq` s'il est présent, sinon `sed`.

Collection Bruno prête à l'emploi : [bruno/eventflow](bruno/eventflow/README.md). Le JWT est obtenu automatiquement, avec les environnements `local-user`, `local-admin` et `local-scanner`. Tests CLI : `npm run test:bruno`.

---

## Contrôle des billets (PWA)

Le compte `scanner@eventflow.test` (mot de passe `password`) ouvre `/controle` : caméra, lecture du QR du billet, résultat « valide », « déjà utilisé » ou « inconnu ». Le rôle est global (`ROLE_SCANNER`) ; `ROLE_ADMIN` est aussi autorisé et `ROLE_USER` est refusé.

L'API `POST /api/tickets/{uuid}/check-in` est synchrone et atomique : un billet ne peut être validé qu'une fois. Un rejeu avec le même `scanId` répond `200 valid` avec `idempotent: true`, un autre scan répond `409 already_used` avec l'heure du premier scan, un UUID absent ou annulé répond `404 unknown`. La réponse ne contient aucune donnée personnelle du participant.

### Obtenir un billet de démonstration

Les concerts du seed sont payants : créez un événement gratuit, puis inscrivez `user@eventflow.test`.

```bash
API=http://localhost:8000/api
ADMIN_TOKEN=$(EMAIL=admin@eventflow.test sh scripts/api-token.sh)
USER_TOKEN=$(EMAIL=user@eventflow.test sh scripts/api-token.sh)
EVENT_ID=$(curl -fsS -X POST "$API/events" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/ld+json' \
  -d '{"title":"Démo contrôle","location":"Entrée","capacity":50,"priceCents":0,"startsAt":"2030-01-01T20:00:00+00:00"}' \
  | jq -r .id)
curl -fsS -X POST "$API/events/$EVENT_ID/registrations" -H "Authorization: Bearer $USER_TOKEN"
```

Connectez-vous ensuite en `user@eventflow.test`, ouvrez la page Concerts et cliquez « Télécharger mon billet » : le PDF contient le QR code.

### Servir la PWA et tester sur téléphone

La caméra exige un contexte sécurisé : `localhost` est autorisé, une IP du réseau local ne l'est pas.

```bash
cd front
npm ci
npm run build
npm run start:pwa
```

Le build de production est servi sur http://localhost:4300 et `/api` est relayé vers `http://localhost:8000` (variable `API_URL` pour changer de cible). Sans Node local :

```bash
docker compose run --rm -p 4300:4300 -e PORT=4300 -e API_URL=http://api:8000 front \
  sh -c "npm run build && npm run start:pwa"
```

Exposez ensuite le port 4300 en HTTPS avec un tunnel, par exemple :

```bash
cloudflared tunnel --url http://localhost:4300
# ou : ngrok http 4300
```

Ouvrez l'URL HTTPS sur le téléphone, connectez-vous en `scanner@eventflow.test`, puis « Contrôle ». Le bouton « Activer la caméra » est indispensable : iOS exige un geste utilisateur.

`ng serve` (port 4200) ne sert pas le service worker : il ne permet ni l'installation ni le test hors-ligne. Utilisez toujours le build de production ci-dessus. Le service worker n'est actif qu'en production (`provideServiceWorker` désactivé en dev) et ne met jamais en cache `/api` ni les requêtes authentifiées.

### Scénario de démonstration

1. Téléphone A (scanner) : scanner le QR du billet -> « Billet valide », heure affichée.
2. Scanner une seconde fois -> « Billet déjà utilisé » avec l'heure du premier scan.
3. Activer le mode avion, scanner un billet -> « En attente de synchronisation ». Le compteur de scans en attente augmente.
4. Revenir en ligne, appuyer sur « Synchroniser » -> résumé (validés, conflits, inconnus, erreurs). La synchronisation est **manuelle** : l'événement `online` met à jour l'interface et active le bouton, mais n'envoie jamais les scans automatiquement.
5. Deux téléphones hors ligne qui scannent le même billet : le premier qui synchronise obtient « valide », l'autre « déjà utilisé » (409). C'est la limite assumée du hors-ligne.

En cas de token expiré, un `401` déconnecte et renvoie vers `/login` (intercepteur). Les scans en attente sont conservés par compte scanner et rejoués après reconnexion avec le même `scanId` : un rejeu réseau reste `200 valid` idempotent.

### Preuve de concurrence

```bash
CONCURRENCY=10 sh scripts/checkin-concurrency.sh
```

Le script démarre la stack, crée un événement gratuit, inscrit `user@eventflow.test`, puis envoie N scans simultanés avec des `scanId` distincts. Il vérifie exactement un `200`, N-1 `409` et une seule ligne `checked_in_at` non nulle en base.

---

## Tests et CI

| | Outil | Base utilisée |
|---|---|---|
| API | PHPUnit + `ApiTestCase` d'API Platform | SQLite jetable (`var/test.db`), recréée à chaque test |
| Front | Vitest (via `ng test`) | appels HTTP simulés |

La CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) lance quatre jobs à chaque push :

1. **api** : style PHP, validation de la config Symfony et du mapping Doctrine, tests.
2. **front** : ESLint + Prettier, tests, build de production, présence des artefacts PWA (`manifest.webmanifest`, `ngsw-worker.js`).
3. **scripts** : `shellcheck`, syntaxe des scripts, `docker compose config`, `make help`, `make doctor --strict`.
4. **smoke** : `docker compose up` sur une machine vierge, puis login, liste des événements, front, envoi d'un mail via RabbitMQ et preuve de concurrence du contrôle des billets (`scripts/checkin-concurrency.sh`). **C'est exactement la démo finale.** Si ce job est vert, votre projet démarre depuis un clone propre.

Le job `smoke` tourne uniquement sur Ubuntu ; les parcours Docker Desktop macOS/Windows restent à valider manuellement ([docs/docker.md](docs/docker.md)).

---

## Dépannage

| Symptôme | Piste |
|---|---|
| `api` reste « starting » longtemps | Premier `composer install` en cours : `docker compose logs -f api` |
| `exec docker-entrypoint: no such file` | Image construite avant la correction des fins de ligne : `docker compose build --no-cache api`, puis `docker compose up` |
| `\r: command not found` dans un script lancé à la main | Fichier converti en CRLF par l'éditeur ou par Git : `git config --global core.autocrlf input`, puis re-cloner |
| `Permission denied` sur `./bin/console` | Utilisez `php bin/console ...` (c'est ce que font le Makefile et Docker) |
| La page Angular ne se recharge pas | La détection de changements par polling peut prendre 2 s. Sinon, `docker compose restart front` |
| Les mails n'arrivent pas | `docker compose logs worker` et http://localhost:15672 (file `messages`) |
| Postgres redémarre en boucle (Mac) | Branche `sqlite`, voir plus haut |
| `kiri: command not found` | Kiri non installé ou absent du `PATH` : voir [docs/kiri.md](docs/kiri.md), ou utilisez `docker compose` ([docs/docker.md](docs/docker.md)) |
| `docker context use kiri` échoue | Contexte absent : Kiri non configuré, ou sur Linux le paquet complet passe par `/var/run/docker.sock`. Sinon `docker context use default` (Linux) ou `desktop-linux` (Docker Desktop) |
| `make` ou `awk` introuvable | `make` est optionnel : commandes `docker compose`, `npm run up`, ou [docs/docker.md](docs/docker.md) |
