# dusk bot native iOS and watchOS apps

SwiftUI iPhone app (`DuskBot`, bundle `bot.dusk.mobile`) with an embedded watch app (`DuskWatch`,
`bot.dusk.mobile.watchkitapp`), both on the local Swift package `DuskKit`, which holds the whole client data layer
(wire models, HTTP client, live stream, pairing, Keychain, connection walk and the observable stores the screens read).
The wire contract is `docs/native-apps/protocol.md`.

Requirements: Xcode 27.2 (iOS / watchOS 27.2 SDKs), `xcodegen` (`brew install xcodegen`). Deployment targets iOS 26.0
and watchOS 26.0; gate 27.x APIs with `#available`. Swift 6 language mode; app targets default to `MainActor`
isolation, DuskKit is nonisolated with `@MainActor` stores.

## Regenerate the project

`project.yml` is the source of truth; the generated `DuskBot.xcodeproj` is committed so Xcode opens it directly.
After adding, moving or deleting files, or changing settings:

```sh
cd apps/ios-native
xcodegen generate
```

The AI logos in `App/Resources/Assets.xcassets/ProviderMarks` are written from the web app's own marks
(`src/components/ProviderIcons.tsx`). After changing one there, run `node apps/ios-native/scripts/provider-marks.mjs` from
the repo root.

## Build

```sh
cd apps/ios-native
xcodebuild -project DuskBot.xcodeproj -scheme DuskBot -destination 'generic/platform=iOS Simulator' build
xcodebuild -project DuskBot.xcodeproj -scheme DuskWatch -destination 'generic/platform=watchOS Simulator' build
```

Device builds need a signing team: set `DEVELOPMENT_TEAM` in `project.yml` (kept empty here) and regenerate.

## Release

`scripts/build-release.sh` archives, signs, checks and (with `--upload`) uploads the App Store build, and
`scripts/capture-store.mjs` retakes the store screenshots. Both are described in `docs/store-launch.md`, Version 2.0.

## Test DuskKit

```sh
cd apps/ios-native/Packages/DuskKit
swift test
```

The fixture integration tests are skipped unless `DUSK_FIXTURE_URL` and `DUSK_FIXTURE_TOKEN` are set. To run them,
launch an isolated fixture from the repo root (protocol.md section 5) in its own terminal:

```sh
FAKE_CLAUDE_STREAM_CADENCE="6:40" \
FAKE_CLAUDE_REPLIES="$(python3 -c "import json;print(json.dumps(['Reply %d from the fixture, streamed in small pieces.'%i for i in range(1,21)]))")" \
node --experimental-strip-types scripts/control-dusk.ts launch
```

Mint a token for it (the launch prints `url`):

```sh
U=http://127.0.0.1:PORT
curl -s -X POST $U/api/mobile/pairing -H 'content-type: application/json' \
  -d "{\"companion\":[{\"url\":\"$U\",\"kind\":\"lan\",\"priority\":30}]}" > pairing.json
S=$(python3 -c "import json;print(json.load(open('pairing.json'))['payload']['grant']['secret'])")
curl -s -X POST $U/api/mobile/redeem -H 'content-type: application/json' \
  -d "{\"secret\":\"$S\",\"attemptId\":\"$(uuidgen)\",\"device\":{\"name\":\"Sim iPhone\",\"platform\":\"ios\",\"app\":\"0.1\",\"install\":\"$(uuidgen)\"}}"
```

Each test run uses two replies; the streaming test needs replies long enough to arrive in several deltas. Then
`DUSK_FIXTURE_URL=$U DUSK_FIXTURE_TOKEN=dusk_sess_… swift test`. Stop the fixture with Ctrl-C (it removes its
temp data).

## Simulator without pairing

Debug builds accept `-duskURL http://127.0.0.1:PORT -duskToken dusk_sess_…` launch arguments (or `DUSK_URL` /
`DUSK_TOKEN` in the scheme's environment) and connect straight to that place; nothing is saved. Use `127.0.0.1`, not
`localhost` (the harness binds IPv4 only). The watch app takes the same arguments; on a device it gets the phone's
place over WatchConnectivity (`WatchLink`).

## Layout

- `project.yml`: targets, Info.plist keys, entitlements (push, Sign in with Apple, `applinks:dusk.bot`, Keychain groups
  `bot.dusk.mobile` and `bot.dusk.shared`, as the shipped app has).
- `App/Sources`: `DuskBotApp` (entry, push token, deep links), `RootView`, `Features/{Onboarding,Home,Chat,Settings,Voice}`
  and `DesignSystem/` placeholders for the UI work.
- `Watch/Sources`: the watch app and its placeholder views.
- `Packages/DuskKit`: `Models`, `Networking` (`APIClient`, `EventStream`, `DuskError`), `Pairing`, `Storage`
  (`KeychainStore`, `PlaceStore`), `Connection` (route race), `Transcript` (row filter, turn status, live reply,
  branches), `Session` (`DuskSession` and its stores), `Watch` (`WatchHandoff`, `WatchLink`).
