# native-test

One-command isolated dusk bot for the native phone apps. It runs the repo's fixture (`scripts/control-dusk.ts launch`,
fake Claude engine, temp data dir, nothing of `~/.duskbot` touched), seeds it through the public API, and mints phone tokens.

```sh
node apps/native-test/fixture.mjs start     # launches in the background, seeds, writes .fixture.json, prints it
node apps/native-test/fixture.mjs status    # {"running":true,"healthy":true,...}
node apps/native-test/fixture.mjs pairing   # fresh unredeemed pairing (link + secret), updates .fixture.json
node apps/native-test/fixture.mjs get ios.token   # any field of .fixture.json (dotted path)
node apps/native-test/fixture.mjs stop      # SIGINT the launcher, which removes the temp data
```

Needs `pnpm install` once in the checkout. Run `start` from anywhere; it must not be run through `pnpm` (Ctrl-C handling).
Logs: `apps/native-test/.fixture.log`.

## What is seeded

- Folders `Work` and `Home`; six chats: Nova, Quill (pinned), Rivet in Work, Tally, Echo in Home, Basil unfiled.
  Quill and Echo have two turns of history, the others one. Plus the fixture's own "Fixture Starter" bot.
- Onboarding marked done, so no welcome sheet over the list.
- The fake engine replies in order, at a real model's pace: it thinks 1.5 to 4.5 s (`FAKE_CLAUDE_THINK_MS`, override it in
  the environment of `start`), then writes about 130 characters a second (`FAKE_CLAUDE_STREAM_CADENCE=6:45`). The first 8
  replies are used by the seeded history; every later one is a multi-paragraph markdown answer (bold, list, fenced code).
  Replies are global to the fixture, not per chat; there are 400 before it falls back to "hello from fake claude".

## .fixture.json

```json
{
  "pid": 48549, "port": 20309, "url": "http://127.0.0.1:20309",
  "dataDir": "...", "logPath": "...", "startedAt": "...",
  "ios":     { "url": "http://127.0.0.1:20309", "token": "dusk_sess_..." },
  "android": { "url": "http://10.0.2.2:20309",  "token": "dusk_sess_..." },
  "folders": ["Work", "Home"],
  "bots": [{ "id": "...", "name": "Nova", "section": "Work", "threadId": "...", "turns": 1 }],
  "pairing": { "link": "duskbot://pair?m=...", "secret": "omb_pair_...", "expiresAt": 0, "ios": "...", "android": "..." }
}
```

`pairing` is unredeemed, single use and expires after about 10 minutes; its link lists both the 127.0.0.1 and the
10.0.2.2 route, so the same link works for iOS and Android. Use `pairing` for a fresh one. The file holds live
(fixture-only) tokens and is gitignored.

## Launching the apps

Both scripts read `.fixture.json`. Bundle/package id defaults to `bot.dusk.mobile`.

```sh
apps/native-test/ios-launch.sh launch            # simctl launch booted bot.dusk.mobile -duskURL .. -duskToken ..
apps/native-test/ios-launch.sh pair              # opens the pairing deep link in the simulator
apps/native-test/ios-launch.sh shot [name]       # shots/<name>.png
apps/native-test/ios-launch.sh record-start [n]  # shots/<n>.mp4 ; record-stop ends it

apps/native-test/android-launch.sh launch        # am start with extras duskUrl / duskToken
apps/native-test/android-launch.sh pair          # VIEW intent with the pairing link
apps/native-test/android-launch.sh shot|record-start|record-stop|stop
```

Env: `IOS_UDID`, `IOS_BUNDLE`, `ANDROID_SERIAL` (default `emulator-5584`), `ANDROID_PKG`. Screenshots and videos land in
`apps/native-test/shots/` (gitignored). The apps must read the `-duskURL`/`-duskToken` launch arguments (iOS) and
`duskUrl`/`duskToken` intent extras (Android) in debug builds; that is the contract these scripts assume.

Addresses: iOS simulator uses 127.0.0.1 (needs a debug ATS exception), the Android emulator uses 10.0.2.2 (or
`adb reverse tcp:PORT tcp:PORT` and 127.0.0.1). Never send an `Origin` header. Full protocol: `docs/native-apps/protocol.md` section 5.

## Push

The fixture never talks to the production push relay. Pushes go to a dead local port (`http://127.0.0.1:9`) unless `DUSK_PUSH_RELAY` names another `http://127.0.0.1:<port>` relay; anything else makes `start` fail. Test iOS notifications with `xcrun simctl push`.
