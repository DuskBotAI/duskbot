#!/usr/bin/env bash
# puts a release together on this Mac when GitHub has no Mac for the Release run: that run's Linux and Windows files,
# this Mac's signed ones (scripts/release-mac-local.sh first) and the phone app, checked against scripts/release-assets.ts,
# signed and uploaded as a draft. run it from a clean checkout of the release commit; a rerun sends only what is missing.
#   scripts/release-by-hand.sh 0.2.51 --run <Release run id> [--apk <file>] [--dry-run]
# without --apk the last release's phone app is carried on. --dry-run stops before GitHub changes.
# env: DUSK_RELEASE_SIGNING_KEY (or its line in ~/.config/duskbot/dusk.env, never printed), DUSK_SOURCE_REPO.
set -euo pipefail

VERSION="${1:-}"; shift || true
RUN="" APK="" DRY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --run) RUN="${2:?}"; shift ;;
    --apk) APK="$(cd "$(dirname "${2:?}")" && pwd)/$(basename "$2")"; shift ;;
    --dry-run) DRY=1 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && -n "$RUN" ]] || { echo "usage: release-by-hand.sh <x.y.z> --run <Release run id> [--apk <file>] [--dry-run]" >&2; exit 2; }
cd "$(dirname "$0")/.."
SOURCE="${DUSK_SOURCE_REPO:-DuskBotAI/duskbot}"
TAG="v$VERSION" dir="$PWD/release/by-hand" sha=$(git rev-parse HEAD)

[ "$(node -p 'require("./package.json").version')" = "$VERSION" ] || { echo "this checkout is not $VERSION" >&2; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "the checkout has changes" >&2; exit 1; }
[ "$(gh run view "$RUN" --repo "$SOURCE" --json headSha --jq .headSha)" = "$sha" ] || { echo "run $RUN built another commit than $sha" >&2; exit 1; }
. apps/mobile/scripts/release-env.sh
dusk_env_load DUSK_RELEASE_SIGNING_KEY
[ -n "${DUSK_RELEASE_SIGNING_KEY:-}" ] || { echo "DUSK_RELEASE_SIGNING_KEY is not set, so no app would take the update" >&2; exit 1; }

mkdir -p "$dir"
for part in linux windows; do
  [ -e "$dir/.$part" ] && continue
  rm -rf "$dir/.part" && gh run download "$RUN" --repo "$SOURCE" --name "$part-release" --dir "$dir/.part"
  mv -f "$dir"/.part/* "$dir"/ && rmdir "$dir/.part" && touch "$dir/.$part"
done
(cd release && shasum -a 256 -c SHA256SUMS-mac && awk '{ print $2 }' SHA256SUMS-mac | while read -r file; do cp -f "$file" "$dir"/; done)
apk=(--carry-apk)
[ -z "$APK" ] || { cp -f "$APK" "$dir/DuskBot.apk"; apk=(); }
DUSK_RELEASE_SIGNING_KEY="$DUSK_RELEASE_SIGNING_KEY" node scripts/release-assets.ts "$VERSION" --dir "$dir" ${apk[@]+"${apk[@]}"}
if [ "$DRY" = 1 ]; then echo "dry run: $dir holds $TAG, nothing went to GitHub"; exit 0; fi

if ! draft=$(gh release view "$TAG" --repo "$SOURCE" --json isDraft --jq .isDraft 2>/dev/null); then
  node scripts/release-notes.ts "$VERSION" --to "$sha" --out "$dir/.notes" --offline
  gh release create "$TAG" --repo "$SOURCE" --target "$sha" --draft --title "dusk bot $VERSION" --notes-file "$dir/.notes/$VERSION.md"
  draft=true
fi
[ "$draft" = true ] || { echo "$TAG is already published" >&2; exit 1; }
unsent() {
  local have file
  have=$(gh release view "$TAG" --repo "$SOURCE" --json assets --jq '.assets[] | select(.state == "uploaded") | "\(.digest) \(.name)"') || return 1
  for file in "$dir"/*; do
    grep -qxF "sha256:$(shasum -a 256 "$file" | cut -c1-64) ${file##*/}" <<<"$have" || echo "$file"
  done
}
for _ in 1 2 3 4 5; do
  todo=$(unsent)
  [ -n "$todo" ] || break
  tr '\n' '\0' <<<"$todo" | xargs -0 -P 4 -I{} gh release upload "$TAG" --repo "$SOURCE" --clobber {} || true
done
todo=$(unsent)
[ -z "$todo" ] || { echo "the draft still lacks: ${todo//$dir\//}; run this again" >&2; exit 1; }
echo "the $TAG draft holds every file, each as it is here. publish it with:"
echo "  gh release edit $TAG --repo $SOURCE --draft=false --latest"
