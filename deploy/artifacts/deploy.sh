#!/usr/bin/env bash
# Deploys dusk Artifacts from this checkout with the deploy CLI (deployd on the VPS) as two apps: the app shell and API
# (apps/artifacts/server/main.ts) and the user-content host that serves only the sandbox shim
# (apps/artifacts/server/usercontent-main.ts). Untrusted artifact code runs on the second origin, never on the first.
#   deploy/artifacts/deploy.sh preview [artifacts|usercontent]      dusk-artifacts-preview, dusk-usercontent-preview
#   deploy/artifacts/deploy.sh production [artifacts|usercontent]   dusk-artifacts, dusk-usercontent
# with no second argument both apps go out, usercontent first, so a new shell never frames an old shim.
# hosts: production artifacts.dusk.bot and usercontent.dusk.bot, preview artifacts-preview.dusk.bot and
# usercontent-preview.dusk.bot (docs/artifacts.md has the DNS order). ARTIFACTS_DOMAIN and USERCONTENT_DOMAIN override
# them (a bare label becomes <label>.apps.siddz.com).
# env: built from the [artifacts] section of ~/.config/duskbot/dusk.env (deploy/env.mjs) into temp files removed after
# the deploy; ENV_FILE and USERCONTENT_ENV_FILE send ready files instead (0600, names in production.env.example).
# DRY_RUN=1 builds and checks the env files, then prints the deploy commands without running them.
set -euo pipefail
target="${1:-}"
only="${2:-both}"
case "$target" in
  preview) suffix=-preview; default_art=artifacts-preview.dusk.bot; default_uc=usercontent-preview.dusk.bot ;;
  production) suffix=; default_art=artifacts.dusk.bot; default_uc=usercontent.dusk.bot ;;
  *) echo "usage: $0 preview|production [artifacts|usercontent]" >&2; exit 2 ;;
esac
case "$only" in artifacts|usercontent|both) ;; *) echo "usage: $0 preview|production [artifacts|usercontent]" >&2; exit 2 ;; esac
host() { case "$1" in *.*) printf %s "$1" ;; *) printf %s "$1.apps.siddz.com" ;; esac; }
art_domain=$(host "${ARTIFACTS_DOMAIN:-$default_art}")
uc_domain=$(host "${USERCONTENT_DOMAIN:-$default_uc}")
[ "$art_domain" != "$uc_domain" ] || { echo "the artifacts and usercontent hosts must differ" >&2; exit 2; }
cd "$(dirname "$0")/../.."

tmp=$(mktemp -d "${TMPDIR:-/tmp}/dusk-artifacts-env.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
# $1 app, $2 ready file or empty; prints the path of a checked 0600 env file
env_for() {
  local file
  if [ -n "$2" ]; then
    file="$2"
    [ -f "$file" ] || { echo "missing $file" >&2; return 1; }
    [ "$(stat -f %Lp "$file" 2>/dev/null || stat -c %a "$file")" = 600 ] || { echo "$file must be mode 600" >&2; return 1; }
  else
    file="$tmp/$1.env"
    node deploy/env.mjs "$1-$target" "$file"
  fi
  node deploy/artifacts/check-env.mjs "$1" "$target" "$file" "$art_domain" "$uc_domain" >&2
  printf %s "$file"
}

run() {
  if [ -n "${DRY_RUN:-}" ]; then
    printf '%q ' "$@"; echo
  else
    "$@"
  fi
}

install="export PATH=/opt/node24/bin:\$PATH COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=1; corepack pnpm install --frozen-lockfile --ignore-scripts"
# the shim page is rendered by the server itself, so only the shell needs the web build
uc_install="$install"
install="$install && corepack pnpm build:artifacts"

if [ "$only" != artifacts ]; then
  uc_env=$(env_for usercontent "${USERCONTENT_ENV_FILE:-}")
fi
if [ "$only" != usercontent ]; then
  art_env=$(env_for artifacts "${ENV_FILE:-}")
fi
for entry in apps/artifacts/server/main.ts apps/artifacts/server/usercontent-main.ts; do
  [ -f "$entry" ] && continue
  [ -n "${DRY_RUN:-}" ] || { echo "missing $entry: this checkout has no artifacts service to deploy" >&2; exit 1; }
  echo "dry run: $entry is missing, so a real deploy would stop here" >&2
done
# node runs both services with type stripping only: a parameter property or an enum crash-loops them at start
[ ! -d apps/artifacts/server ] || node deploy/account/check-strip-types.mjs apps/artifacts/server shared apps/dashboard/server

if [ "$only" != artifacts ]; then
  run "${DEPLOY:-deploy}" . --name "dusk-usercontent$suffix" --domain "$uc_domain" --env-file "$uc_env" \
    --install "$uc_install" \
    --cmd 'set -a; . ./.env; set +a; DUSK_ARTIFACTS_USERCONTENT_PORT=$PORT exec /opt/node24/bin/node apps/artifacts/server/usercontent-main.ts'
fi
if [ "$only" != usercontent ]; then
  run "${DEPLOY:-deploy}" . --name "dusk-artifacts$suffix" --domain "$art_domain" --env-file "$art_env" \
    --install "$install" \
    --cmd 'set -a; . ./.env; set +a; mkdir -p "$DUSK_ARTIFACTS_DATA"; DUSK_ARTIFACTS_PORT=$PORT exec /opt/node24/bin/node apps/artifacts/server/main.ts'
fi
