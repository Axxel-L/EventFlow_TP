#!/usr/bin/env sh
# Affiche un JWT de démo. Variables : API_URL, EMAIL, PASSWORD.
set -eu

API_URL="${API_URL:-http://localhost:8000/api}"
EMAIL="${EMAIL:-user@eventflow.test}"
PASSWORD="${PASSWORD:-password}"

body=$(curl -fsS -X POST "$API_URL/login" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")

if command -v jq >/dev/null 2>&1; then
  token=$(printf '%s' "$body" | jq -r '.token // empty')
else
  token=$(printf '%s' "$body" | sed -n 's/.*"token"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
fi

if [ -z "$token" ]; then
  printf 'Réponse inattendue de %s/login : %s\n' "$API_URL" "$body" >&2
  exit 1
fi
printf '%s\n' "$token"
