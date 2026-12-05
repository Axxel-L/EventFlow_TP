# Utiliser Kiri à la place de Docker Desktop (macOS)

> **macOS uniquement.** Kiri n'existe pas sur Linux ni Windows. Pour Docker Desktop (macOS/Windows) ou Docker Engine (Linux), voir [docker.md](docker.md).

Le starter est prévu pour `docker compose`. **Kiri** expose une API Docker
compatible : les mêmes commandes fonctionnent, sans Docker Desktop. Ce document
décrit la configuration utilisée sur ce poste et la validation du ticket 0.

## Prérequis

- Kiri installé (`/Applications/Kiri.app`) et son CLI `kiri` disponible.
- Le client Docker (`docker`) et le plugin Compose (`docker compose`) installés.
- Le contexte Docker `kiri` sélectionné.

```bash
kiri engine start          # démarre le moteur (ou le réveille)
docker context use kiri
docker version             # le "Server" doit afficher Kiri
docker compose version
```

Exemple de sortie :

```text
Server: Kiri
 Engine:
  Version:          27.5.1
  API version:      1.47
 Kiri:
  Version:          0.3.0
Docker Compose version v5.8.0
```

## Démarrage de la stack

Aucun fichier du projet n'est modifié : Kiri utilise le même `compose.yaml`.

```bash
docker compose up -d --build --wait
# ou
make up
```

Le premier lancement construit l'image de l'API et installe les dépendances
(3 à 5 minutes). Vérification :

```bash
docker compose ps
```

Les services `database`, `rabbitmq`, `mailpit`, `api` et `worker` doivent être
`healthy` ; `front` doit être `Up`.

## Dépannage : `docker-credential-desktop` introuvable

Si un `docker compose up` échoue au téléchargement des images avec :

```text
error getting credentials - err: exec: "docker-credential-desktop":
executable file not found in $PATH
```

c'est que `~/.docker/config.json` contient encore `"credsStore": "desktop"`
(reliquat de Docker Desktop). Les images publiques n'ont pas besoin de ce
helper : retirez la clé, après sauvegarde.

```bash
cp ~/.docker/config.json ~/.docker/config.json.bak
jq 'del(.credsStore)' ~/.docker/config.json > ~/.docker/config.json.tmp
mv ~/.docker/config.json.tmp ~/.docker/config.json
```

Vérification : `docker pull hello-world` doit réussir.

## Validation du ticket 0

Validation locale effectuée le 2026-12-04 avec Kiri 0.3.0 (moteur 27.5.1,
API Docker 1.47), Docker Compose v5.8.0, PostgreSQL 16.

| Vérification | Résultat |
|---|---|
| `GET http://localhost:8000/health` | `200 {"status":"ok"}` |
| `GET /api/events` sans token | `401` |
| `POST /api/login` (user) puis `GET /api/events` | `200`, `totalItems: 3` |
| Swagger UI `http://localhost:8000/api/docs` | `200` |
| Front `http://localhost:4200` | `200`, `<app-root>` présent |
| Création d'un événement avec le compte admin | `201`, puis suppression `204` |
| `app:mail:test` worker actif | Mail reçu dans Mailpit en ~2 s |
| Worker arrêté + envoi d'un mail | `messages_ready = 1` dans RabbitMQ, Mailpit inchangé |
| Redémarrage du worker | Message consommé, Mailpit reçoit le mail, file vide |

### Ce qu'il faut savoir expliquer

1. Le navigateur appelle le front Angular (`:4200`).
2. Le proxy Angular relaie `/api/*` vers l'API Symfony (`:8000`), donc pas de CORS.
3. Le firewall JWT valide le `Authorization: Bearer …` avant d'atteindre API Platform.
4. API Platform sérialise la ressource, Doctrine interroge PostgreSQL.
5. Pour l'asynchrone : l'API publie dans RabbitMQ, le worker consomme la file,
   puis envoie le mail à Mailpit. Si le worker tombe, le message reste dans la
   file et est traité à son redémarrage.

## Limites

- On reste sur `docker compose` ; le mode Kubernetes de Kiri (`kiri k8s`) n'est
  pas utilisé pour ce TP.
- Kiri et Docker partagent le même `compose.yaml` et le même `Makefile`.
