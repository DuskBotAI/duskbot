#!/usr/bin/env bash
# deploy the dusk.bot site server with the deploy CLI. safe to rerun; a rerun is also how
# install.sh gets refreshed. dusk.bot itself is the account service (deploy/account/deploy.sh production in the
# Dusk Bot repo), which proxies every non-account path to this app on 127.0.0.1:3103; app., dev. and www. are its
# aliases and redirect. preview.dusk.bot (deploy/account/deploy.sh preview) proxies to dusk-preview the same way.
#   apps/site/deploy.sh landing    # dusk-landing, reached through dusk.bot
#   apps/site/deploy.sh preview    # dusk-preview, reached through preview.dusk.bot: the full site, never indexed
#   apps/site/deploy.sh [all]      # both
# a landing deploy then pings indexnow with the pages that changed (seo/jobs/indexnow.mjs)
# launched 2026-11-16: landing deploys ship the full site; DUSK_WAITLIST_HOME=1 brings back the waitlist-only stage, which
# keeps only the waitlist at /, its files, the privacy, terms and cookies pages (sign-in links to them), help and
# account deletion (the app stores link to them), the download page (unlisted, handed to invited people), the license
# page (the LICENSE notice links to it) and the own server guide (the installer prints its address), and the server sends every other page to / (DUSK_HOME_ONLY). at launch deploy it with DUSK_WAITLIST_HOME=0 for the full site.
# DUSK_REPO is the Dusk Bot checkout (pages read docs/legal there); INSTALLER overrides where install.sh comes from.
# the landing app's env (mongodb + brevo for the waitlist, names in .env.example) is built from the [landing] part of
# ~/.config/duskbot/dusk.env by deploy/env.mjs in the Dusk Bot repo; LANDING_ENV sends a ready env file instead. with
# neither, the env already on the server stays. the preview app keeps the env already on the server.
set -euo pipefail
[ -z "${DUSK_SEO_DRAFT:-}" ] || { echo "error: DUSK_SEO_DRAFT is for checking words, never for a deploy" >&2; exit 1; }

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DUSK_REPO="${DUSK_REPO:-$(cd "$HERE/../.." && pwd)}"
INSTALLER="${INSTALLER:-$DUSK_REPO/apps/link-service/install.sh}"
LANDING_ENV="${LANDING_ENV:-}"
DUSK_ENV="${DUSK_ENV:-$HOME/.config/duskbot/dusk.env}"
DEPLOY="${DEPLOY:-deploy}"
WHICH="${1:-all}"

WAITLIST="${DUSK_WAITLIST_HOME:-0}"

# which, app name, domain, waitlist home (1 = dusk.bot before launch), env from dusk.env
SITES=(
  "landing dusk-landing dusk-landing.apps.siddz.com $WAITLIST 1"
  "preview dusk-preview dusk-preview.apps.siddz.com 0 0"
)

stage=$(mktemp -d "${TMPDIR:-/tmp}/dusk-sites.XXXXXX")
# the committed build stays the full site; it is put back once a waitlist build has been staged
trap 'rm -rf "$stage"; if [ "${RESTORE:-0}" = 1 ]; then node "$HERE/build-pages.mjs" "$DUSK_REPO" > /dev/null; fi' EXIT
[ -f "$INSTALLER" ] || { echo "error: installer not found at $INSTALLER" >&2; exit 1; }
# never ship an older release than dusk.bot or the downloads repo already announce (DUSK_RELEASE_SYNC=0 skips)
node "$DUSK_REPO/scripts/site-release-files.ts" "$HERE"

