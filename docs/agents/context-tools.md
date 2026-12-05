# Outils de contexte (coût en tokens)

Le dépôt contient un piège majeur : `api/config/reference.php` pèse environ **27 700 tokens** (fichier généré). Il est exclu par `.ignore` et par `repomix.config.json`. Ne pas le lire.

## Règles

1. Lire `AGENTS.md`, puis **une** fiche de `docs/agents/` utile à la tâche.
2. Chercher avec `rg` (texte) ou `ast-grep` (structure) avant de lire un fichier entier.
3. Utiliser `repomix` seulement pour un contexte global ; cibler avec `--include`.
4. Ne jamais lire `vendor/`, `node_modules/`, `var/`, les `.lock`, les `.env` ni `api/config/reference.php`.
5. Écrire les sorties générées dans `.context/` (ignoré par Git).

## Archive de contexte : repomix

```bash
./scripts/agent-context.sh
# ou, avec un budget plus serré
TOKEN_BUDGET=35000 ./scripts/agent-context.sh
```

Sorties :

- `.context/repomix.xml` : archive XML du code et des docs utiles.
- `.context/context-map.md` : inventaire compact avec tokens estimés, top fichiers et doublons SHA-256.

Le script utilise `repomix@1.19.0` et échoue si l'archive dépasse `TOKEN_BUDGET` (40 000 par défaut). `repomix.config.json` inclut le code, les configs, les tests et les docs ; il exclut le généré, les locks, les secrets et les dépendances.

Pour un contexte ciblé :

```bash
npx --yes repomix@1.19.0 --stdout \
  --include "api/src/**,api/tests/**,docs/tickets/01-*" \
  --compress
```

`--compress` garde les signatures (classes/fonctions) et réduit fortement les tokens ; à éviter quand l'implémentation complète est nécessaire.

## Recherche structurelle : ast-grep

Version épinglée : `0.51.3`.

```bash
npx --yes --package=@ast-grep/cli@0.51.3 ast-grep --version
# alternatives : brew install ast-grep (macOS) / npm install -g @ast-grep/cli@0.51.3
```

Exemples :

```bash
# Voir la structure des classes PHP sans lire les fichiers
npx --yes --package=@ast-grep/cli@0.51.3 ast-grep outline api/src

# Trouver les ressources API Platform
npx --yes --package=@ast-grep/cli@0.51.3 ast-grep run -l php -p '#[ApiResource]' api/src

# Trouver les handlers Messenger
npx --yes --package=@ast-grep/cli@0.51.3 ast-grep run -l php -p '#[AsMessageHandler]' api/src

# Appliquer les règles du projet (.ast-grep/rules)
npx --yes --package=@ast-grep/cli@0.51.3 ast-grep scan -c sgconfig.yml api/src
```

Règles fournies : `php-api-resource`, `php-message-handler`, `php-doctrine-entity`, `php-wrap-in-transaction`.

## Python : carte, doublons, découpage, tableaux

```bash
python3 tools/context_map.py map
python3 tools/context_map.py map --full --json
python3 tools/context_map.py dupes
python3 tools/context_map.py split --input docs/tickets/README.md --max-tokens 600
python3 tools/context_map.py compact-tables --input docs/tickets/README.md
```

- `map` : inventaire compact (tokens estimés, top 15, doublons, résumé par dossier). `--full` ajoute la liste complète.
- `dupes` : groupes de fichiers identiques par SHA-256. `--fail-on-dupes` renvoie le code 1.
- `split` : découpe un Markdown par titres sous un budget de tokens, sans couper les blocs de code.
- `compact-tables` : supprime le padding des tableaux Markdown et tronque les cellules trop longues (`--max-cell`, 80 par défaut).

## Mesure sur ce dépôt (2026-12-04)

- Repomix sans `.ignore` ni config projet : **111 fichiers, 69 046 tokens**, dont **27 720** pour `api/config/reference.php` (40,1 %).
- Repomix configuré : **77 fichiers, 31 299 tokens**, soit environ **55 % de moins**.
- Carte naïve incluant les assets Swagger générés (`api/public/bundles`) : **146 498 tokens**.
- Carte après exclusions : **≈ 29 900 tokens**, soit environ **80 % de moins**.

## Budget indicatif

- Lire un fichier de 500 tokens coûte moins qu'une archive complète : préférer la recherche ciblée.
- L'archive configurée reste autour de 30 000 tokens ; le généré et les locks représentaient plus de la moitié du poids initial.
- Avant d'envoyer un contexte à un modèle, mesurer avec `./scripts/agent-context.sh` ou `repomix --token-count-tree 100`.
