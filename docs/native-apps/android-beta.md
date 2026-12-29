# The native Android beta

A first test version of `apps/android-native` (Kotlin, Compose), handed out as an APK people install by hand. Android 10
(API 29) and newer. Written 2026-12-29.

## Beside the current app, not over it

The beta is its own app: `bot.dusk.mobile.beta`, called "dusk bot beta". The current app (`bot.dusk.mobile`, Capacitor)
stays as it is, with its places, sign-in and unsent messages. Someone who doesn't like the beta removes it and has lost
nothing. An update in place can't be undone without uninstalling, and that takes the pairing with it.

What being a second app means:

| | |
|---|---|
| Pairing | The phone is linked again, by QR, link or code. The computer lists it as one more phone. |
| Sign in with an email code | Works, nothing to set up. |
| Sign in with Google or Apple | Goes through the browser. A browser with Auth Tabs hands the sign-in straight back to the beta. An older one opens `duskbot://auth`, and with both apps installed Android asks which: "dusk bot beta" is the one that finishes it. |
| `duskbot://` links | Both apps answer them, so Android asks. QR codes scanned inside the beta never ask. |
| `https://dusk.bot/m/...` links | Verified for the current app only, so they keep opening it, until `assetlinks.json` names the beta (below). |
| Notifications | On when the build has a `google-services.json` that lists the beta's id. Without one Settings says "No notifications in this version" and the phone is never asked. |

To let those links open the beta, `apps/site/public/landing/.well-known/assetlinks.json` needs one more entry in its
list. The fingerprint is the upload key's (docs/store-launch.md), which signs the beta:

```json
{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "bot.dusk.mobile.beta",
    "sha256_cert_fingerprints": [
      "21:82:1A:2F:54:24:66:66:3A:91:FC:5E:F6:6E:74:81:EE:FA:87:50:F5:CA:0D:D6:C3:B3:5C:62:18:68:D6:34"
    ]
  }
}
```

A phone with both apps then asks once which of them opens such a link. A phone checks the file when an app is installed
or updated, so the beta has to be updated after the file is live.

## Notifications

To turn them on: add an Android app with the id `bot.dusk.mobile.beta` to the Firebase project the current app uses,
download the new `google-services.json` (it lists both ids), and put it at `apps/android-native/app/google-services.json`
or point `DUSK_ANDROID_GOOGLE_SERVICES` at it. Nothing changes on the relay or the servers: FCM takes a token of any app
in the project.

What they do, as the current app does since 2026-12-28:

- Android 13 and newer asks once, right after the first message goes out. Older ones have them on.
- Three channels: Messages, Needs your input, Routines and alerts. One notification per chat, with the bot's own face.
- Approve and Deny on an approval, a typed Reply on a bot's message, Answer opens a question. Approve, Deny and Reply ask
  for the phone's lock first, on Android 10 too, and run without opening the app. When an answer doesn't arrive, or
  nobody waits for it any more, the notification comes back and says so.
- Reading the chat on any device takes its notification away, unless a newer line came since.
- Every key points at a part of the app no other app can reach (`exported="false"`, held by `PushManifestTest`).

A test push without Firebase, debug builds only: `DebugPushReceiver` takes one push's fields, or a made-up token
(`--es fcmToken`) that registers the phone with its place, so a local stand-in for the relay can hand it what the server
sends. Not tried with a real push from Firebase yet.

## Build it

```sh
DUSK_ANDROID_VERSION_CODE=3 DUSK_ANDROID_VERSION_NAME=0.2.1 apps/android-native/scripts/build-beta.sh
# -> apps/android-native/app/build/outputs/apk/release/app-release.apk
```

It needs JDK 21 and the Android SDK (`ANDROID_HOME`, default `~/Library/Android/sdk`). The upload key comes from
`ANDROID_UPLOAD_KEYSTORE_PATH`, `ANDROID_UPLOAD_KEY_ALIAS`, `ANDROID_UPLOAD_STORE_PASSWORD` and
`ANDROID_UPLOAD_KEY_PASSWORD`, in the environment or in `dusk.env`, as the current app's scripts read them. Each update
needs a higher version code and the same key. The APK carries phone processors only; `DUSK_ANDROID_ABIS` changes that.

The test scripts in `apps/native-test` start `bot.dusk.mobile` unless told otherwise: set `ANDROID_PKG=bot.dusk.mobile.beta`.

Checks: `./gradlew :app:testDebugUnitTest :core:testDebugUnitTest :app:lintDebug :core:lintDebug` in `apps/android-native`.

`DUSK_ANDROID_CHANNEL=store` builds the same code as `bot.dusk.mobile`, for the day it replaces the current app. That path
reads the old app's places, sign-in and unsent messages (`CapacitorMigration`), and has not been tried on a phone in use.

## Chat cards

The ten kinds of the chat card format (calculator, summary, compare, plan, checklist, chart, progress, stat, facts,
choices) are read from a message's `written` and drawn natively, to read only: a slider shows where it stands with the
results for it, steps can't be ticked, and suggested replies are words, not buttons. The reader (`core/cards`) is a port of
`shared/chat-card.ts` (branch `feat/chat-cards`) and is held to the same fixtures. A block it can't read stays the message's plain lines. No server
sends `written` until the chat cards land there.

## Missing compared with the iPhone app

Shown as plain words, or not at all:

- widgets (`show_widget`), apps, goals, published pages, documents, proposals
- a chat card's sliders, ticks and buttons
- why a bot stopped, when the desktop would say it above the message field; the chat says that it stopped, and when a usage limit ends

Not there:

- a watch app, Live Activities and Siri; Android has a widget, a Quick Settings tile, launcher shortcuts and a share target
- texts in other languages: right-to-left phones get a mirrored layout with English words

## Feedback

Settings, Give feedback. It goes to the team through the person's own server, with a line that names the app, its version,
the phone and the Android version, since the server only knows its own.
