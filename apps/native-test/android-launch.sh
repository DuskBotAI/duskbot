#!/bin/sh
# usage: android-launch.sh [launch|pair|shot [name]|record-start [name]|record-stop|stop]
# env: ANDROID_SERIAL (default emulator-5584), ANDROID_PKG (default bot.dusk.mobile)
DIR=$(cd "$(dirname "$0")" && pwd)
SERIAL=${ANDROID_SERIAL:-emulator-5584}
PKG=${ANDROID_PKG:-bot.dusk.mobile}
SHOTS="$DIR/shots"
mkdir -p "$SHOTS"
fx() { node "$DIR/fixture.mjs" get "$1"; }
adbd() { adb -s "$SERIAL" "$@"; }
cmd=${1:-launch}
case "$cmd" in
  launch)
    URL=$(fx android.url) || exit 1
    TOKEN=$(fx android.token) || exit 1
    COMP=$(adbd shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER "$PKG" | tail -n 1 | tr -d '\r')
    case "$COMP" in */*) ;; *) COMP="$PKG/.MainActivity" ;; esac
    adbd shell am force-stop "$PKG"
    adbd shell am start -n "$COMP" --es duskUrl "$URL" --es duskToken "$TOKEN" ;;
  pair)
    adbd shell am start -a android.intent.action.VIEW -d "'$(fx pairing.link)'" "$PKG" ;;
  shot)
    OUT="$SHOTS/${2:-android-$(date +%H%M%S)}.png"
    adbd exec-out screencap -p >"$OUT" && echo "$OUT" ;;
  record-start)
    OUT="$SHOTS/${2:-android-$(date +%H%M%S)}.mp4"
    echo "$OUT" >"$SHOTS/.android-record.path"
    adbd shell "screenrecord --time-limit 180 /sdcard/dusk-fixture-rec.mp4" >/dev/null 2>&1 &
    echo "$OUT" ;;
  record-stop)
    [ -f "$SHOTS/.android-record.path" ] || { echo "no recording" >&2; exit 1; }
    adbd shell "pkill -INT screenrecord" >/dev/null 2>&1
    sleep 2
    adbd pull /sdcard/dusk-fixture-rec.mp4 "$(cat "$SHOTS/.android-record.path")" >/dev/null && adbd shell rm /sdcard/dusk-fixture-rec.mp4
    cat "$SHOTS/.android-record.path"; rm -f "$SHOTS/.android-record.path" ;;
  stop)
    adbd shell am force-stop "$PKG" ;;
  *) echo "usage: $0 launch|pair|shot [name]|record-start [name]|record-stop|stop" >&2; exit 2 ;;
esac
