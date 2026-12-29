#!/usr/bin/env bash
# Builds the signed beta APK people install by hand, and prints where it is.
#
#   DUSK_ANDROID_VERSION_CODE=3 DUSK_ANDROID_VERSION_NAME=0.2.1 apps/android-native/scripts/build-beta.sh
#
# The key comes from ANDROID_UPLOAD_* in the environment, else from ~/.config/duskbot/dusk.env, as the current app's
# scripts read it. Values are never printed. Push is on only when app/google-services.json (or
# DUSK_ANDROID_GOOGLE_SERVICES) lists bot.dusk.mobile.beta.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
app=$(cd "$here/.." && pwd)
repo=$(cd "$app/../.." && pwd)
. "$repo/apps/mobile/scripts/release-env.sh"
keys=(ANDROID_UPLOAD_KEYSTORE_PATH ANDROID_UPLOAD_KEY_ALIAS ANDROID_UPLOAD_STORE_PASSWORD ANDROID_UPLOAD_KEY_PASSWORD)
dusk_env_load "${keys[@]}"
for key in "${keys[@]}"; do [ -n "${!key:-}" ] || { echo "error: $key is not set, so the APK would be unsigned" >&2; exit 1; }; done
[ -f "$ANDROID_UPLOAD_KEYSTORE_PATH" ] || { echo "error: ANDROID_UPLOAD_KEYSTORE_PATH points at a file that does not exist" >&2; exit 1; }

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export DUSK_ANDROID_CHANNEL=beta DUSK_ANDROID_ABIS="${DUSK_ANDROID_ABIS:-arm64-v8a,armeabi-v7a}"
if [ -n "${DUSK_ANDROID_GOOGLE_SERVICES:-}" ]; then install -m 644 "$DUSK_ANDROID_GOOGLE_SERVICES" "$app/app/google-services.json"; fi
grep -qsE '"package_name": *"bot\.dusk\.mobile\.beta"' "$app/app/google-services.json" ||
  echo "note: no google-services.json with bot.dusk.mobile.beta, so this build has no notifications and says so in Settings" >&2

# the configuration cache would keep the key's passwords on disk
(cd "$app" && ./gradlew --no-configuration-cache -q :app:assembleRelease)
apk="$app/app/build/outputs/apk/release/app-release.apk"
tools=$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)
"${tools}apksigner" verify --print-certs "$apk" | sed -n '/certificate SHA-256/p'
"${tools}aapt2" dump badging "$apk" | sed -n 1p
echo "$apk"
