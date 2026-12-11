# Collection Bruno EventFlow

Collection [OpenCollection YAML](https://docs.usebruno.com/opencollection-yaml/overview.md) pour tester l'API Platform d'EventFlow. Compatible Bruno 3/4 et `bru run`.

## Prérequis

- Stack démarrée : `make up` (ou `docker compose up`).
- API joignable sur `http://localhost:8000/api`.
- Bruno 3/4, ou la CLI `@usebruno/cli`.

## Ouvrir la collection

Dans Bruno : **Open Collection** puis sélectionner ce dossier `bruno/eventflow`, et choisir un environnement dans le sélecteur en haut à droite. Sans environnement sélectionné, la collection utilise `local-user` par défaut.

Le token n'est jamais à coller : un script de collection appelle `POST /api/login` avant la première requête, puis renouvelle le JWT quand il expire. Le token reste en mémoire (variable runtime) et n'est pas écrit dans le dépôt.

## Environnements

| Environnement | Compte | Usage |
| - | - | - |
| `local-user` | `user@eventflow.test` | Lecture des événements et des inscriptions |
| `local-admin` | `admin@eventflow.test` | Lecture et écriture des événements |
| `local-scanner` | `scanner@eventflow.test` | Réservé aux futurs endpoints de contrôle |

Mot de passe des comptes de démonstration : `password`. `apiUrl` peut être changé dans l'environnement si l'API tourne ailleurs.

## Requêtes

- `events` : liste et détail d'un événement.
- `admin` : crée un événement gratuit jetable, le modifie puis le supprime. Aucun concert du seed n'est modifié.
- `registrations` : liste `GET /api/me/registrations` puis détail `GET /api/registrations/{id}`. L'inscription est en lecture seule, pour éviter de déclencher Stripe.

## CLI

Depuis ce dossier, lancez un dossier ou un tag : les requêtes admin et participant exigent des profils différents.

```bash
bru run events --env local-user
bru run admin --env local-admin
bru run registrations --env local-user
```

Filtres par tags :

```bash
bru run --tags=read --env local-user
bru run --tags=admin --env local-admin
```

Sans `--env`, l'environnement par défaut `local-user` est utilisé. Les écritures `admin` échouent volontairement avec `local-user` (403) : lancez-les avec `local-admin`.

Le détail d'une inscription nécessite qu'au moins une inscription existe pour le compte courant. Le compte `user@eventflow.test` du seed en possède déjà.

## Périmètre

Cette collection couvre uniquement les ressources API Platform : événements, inscriptions et `/me/registrations`. Les contrôleurs custom (`check-in`, statistiques, PDF, webhook Stripe) restent hors périmètre.
