#!/usr/bin/env bash
# Archives the native iPhone app with its watch app for the App Store, headlessly.
#
#   apps/ios-native/scripts/build-release.sh --check      say which signing pieces are present, build nothing
#   apps/ios-native/scripts/build-release.sh --unsigned   archive with signing off, then the gates that need no signature
#   apps/ios-native/scripts/build-release.sh              signed archive + .ipa in build/release, then every gate
#   apps/ios-native/scripts/build-release.sh --upload     the same, then uploads that archive to App Store Connect
#
# The distribution key and certificate go into a throwaway keychain deleted on exit, never the login keychain. The six
# App Store profiles are looked up by name where Xcode keeps them. From the environment, else dusk.env:
#   APPLE_TEAM_ID                                            the 10 character team id
#   APPLE_DISTRIBUTION_KEY_PATH, APPLE_DISTRIBUTION_CERT_PATH  default ~/.config/duskbot/apple/apple-distribution.{key,cer}
#   APPLE_API_KEY_ID, APPLE_API_ISSUER, APPLE_API_KEY_PATH   the App Store Connect API key, for --upload only
# DUSK_IOS_BUILD_NUMBER   default a UTC timestamp yymmddHHMM (every upload needs a higher one)
# DUSK_IOS_DERIVED_DATA   default build/DerivedData
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
native=$(cd "$here/.." && pwd)
project="$native/DuskBot.xcodeproj"
out="$native/build/release"
derived="${DUSK_IOS_DERIVED_DATA:-$native/build/DerivedData}"
apple="$HOME/.config/duskbot/apple"
mode=export
case "${1:-}" in
  --check) mode=check ;; --upload) mode=upload ;; --unsigned) mode=unsigned ;; "") ;;
  *) echo "usage: $0 [--check|--unsigned|--upload]" >&2; exit 2 ;;
esac

# target | bundle id | App Store profile name
bundles="DuskBot|bot.dusk.mobile|dusk native app App Store
DuskWidgets|bot.dusk.mobile.widgets|dusk native widgets App Store
DuskShare|bot.dusk.mobile.share|dusk native share App Store
DuskNotifications|bot.dusk.mobile.notifications|dusk native notifications App Store
DuskWatch|bot.dusk.mobile.watchkitapp|dusk native watchkitapp App Store
DuskWatchComplications|bot.dusk.mobile.watchkitapp.complications|dusk native watchkitapp.complications App Store"

. "$native/../mobile/scripts/release-env.sh"
dusk_env_load APPLE_TEAM_ID APPLE_API_KEY_ID APPLE_API_ISSUER APPLE_API_KEY_PATH \
  APPLE_DISTRIBUTION_KEY_PATH APPLE_DISTRIBUTION_CERT_PATH
key_file="${APPLE_DISTRIBUTION_KEY_PATH:-$apple/apple-distribution.key}"
cer_file="${APPLE_DISTRIBUTION_CERT_PATH:-$apple/apple-distribution.cer}"

# no doubled slash: the keychain path goes into an xcconfig, where // starts a comment
tmp="${TMPDIR:-/tmp}"
work=$(mktemp -d "${tmp%/}/dusk-ios-native.XXXXXX")
keychain=""
original_keychains=()
cleanup() {
  if [ -n "$keychain" ]; then
    if [ "${#original_keychains[@]}" -gt 0 ]; then security list-keychains -d user -s "${original_keychains[@]}" 2>/dev/null || true; fi
    security delete-keychain "$keychain" 2>/dev/null || true
  fi
  rm -rf "$work"
}
trap cleanup EXIT

problems=()
present() { if [ "$2" = yes ]; then echo "  ok       $1"; else echo "  missing  $1"; problems+=("$1${3:+: $3}"); fi; }
yes_if() { if "$@" >/dev/null 2>&1; then echo yes; else echo no; fi; }

