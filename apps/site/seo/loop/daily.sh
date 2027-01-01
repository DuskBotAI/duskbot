#!/usr/bin/env bash
# the seo loop's day, started by the timer in seo/loop/systemd. it never works in the checkout it is started from: it makes
# a fresh copy of the loop's branch (or of main, the first time), runs the day in it and throws the copy away, so a run
# that dies leaves nothing behind. what it reads from the environment: seo/loop/README.md
set -euo pipefail
repo="${DUSK_SEO_REPO:?set DUSK_SEO_REPO to a clone of the dusk bot repo}"
state="${DUSK_SEO_STATE:-$HOME/.local/state/dusk-seo-loop}"
branch="${DUSK_SEO_BRANCH:-seo/auto}"; base="${DUSK_SEO_BASE:-main}"
export DUSK_SEO_REPO="$repo" DUSK_SEO_STATE="$state" DUSK_SEO_BRANCH="$branch" DUSK_SEO_BASE="$base"
if [ -f "$state/STOP" ]; then echo "stopped by $state/STOP; delete that file to start again"; exit 0; fi
mkdir -p "$state/runs"
git -C "$repo" fetch --quiet --prune origin || { echo "NEEDS A PERSON: could not fetch the repo in $repo"; exit 2; }
# copies left by runs that were cut off
for old in $(find "$state/runs" -mindepth 1 -maxdepth 1 -type d -mtime +1 -name '20*'); do git -C "$repo" worktree remove --force "$old" 2> /dev/null || true; done
from="origin/$branch"; git -C "$repo" rev-parse --verify --quiet "$from" > /dev/null || from="origin/$base"
run="$state/runs/$(date +%Y%m%d-%H%M%S)-$$"
trap 'git -C "$repo" worktree remove --force "$run" 2> /dev/null || true; git -C "$repo" worktree prune' EXIT
git -C "$repo" worktree add --quiet --detach "$run" "$from"
[ -f "$run/apps/site/seo/loop/run.mjs" ] || { echo "NEEDS A PERSON: the loop is not on $from yet; merge it into $base first"; exit 2; }
# not exec: the trap still has to clean up
code=0; node "$run/apps/site/seo/loop/run.mjs" "$@" || code=$?
# then the pages made from data (apps/site/catalog/README.md), whatever became of the day above. it never holds that day up
job="$run/apps/site/catalog/loop.mjs"
if [ $# -eq 0 ] && [ -n "${DUSK_CATALOG_DIR:-}" ] && [ -f "$job" ]; then
  timeout 1800 node "$job" || { [ "$code" -ne 0 ] || code=2; echo "the catalog job did not end well, see above"; }
fi
exit "$code"
