# Docker sur macOS, Linux et Windows

EventFlow ne dépend que de `docker compose`. Docker Desktop et Docker Engine sont couverts ici ; **Kiri** est une alternative cross-platform (macOS, Linux, Windows beta) documentée dans [kiri.md](kiri.md).

## Prérequis

| OS | Moteur | Remarques |
|---|---|---|
| macOS | Docker Desktop, ou Kiri | Kiri : voir [kiri.md](kiri.md) |
| Linux | Docker Engine + plugin Compose v2, ou Kiri | `docker compose` (espace), pas `docker-compose` |
| Windows | Docker Desktop + backend WSL 2, ou Kiri (beta) | Cloner le dépôt dans WSL (`\\wsl$\Ubuntu\...`) |

`make`, Bun et Node sont **optionnels**. Sans eux, utilisez les commandes `docker compose` ci-dessous (ou `npm run up/down/reset`).

## Démarrage

```bash
git clone <url-du-depot> eventflow
cd eventflow
docker compose up -d --wait
```

Équivalents sans `make` :

| `make` | Commande portable |
|---|---|
| `make up` | `docker compose up -d --wait` |
| `make down` | `docker compose down` |
| `make reset` | `docker compose down -v && docker compose up -d --wait` |
| `make logs s=worker` | `docker compose logs -f --tail 100 worker` |
| `make ps` | `docker compose ps` |
| `make sh-api` | `docker compose exec api sh` |
| `make sf c="debug:router"` | `docker compose exec api php bin/console debug:router` |
| `make test-api` | `docker compose exec -e DATABASE_URL="sqlite:///%kernel.project_dir%/var/test.db" -e MAILER_DSN=null://null api php bin/phpunit` |
| `make test-front` | `docker compose exec front npm test -- --watch=false` |
| `make mail-test` | `docker compose exec api php bin/console app:mail:test` |

`package.json` fournit aussi `bun run up|down|reset` et `npm run up|down|reset` (mêmes commandes Docker).

## Contexte Docker

```bash
docker context show
```

Attendu : `default` sur Linux, `desktop-linux` avec Docker Desktop, `kiri` après l'installation de Kiri (macOS, Windows ; Linux si le contexte a été créé). Sur Linux, le paquet complet peut exposer Kiri via `/var/run/docker.sock` sans contexte `kiri`. Pour revenir à Docker : `docker context use default` (Linux) ou `docker context use desktop-linux` (Docker Desktop).

## Permissions (Linux/WSL)

Les conteneurs écrivent dans `api/` et `front/`. Si les fichiers appartiennent à `root` :

```bash
make perms
# ou
sudo chown -R "$(id -u):$(id -g)" api front
```

`make perms` est réservé à Linux/WSL : inutile sur macOS, indisponible en Git Bash/PowerShell (pas de `sudo`).

## Token API

```bash
TOKEN=$(sh scripts/api-token.sh)
curl -s localhost:8000/api/events -H "Authorization: Bearer $TOKEN"
```

PowerShell :

```powershell
$TOKEN = ./scripts/api-token.ps1
Invoke-RestMethod localhost:8000/api/events -Headers @{ Authorization = "Bearer $TOKEN" }
```

Variables : `API_URL`, `EMAIL`, `PASSWORD`. `api-token.sh` utilise `jq` s'il est présent, sinon `sed`.

## Diagnostic

```bash
make doctor            # ou : sh scripts/doctor.sh
sh scripts/doctor.sh --strict   # code retour 1 si un prérequis bloquant manque
```

Il détecte l'OS (macOS, Linux, WSL, Git Bash), Docker, Compose, le contexte, `make`, `awk`, `grep`, `jq`, Bun/Node et affiche les commandes de secours.

## CI : ce qui est couvert

- `api` et `front` : Ubuntu, sans Docker.
- `scripts` : `shellcheck`, `sh -n`, `docker compose config`, `make help`, `make doctor --strict`.
- `smoke` : `docker compose up` complet sur Ubuntu (login, events, front, mail via RabbitMQ).

Le smoke n'est pas exécuté sur macOS/Windows (Docker non garanti sur ces runners) : ces parcours restent à valider manuellement.

## Dépannage

| Symptôme | Cause / solution |
|---|---|
| `kiri: command not found` | Kiri n'est pas installé ou son CLI n'est pas dans le `PATH` : voir [kiri.md](kiri.md#plateformes), ou utiliser Docker Compose. |
| `docker context use kiri` échoue | Contexte absent : Kiri n'est pas installé/configuré, ou sur Linux le paquet complet utilise `/var/run/docker.sock` (créer le contexte avec `kiri-lite`). Sinon : `default` (Linux) ou `desktop-linux` (Docker Desktop). |
| `make` ou `awk` introuvable | `make` est optionnel : commandes du tableau ci-dessus, ou `npm run up`. Pour l'installer : WSL `sudo apt install make` ; Git Bash `winget install ezwinports.make`. |
| `jq` introuvable | `scripts/api-token.sh` (repli `sed`) ou `scripts/api-token.ps1`. |
| `docker-credential-desktop` introuvable | Voir [kiri.md](kiri.md#dépannage--docker-credential-desktop-introuvable) ; l'édition de `~/.docker/config.json` ne nécessite pas `jq`. |
| `\r: command not found` | Fins de ligne CRLF : `.gitattributes` force LF et l'image API normalise le script ; re-cloner avec `git clone`. |