: > "$work/profiles"
for dir in "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles" "$HOME/Library/MobileDevice/Provisioning Profiles"; do
  for file in "$dir"/*.mobileprovision; do
    [ -f "$file" ] || continue
    security cms -D -i "$file" > "$work/profile.plist" 2>/dev/null || continue
    [ "$(plutil -extract ExpirationDate raw "$work/profile.plist")" \> "$(date -u +%Y-%m-%dT%H:%M:%SZ)" ] || continue
    plutil -extract Name raw "$work/profile.plist" >> "$work/profiles"
  done
done

echo "== signing pieces"
present "APPLE_TEAM_ID" "$(yes_if test -n "${APPLE_TEAM_ID:-}")" "set it in dusk.env"
present "distribution key" "$(yes_if test -f "$key_file")" "$key_file"
present "distribution certificate" "$(yes_if test -f "$cer_file")" "$cer_file"
present "certificate valid for 30 more days" "$(yes_if openssl x509 -checkend 2592000 -noout -inform DER -in "$cer_file")"
while IFS='|' read -r _ id name; do
  present "profile \"$name\" ($id)" "$(yes_if grep -qxF "$name" "$work/profiles")" "install it for $id"
done <<< "$bundles"
api_key=no
if [ -n "${APPLE_API_KEY_ID:-}" ] && [ -n "${APPLE_API_ISSUER:-}" ] && [ -f "${APPLE_API_KEY_PATH:-/nonexistent}" ]; then api_key=yes; fi
if [ "$mode" = upload ] || [ "$mode" = check ]; then present "App Store Connect API key (--upload only)" "$api_key"; fi

echo "== build settings"
settings=$(xcodebuild -project "$project" -scheme DuskBot -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath "$derived" -showBuildSettings 2>/dev/null)
present "Release compiles without DEBUG or DUSK_PERF" \
  "$(if [ -n "$settings" ] && ! grep -E '^ *(SWIFT_ACTIVE_COMPILATION_CONDITIONS|GCC_PREPROCESSOR_DEFINITIONS|OTHER_SWIFT_FLAGS) =' <<< "$settings" | grep -qE 'DEBUG|DUSK_PERF'; then echo yes; else echo no; fi)"

if [ "$mode" = unsigned ]; then problems=(); fi
if [ ${#problems[@]} -gt 0 ]; then
  printf 'missing: %s\n' "${problems[@]}" >&2
  echo "nothing was built; see docs/store-launch.md, Version 2.0" >&2
  exit 1
fi
if [ "$mode" = check ]; then echo "ready to archive"; exit 0; fi

build_number="${DUSK_IOS_BUILD_NUMBER:-$(date -u +%y%m%d%H%M)}"
archive="$out/dusk-bot.xcarchive"
mkdir -p "$out"
rm -rf "$archive" "$out/export"
echo "== archive (build $build_number, commit $(git -C "$native" rev-parse --short HEAD)$(git -C "$native" diff --quiet HEAD -- . || echo ' with uncommitted changes'))"

archive_app() {
  xcodebuild -quiet -project "$project" -scheme DuskBot -configuration Release -destination 'generic/platform=iOS' \
    -derivedDataPath "$derived" -onlyUsePackageVersionsFromResolvedFile -archivePath "$archive" "$@" archive
}

if [ "$mode" = unsigned ]; then
  archive_app CURRENT_PROJECT_VERSION="$build_number" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO
  node "$here/release-gate.mjs" "$archive/Products/Applications/DuskBot.app" --unsigned --build "$build_number"
  echo "unsigned archive (cannot be uploaded): $archive"
  exit 0
fi

p12_password=$(openssl rand -hex 24)
openssl x509 -inform DER -in "$cer_file" -out "$work/cert.pem" 2>/dev/null || cp "$cer_file" "$work/cert.pem"
# macOS `security import` cannot read OpenSSL 3's default AES PKCS12
(umask 077; openssl pkcs12 -export -inkey "$key_file" -in "$work/cert.pem" -name "dusk bot distribution" \
  -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1 -passout "pass:$p12_password" -out "$work/dist.p12")
while IFS= read -r line; do
  line="${line#"${line%%[![:space:]]*}"}"; line="${line%\"}"; line="${line#\"}"
  [ -n "$line" ] && original_keychains+=("$line")
done < <(security list-keychains -d user)
keychain="$work/dusk-ios-signing.keychain-db"
kc_password=$(openssl rand -hex 24)
security create-keychain -p "$kc_password" "$keychain"
security set-keychain-settings -lut 21600 "$keychain"
security unlock-keychain -p "$kc_password" "$keychain"
security import "$work/dist.p12" -k "$keychain" -f pkcs12 -P "$p12_password" -T /usr/bin/codesign -T /usr/bin/security >/dev/null
if [ -f "$apple/AppleWWDRCAG3.cer" ]; then security import "$apple/AppleWWDRCAG3.cer" -k "$keychain" >/dev/null 2>&1 || true; fi
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$kc_password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain" "${original_keychains[@]}"
security find-identity -v -p codesigning "$keychain" | grep -q '"Apple Distribution' \
  || { echo "error: no valid Apple Distribution identity (certificate and key do not match?)" >&2; exit 1; }

# an xcconfig override reaches every target, so each one looks its own profile up by target name
{
  echo "CODE_SIGN_STYLE = Manual"
  echo "CODE_SIGN_IDENTITY = Apple Distribution"
  echo "DEVELOPMENT_TEAM = $APPLE_TEAM_ID"
  echo "OTHER_CODE_SIGN_FLAGS = --keychain $keychain"
  echo "CURRENT_PROJECT_VERSION = $build_number"
  echo 'PROVISIONING_PROFILE_SPECIFIER = $(DUSK_PROFILE_$(TARGET_NAME))'
  while IFS='|' read -r target _ name; do echo "DUSK_PROFILE_$target = $name"; done <<< "$bundles"
} > "$work/signing.xcconfig"
archive_app -xcconfig "$work/signing.xcconfig"

export_archive() {
  local options="$work/export-$1.plist"
  {
    echo '<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">'
    echo "<plist version=\"1.0\"><dict><key>method</key><string>app-store-connect</string><key>destination</key><string>$1</string>"
    echo "<key>teamID</key><string>$APPLE_TEAM_ID</string><key>signingStyle</key><string>manual</string>"
    echo "<key>signingCertificate</key><string>Apple Distribution</string><key>uploadSymbols</key><true/>"
    echo "<key>manageAppVersionAndBuildNumber</key><false/><key>testFlightInternalTestingOnly</key><false/><key>provisioningProfiles</key><dict>"
    while IFS='|' read -r _ id name; do echo "<key>$id</key><string>$name</string>"; done <<< "$bundles"
    echo "</dict></dict></plist>"
  } > "$options"
  shift
  xcodebuild -quiet -exportArchive -archivePath "$archive" -exportOptionsPlist "$options" "$@"
}

echo "== export"
export_archive export -exportPath "$out/export"
ipa=$(ls "$out/export"/*.ipa | head -1)
mkdir "$work/ipa" && ditto -x -k "$ipa" "$work/ipa"
echo "== gates"
node "$here/release-gate.mjs" "$work/ipa/Payload/DuskBot.app" --build "$build_number" --team "$APPLE_TEAM_ID"

if [ "$mode" = upload ]; then
  echo "== upload"
  export_archive upload -exportPath "$work/upload" \
    -authenticationKeyPath "$APPLE_API_KEY_PATH" -authenticationKeyID "$APPLE_API_KEY_ID" -authenticationKeyIssuerID "$APPLE_API_ISSUER"
  echo "uploaded build $build_number; then: node apps/mobile/scripts/asc.mjs status"
else
  echo "$ipa"
  echo "build $build_number, $(du -h "$ipa" | cut -f1 | tr -d ' '); nothing was uploaded"
fi
