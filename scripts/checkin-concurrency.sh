#!/usr/bin/env sh
# Vérifie qu'un billet ne peut être validé qu'une fois avec N scans simultanés.

set -eu

cd "$(dirname "$0")/.."

API="${API_URL:-http://localhost:8000/api}"
N="${CONCURRENCY:-10}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "Préparation de la stack et des comptes…"
docker compose up -d --wait >/dev/null
docker compose exec -T api php bin/console app:seed >/dev/null

ADMIN_TOKEN=$(curl -fsS -X POST "$API/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@eventflow.test","password":"password"}' | jq -r .token)
USER_TOKEN=$(curl -fsS -X POST "$API/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@eventflow.test","password":"password"}' | jq -r .token)
SCANNER_TOKEN=$(curl -fsS -X POST "$API/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"scanner@eventflow.test","password":"password"}' | jq -r .token)

TITLE="Contrôle des billets (concurrence $(date -u +%s))"
EVENT_ID=$(curl -fsS -X POST "$API/events" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/ld+json' \
  -d "{\"title\":\"$TITLE\",\"location\":\"Entrée\",\"capacity\":50,\"priceCents\":0,\"startsAt\":\"2030-01-01T20:00:00+00:00\"}" \
  | jq -r .id)

echo "Événement #$EVENT_ID créé. Inscription de user@eventflow.test…"
curl -fsS -X POST "$API/events/$EVENT_ID/registrations" \
  -H "Authorization: Bearer $USER_TOKEN" >/dev/null

TICKET_UUID=$(docker compose exec -T database psql -U eventflow -d eventflow -tAc \
  "SELECT t.uuid FROM ticket t JOIN registration r ON r.id = t.registration_id WHERE r.event_id = $EVENT_ID AND r.user_id = (SELECT id FROM \"user\" WHERE email = 'user@eventflow.test') LIMIT 1" \
  | tr -d '[:space:]')

if [ -z "$TICKET_UUID" ]; then
  echo "Billet introuvable pour l'événement #$EVENT_ID." >&2
  exit 1
fi

echo "Billet $TICKET_UUID. Lancement de $N scans en parallèle…"
SCANNED_AT=$(date -u +'%Y-%m-%dT%H:%M:%SZ')
i=1
while [ "$i" -le "$N" ]; do
  SCAN_ID=$(python3 -c 'import uuid;print(uuid.uuid4())')
  (
    curl -sS -o /dev/null -w '%{http_code}' \
      -X POST "$API/tickets/$TICKET_UUID/check-in" \
      -H "Authorization: Bearer $SCANNER_TOKEN" \
      -H 'Content-Type: application/json' \
      -d "{\"scanId\":\"$SCAN_ID\",\"scannedAt\":\"$SCANNED_AT\"}"
  ) > "$TMP_DIR/code-$i" &
  i=$((i + 1))
done
wait

SUCCESS=0
CONFLICT=0
OTHER=0
for file in "$TMP_DIR"/code-*; do
  case "$(cat "$file")" in
    200) SUCCESS=$((SUCCESS + 1)) ;;
    409) CONFLICT=$((CONFLICT + 1)) ;;
    *) OTHER=$((OTHER + 1)) ;;
  esac
done

CHECKED=$(docker compose exec -T database psql -U eventflow -d eventflow -tAc \
  "SELECT COUNT(*) FROM ticket WHERE uuid = '$TICKET_UUID' AND checked_in_at IS NOT NULL" \
  | tr -d '[:space:]')

printf 'Scans validés : %s\n' "$SUCCESS"
printf 'Scans refusés (déjà utilisé) : %s\n' "$CONFLICT"
printf 'Autres réponses : %s\n' "$OTHER"
printf 'Billets marqués utilisés en base : %s\n' "$CHECKED"

test "$SUCCESS" -eq 1
test "$CONFLICT" -eq $((N - 1))
test "$OTHER" -eq 0
test "$CHECKED" -eq 1

echo "OK : exactement un scan validé sur $N scans simultanés."
