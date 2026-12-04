#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

BUDGET="${TOKEN_BUDGET:-40000}"

mkdir -p .context

npx --yes repomix@1.19.0 \
  --config repomix.config.json \
  --top-files-len 15 \
  --token-budget "$BUDGET"

python3 tools/context_map.py map --output .context/context-map.md

printf '\nContext archive: %s\n' "$ROOT/.context/repomix.xml"
printf 'Context map:     %s\n' "$ROOT/.context/context-map.md"
