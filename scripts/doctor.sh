#!/usr/bin/env sh
# Diagnostic portable EventFlow. Usage : scripts/doctor.sh [--strict]
set -u

strict=0
[ "${1:-}" = "--strict" ] && strict=1
fail=0
ok() { printf '  [ok]   %s\n' "$1"; }
warn() { printf '  [warn] %s\n' "$1"; }
ko() { printf '  [fail] %s\n' "$1"; fail=$((fail + 1)); }

os_name() {
  case "$(uname -s 2>/dev/null)" in
    Darwin) printf 'macOS' ;;
    Linux)
      if grep -qi microsoft /proc/version 2>/dev/null; then printf 'Linux (WSL)'; else printf 'Linux'; fi ;;
    MINGW* | MSYS* | CYGWIN*) printf 'Windows (Git Bash)' ;;
    *) printf 'inconnu' ;;
  esac
}

OS=$(os_name)
printf 'EventFlow doctor — OS : %s\n\nDocker\n' "$OS"

if command -v docker >/dev/null 2>&1; then
  ok "docker $(docker --version 2>/dev/null | sed 's/^Docker version //; s/,.*//')"
else
  ko "docker introuvable : installer Docker Desktop (macOS/Windows) ou Docker Engine (Linux)"
fi

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  ok "docker compose $(docker compose version --short 2>/dev/null)"
else
  ko "plugin « docker compose » indisponible : installer Compose v2"
fi

ctx=$(command -v docker >/dev/null 2>&1 && docker context show 2>/dev/null || true)
if [ -n "$ctx" ]; then
  if [ "$ctx" = "kiri" ] && ! command -v kiri >/dev/null 2>&1; then
    ko "contexte « kiri » actif mais CLI kiri absente : « docker context use default » (Linux) ou « docker context use desktop-linux »"
  elif [ "$ctx" = "kiri" ] && [ "$OS" != "macOS" ]; then
    ko "contexte « kiri » actif hors macOS : « docker context use default » (Linux) ou « docker context use desktop-linux »"
  else
    ok "contexte docker : $ctx"
  fi
fi

printf '\nOutils\n'
for tool in make awk grep sed curl; do
  if command -v "$tool" >/dev/null 2>&1; then ok "$tool"; else warn "$tool absent (voir docs/docker.md)"; fi
done
if command -v jq >/dev/null 2>&1; then ok "jq"; else warn "jq absent : scripts/api-token.sh a un repli sed, ou utilisez scripts/api-token.ps1"; fi
for tool in bun node npm; do
  if command -v "$tool" >/dev/null 2>&1; then ok "$tool"; else warn "$tool absent (optionnel ; voir docs/docker.md)"; fi
done
if [ "$OS" = "Linux" ] || [ "$OS" = "Linux (WSL)" ]; then
  if command -v sudo >/dev/null 2>&1; then ok "sudo (make perms)"; else warn "sudo absent : make perms indisponible"; fi
fi
if [ "$OS" = "Windows (Git Bash)" ]; then
  warn "Git Bash : make perms est indisponible (pas de sudo) ; préférer WSL"
fi

printf '\nCommandes de secours\n'
printf '  docker compose up -d --wait\n'
printf '  docker compose down\n'
printf '  docker compose down -v\n'
printf '  sh scripts/api-token.sh\n\n'

if [ "$fail" -gt 0 ]; then
  printf '%s problème(s) bloquant(s). Voir docs/docker.md.\n' "$fail"
  [ "$strict" -eq 1 ] && exit 1
  exit 0
fi
printf 'Environnement prêt pour docker compose.\n'
