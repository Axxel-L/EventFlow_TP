# Conventions

## PHP / Symfony

- PHP 8.4, Symfony 7.4, API Platform 5, Doctrine ORM 3.
- Respecter le style existant : attributs PHP, types stricts, services injectés par constructeur.
- Code optimisé, fluide, compact et surtout sécurisé : éviter la duplication, les requêtes N+1 et les traitements inutiles.
- Pas de commentaires d'implémentation. Seule la documentation humaine/IA est autorisée : docblocks avec `@param`, `@return`, `@throws`, etc.
- Formatter avec `make fix` puis vérifier avec `make lint`.
- Les contrôleurs restent minces : les règles métier vont dans les State Processors, services ou entités.
- Les erreurs métier sont des 4xx explicites (`400`, `403`, `404`, `409`, `422`), jamais une 500.

## API Platform

- Déclarer les opérations et leur `security` dans l'entité (`Get`, `Post`, `Patch`, `Delete`).
- Pour une règle métier complexe, préférer un State Processor personnalisé à un contrôleur.
- Exposer uniquement les champs nécessaires ; utiliser les groupes de sérialisation si la ressource grossit.
- Mettre à jour la doc OpenAPI en même temps que l'API ; Swagger est la référence manuelle.

## Doctrine et transactions

- Toute modification de schéma = entité + migration commitée (`make migration && make migrate`).
- Pour l'inscription/jauge (ticket 1) : transaction + verrou pessimiste sur l'événement, et contrainte d'unicité `(user, event)` en base.
- Ne pas compter uniquement sur un `COUNT` applicatif pour la concurrence ; garantir l'invariant en base.
- Les tests utilisent SQLite : vérifier que le comportement de concurrence reste correct et savoir l'expliquer.

## Sécurité

- Ne jamais commiter de secret : ignorés sont `api/.env.local`, `.env` racine, `api/config/jwt/*.pem`.
- JWT : `POST /api/login` est public ; toutes les autres routes `/api` passent par le firewall `api`.
- Une route publique (webhook Stripe) doit être ajoutée explicitement dans `access_control` et vérifier la signature.
- Le retour du navigateur ne vaut pas confirmation de paiement : seul le webhook signé fait foi.

## Asynchrone

- Tout traitement long (mail, PDF, QR code) passe par Messenger/RabbitMQ, jamais dans la requête HTTP.
- Router le message dans `messenger.yaml` ; le handler porte `#[AsMessageHandler]`.
- Un handler doit être idempotent : un retry ou un doublon ne doit pas produire deux effets.
- Prévoir les pannes : worker arrêté, RabbitMQ indisponible, SMTP indisponible, messages en `failed`.
- Après modification d'un handler : `docker compose restart worker`.

## Angular

- Angular 22, composants standalone, `inject()`, signals, templates inline pour les petits composants.
- Les services utilisent `HttpClient` et les URLs `/api/...` (le proxy Angular gère l'API).
- L'intercepteur ajoute le JWT et redirige vers `/login` sur 401.
- Afficher les erreurs API lisiblement ; ne pas laisser une erreur brute dans l'interface.
- Mettre à jour la liste sans rechargement de page pour les actions d'inscription/annulation (ticket 1).

## Infra et secrets

- Docker Compose est la seule dépendance runtime ; Kiri est une variante cross-platform (macOS, Linux, Windows beta). Garder `docker compose` et le `Makefile` inchangés, et fournir l'équivalent `docker compose` quand `make` n'est pas disponible (`docs/docker.md`).
- Les variables d'environnement de dev sont dans `compose.yaml` et `api/.env` (valeurs non secrètes).
- Les secrets Stripe vont dans `api/.env.local` et le `.env` racine (ignorés).
