#!/usr/bin/env sh
# Démonstration de la concurrence du ticket 1 :
# N inscriptions simultanées sur un événement de jauge 3 -> exactement 3 réussites.

set -eu

cd "$(dirname "$0")/.."

API="${API_URL:-http://localhost:8000/api}"
N="${CONCURRENCY:-10}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "Préparation de la stack et des comptes…"
docker compose up -d --wait >/dev/null
docker compose exec -T api php bin/console app:seed >/dev/null
docker compose exec -T api sh -c '
  i=1
  while [ "$i" -le '"$N"' ]; do
    php bin/console app:user:create "concurrent$i@eventflow.test" >/dev/null
    i=$((i + 1))
  done
'

ADMIN_TOKEN=$(curl -fsS -X POST "$API/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@eventflow.test","password":"password"}' | jq -r .token)

EVENT_ID=$(curl -fsS -X POST "$API/events" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/ld+json' \
  -d '{"title":"Atelier réparation vélo (concurrence)","location":"Parking IUT","capacity":3,"startsAt":"2030-01-01T10:00:00+00:00"}' \
  | jq -r .id)

echo "Événement #$EVENT_ID créé (jauge 3). Connexion de $N utilisateurs…"
i=1
while [ "$i" -le "$N" ]; do
  curl -fsS -X POST "$API/login" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"concurrent$i@eventflow.test\",\"password\":\"password\"}" \
    | jq -r .token > "$TMP_DIR/token-$i"
  i=$((i + 1))
done

echo "Lancement de $N inscriptions en parallèle…"
i=1
while [ "$i" -le "$N" ]; do
  (
    TOKEN=$(cat "$TMP_DIR/token-$i")
    curl -sS -o /dev/null -w '%{http_code}\n' \
      -X POST "$API/events/$EVENT_ID/registrations" \
      -H "Authorization: Bearer $TOKEN"
  ) >> "$TMP_DIR/codes" &
  i=$((i + 1))
done
wait

SUCCESS=$(grep -c '^201$' "$TMP_DIR/codes" || true)
CONFLICT=$(grep -c '^409$' "$TMP_DIR/codes" || true)
REMAINING=$(curl -fsS "$API/events/$EVENT_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq -r .remainingPlaces)
DB_COUNT=$(docker compose exec -T database \
  psql -U eventflow -d eventflow -tAc \
  "SELECT COUNT(*) FROM registration WHERE event_id = $EVENT_ID" | tr -d '[:space:]')

printf 'Inscriptions réussies : %s\n' "$SUCCESS"
printf 'Refusées (jauge pleine) : %s\n' "$CONFLICT"
printf 'Places restantes : %s\n' "$REMAINING"
printf 'Lignes registration en base : %s\n' "$DB_COUNT"

test "$SUCCESS" -eq 3
test "$CONFLICT" -eq $((N - 3))
test "$REMAINING" -eq 0
test "$DB_COUNT" -eq 3

echo "OK : exactement 3 inscriptions sur la jauge 3."