ran=0
for row in "${SITES[@]}"; do
  read -r which name domain waitlist useenv <<<"$row"
  [ "$WHICH" = all ] || [ "$WHICH" = "$which" ] || continue
  # the pages and the legal drafts (docs/legal in the Dusk Bot repo) become the site's html
  [ "$waitlist" = 1 ] && RESTORE=1
  DUSK_WAITLIST_HOME="$waitlist" node "$HERE/build-pages.mjs" "$DUSK_REPO"
  # no deploy with a link, picture or anchor that leads nowhere
  node "$HERE/check-links.mjs"
  # no deploy with a sitemap address google would not index (a redirect, noindex, a thin or empty page)
  [ "$waitlist" = 1 ] || node "$HERE/check-index.mjs"
  dir="$stage/$name"
  mkdir -p "$dir/public"
  cp "$HERE/server.js" "$HERE/release-mirror.js" "$HERE/waitlist-store.js" "$HERE/waitlist-mongo.js" "$HERE/unsubscribe.js" "$HERE/package.json" "$HERE/package-lock.json" "$dir/"
  # the live status pages: what the server runs, not the build's half or the tests
  mkdir -p "$dir/status" "$dir/seo"
  cp "$HERE"/status/{index,poller,reader,parse,compute,catalog,render}.js "$dir/status/"
  cp "$HERE/seo/page-markdown.mjs" "$dir/seo/"
  # the pages made from data (catalog/README.md): the engine's server half, and each family without its tests and build scripts
  mkdir -p "$dir/catalog"
  cp "$HERE"/catalog/{index,config,worker,host,page,state,news}.js "$HERE/catalog/pace.json" "$dir/catalog/"
  cp "$HERE/seo/indexnow-key.txt" "$dir/seo/"
  for family in statusbook models mcpbook; do
    [ -f "$HERE/$family/index.js" ] || continue
    cp -R "$HERE/$family" "$dir/$family"
    find "$dir/$family" \( -name '*test*' -o -name '*.md' -o -name '*.map' \) -prune -exec rm -rf {} +
  done
  cp -R "$HERE/public/landing" "$dir/public/landing"
  cp "$INSTALLER" "$dir/public/landing/install.sh"
  cp "$HERE/install-mac.sh" "$dir/public/landing/install-mac.sh"
  (cd "$dir/public/landing" && shasum -a 256 install.sh > install.sh.sha256)
  echo "$name: install.sh from $INSTALLER ($(shasum -a 256 "$INSTALLER" | cut -c1-12))"
  vars=""
  if [ "$waitlist" = 1 ]; then
    # dusk.bot is the waitlist only: every other page, the search index files and the redirect list go; the server
    # sends any page that is not here to /
    pub="$dir/public/landing"
    find "$pub" -name '*.html' ! -path "$pub/index.html" ! -path "$pub/privacy/index.html" ! -path "$pub/terms/index.html" ! -path "$pub/cookies/index.html" ! -path "$pub/license/index.html" ! -path "$pub/docs/your-own-server/index.html" ! -path "$pub/contact/index.html" ! -path "$pub/delete-account/index.html" ! -path "$pub/download/index.html" -delete
    rm -rf "$pub/sitemaps" "$pub/docs/search.json" "$pub/_redirects.json" "$pub/_gone.json" "$pub/llms.txt"
    find "$pub" -maxdepth 1 -regex '.*/[0-9a-f]\{32\}\.txt' -delete
    find "$pub" -type d -empty -delete
    printf 'User-agent: *\nAllow: /\n\nSitemap: https://dusk.bot/sitemap.xml\n' > "$pub/robots.txt"
    { printf '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
      for p in / /privacy /terms /cookies /license /contact /delete-account; do printf '  <url><loc>https://dusk.bot%s</loc></url>\n' "$p"; done
      printf '</urlset>\n'; } > "$pub/sitemap.xml"
    vars="DUSK_HOME_ONLY=1"
  fi
  # one data folder for both, outside the app folder so a deploy keeps it, and never the one of the shell that deploys. only dusk.bot fills it; the preview reads along
  # and asks nobody. DUSK_CATALOG=0 in the app's env turns these pages off
  [ "$waitlist" = 1 ] || vars="DUSK_CATALOG_DIR=/var/lib/dusk-catalog"
  # only dusk.bot tells search engines of a big outage (catalog/news.js)
  [ "$which" = landing ] && [ "$waitlist" = 0 ] && vars="$vars DUSK_CATALOG_NEWS=1"
  # the preview is a staging copy: search engines only see dusk.bot
  [ "$which" = preview ] && vars="$vars DUSK_NO_INDEX=1 DUSK_CATALOG=still"
  envargs=()
  if [ "$useenv" = 1 ]; then
    env="$LANDING_ENV"
    if [ -z "$env" ] && [ -f "$DUSK_ENV" ]; then
      env="$stage/landing.env"
      DUSK_ENV="$DUSK_ENV" node "$DUSK_REPO/deploy/env.mjs" landing "$env"
    fi
    [ -n "$env" ] && [ -f "$env" ] && envargs=(--env-file "$env")
  fi
  "$DEPLOY" "$dir" --name "$name" --domain "$domain" --install "npm install --omit=dev --no-audit --no-fund" ${envargs[@]+"${envargs[@]}"} \
    --cmd "set -a; [ -f ./.env ] && . ./.env; set +a; exec env $vars node server.js landing"
  ran=1
  # tell indexnow (bing, yandex, seznam, naver, yep) which pages are new, changed or gone, once dusk.bot serves them.
  # seo/indexnow-sent.json then holds what was sent: commit it. a failed ping never fails the deploy. DUSK_INDEXNOW=0 skips
  if [ "$which" = landing ] && [ "$waitlist" = 0 ] && [ "${DUSK_INDEXNOW:-1}" = 1 ]; then
    sleep "${DUSK_INDEXNOW_WAIT:-20}"
    node "$HERE/seo/jobs/indexnow.mjs" --send || echo "warning: the indexnow ping failed (see above); rerun: node apps/site/seo/jobs/indexnow.mjs --send" >&2
  fi
done
[ "$ran" = 1 ] || { echo "usage: $0 [all|landing|preview]" >&2; exit 2; }
