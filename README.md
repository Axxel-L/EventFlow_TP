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

Comptes de démo : `user@eventflow.test` et `admin@eventflow.test`, mot de passe `password`.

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
  src/Entity/User.php             utilisateur (non exposé dans l'API)
  src/Command/SeedCommand.php     données de démo (app:seed)
  src/Command/MailTestCommand.php test de la chaîne mail asynchrone
  src/Controller/HealthController.php   /health : à enrichir (robustesse)
  config/packages/security.yaml   firewalls JWT
  config/packages/messenger.yaml  files async / failed, routage des messages
  migrations/                     migrations Doctrine
  tests/Api/                      tests d'API (exemple à imiter)
front/
  src/app/core/                   AuthService, intercepteur JWT, guard
  src/app/events/                 liste des événements
  src/app/login/                  page de connexion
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

---

## Tests et CI

| | Outil | Base utilisée |
|---|---|---|
| API | PHPUnit + `ApiTestCase` d'API Platform | SQLite jetable (`var/test.db`), recréée à chaque test |
| Front | Vitest (via `ng test`) | appels HTTP simulés |

La CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) lance quatre jobs à chaque push :

1. **api** : style PHP, validation de la config Symfony et du mapping Doctrine, tests.
2. **front** : ESLint + Prettier, tests, build de production.
3. **scripts** : `shellcheck`, syntaxe des scripts, `docker compose config`, `make help`, `make doctor --strict`.
4. **smoke** : `docker compose up` sur une machine vierge, puis login, liste des événements, front et envoi d'un mail via RabbitMQ. **C'est exactement la démo finale.** Si ce job est vert, votre projet démarre depuis un clone propre.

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
