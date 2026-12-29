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
| `https://dusk.bot/m/...` links | Verified for the current app only, so they keep opening it. To let the beta open them too, add its id and the upload key's fingerprint to `apps/site/public/landing/.well-known/assetlinks.json`. |
| Notifications | Off until the Firebase project knows the new id. Without it Settings says "No notifications in this version" and never asks for the permission. The bots' replies still show when the app is open. |

To turn notifications on: add an Android app with the id `bot.dusk.mobile.beta` to the Firebase project the current app
uses, download the new `google-services.json` (it lists both ids), and put it at
`apps/android-native/app/google-services.json` or point `DUSK_ANDROID_GOOGLE_SERVICES` at it. Nothing changes on the
relay or the servers: FCM takes a token of any app in the project. Not tried with a real push yet.

## Build it

```sh
DUSK_ANDROID_VERSION_CODE=2 DUSK_ANDROID_VERSION_NAME=0.2.0 apps/android-native/scripts/build-beta.sh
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

## Missing compared with the iPhone app

Can't be done in the chat yet. The chat names the step and says to finish it on the computer:

- typing a secret a bot asks for, signing in to a site for it, connecting an app

Not shown, or shown as plain words:

- chat cards: widgets, apps, goals, published pages, documents, proposals
- editing a mail or a message before allowing it to go out (it can be read whole, allowed or refused)
- why a bot stopped, when the desktop would say it above the message field; the chat says that it stopped, and when a usage limit ends

Not there:

- a watch app, Live Activities and Siri; Android has a widget, a Quick Settings tile, launcher shortcuts and a share target
- approving from the notification itself (it opens the chat)
- texts in other languages: right-to-left phones get a mirrored layout with English words

## Feedback

Settings, Give feedback. It goes to the team through the person's own server, with a line that names the app, its version,
the phone and the Android version, since the server only knows its own.
