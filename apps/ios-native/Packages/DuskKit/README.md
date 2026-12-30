# DuskKit

The client data layer of the native iPhone and watch apps. The wire contract is `docs/native-apps/protocol.md`.

## Layout

- `Models`, `Networking`: wire types, `APIClient` (one place over an https, companion or relay route), `EventStream`
  (live stream with hello and silence watchdogs, an 18 s health probe on a quiet stream, Last-Event-ID resume).
- `Relay`: the sealed tunnel through the link service. `LinkCrypto` (X25519, HKDF-SHA256, AES-256-GCM, PKCS#8 relay
  keys), `RelayFrame` (frames, the replay guard, link service time), `RelayChannel` (the posts and long polls of
  `src/mobile/transport/relay.ts`), `SealedText` and `PushPreviewKey` (sealed push previews and done lines).
- `Pairing`: QR, link and typed-code parsing, v2 redeem raced over direct and relay routes, legacy and dusk cloud
  pairing over `/api/pair`.
- `Connection`: the connect walk over every route (relay included) and route learning (`/api/mobile/routes`,
  `/api/mobile/relay`).
- `Account`: `AccountClient` (email code, desktop phone code, Sign in with Apple, browser PKCE, clouds and computers,
  cloud pairing grants).
- `Storage`: `KeychainStore`, `PlaceStore`, `CapacitorMigration` (first launch after the Capacitor app).
- `Transcript`: row filter, live turn, `StatusWords` (the working line's words).
- `Session`: `DuskSession` and its stores, `AccountStore`, `Outbox` (unsent messages kept across launches).

## Tests

```sh
swift test
```

Relay, pairing-code and push-preview crypto is checked against vectors made by the TypeScript and Node code itself. To
make them again after a crypto change (from the repo root):

```sh
node --import ./apps/ios-native/Packages/DuskKit/Scripts/register-ts.mjs --experimental-strip-types \
  apps/ios-native/Packages/DuskKit/Scripts/make-vectors.ts > apps/ios-native/Packages/DuskKit/Tests/DuskKitTests/Resources/vectors.json
```

The relay end-to-end tests need a local link service and link agent in front of an isolated fixture. Start it from the
repo root in its own terminal, then pass the `harness` it prints:

```sh
FAKE_CLAUDE_STREAM_CADENCE="6:40" FAKE_CLAUDE_REPLIES='["Reply one from the relay fixture, streamed in pieces.","Reply two."]' \
  node --import ./apps/ios-native/Packages/DuskKit/Scripts/register-ts.mjs --experimental-strip-types \
  apps/ios-native/Packages/DuskKit/Scripts/relay-fixture.ts
DUSK_RELAY_HARNESS=http://127.0.0.1:PORT swift test
```

The companion fixture tests are described in `apps/ios-native/README.md` (`DUSK_FIXTURE_URL`, `DUSK_FIXTURE_TOKEN`).

## Not here yet

- The WebRTC direct path (protocol.md 3.3) needs a WebRTC stack; the relay alone carries every request.
- Room (group) sends: a migrated outbox keeps them but this client does not send them.
