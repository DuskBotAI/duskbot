#!/bin/sh
# usage: ios-launch.sh [launch|pair|shot [name]|record-start [name]|record-stop|terminate]
# env: IOS_UDID (default booted), IOS_BUNDLE (default bot.dusk.mobile)
DIR=$(cd "$(dirname "$0")" && pwd)
DEV=${IOS_UDID:-booted}
BUNDLE=${IOS_BUNDLE:-bot.dusk.mobile}
SHOTS="$DIR/shots"
mkdir -p "$SHOTS"
fx() { node "$DIR/fixture.mjs" get "$1"; }
cmd=${1:-launch}
case "$cmd" in
  launch)
    URL=$(fx ios.url) || exit 1
    TOKEN=$(fx ios.token) || exit 1
    xcrun simctl terminate "$DEV" "$BUNDLE" >/dev/null 2>&1
    xcrun simctl launch "$DEV" "$BUNDLE" -duskURL "$URL" -duskToken "$TOKEN" ;;
  pair)
    xcrun simctl openurl "$DEV" "$(fx pairing.link)" ;;
  shot)
    OUT="$SHOTS/${2:-ios-$(date +%H%M%S)}.png"
    xcrun simctl io "$DEV" screenshot "$OUT" >/dev/null 2>&1 && echo "$OUT" ;;
  record-start)
    OUT="$SHOTS/${2:-ios-$(date +%H%M%S)}.mp4"
    xcrun simctl io "$DEV" recordVideo --force "$OUT" >"$SHOTS/.ios-record.log" 2>&1 &
    echo $! >"$SHOTS/.ios-record.pid"
    echo "$OUT" ;;
  record-stop)
    [ -f "$SHOTS/.ios-record.pid" ] || { echo "no recording" >&2; exit 1; }
    kill -INT "$(cat "$SHOTS/.ios-record.pid")" 2>/dev/null
    rm -f "$SHOTS/.ios-record.pid" ;;
  terminate)
    xcrun simctl terminate "$DEV" "$BUNDLE" ;;
  *) echo "usage: $0 launch|pair|shot [name]|record-start [name]|record-stop|terminate" >&2; exit 2 ;;
esac
