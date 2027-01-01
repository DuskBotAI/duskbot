#!/usr/bin/env bash
# puts a published release where people download it: the installers on the public downloads repo's release (stable
# /releases/latest/download/ links), and the signed latest.json and SHA256SUMS on dusk.bot through the deployd landing
# site. run on the Mac after Release published v<version>.
#   scripts/publish-downloads.sh v0.1.142
# env: DUSK_DOWNLOADS_REPO (public, default DuskBotAI/duskbot-releases), DUSK_SOURCE_REPO (private, the
# release's home), SITE_DIR (default apps/site in this repo), DRY_RUN=1 to stop before uploading,
# DUSK_MANIFEST_FROM_RELEASE=1 to check against the release's own signed SHA256SUMS and latest.json (a locally signed mac build).
set -euo pipefail

TAG="${1:?usage: publish-downloads.sh v<version>}"
VERSION="${TAG#v}"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "not a release tag: $TAG" >&2; exit 2; }
SOURCE="${DUSK_SOURCE_REPO:-DuskBotAI/duskbot}"
DOWNLOADS="${DUSK_DOWNLOADS_REPO:-DuskBotAI/duskbot-releases}"
SITE="${SITE_DIR:-$(cd "$(dirname "$0")/.." && pwd)/apps/site}"
work=$(mktemp -d "${TMPDIR:-/tmp}/dusk-publish.XXXXXX")
trap 'rm -rf "$work"' EXIT

[ "$(gh release view "$TAG" --repo "$SOURCE" --json isDraft --jq .isDraft)" = false ] || { echo "$TAG is still a draft in $SOURCE; publish it first" >&2; exit 1; }
gh release download "$TAG" --repo "$SOURCE" --dir "$work/assets"

# the release run that built this tag left the signed manifest as its dusk-site artifact
sha=$(gh release view "$TAG" --repo "$SOURCE" --json targetCommitish --jq .targetCommitish)
sha=$(gh api "repos/$SOURCE/commits/$sha" --jq .sha)
run=$(gh run list --repo "$SOURCE" --workflow release.yml --json databaseId,headSha,conclusion --limit 50 \
  --jq "[.[] | select(.headSha == \"$sha\" and .conclusion == \"success\")][0].databaseId")
[ "${DUSK_MANIFEST_FROM_RELEASE:-0}" = 1 ] || { [ -n "$run" ] && [ "$run" != null ]; } || { echo "no successful Release run for $sha" >&2; exit 1; }
if [ "${DUSK_MANIFEST_FROM_RELEASE:-0}" = 1 ]; then
  # a mac build signed on this Mac (scripts/release-mac-local.sh) replaced the run's installers: the release's own
  # SHA256SUMS and latest.json (scripts/release-assets.ts, signed with the release key) vouch for them instead
  mkdir -p "$work/site"
  cp "$work/assets/SHA256SUMS" "$work/assets/latest.json" "$work/site/"
  node -e 'const fs=require("fs"),c=require("crypto");const m=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));const h=c.createHash("sha256").update(fs.readFileSync(process.argv[2])).digest("hex");if(!m.signature){console.error("latest.json is unsigned");process.exit(1)}if(m.sha256sums!==h){console.error("latest.json does not vouch for this SHA256SUMS");process.exit(1)}' "$work/site/latest.json" "$work/site/SHA256SUMS"
else
  gh run download "$run" --repo "$SOURCE" --name dusk-site --dir "$work/site"
fi

# the manifest must vouch for exactly these installers
(cd "$work/assets" && shasum -a 256 -c "$work/site/SHA256SUMS")
node -e 'const m=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); if (m.version!==process.argv[2]) { console.error(`latest.json is for ${m.version}`); process.exit(1); }' "$work/site/latest.json" "$VERSION"

# the phone app and the server/CLI package ride in every release (scripts/release-assets.ts), so self-hosters find them
for need in DuskBot.apk duskbot.tgz "duskbot-$VERSION.tgz"; do
  [ -s "$work/assets/$need" ] || { echo "$TAG has no $need: add it with scripts/release-assets.ts $VERSION --dir <folder> --pack-cli --carry-apk" >&2; exit 1; }
done

if [ "${DRY_RUN:-}" = 1 ]; then echo "dry run: verified $TAG (run $run); nothing uploaded"; exit 0; fi

gh repo view "$DOWNLOADS" --json visibility --jq .visibility | grep -qx PUBLIC || { echo "$DOWNLOADS must exist and be public" >&2; exit 1; }
gh release view "$TAG" --repo "$DOWNLOADS" >/dev/null 2>&1 || gh release create "$TAG" --repo "$DOWNLOADS" --draft --title "dusk bot $VERSION" --notes "dusk bot $VERSION. Download from https://dusk.bot/download"
# only what people and the apps fetch: the stable installer names the download page links to, the mac update zips and
# browser parts the apps fetch by version, the block maps their delta updates read, the checksums, and the signed latest.json (the apps' fallback when dusk.bot
# does not answer, at /releases/latest/download/latest.json); the versioned copies of the installers stay on the source release
shopt -s nullglob
keep=("$work"/assets/DuskBot{.dmg,-intel.dmg,-setup.exe,-amd64.deb,.AppImage,-windows.zip,.apk} "$work"/assets/DuskBot-"$VERSION"-{arm64,x64}.zip "$work"/assets/DuskBot-"$VERSION"-browser-darwin-*.zip "$work"/assets/DuskBot-"$VERSION"-*.blocks "$work"/assets/duskbot{,-"$VERSION"}.tgz)
shopt -u nullglob
[ "${#keep[@]}" -ge 7 ] || { echo "missing installers in $TAG: ${keep[*]##*/}" >&2; exit 1; }
keep+=("$work/site/SHA256SUMS" "$work/site/latest.json")
# /releases/latest/download/ follows whatever is public, so the release stays a draft until every file is there and
# matches; a run cut off part way sends only what is missing
unsent() {
  local have file
  have=$(gh release view "$TAG" --repo "$DOWNLOADS" --json assets --jq '.assets[] | select(.state == "uploaded") | "\(.digest) \(.name)"') || return 1
  for file in "${keep[@]}"; do
    grep -qxF "sha256:$(shasum -a 256 "$file" | cut -c1-64) ${file##*/}" <<<"$have" || echo "$file"
  done
}
todo=$(unsent)
[ -z "$todo" ] || tr '\n' '\0' <<<"$todo" | xargs -0 -P 4 -I{} gh release upload "$TAG" --repo "$DOWNLOADS" --clobber {} || true
todo=$(unsent)
[ -z "$todo" ] || { echo "$DOWNLOADS $TAG is not complete, so it stays unpublished: ${todo//$work\//}" >&2; exit 1; }
gh release edit "$TAG" --repo "$DOWNLOADS" --draft=false --latest

mkdir -p "$SITE/public/landing/releases/$VERSION"
cp "$work/site/latest.json" "$SITE/public/landing/releases/latest.json"
cp "$work/site/SHA256SUMS" "$SITE/public/landing/releases/$VERSION/SHA256SUMS"
(cd "$SITE" && ./deploy.sh landing)
curl -fsS "https://dusk.bot/releases/latest.json" | grep -q "\"version\": \"$VERSION\"" || { echo "dusk.bot does not announce $VERSION after the deploy" >&2; exit 1; }
echo "dusk.bot announces $VERSION"

# dusk.bot keeps its own copy of the installers and update zips (the apps fall back to it when GitHub fails)
"$(dirname "$0")/mirror-release.sh" "$TAG"
