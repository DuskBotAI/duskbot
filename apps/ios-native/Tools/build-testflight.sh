#!/usr/bin/env bash
# Archives the native iPhone + Watch app with App Store signing and uploads it to App Store Connect (TestFlight).
#   apps/ios-native/Tools/build-testflight.sh            archive + export an .ipa
#   apps/ios-native/Tools/build-testflight.sh --upload   archive + upload
# Needs the profiles from `node apps/ios-native/Tools/testflight.mjs profiles ~/.config/duskbot/apple/native` and the
# Apple Distribution key and certificate in ~/.config/duskbot/apple. The key goes into a throwaway keychain deleted on
# exit. Build number: DUSK_IOS_BUILD_NUMBER, default a UTC timestamp.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
proj="$here/.."
apple="$HOME/.config/duskbot/apple"
profiles="$apple/native"
mode=export; [ "${1:-}" = --upload ] && mode=upload
. "$here/../../mobile/scripts/release-env.sh" 2>/dev/null || { echo "needs apps/mobile/scripts/release-env.sh (on dev)" >&2; exit 1; }
dusk_env_load APPLE_TEAM_ID APPLE_API_KEY_ID APPLE_API_ISSUER APPLE_API_KEY_PATH
build="${DUSK_IOS_BUILD_NUMBER:-$(date -u +%y%m%d%H%M)}"
out="${TMPDIR:-/tmp}/dusk-native-$build"; mkdir -p "$out"
work=$(mktemp -d); keychain="$work/signing.keychain-db"; originals=()
cleanup() {
  [ "${#originals[@]}" -gt 0 ] && security list-keychains -d user -s "${originals[@]}" 2>/dev/null || true
  security delete-keychain "$keychain" 2>/dev/null || true; rm -rf "$work"
}
trap cleanup EXIT
p12pw=$(openssl rand -hex 24); kcpw=$(openssl rand -hex 24)
openssl x509 -inform DER -in "$apple/apple-distribution.cer" -out "$work/cert.pem"
openssl pkcs12 -export -inkey "$apple/apple-distribution.key" -in "$work/cert.pem" -name dusk -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1 -passout "pass:$p12pw" -out "$work/dist.p12"
while IFS= read -r l; do l="${l#"${l%%[![:space:]]*}"}"; l="${l%\"}"; l="${l#\"}"; [ -n "$l" ] && originals+=("$l"); done < <(security list-keychains -d user)
security create-keychain -p "$kcpw" "$keychain"; security unlock-keychain -p "$kcpw" "$keychain"
security import "$work/dist.p12" -k "$keychain" -f pkcs12 -P "$p12pw" -T /usr/bin/codesign >/dev/null
security import "$apple/AppleWWDRCAG3.cer" -k "$keychain" >/dev/null 2>&1 || true
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$kcpw" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain" "${originals[@]}"
security find-identity -v -p codesigning "$keychain" | grep -q "Apple Distribution" || { echo "no Apple Distribution identity" >&2; exit 1; }

name_of() { # install a profile, print its name
  security cms -D -i "$1" > "$work/p.plist"; local uuid; uuid=$(plutil -extract UUID raw "$work/p.plist")
  for d in "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles" "$HOME/Library/MobileDevice/Provisioning Profiles"; do mkdir -p "$d" && cp "$1" "$d/$uuid.mobileprovision"; done
  plutil -extract Name raw "$work/p.plist"
}
p_app=$(name_of "$profiles/bot.dusk.mobile.mobileprovision"); p_wid=$(name_of "$profiles/bot.dusk.mobile.widgets.mobileprovision")
p_shr=$(name_of "$profiles/bot.dusk.mobile.share.mobileprovision"); p_not=$(name_of "$profiles/bot.dusk.mobile.notifications.mobileprovision")
p_wat=$(name_of "$profiles/bot.dusk.mobile.watchkitapp.mobileprovision"); p_cmp=$(name_of "$profiles/bot.dusk.mobile.watchkitapp.complications.mobileprovision")

archive="$out/dusk.xcarchive"
xcodebuild -quiet -project "$proj/DuskBot.xcodeproj" -scheme DuskBot -configuration Release -destination 'generic/platform=iOS' -archivePath "$archive" \
  DEVELOPMENT_TEAM="$APPLE_TEAM_ID" CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="Apple Distribution" CURRENT_PROJECT_VERSION="$build" \
  DUSK_PROFILE_APP="$p_app" DUSK_PROFILE_WIDGETS="$p_wid" DUSK_PROFILE_SHARE="$p_shr" DUSK_PROFILE_NOTIFICATIONS="$p_not" \
  DUSK_PROFILE_WATCH="$p_wat" DUSK_PROFILE_COMPLICATIONS="$p_cmp" OTHER_CODE_SIGN_FLAGS="--keychain $keychain" archive

ents=$(codesign -d --entitlements :- "$archive/Products/Applications/DuskBot.app" 2>/dev/null || true)
for k in aps-environment com.apple.developer.applesignin com.apple.security.application-groups com.apple.developer.associated-domains; do
  echo "$ents" | grep -q "$k" || { echo "error: the signed app lacks $k" >&2; exit 1; }
done
echo "$ents" | grep -A1 aps-environment | grep -q production || { echo "error: aps-environment is not production" >&2; exit 1; }
echo "signed entitlements ok (build $build)"

cat > "$out/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>teamID</key><string>$APPLE_TEAM_ID</string>
<key>signingStyle</key><string>manual</string>
<key>signingCertificate</key><string>Apple Distribution</string>
<key>provisioningProfiles</key><dict>
<key>bot.dusk.mobile</key><string>$p_app</string>
<key>bot.dusk.mobile.widgets</key><string>$p_wid</string>
<key>bot.dusk.mobile.share</key><string>$p_shr</string>
<key>bot.dusk.mobile.notifications</key><string>$p_not</string>
<key>bot.dusk.mobile.watchkitapp</key><string>$p_wat</string>
<key>bot.dusk.mobile.watchkitapp.complications</key><string>$p_cmp</string>
</dict>
<key>destination</key><string>$mode</string>
<key>uploadSymbols</key><true/>
<key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
auth=(); [ "$mode" = upload ] && auth=(-authenticationKeyPath "$APPLE_API_KEY_PATH" -authenticationKeyID "$APPLE_API_KEY_ID" -authenticationKeyIssuerID "$APPLE_API_ISSUER")
xcodebuild -quiet -exportArchive -archivePath "$archive" -exportOptionsPlist "$out/ExportOptions.plist" -exportPath "$out/export" ${auth[@]+"${auth[@]}"}
echo "done ($mode), build $build, files in $out"
