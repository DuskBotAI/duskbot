# dusk bot phone client protocol (native iOS and Android)

This is the wire contract the Capacitor phone app (`apps/mobile` shell + `src/mobile/**` web UI, which reuses the
desktop renderer's `src/state`, `src/lib`, `src/components`) speaks today. A Swift or Kotlin client that implements
everything here reaches feature parity without reading the TypeScript. All paths are relative to the repo root.
`file:line` refs point at the code that is the source of truth; when this doc and the code disagree, the code wins.

Checked live on 2026-12-07 against an isolated fixture (section 5): pairing, redeem (and its idempotent retry), session
check, `/api/bots`, `/api/events` streaming, send with `sendId` (and its dedupe), image and file upload, history paging,
`/api/instances`, interrupt, read, presence, the `10.0.2.2` Host case and the `capacitor://localhost` refusal. Everything
else is read from code and marked so where it matters.

Vocabulary:

- **place / workspace / installation**: one dusk bot harness (`server/`), on a Mac, a VPS or a dusk cloud. A phone can
  hold several. Each place has one `environmentId`.
- **bot harness**: the HTTP server in `server/index.ts`. It binds `127.0.0.1` only (`server/index.ts:16747`); phones reach
  it through a route (section 1.2).
- **account service**: `https://dusk.bot` (prod) or `https://preview.dusk.bot` (preview), the dusk account and dusk
  cloud control plane (`src/mobile/account/environment.ts:1-2`). Separate credential from a place.
- **link service**: `https://link.dusk.bot`, the relay and push relay (`shared/mobile-link.ts:27`,
  `apps/link-service/src/app.mjs`).

---

## 1. Connection model

### 1.1 Two independent credentials

| Credential | Format | Issued by | Used for | Lifetime |
|---|---|---|---|---|
| Place session | `dusk_sess_…` (legacy `omb_sess_…` accepted) | the place, at `POST /api/mobile/redeem` or `POST /api/pair` | every `/api/*` call to that place, `Authorization: Bearer` | paired phones are held 10 years (`server/sessions.ts:28,590-595`); others 30 days sliding, renewed when half is left (`server/sessions.ts:23-27`) |
| Account session | `omc_` + 43 base64url chars (`src/mobile/account/account-client.ts:56`) | account service | listing clouds and computers, minting pairing grants for them, avatar, TURN, delete account | `expiresAt` from the grant; slid by `GET /api/cloud/desktop/session` (`account-client.ts:339-348`) |

The phone works with no account at all (pair by QR or code). The account only adds "your clouds and computers" and
one-tap pairing to them.

Storage (`src/mobile/connection/connections.ts:134-243`, `src/mobile/keychain.ts`):

- Secrets (Keychain / Keystore, iOS accessibility `kSecAttrAccessibleAfterFirstUnlock`, `keychain.ts:10-12`):
  - `token.<recordId>`: the place session token.
  - `relay.<recordId>`: `{ priv, pub, token }`, the phone's X25519 relay keys (base64url; `priv` is PKCS#8 per RFC 8410,
    `link-crypto.ts:65-116`) and its relay channel token.
  - `dusk.account`: the account grant `{ origin, token, expiresAt, account:{id,email,name?,avatarUrl?,avatar?}, deviceId }`
    (`account-client.ts:40,57`); `dusk.account.others`: up to 5 more signed-in accounts (`account-client.ts:59-61`);
    `dusk.account.pending`: an OAuth PKCE attempt.
- Preferences (plain):
  - `dusk.mobile.connections.v1`: JSON array of `MobileConnectionRecord` (`shared/mobile-link.ts:301-324`).
  - `dusk.mobile.active.v1`: id of the place the app opens on.
  - `dusk.mobile.route.<id>`: the route key that worked last (`connections.ts:28`).
  - `dusk.mobile.install`: one UUID per install (`src/mobile/connection/pair.ts:105-114`).
  - `dusk.mobile.attempt.<grantId>`: the redeem `attemptId`, so a retry reuses it (`pair.ts:116-133`).
  - `dusk.mobile.push.<id>`: last push registration JSON sent (section 2.12).
- iOS rule: a Keychain read that returns null while the app is not in front is "locked", never "no secret"; never fall
  back to pairing on it (`src/mobile/connection/ConnectionGate.tsx:111-115`).

`MobileConnectionRecord` (what to persist per place):

```
{ id: uuid, environmentId: string, label: string,
  transport: "https" | "relay" | "companion",          // the route that redeemed
  origin?: string, relay?: { base, channel, agentPub? }, relayLate?: true,
  via?: MobileTransport[],                              // every route, in try order
  sessionRef: "token.<id>", sessionId?: string, deviceId?: string,
  capabilities: { chat, uploads, computerView, computerControl, routines, settingsWrite, notifications, openOnDesktop },
  account?: { id, email }, addedAt: number, lastUsedAt: number }
```

`settingsWrite` = redeem `scopes` includes `"admin"`. A companion-redeemed place has `computerControl:false`,
`routines:false` (`pair.ts:330-333`).

### 1.2 Routes: how the phone reaches a place

`MobileTransport` (`shared/mobile-link.ts:36-42`):

```
{ kind: "https",     url: "https://host", spki?: string }      // the place's own https origin
{ kind: "relay",     base: "https://link.dusk.bot", channel: "[a-z2-7]{10}", token: base64url, key: base64url(32 bytes) }
{ kind: "companion", url: "http://host:port", net: "hosted"|"tailnet"|"lan"|"bonjour", priority: int }
```

- `https`: plain HTTPS to the harness (a VPS with a domain, a dusk cloud `https://d<20 hex>.dusk.bot`, a Cloudflare
  tunnel). `spki` is defined for self-signed pinning but no phone code reads it today (no `spki` reference in
  `src/mobile` or `apps/mobile`), so native clients may ignore it for parity.
- `companion`: the Mac's sidecar on LAN / tailnet / Bonjour. Plain http allowed only to IP literals, `localhost`,
  `.local`, `.ts.net` (`src/mobile/cleartext.ts:6-14`); `hosted` must be https, `tailnet` must end `.ts.net`
  (`shared/pairing-link.ts:59-67`). Native requests only: never send an `Origin` header.
- `relay`: an end-to-end sealed request tunnel through the link service (section 3.2). The QR's relay entry is the
  grant's one-time channel; after redeem the phone gets its own long-lived device channel.

**Route order** (`src/mobile/connection/route-order.ts:18-46`):

1. If the place has a relay: companions first, then https and relay, except **on Android relay first, companions last**
   (Android's old web view could not stream from plain http; a native client may drop that exception, but keeping it is
   parity).
2. The route that worked last (`dusk.mobile.route.<id>`) jumps to the front (not an Android companion when a relay exists).
3. Routes race with head starts: companion 300 ms, https 1000 ms, relay 1000 ms (3000 ms when relay is first on Android).
   Per-route timeouts: companion ahead of a relay 2.5 s (8 s when raced on reconnect), https ahead of a relay 5 s,
   otherwise 15 s (`route-order.ts:4-46`, `connections.ts:77`). First success wins, the rest are aborted.

**Connect walk** (`connections.ts:67-114`): for each route, `GET /api/auth/session` with the bearer.

- 200: route wins; save its key as last route.
- 401 (and not a companion on a relay-capable place): stop, the session was refused. Do not delete the place; open
  another saved place if one exists, else show "can't reach" with the refused reason (`ConnectionGate.tsx:143-153`).
- 403/404 from a companion: counts as success (a companion may hide the session route, `connections.ts:90-92`).
- 503 with header `x-dusk-cloud-power: asleep` (or `waking`, or a 503 with `retry-after`): the place is a sleeping
  dusk cloud. Open the app on it anyway and wake it (`src/lib/cloud-power.ts:163-178`).
- 410 with `x-dusk-cloud-power: gone`: the cloud was deleted; final.
- Relay channel 404 at its home node: the phone was removed; only re-pairing helps (`src/mobile/transport/relay.ts:186-193`).

At launch the app installs the last route immediately and runs the walk beside it (`ConnectionGate.tsx:118-141`), so
the cached UI shows without waiting. After connecting it calls `GET /api/mobile/routes` (section 1.6) and saves new
addresses. While open, if the live stream goes quiet or the network changes, it re-walks in the background and swaps
routes without leaving the chat (`ConnectionGate.tsx:178-205`).

### 1.3 Pairing payloads (QR, deep link, typed code)

The desktop or server calls `POST /api/mobile/pairing` (owner/admin only) and shows three things that carry one grant,
valid 10 minutes (`shared/mobile-link.ts:29`):

1. QR of the universal link `https://dusk.bot/m/pair#m=<b64url JSON>&c=<12-char code>[&a=<8-letter account code>&ae=<email>&as=production|preview]`
   (`shared/mobile-link.ts:420-429`). Everything rides after `#`, so no server sees it. iOS opens the app with it
   (associated domain `dusk.bot`, `UNIVERSAL_LINK_HOSTS`, `mobile-link.ts:411`).
2. Deep link `duskbot://pair?m=<b64url(JSON MobileLinkPayload)>` (`mobile-link.ts:216-218`).
3. Typed code `XXXX-XXXX-XXXX` (12 chars `[A-Z0-9]`), or null when no relay could hold its lookup.

`MobileLinkPayload` (`shared/mobile-link.ts:45-54`), validated by `parseMobilePayload` (`mobile-link.ts:233-249`):

```json
{ "v": 2,
  "workspace": { "name": "MacBook-Pro", "environmentId": "9c61…", "kind": "vps" | "mac" | "server" },
  "grant": { "id": "uuid", "secret": "omb_pair_…", "expiresAt": 1796654466000, "issuedAt": 1796653866000 },
  "via": [ MobileTransport, … ],          // ≤ 10, deduped, validated (mobile-link.ts:175-202)
  "signIn": { "code": "ABCDEFGH", "email": "a@b.c", "service": "production" }   // optional
}
```

Rules:

- `m` is base64url without padding, ≤ 8192 chars. Reject `v != 2`, empty `via`, malformed routes.
- Expiry: if `issuedAt` exists, time the grant on the phone's own clock from first read: store
  `dusk.mobile.grantSeen.<grantId>` = now on first sight, lapsed when `now - seen >= expiresAt - issuedAt`
  (`pair.ts:18-26`). Without `issuedAt`, lapsed when `expiresAt + 10 min <= now` (`pair.ts:15-16`).
- Typed code: normalise (uppercase, strip `-` and spaces), then
  `lookupId = hex(HKDF-SHA256(ikm=code, salt="omb-mobile-v1", info="lookup", 16 bytes))`,
  `key = HKDF-SHA256(ikm=code, salt="omb-mobile-v1", info="seal", 32 bytes)`,
  `GET https://link.dusk.bot/v1/lookups/<lookupId>` → `{ "sealed": b64url }`, open with AES-256-GCM
  (`iv(12) | ciphertext | tag(16)`, AAD = the lookupId string) → the same `MobileLinkPayload` JSON. 404 = unknown or
  expired code (`pair.ts:222-241`, `shared/mobile-link.ts:17-21`, link service `apps/link-service/src/app.mjs:1093`).

Other scanned inputs the scanner must accept (`pair.ts:59-101`):

| Input | Meaning |
|---|---|
| `https://apps.apple.com/…`, `https://play.google.com/…`, `https://dusk.bot/download` | the desktop's store QR: tell the person they already have the app |
| `https://dusk.bot/m/signin#c=CODE&email=…&s=production\|preview&o=https://d….dusk.bot` or `duskbot://signin?…` | account sign-in (section 1.5), optional 8-letter phone code `c`, optional cloud to open `o` (`mobile-link.ts:465-487`) |
| 8 letters (`[A-Z]{8}`, dashes/spaces allowed) | a desktop's phone sign-in code (`shared/account-api.ts:176-186`) |
| `https://host/pair#code=XXXX-XXXX-XXXX` | a server's own `duskbot serve` QR → legacy `/api/pair` with that code (`pair.ts:92-101`) |
| `host XXXXXXXXXXXX` (origin, space, 12 chars) | typed server + code → legacy `/api/pair` |
| `duskbot://pair?address=&token=dusk_pair_…&code=&name=` | v1 link → legacy `/api/pair` (`mobile-link.ts:376-398`) |
| 12 chars `[A-Z0-9]` | typed code → relay lookup above |

Universal link mapping (`mobile-link.ts:492-504`): `https://dusk.bot/m/open?…` → `duskbot://open?…`,
`/m/pair#…` → `duskbot://pair?…`, `/m/signin#…` → `duskbot://signin?…`. `duskbot://open?env=&bot=&group=&thread=&message=&view=`
opens a target; `view ∈ chat|computer|profile|routines|settings|notifications`; ids match `[A-Za-z0-9_.:-]{1,200}`
(`mobile-link.ts:506-519`).

### 1.4 Redeem (v2 pairing)

`POST /api/mobile/redeem`, public (the secret is the authorization), `content-type: application/json` required
(415 otherwise), body ≤ 16 KB (`server/mobile/link.ts:657-668`). Send it over every route of `via` in the race of
section 1.2, all with the **same** body (`pair.ts:261-348`).

Request (`shared/mobile-link.ts:77-86`):

```json
{ "secret": "<grant.secret>",
  "attemptId": "<uuid, stored per grant id, reused on every retry>",
  "device": { "name": "Sid's iPhone", "platform": "ios"|"android"|"other", "app": "1.6.0", "install": "<install uuid>" },
  "relay": { "pub": "<X25519 public key, base64url 32 bytes>", "verifier": "<sha256 hex of the relay token>" } }
```

- `relay` is optional; send it whenever `via` contains a relay. Generate the X25519 pair and a random 32-byte token
  (base64url) once per attempt and keep them as `relay.<recordId>` where `recordId = attemptId` (`pair.ts:245-276`).
- `install` must match the server's install id pattern; a pairing carrying the install of an earlier pairing to the same
  place replaces that device (`server/mobile/link.ts:510-514`).

Response 200 (`shared/mobile-link.ts:99-107`, verified live):

```json
{ "token": "dusk_sess_…",
  "device": { "id": "uuid", "name": "Sim iPhone", "platform": "ios", "createdAt": 1796653866911,
              "lastSeenAt": 1796653866895, "expiresAt": 2112013866903, "relay": false, "push": null },
  "workspace": { "name": "MacBook-Pro", "environmentId": "9c61…", "kind": "server" },
  "scopes": ["admin", "client"],
  "relay": { "base": "https://link.dusk.bot", "channel": "abcdefghij", "agentPub": "<b64url>" } }
```

Errors → what to show (`pair.ts:152-160`): 410 `{code:"expired"}` expired or used; 403 `code:"sign_in_instead"` the
place wants an account sign-in; 409 used; 429 limited; 401/403 refused; ≥500 that route is down (try the next route);
other 4xx invalid. Same `attemptId` + same secret answered again returns 200 with the same device (verified: second
call 200, a different `attemptId` got 410). If the relay route answered 200 without `relay`, ask once more on the same
attempt; the link agent may have opened the channel by then (`pair.ts:301-306`). Reject the answer if
`workspace.environmentId` differs from the payload's (`mismatch`). The whole link attempt has a 15 s deadline
(`pair.ts:29`).

Then save the record (section 1.1) with `transport` = the winning route's kind, `via` = the payload's routes, `relay` =
the answer's `relay` (or the grant's relay base/channel when it won over the relay).

### 1.5 Legacy pairing and dusk cloud pairing (`POST /api/pair`)

Used for v1 links, a server's typed `host CODE`, and **every dusk cloud** (the account service hands out a code, not a
v2 payload).

`POST {origin}/api/pair`, `content-type: application/json` (`server/index.ts:13938-13961`):

```json
{ "credential": "dusk_pair_…" }   or   { "code": "XXXXXXXXXXXX" },
  "deviceName": "Sid's iPhone", "pairRequestId": "<uuid, reused on retry>" }
```

→ `200 { "token": "dusk_sess_…", "device": { "id", "name", "createdAt", "lastSeenAt" }, "serverName": "…" }`. Then
`GET /api/auth/session` for `environmentId` and `scopes` (`pair.ts:162-210`). Companion codes are 6 digits; server codes 12.
Such a session is not yet a "paired phone": call `GET /api/mobile/device`; on `404 {code:"not_paired"}` call
`POST /api/mobile/device {name, platform, app, install}` to adopt it before push or presence (`src/mobile/connection/push.ts:46-75`).

Dusk cloud flow (`src/mobile/account/cloud-pair.ts`, `account-client.ts:288-305,556-569`):

1. `POST {account}/api/cloud/desktop/pairing {cloudId}` with the account bearer
   (team cloud: `POST /api/cloud/desktop/teams/<id>/pairing {}`) →
   `{ cloudContractVersion: 1, origin: "https://d….dusk.bot", code: "XXXX-XXXX-XXXX", expiresAt }`
   (code alphabet `[2-9A-HJ-NP-Z]`, `account-client.ts:74-75,146-151`).
2. 409 `not_running` = asleep: for the primary cloud `POST /api/cloud/desktop/wake {intent:"click"}`, then retry step 1
   every 3 s up to 40 tries (`cloud-pair.ts:4-25`). 401 signed out; 409/404 unavailable.
3. `POST {origin}/api/pair {code: code without dashes, deviceName, pairRequestId}` as above.

Account computers (a Mac or server linked to the account): `POST {account}/v1/app/computers/<id>/pair {}` →
`{ v:1, link: "duskbot://pair?m=…", expiresAt }`, then redeem as section 1.4. 409 codes `computer_offline`,
`computer_unreachable`, `pair_refused`; 429 `rate_limited` (`shared/account-api.ts:128-132,170-174`).

### 1.6 After connecting

| Call | Purpose | Ref |
|---|---|---|
| `GET /api/auth/session` | identity: `{ kind:"session", id, label, scopes, expiresAt, via:"bearer", environmentId, email?, owner?, own?, team?, cloudHome?, … }` (verified) | `server/index.ts:14008-14028` |
| `GET /api/mobile/routes` (background header) | `{ https: [{kind:"https",url}], companion: [...] \| null, relay?: {base,channel,agentPub} \| null }`; merge into `via`, keep the route in use; `companion:null` keeps saved ones (verified: `{"https":[],"companion":null}` on the fixture) | `src/mobile/connection/learn-routes.ts:14-62`, `shared/mobile-link.ts:112-118` |
| `POST /api/mobile/relay {pub, verifier}` | when routes says `relay: null` (the place has a relay but none for this phone): opens a device channel → `{base, channel, agentPub}`; 503 `not_applied` means try later | `learn-routes.ts:34-44`, `server/mobile/link.ts:442-443,691-697` |
| `GET /.well-known/duskbot/environment` (no auth) | `{ environmentId, label, platform, version, capabilities: { api: 1, minMobile: 1, … }, link: {protocol:1} }` (verified); refuse when `minMobile` is above the app's protocol level | `shared/server-api.ts:1-45` |
| `PUT /api/mobile/presence` | see 2.12 | |
| push registration | see 2.12 | |
| account enrollment | signed in and place not yet enrolled: `POST {account}/v1/app/enroll-grant {}` → `{v:1, enrollToken, expiresAt, dashboardUrl}`, then `POST {place}/api/dashboard/link {url: dashboardUrl, enrollToken}`; once per place (pref `dusk.account.enrolled.<id>`) | `src/mobile/account/enroll-workspace.ts:6-23` |

Removing a place: `DELETE {place}/api/mobile/devices/<deviceId>` with its bearer, 5 s timeout, try each https route
(`src/mobile/account/sign-out.ts:23-36`; server `server/mobile/link.ts:679-686`). That deletes the device and its push
registration; then drop `token.<id>`, `relay.<id>`, prefs, outbox, cached transcript. Relay channel:
`DELETE {base}/v1/channels/<channel>` (`shared/mobile-link.ts:11`).

### 1.7 Account sign-in

Base origin: `https://dusk.bot`, or `https://preview.dusk.bot` when a tester chose preview (pref
`dusk.mobile.environment = "preview"`, `environment.ts:8-16`). A sign-in link whose `s=` names the other service
switches services, signs out, and re-opens the link there (`environment.ts:28-57`). All account calls:
`content-type` and `accept: application/json`, `authorization: Bearer omc_…` when signed in, `redirect: error`,
20 s timeout, responses > 64 KB rejected (`account-client.ts:182-208`). Errors are `{error, code}` on `/v1` and
`{error: code}` on `/api/cloud`.

Device fields sent with sign-ins: `{ deviceName ≤100, platform: "ios"|"android", appVersion: /^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$/ else "0.0.0" }`
(`account-client.ts:180-181`).

Every successful sign-in returns an `AppGrant` (`shared/account-api.ts:215-223`):

```json
{ "cloudContractVersion": 1, "accessToken": "omc_…", "expiresAt": 1799999999999, "device": { "id": "…" },
  "account": { "id": "…", "email": "a@b.c", "name": "…", "avatarUrl": "https://…", "avatar": "g:seed" } }
```

Accept only if `accessToken` matches `^omc_[A-Za-z0-9_-]{43}$` and `expiresAt` is in the future (`account-client.ts:279-287`).

Ways in:

| Method | Calls | Ref |
|---|---|---|
| Email code | `POST /api/cloud/app/sign-in/start {email, deviceName, platform, appVersion}` → `{cloudContractVersion:1, attempt: 43 b64url, expiresIn: 60..3600 s, resendAfter: 0..600, signupOpen}`; then `POST /api/cloud/app/sign-in/verify {attempt, code: 8 digits}` → AppGrant. 5 wrong tries end the attempt. 403 `sso`, 429 rate limited; 404/405/501 = use browser sign-in | `account-client.ts:359-387`, `electron/cloud-signin.mjs:1-60` |
| Phone code (from a signed-in desktop or inside a pairing QR `a=`) | `POST /api/cloud/app/sign-in/phone {code: 8 letters, deviceName, platform, appVersion}` → AppGrant; errors `invalid_code`, `expired`, `used`, 429 | `account-client.ts:389-403`, `account-api.ts:151-153` |
| Sign in with Apple (iOS) | native `ASAuthorizationAppleIDProvider` with `nonce = sha256hex(raw)`; `POST /api/cloud/app/sign-in/apple {identityToken, authorizationCode, nonce: raw, givenName?, familyName?, deviceName, platform, appVersion}` → AppGrant; errors `signup_closed`, `identity_taken`, `provider_unavailable`, `rate_limited`, `invalid_*` | `account-client.ts:424-440`, `account-api.ts:146-149,190` |
| Google / Apple via browser (PKCE) | `GET /v1/auth/providers` → `{v:1, providers:[{id, enabled}]}`; open `{origin}/v1/auth/app/start?provider&code_challenge&code_challenge_method=S256&state&redirect_uri=duskbot://auth&landing=page` in the system browser; it returns to `duskbot://auth?code=&state=` (or `error=`); then `POST /v1/auth/app/token {code, codeVerifier, deviceName, platform, appVersion}` → AppGrant. Pending state valid 15 min | `account-client.ts:405-457`, `account-api.ts:32,108-111` |

Session upkeep: on launch, `GET /api/cloud/desktop/session` with the bearer; take a later `expiresAt` and the account's
`name/avatarUrl/avatar` from it; 401 `invalid_token` forgets that account (`account-client.ts:327-357,252-271`). The same
read returns `clouds[]` and `teams[]` (parsed at `account-client.ts:86-123`: own clouds need `role:"owner"`, no
`teamId`; `asleep` = `status:"ready"` and `power.state ∈ asleep|waking`). `GET /v1/app/computers` → `{v:1, computers:[{id, name, kind, presence, lastSeenAt, environmentId}]}`.
Sign out: `DELETE /api/cloud/desktop/session {}`; the next stored account takes over (`account-client.ts:459-468`).
Delete account: `POST /v1/app/delete-account {email}` (`account-api.ts:137`). Avatar: `POST /v1/app/avatar {avatar}`.
TURN for the direct link: `POST /v1/app/screen-ice {}` → `{v:1, iceServers, expiresAt}`; 503 when off.

Onboarding order the owner locked: Get started, Sign in, Connect (welcome → signin → clouds/place pick → scan/code)
(`src/mobile/onboarding/Onboarding.tsx:27`). Do not reshape first run without the owner's OK.

### 1.8 Auth headers and request rules for every place call

- `Authorization: Bearer dusk_sess_…` on every request including SSE (`src/mobile/transport/transport.ts:358-366`,
  `server/request-auth.ts:290-293`).
- **Never send `Origin`.** A request with `Origin: capacitor://localhost` and no bearer gets
  `403 forbidden: cross-origin request` (verified; `server/request-auth.ts:659`, `server/mobile/request.ts:5`).
  URLSession and OkHttp send none by default.
- No cookies (`credentials: omit`), and do not follow redirects (`redirect: error`): a redirect must never carry the
  bearer to another origin (`transport.ts:363-366`).
- `x-dusk-background: 1` on background polls (presence, routes, health probes) so a dusk cloud can sleep
  (`src/lib/cloud-power.ts:12-14`). The web app also sends legacy duplicates of this header; native can send just this one.
- Errors: `{ error: string, code?: string }`. 401 = session ended: run the connect walk again; if it is refused, show the
  re-pair screen. 409 = conflict or limit. 503 `{error:"asleep"|"waking"}` + `x-dusk-cloud-power` = sleeping cloud.
- Wake a sleeping cloud from the phone: `POST /api/cloud/wake` on the place (`cloud-power.ts:16`) or through the account
  (section 1.5).
- Ids (bot, thread, message, group) match `[\w-]+`.

---

## 2. Endpoints and live events

Every path below is on the place, over whichever route is active. Shapes verified live are marked (v).

### 2.1 Startup snapshot

`GET /api/boot?messages=200&selected=<botOrGroupId>&since=<ms>` → `{ chat, instances, config, routines, notifications, webhooks }`,
each part being the answer of its own route; a failed part is `{ refused: number, error? }`. On 404/403 fall back to the
separate routes (`server/routes/boot.ts:43-63`, `src/state/startup-reads.ts:30-40`).

`GET /api/bots?messages=<0..200>&selected=<id>` (v) (`server/routes/threads.ts:116-172`, `src/mobile/refresh.ts:10`), also
pull-to-refresh:

```
{ bots: Array<WireBot & { messages: WireMessage[], hasMore?: boolean, activeLeafId: string|null, previewMessages? }>,
  botQueuedMessages: { [threadId]: [{ queueId, text, reason?: "capacity"|"group-turn", why? }] },
  sections: string[],                 // folder names in workspace order
  groups: Array<WireGroup & { messages, hasMore?, activeLeafId }>,
  computerControl: { [botId]: { held: boolean, helpReason: string|null } },
  loadedThreads?: string[],
  cursor?: "<streamId>:<seq>" }        // resume point for /api/events
```

Only the selected bot/group carries a full page; others carry the last message. No pagination of the list.

`WireBot` (`shared/wire.ts:280-425`), fields the phone uses: `id`, `threadId` (current thread), `mainThreadId?`,
`tasks?: WireTask[]` (newest first), `name`, `title`, `description`, `color` (green|blue|red|orange|purple|cyan|pink|
yellow|teal|coral|brown|silver|chrome), `avatarUrl|null`, `unread`, `modelSelection`, `pinned?`, `hidden?`,
`section?` (the folder), `busy?`, `activity?` (`working|waiting-on-you|idle|no-signal|dead|parked.computer`),
`createdAt`, `chiefOfStaff?`, `defaultBot?`. Live fixture keys: `activeLeafId, approvalMode, avatarUrl, chiefOfStaff,
cloudBackend, color, createdAt, defaultBot, description, hasMore, hidden, id, mainThreadId, messages, modelSelection,
name, notifications, soul, soulHash, tasks, threadId, title, unread, waitingForTeammates`.

`WireTask` (one thread; `shared/wire.ts:136-211`): `threadId`, `title`, `createdAt`, `updatedAt?`,
`lastThreadOrderAt?`, `pinned?`, `archivedAt?`, `snoozedUntil?` (0 = until activity), `unread?`,
`lastReadMessageId?`, `busy?`, `turnStartedAt?`, `activity?`, `modelSelection?`, `followsBotModel?`, `projectId?`,
`usage?`, `background?`/`routineRunId?` (hide these, `wire.ts:684`). Order: pinned first, then
`lastThreadOrderAt ?? createdAt` descending (`wire.ts:668-679`).

`ModelSelection` (`wire.ts:50-57`): `{ instanceId, model, effort?: "none"|"low"|"medium"|"high"|"xhigh"|"max", variant? }`.

`WireGroup` (a room; `wire.ts:875-964`): `id`, `threadId`, `tasks?`, `name`, `memberIds`, `unread`, `section?`,
`working`, `busyBotId?`, `speakers?`, `dm?`.

Other startup reads (`src/state/store.tsx:2980-3008`): `GET /api/config`, `GET /api/routines?since=`,
`GET /api/notifications`, `GET /api/webhooks`, `GET /api/instances`, and
`GET /api/transcripts?limit=<n>&threads=<id,id>` → `{ threads: [{ threadId, messages, hasMore?, activeLeafId }] }` to
warm several chats in one read (default 50, `server/routes/threads.ts:174-197`). The phone draws its saved chat list and
open chat at once from a local cache, then replaces them with the snapshot (commits 4a180ffe36, 7e39f944f4).

### 2.2 Home list and folders

The home screen lists bots and rooms grouped by folder (`bot.section`); a bot's threads are in `tasks`.
Grouping: `src/mobile/home-folders.ts:9-21`. Collapsed folders are phone-local only (`home-folders.ts:3,38-46`).

| Action | Call | Ref |
|---|---|---|
| Move a chat (bot) to a folder / out of folders | `PATCH /api/bots/:botId {section: "<name>"}`; `""` or `null` clears; ≤ 60 chars → `{ bot }` | `src/mobile/HomeScreen.tsx:372`, `server/routes/bot-patch.ts:94,178-187,737` |
| Create folder | phone UI only lists existing folders (`src/mobile/MoveToSheet.tsx:15`); server route if needed: `POST /api/sidebar-sections {name ≤60, botIds}` → `{ section, sections, bots }` | `server/routes/sidebar-sections.ts:66-89` |
| Rename / delete folder | not on phone; `PATCH /api/sidebar-sections?section=<old> {name}`, `DELETE /api/sidebar-sections?section=<name>` → `{ sections }` | `sidebar-sections.ts:28-40` |
| Reorder folders (shared with the desktop sidebar, live both ways) | `PUT /api/settings-sync/ui {name: "duskbot.sidebarSectionOrder.simple.v1", value: JSON string array of ids, at: ms}` → `{ ok, at }`; read `GET /api/settings-sync/ui` → `{ prefs: { [name]: { value, at } } }`. Ids are `"section:<name>"` around built-ins `builtin:pinned`, `builtin:bots`, `builtin:channels`, `builtin:bot-chats`; unnamed folders sort by name | `src/mobile/home-folder-order.ts:46-60`, `src/lib/synced-prefs.ts:11,63,96`, `server/settings-sync.ts:332-342`, `src/lib/sidebar-layout.ts:7-11,46-48,202-205` |
| Reorder chats (within/between folders) | `PUT /api/bots/order {botIds}` (non-empty, distinct) → `{ botIds }`, plus the bot PATCH for a folder change | `server/routes/bot-order.ts:17-31` |
| Pin / unpin | `PATCH /api/bots/:id {pinned}` (the chief's tile has no pin) | `HomeScreen.tsx:199` |
| Mark unread | `PATCH /api/bots/:id {unread: true}` | `HomeScreen.tsx:202` |
| Mark read | `POST /api/bots/:botId/read {threadId}` → `{ bot }` (v: 200); rooms `POST /api/groups/:id/read` | `server/routes/bot-settings.ts:158-171` |
| Live updates | SSE `sections`, `bot`, `bots.order`, `group` frames (2.6) | |

### 2.3 Threads inside a bot

(`server/routes/tasks.ts`, client `src/state/store.tsx:2839-2886`)

- Open/switch: `POST /api/bots/:botId/tasks/:threadId?messages=200` body `{}` → `{ bot: WireBot & { messages, hasMore?, activeLeafId } }`. Also marks the thread read. `messages=0` returns settings only.
- New: `POST /api/bots/:botId/tasks {projectId?, cwd?, from?}` → `201 { bot, task }`, or `200 { bot, task, kept: true }` when an empty one was reused.
- Rename: `PATCH /api/bots/:botId/tasks/:threadId {title}` → `{ task, bot }`. Regenerate title: `POST …/title` → `{ task }`.
- Delete: `DELETE /api/bots/:botId/tasks/:threadId` → `{ bot }`.
- Other PATCH fields: `pinned`, `archivedAt|null`, `snoozedUntil|null`, `modelSelection` (2.9), `approvalMode`, `autoApprove` (`tasks.ts:335-400`).
- Rooms: same shapes under `/api/groups/:groupId/tasks[/:threadId]` (`server/routes/channels.ts:139,180`).

### 2.4 History

`GET /api/threads/:threadId/messages?limit=<1..200, default 50>[&before=<messageId> | &around=<messageId>]` (v) →
`{ messages: WireMessage[] (oldest→newest), hasMore?: boolean, activeLeafId: string|null }`
(`server/routes/threads.ts:199-221`, `server/host/message-pages.ts:39-62`). Page back with `before` = oldest id until
`hasMore` is false; unknown `before` → 404; `before`+`around` → 400. Messages form a tree by `parentId`; show the branch
ending at `activeLeafId`. Switch branch: `POST /api/bots/:id/active-branch {messageId, threadId}` → `{ activeLeafId }`.

`WireMessage` (`shared/wire.ts:465-663`):

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `role` | `"bot" \| "user"` | |
| `kind` | `text\|options\|activity\|screen\|connector\|secret\|signin\|routine.run\|goal.run\|digest\|compaction\|call\|widget\|app` | |
| `text?` | markdown | user text may contain `<attached-image …/>`, `<attached-file …/>`, `<pasted-text index="n">…</pasted-text>` (2.6) |
| `at` | epoch ms | |
| `parentId?` | string\|null | |
| `replyToId?`, `sendId?` | string | `sendId` echoes the client's id |
| `turnId?`, `requestMessageId?`, `turnTerminal?`, `turnCompletedAt?` | | `turnTerminal:true` marks the turn's final reply |
| `attachments?` | `[{kind:"image",path,mime,name?} \| {kind:"file",path,mime,name,bytes?} \| {kind:"audio",path,mime,durationMs?,text?}]` | |
| `media?` | `{ [basename]: {w,h} }` | reserve image boxes |
| `card?` | `{ title, subtitle?, options: string[], requestType?: "permission"\|"question", requestId?, answered?, answeredText?, dismissed?, tool? }` | option cards, approvals |
| `tool?` | `{ name, ok?, summary?, input?, output?, clipped?, ms?, step?, label?, terminal?, partial?, limitResetsAt? }` | on `activity` rows; full output `GET /api/threads/:t/messages/:m/tool` → `{ output }` |
| `reactions?` | `[{ emoji, by, name?, at? }]` | |
| `queued?`, `steered?`, `queueId?` | | follow-up queue |
| `from?` / `sender?` | `{botId,name,color}` / `{name,id?,member?}` | rooms |
| `hasImage?` | true | `screen` row: `GET /api/threads/:t/messages/:m/image` |

Which rows are hidden in chat is decided by `hiddenChatRow` (`src/components/ChatView.tsx:766-797`): always hide
`digest` rows (the fixture emits one after every turn), reaction rows, quiet runs, auto summaries, cancelled rows,
silent lines, helper follow-up cards, settled cards; hide `activity` rows unless they are status rows or data results
(the chat shows no tool chips, owner rule); hide `screen` rows unless tool calls are on. Port this function, not a guess.

Media: images `GET /api/attachments/<basename>` (basename `[A-Za-z0-9-]+\.(png|jpg|gif|webp)`,
`server/request-auth.ts:43`); other files `POST /api/threads/:t/messages/:m/file {path}` answers raw bytes
(`server/routes/threads.ts:249-270`). Read the body as bytes, never as text (`transport.ts:315-324`).

### 2.5 Send

`POST /api/bots/:botId/messages` (v) (`server/routes/bot-messages.ts:203-394`):

```json
{ "text": "non-empty, no NUL", "threadId": "…", "sendId": "[A-Za-z0-9_-]{16,80}",
  "replyToId": "…", "mode": "chat"|"goal", "followUp": "steer"|"queue"|"restart", "mentions": ["botId", …≤20] }
```

`202` answers (`server/direct-send.ts:29-31`):

- `{ ok: true, threadId, message: WireMessage, steered?: true }` (v)
- `{ ok: true, queued: true, queueId, threadId, reason?, why? }` (a turn is running; queued)
- `{ ok: true, threadId, command: "new"|"compact", fresh? }` for `/new` and `/compact`

Idempotency: always send a client `sendId` (UUID is fine). The same `sendId` again returns the same message, no
duplicate (v: both calls returned message `4c7e31c3…`). Confirm delivery from the response or from an SSE `message`
whose `sendId` matches; one attempt waits 20 s before asking again (`transport.ts:294,411`,
`src/state/optimistic-send.ts:112-131`). Keep unsent messages in a per-place outbox (pref key from
`src/mobile/connection/active.ts`) and flush on reconnect and resume (`src/mobile/outbox.ts:12-29`).

Composer behaviour while a turn runs (commit 8e09d6dc80, 256790bb9e): tap Send queues (`followUp:"queue"`), hold
Send steers (`followUp:"steer"`); field placeholder stays "Message <bot>".

Queue: cancel `DELETE /api/bots/:id/queue/:queueId {threadId}` → `{ ok }`; steer now
`POST /api/bots/:id/queue/:queueId/steer {threadId}` → `{ ok, steered?, messages?, queueIds?, queued?, blockedBy? }`
(`bot-messages.ts:396-483`). Edit: `POST /api/bots/:id/messages/:messageId/edit {text, threadId, sendId}`.
Rooms: `POST /api/groups/:groupId/messages {text, replyToId?, threadId, sendId, mode, mentions?}`.
Answer a card / approval: `POST /api/threads/:threadId/respond {requestId, behavior: "allow"|"deny"|"answer", message?, always?}`
(`src/mobile/use-phone-actions.ts:80`, `bot-messages.ts:711`).

### 2.6 Attachments

Upload first, then reference in `text` (`src/lib/composer-attachments.ts`). Bodies are raw bytes: not multipart, not base64.

| Kind | Call | Limits | Answer |
|---|---|---|---|
| Image | `POST /api/attachments?uploadId=<uuid>`, `content-type: image/png\|jpeg\|gif\|webp` | 10 MB (else send as a file); ≤ 10 images and 40 MB of images per message | `201 { path, mime, bytes, media?: {w,h} }` (v) |
| File | `POST /api/files?name=<filename>&uploadId=<uuid>`, `content-type: <mime>` | 25 MB (`shared/upload-limits.ts:2`); HEIC comes back as JPEG | `201 { path, name, bytes, mime? }` (v) |

Same `uploadId` again returns the same file (idempotent). Retry twice on 408, 425, 429, 5xx
(`composer-attachments.ts:337-372`). Pasted text over 900 KB uploads as `pasted-text.txt`; the message JSON is capped at
1,000,000 bytes (`composer-attachments.ts:522-526`). Append to `text`, separated by blank lines
(`composer-attachments.ts:576-603`):

```
<attached-image path="<path>" name="<name>" />
<attached-file path="<path>" name="<name>" />
<pasted-text index="1">
…
</pasted-text>
```

Escape attribute values: `& " < >` and tab, CR, LF as entities.

### 2.7 Live stream: SSE `GET /api/events[?since=<cursor>][&screens=off]`

The one live channel for chat (no WebSocket, no long poll). Server `server/index.ts:16066-16132`; client
`src/lib/live-events.ts`, `transport.ts:32-170`.

- Headers: send `Authorization: Bearer …`, `Accept: text/event-stream`. Always add `screens=off` on the phone (drops
  `screen` frames carrying base64 PNGs).
- Frame: `id: <streamId>:<seq>\ndata: <json>\n\n`. Resume with `Last-Event-ID` or `?since=` (server prefers the header,
  `index.ts:16096-16099`).
- First frame has no `id:`: `{ "kind":"hello", "cursor":"6e53e3de:2", "resumed": false }` (v). `resumed:false` → reload the
  snapshot (2.1) then apply frames; `resumed:true` → missed frames follow.
- Heartbeat every 15 s: `: keepalive\n\ndata: {"kind":"ping"}\n\n` (`server/sse-fanout.ts:46`).
- Client timers (`src/lib/live-events.ts:10-26`): no hello in 8 s → redial; 18 s without a ping → probe
  `GET /api/health` (background header); 40 s with nothing → reconnect; retry backoff 500 ms doubling to 10 s; do not
  retry while backgrounded, offline, or while a cloud sleeps. On resume from background, redial immediately with the
  cursor. A lost stream with `resumed:false` means any "working" status shown may be stale: clear them
  (`src/state/turn-status.ts:105-110`).

Frame kinds (`ServerFrame`, `shared/wire.ts:1001-1050`):

| `kind` | Payload | Client effect |
|---|---|---|
| `message` | `{ threadId, message }` | upsert by `id`; match optimistic send by `sendId`; a bot `text` message replaces the streaming bubble (`src/state/live-reply.ts:92-105`) |
| `message.patch` | `{ threadId, message }` | replace whole message (reactions, card answered, `turnTerminal`) |
| `thread` | `{ threadId, activeLeafId }` | branch moved |
| `bot` | `{ bot }` | list, unread, busy, folder changes; if it is the open chat and unread, `POST /read` (`store.tsx:3210-3223`) |
| `bot.deleted` / `bots.order` / `sections` | `{botId}` / `{botIds}` / `{sections}` | |
| `group` / `group.deleted` | | rooms |
| `bot.queued` | `{ queues }` | queued follow-ups |
| `notify` | `{ notification: { kind, botId, botName, threadId, title, … } }` | in-app notifications feed (v) |
| `notifications.read` | `{ threadId, ids }` | |
| `runtime` | `{ event: RuntimeEvent }` | live turn data, below |
| `ping`, `config`, `routine*`, `webhook*`, `screen`, `computer*`, `browser-part`, `live.call`, `device.job`, `mcp.changed` | | not needed for core chat |

`RuntimeEvent` (`shared/runtime-events.ts:23-218`), base fields `eventId, provider, providerInstanceId?, threadId,
createdAt (ISO), turnId?, itemId?, requestId?`. Order observed for one reply (v, fixture with
`FAKE_CLAUDE_STREAM_CADENCE=6:40`):

```
message(user)  → bot busy:true → runtime turn.started → runtime session.started
→ runtime content.delta {streamKind:"assistant_text", delta:"Hello from t"} … ×5
→ runtime item.completed {itemType:"assistant_text", text}
→ message(bot text, full reply) → runtime thread.token-usage.updated
→ runtime turn.completed {ok:true, stopReason, cost, usage}
→ message.patch(bot text, turnTerminal:true) → message(bot digest, hidden) → bot unread:true → notify{kind:"done"} → bot busy:false
```

Event types:

- `turn.started`: clear the thread's live bubble and status.
- `content.delta {streamKind: "assistant_text"|"reasoning_text", delta}`: append `assistant_text` to the live bubble;
  `reasoning_text` only sets status "thinking". The `message` frame with the final text replaces the bubble.
- `turn.progress` (live status step; `shared/turn-progress.ts:24-46`): `activity` (`write|edit|command|web|read|fetch|search|tool`),
  `tool?`, `file?`, `bytes?`, `itemId?`, `target?` (≤60), `detail?` (≤200), `quiet?` (`{kind:"output",at}` or
  `{kind:"network"|"busy"|"idle"}`), `tail?: string[]`, `label?` (≤40, the bot's own status words). A frame with
  `tool:"set_status"` only sets `label`, kept until replaced or the turn ends.
- `item.started {itemType:"tool"|"reasoning", title?, summary?, input?, step?}`, `item.updated`, `item.completed`.
- `request.opened {requestType:"permission"|"question", tool, summary, choices?, questions?}` / `request.resolved`.
- `turn.completed {ok, stopReason?, cost?, usage?}`, `cap.exhausted`, `session.exited`: turn over.
- `turn.retrying`, `turn.wait_started`, `turn.wait_ended`, `thread.token-usage.updated`.
- `runtime.error {message, partial?, terminal?, setup?, limitResetsAt?, limit?}`, `runtime.notice {message}`.

Status line state machine: port `noteTurnEvent` exactly (`src/state/turn-status.ts:46-82`): `turn.started` → none;
`turn.progress` → that step (+label); `content.delta` → `thinking` or `reply`; `item.started` keeps the status only if
it is the same `itemId`; `item.completed`/`request.opened` → none (label kept); `turn.completed`/`cap.exhausted`/
`session.exited` → ended. Words for a step come from `shared/step-words.ts` (sayable names, sites, commands).

### 2.8 Stop

`POST /api/bots/:botId/interrupt {threadId?, turnId? (≤200), said? (streamed text at press, ≤100k)}` →
`{ ok: true }` (v) or `{ ok: true, outcome: "already-stopped" }`; 409 = another thread or channel is busy
(`server/routes/bot-messages.ts:838-903`, client `src/lib/stop-turn.ts:120-160`, which cuts the live bubble at once).
Rooms: `POST /api/groups/:id/interrupt {threadId?}`.

### 2.9 Models

- List: `GET /api/instances[?fresh=1]` → `{ instances: [{ instanceId, driverKind, displayName, snapshot: { state: "available"|"unavailable", reason?, authenticated? }, models: { default, options: [{ id, label, variants?, effortLevels? }] }, capabilities?: { effortLevels?, effortByModel?, modelVariants?, queueing?, images? } }] }`
  (v; `server/routes/instances.ts:104-109`, `src/state/instance-info.ts:6-67`). Show unavailable ones that were seen
  connected as "Disconnected" with Reconnect, in place (commit 57765d1803).
- Set for a chat: `PATCH /api/bots/:botId/tasks/:threadId {modelSelection, updateBotDefault?: true, nextTurn?: true (bot busy), resetApprovalToAsk?: true}` → `{ task, bot }` (`src/mobile/PhoneModelRow.tsx:57-58`, `store.tsx:2761-2769`, `tasks.ts:269-332`).
- All threads follow the bot: `POST /api/bots/:id/threads/follow-model {}` → `{ bot, busy? }`.
- The model is picked from the chat header, not the composer (commit 8e09d6dc80).

### 2.10 Settings, search, reactions, notifications feed

- Config read `GET /api/config`; the phone's own write is `PUT /api/config {profile: {accountFace}}` → ConfigStatus
  (`src/mobile/sheets/SettingsSheet.tsx:583`). Bot settings: `PATCH /api/bots/:id`. Synced UI prefs: 2.2.
- Search: `GET /api/search?q=&limit=1..100 (40)&threadId=` → `{ hits: [{ botId?, groupId?, name, threadId, task?, messageId, role, kind, from?, at, snippet, matchStart, matchLength, onActivePath }] }`
  (`src/mobile/sheets/SearchSheet.tsx:112`). Opening a hit: switch thread, page `before=` until found, switch branch if
  `onActivePath` is false (`src/lib/focus-message.ts:33-70`).
- Reactions: `POST /api/threads/:t/messages/:m/reactions {emoji, on?}`, emoji ∈ `👍 👎 ❤️ 😂 🎉 👀` → `{ message, delivery }`
  (`shared/reactions.ts:4`, `server/routes/reactions.ts:16-35`).
- Notifications feed: `GET /api/notifications`, `POST /api/notifications/read-all`, `POST /api/notifications/:id/read`
  (`src/mobile/sheets/NotificationsSheet.tsx:55,72`).
- Health: `GET /api/health`.

### 2.11 Presence

`PUT /api/mobile/presence {away: boolean, threadId: string|null}` → `{ ok: true }` (v), with `x-dusk-background: 1`;
every 25 s in the foreground, at once on background, resume and chat change (`src/mobile/connection/presence.ts:5-47`,
`server/mobile/link.ts:777-789`). The server holds a push for the thread the phone says it is viewing; a phone that
stops reporting gets the push anyway.

### 2.12 Push notifications

Registration (paired phone session only; `server/mobile/link.ts:730-749`):

1. Ensure paired: `GET /api/mobile/device` → `{ device, delivering: bool|null, previewKey: bool|null }`; 404 `not_paired`
   → `POST /api/mobile/device {name, platform, app, install}` (v for GET).
2. Ask OS permission only when the person does something a notification would follow up (`push.ts:93-96`), never at launch.
3. `PUT /api/mobile/push`:

```json
{ "service": "apns"|"fcm", "token": "<device token, [\\w:.-]{8,4096}>",
  "environment": "sandbox"|"production",    // APNs only
  "previewKey": "<X25519 public key, base64url>",   // optional, enables sealed previews
  "draws": true }                               // FCM only: app draws its own notifications (Android always)
```

→ `{ ok: true, delivering: boolean }`. Re-send only when the JSON changed, or `GET /api/mobile/device` shows a different
service or `previewKey:false` while the app has a key (`push.ts:80-115`, commit 8dbebd8850). Registering a token held by
another device revokes that device. Test: `POST /api/mobile/push/test {}` → `{ relay, results: [{id, name, platform, service, outcome: sent|gone|failed|skipped|unregistered}] }`.
Unregister is by removing the device (1.6); `DELETE /api/mobile/push` exists but the phone does not call it.

Who sends: the place itself, 4 s after the event (`PUSH_GRACE_MS`, a newer one in the same thread replaces it), never
if read anywhere or the phone reports viewing that thread; retries at 10 s, 60 s, 5 min (`server/mobile/link.ts:55-57,176-197,279-300`).
It sends with its own APNs/FCM keys when configured, else through the push relay `POST {relay}/v1/push`
(`server/mobile/push.ts:89-95,176-199,309-384`; relay `apps/link-service/src/push-relay.mjs`, 60/token/min).
**Native apps must keep the same bundle id / FCM project the relay holds keys for**, or pushes through the relay fail.

APNs payload (`server/mobile/push.ts:116-135,233-235`):

```json
{ "aps": { "alert": { "title": "<botName>", "body": "New message" }, "sound": "default",
           "thread-id": "<threadId>", "mutable-content": 1, "badge": 3,
           "category": "dusk.approval" | "dusk.question" | "dusk.message" },
  "dusk": { "kind", "botId", "threadId", "id", "environmentId?", "groupId?", "requestId?", "sealed?" } }
```

Headers `apns-push-type: alert`, `apns-priority: 10` (badge-only `{aps:{badge}}` at 5). Older relays use key `omb`
instead of `dusk`. Categories (`shared/phone-activity.ts:21-30`): `approval` with `requestId` → `dusk.approval`
(Approve, Deny); `question` → `dusk.question` (Answer); `done|mention|brief|wait|delegation-settled` without `groupId` →
`dusk.message` (Reply); else none. Approve/Deny/Reply require device unlock (`AppDelegate.swift:17-27`).

FCM data-only (when `draws`): `{ data: { dusk:"1", kind, botId, threadId, id, environmentId?, groupId?, requestId?, sealed?, botName, badge? }, android: { priority: "high" ("normal" for kind "read"), ttl: "2419200s" } }`
(`push.ts:139-152`). `kind:"read"` = that thread was read elsewhere: cancel its notification
(`server/mobile/link.ts:208-227`).

Sealed preview (`shared/phone-activity.ts:124-128`): base64url of `ephPub(32) | iv(12) | ciphertext | tag(16)`;
key = HKDF-SHA256(X25519(phonePriv, ephPub), salt `dusk-push-preview-v1`, info `seal`, 32); AES-256-GCM. iOS opens it in
the Notification Service Extension and attaches the bot avatar from a shared cache (128 px PNG ≤ 64 KB,
`apps/mobile/ios/App/NotificationService/NotificationService.swift:10-25`, `src/mobile/notification-avatars.ts:51-105`);
Android opens it in `PhoneNotifications.open` (`.../PhoneNotifications.java:365-395`). Android draws one MessagingStyle
notification per thread (tag = threadId, channel `messages`, IMPORTANCE_HIGH), no action buttons today
(`PhoneNotifications.java:85-151`). Foreground iOS: no banner for the thread on screen (`setViewing`).
After reading, remove that thread's delivered notifications and set the badge to the unread count
(`src/mobile/connection/seen-notifications.ts:8-35`).

Taps (`src/mobile/notification-taps.ts`, `phone-actions.ts:29-42`, `use-phone-actions.ts:49-121`): take the `dusk`
(or `omb`) block; `dusk.approve`/`dusk.deny` with `requestId` → `POST /api/threads/:t/respond`; `dusk.reply` with text
→ send; else open the chat. Switch to the place whose `environmentId` matches first. Open the chat as soon as the first
snapshot is in, without waiting for the live stream, with no slide animation (commit 7606dddae7).

iOS Live Activities (iOS only, `server/mobile/link.ts:751-775`): `PUT /api/mobile/activity {threadId, token: hex, environment, startedAt, key?}`
per running turn and `PUT /api/mobile/activity-start {token: hex, environment}` for push-to-start; `DELETE` either to
stop. ContentState `{phase: working|needs-you|done|stopped, step?, steps, startedAt (s), ask?: {kind, requestId}, sealed?}`
(`shared/phone-activity.ts:38-64`); pushes use `apns-push-type: liveactivity`, step updates ≤ 1 per 5 s
(`server/mobile/turn-activity.ts:15,105-179`). Setting `dusk.mobile.liveActivity` off deletes both.

### 2.13 Dictation (on device, no server)

On-device speech, never the place's transcription route (`src/lib/voice-input/engines.ts:45-58`): iOS
`SFSpeechRecognizer` + `AVAudioEngine`, `taskHint=.dictation`, `addsPunctuation`, `requiresOnDeviceRecognition` when
supported, contextual strings from a vocabulary (bot names, the person's name, products)
(`apps/mobile/ios/App/App/SpeechRecognizerPlugin.swift:186-273`); Android `SpeechRecognizer` with
`EXTRA_PREFER_OFFLINE`, partial results, biasing strings on API 33+ (`SpeechRecognizerPlugin.java:143-152`).
End of speech: no new words for `endpointMs` → finish (`apps/mobile/src/native-platform.ts:733-800`). Transcripts are
mended so names come out right (Duskbot → dusk bot, JitHub → GitHub; commit d1d42ee1c6; logic in
`electron/voice-providers.mjs` and `src/lib/use-composer-dictation.ts`). Optional cloud engines (OpenAI, Groq,
Deepgram) are called by the phone directly with the person's own key from the Keychain (Settings > Voice).

### 2.14 Voice calls

Two modes, both in the shared chat (`src/components/ChatView.tsx:1252`):

- **Take turns** (on by default): HTTP request/response loop with client-side voice activity detection. `GET /api/voice/local`
  → `{available}`; `POST /api/voice/local/prepare`; speech in `POST /api/voice/local/transcribe[?partial=1]` or
  `/api/tts/transcribe?language=` with `audio/wav` body; speech out `POST /api/voice/local/speak`, `/api/tts/speak`
  (answers raw audio bytes; read as bytes), `/api/tts/prepare` (`src/lib/voice-call/session.ts:338-512`). On the phone,
  device speech recognition and `AVSpeechSynthesizer` / Android `TextToSpeech` can stand in (`src/components/CallView.tsx:109-117`).
  Messages sent during a call carry `voiceCall: {callId}`. Approvals by voice use `shared/call-consent.ts`.
- **Live** (WebRTC, off unless the build sets `VITE_DUSK_LIVE_CALL=1`): `getUserMedia` with echo cancel / noise
  suppression / AGC, `RTCPeerConnection` with data channel `oai-events`, offer → `POST /api/live/session {botId, threadId, sdp, client:"ios"|"android"}`
  → `{ call: LiveCallState, transport: { sdp } }`; state `GET /api/live/call`; end `POST /api/live/call/end {callId}`;
  OpenAI realtime events on the data channel (`src/lib/live-call-media.ts:182-245,335,405`, `shared/live-call-wire.ts:8-68`).
  Lower priority.

### 2.15 Computer and browser takeover (lower priority)

- Remote desktop: VNC (RFB). Preferred: `POST /api/desktop-viewer/<target>/direct` with an SDP offer, then RFB bytes on
  a WebRTC data channel `screen` (messages ≤ 16 KB, ICE wait 1.5 s, connect 5 s; `shared/screen-direct.ts:1-27`);
  fallback WebSocket `/api/desktop-viewer/<target>/websockify` (on https add `?access_token=<session>`,
  `transport.ts:392`). Target matches `local/(shared|bot-<sha256>|pool-N)` or `vps/<botId>` (`shared/desktop-viewer.ts:4`).
  Trackpad gestures → RFB pointer events and X keysyms (`src/mobile/screen-trackpad.ts`).
- Built-in browser: SSE `GET /api/bots/:id/browser/live` of base64 JPEG frames that must be acked; actions
  `POST /api/bots/:id/browser/action` (navigate, reload, tabs, take/release, resize, ack); reconnect 1, 2, 4, 8, 15 s
  (`src/lib/browser-stream-v1.ts`).

---

## 3. Encryption, cleartext and the relay envelope

### 3.1 Cleartext rule

Plain `http://` only to IPv4/IPv6 literals, `localhost`, `*.local`, `*.ts.net` (no empty labels); everything else must
be https, refused client-side (`src/mobile/cleartext.ts:6-34`). Android's network security config allows cleartext
globally, so this check is the guard; port it into the native HTTP layer. iOS needs ATS exceptions for local networking
(`NSAllowsLocalNetworking`) to match.

### 3.2 Relay channel (link service)

Endpoints (`shared/mobile-link.ts:8-11`, client `src/mobile/transport/relay.ts`, server `apps/link-service/src/app.mjs:1441`):

| Call | Auth | Body / answer |
|---|---|---|
| `POST {node}/v1/channels/{channel}/to-vps` | `Bearer <channel token>` | `{ frames: string[] (sealed, ≤64 per post, ≤1 MiB of data), epoch: <random 12 chars per run>, seq: <int, +1 per post> }` |
| `GET {node}/v1/channels/{channel}/to-app?wait=25&stream=1` | same | NDJSON, one `{ "frames": [sealed…] }` per line; empty lines while idle; header `x-link-beat: <s>` |
| `GET {node}/v1/channels/{channel}/node` | same | `{ url, nodes: [{url}] }` where the channel lives; 404 at the original node = channel gone |
| `DELETE {base}/v1/channels/{channel}` | same | phone forgets its channel |

- Channel token: the grant's `token` from the QR (one-time channel), or after redeem the phone's own random token whose
  sha256 hex was sent as `verifier`.
- Channel key: grant channel → `base64url-decode(route.key)` (32 bytes). Device channel →
  `HKDF-SHA256(ikm = X25519(phonePriv, agentPub), salt = "omb-link-v1|" + channel, info = "seal", 32 bytes)`
  (`src/mobile/transport/link-crypto.ts:118-121`; identical to `electron/vps-link-protocol.mjs:185-189`).
- Seal: AES-256-GCM, random 12-byte IV, AAD = `"<channel>|to-vps"` (phone → place) or `"<channel>|to-app"` (place →
  phone). Wire = base64url(`iv | ciphertext | tag`) (`link-crypto.ts:43-63`).
- Plaintext of a frame = JSON with `ts` (link-service time, ms) added. Bytes frames (place → phone) are binary:
  `0x01 | streamId (12 latin1 chars) | ts (float64 BE) | bytes` (`electron/vps-link-protocol.mjs:220-228`, `relay.ts:58-65`).
- Replay guard: drop a frame whose `|now - ts| > 5 min` or whose IV prefix (first 16 base64url chars, or the 12 raw IV
  bytes) was seen in the last 10 min (`relay.ts:27,42-51`). "Now" is corrected by the link service's `Date` header when
  the offset is ≥ 3 s (`relay.ts:30-40`).
- 409 `{code:"moved", url, nodes}`: resend to `url` (only if it is the original node or one it listed); 404 at the home
  node: `RelayGone`, the phone must re-pair (`relay.ts:171-193`).
- A read silent for 2 beats + 3 s is dead: redial (`relay.ts:240-256`). Each read times out at 40 s. A run with nothing in
  flight for 60 s stops polling (`relay.ts:29`). A failed post or read ends the run; the next one starts a new `epoch`.

Frame types (`RelayFrame`, `relay.ts:3-23`): `r` is a random 12-char `[a-z2-7]` request id.

| `t` | Direction | Fields | Meaning |
|---|---|---|---|
| `req` | to-vps | `r, method, path ("/api/…"), headers, end` | start an HTTP request; `end:true` when no body |
| `body` | to-vps | `r, d (base64url chunk ≤128 KB), end` | request body chunks |
| `cancel` | to-vps | `r` | abort |
| `ctl` | both | `r, op, data` / `r, ok, data, error` | control op to the link agent (e.g. `direct-rtc`) |
| `ping` | to-vps | `r:"", n` | direct path only |
| `head` | to-app | `r, status, headers, since` | response head; `since` = the agent's start time: a larger `since` than seen before fails older in-flight requests |
| `data` | to-app | `r, d (base64url)` | response body chunk |
| `bytes` | to-app | binary form above | response body chunk |
| `end` | to-app | `r, n?` | response complete |
| `err` | to-app | `r, message` | request failed |

Over the relay, every place request is a `req` frame with `Authorization: Bearer <place session>` in `headers`
(`transport.ts:18-28`), so the place still authenticates the phone; the relay sees only ciphertext. SSE over the relay
is a long-lived request whose `data`/`bytes` frames carry the event stream. 15 s without a `head` = timeout, re-measured
from each body chunk.

### 3.3 Direct path (optional, after the relay works)

When the place has a relay, the phone also dials a WebRTC data channel straight to the place's link agent and moves
new requests to it (`src/mobile/transport/direct.ts:1-6`, `direct-rtc.ts:1-40`):

- Signaling: one sealed `ctl` op `"direct-rtc"` over the relay with `data: { offer: {type:"offer", sdp} }`; answer
  `{ok, data: {type:"answer", sdp}}`; `ok:false` = refused, retry after 30 min.
- Data channel label `dusk-link`, reliable and ordered, writes in 64 KB messages; ICE: `stun:stun.cloudflare.com:3478`,
  `stun:stun.l.google.com:19302`, plus account TURN (1.7).
- Byte stream: `"\0OMBD1\n"` magic, then records `[u32 BE length incl. type][type][payload]`; type 1 = one sealed frame
  (raw `iv|ct|tag`, same key, AAD and replay guard as the relay), type 2 = ack `u32` of stream bytes received; ack
  every 32 KB or the agent stalls; max record 1 MiB (`direct-records.ts:1-76`).
- Ping every 5 s; silence for max(4 s, 4×rtt) drops it. Backoff 1 s, 5 s, 15 s, 60 s, 3 min, 10 min, 30 min. Dial 2.5 s
  after start. A lost direct link resends unanswered GET/HEAD over the relay, never a POST; an SSE still on the relay
  moves over 3 s after direct comes up (`direct.ts:12-23`).

Parity note: this is a speed path. A first native release can ship relay-only and add direct later with no server change.

### 3.4 Push preview and Live Activity sealing

See 2.12: X25519 + HKDF-SHA256 (salt `dusk-push-preview-v1`, or `dusk-turn-line-v1` for the Live Activity "done" line)
+ AES-256-GCM, `ephPub | iv | ct | tag` base64url (`shared/phone-activity.ts:124-128`). iOS keeps the preview private key
in a shared Keychain access group so the Notification Service Extension can read it (`Shared/TurnLineKey.swift:38-55`).

---

## 4. Phone UX the native apps must match

Commits since 2026-12-01 (`git log --since=2026-12-01 -- src/mobile apps/mobile`), plus late-November ones that set
numbers still in force. Values are the shipped ones; copy them exactly.

### 4.1 December fixes

| Commit | Area | Behaviour to match |
|---|---|---|
| 2b488c5849 (12-06) | composer gap | With nothing working, the last message sits **16 px** above the composer (same as the gap between messages). The working-status slot is **56 px** tall when a turn runs and collapses to height 0 with margin-top −16 px when idle, animated **300 ms** ease-out; no animation under Reduce Motion (`src/mobile/mobile.css:384-393`). |
| d836d5d3c6, 46e19c3915 (12-01, 12-06) | text size | Text size must stay identical after any number of returns to the app. Scale = system body size / **17**, clamped **0.9–1.35**; fixed choices small **0.88**, default **1**, large **1.12**, larger **1.25**; stored as `dusk.mobile.textSize`; re-read **600 ms** after resume and only re-apply when it really changed (`src/mobile/text-scale.ts:4-16`). Natively: map to Dynamic Type / font scale with the same clamp. |
| 825a693e0e (12-06) | folder drag | A held folder passes another when its **top edge** crosses the other's middle going up, or its **bottom edge** going down. Lift after a **250 ms** hold, scale **1.02**, neighbours slide **180 ms** `cubic-bezier(.22,1,.36,1)` (`src/mobile/folder-drag.ts:7`, `src/lib/sidebar-reorder.ts:6-10`). |
| e13a5f8cb1 (12-06) | folders | Hold menu on a chat has **Move to** (lists existing folders). In **Reorder chats**, folders themselves can be dragged; folder order is the desktop sidebar's, synced live both ways (2.2). E2E: `scripts/mobile-organize-e2e.ts`. |
| 57765d1803 (12-06) | loading | A returning device opens straight on its cached app; with no saved list, the cover hands over after **1.2 s** to "Your bots are waking up". A disconnected AI keeps its place in the model picker and settings, says Disconnected, offers Reconnect. |
| 49fa9b015a (12-03) | sleeping cloud | A waking dusk cloud reads as starting, never as a load failure: wait up to **10 min**, treat timeouts and 503s during a wake as the same wake; lines "Waking up your cloud, usually under a minute", after a minute "Taking longer than usual". A real failure stays until load or Try again. |
| d29398f7dd (12-07) | sign-in | Continue with Apple / Google show on the first frame from the providers this phone last heard (all of them before the first answer); a button hides only when the service says it is off; a tap waits for that answer (`src/mobile/account/sign-in-providers.ts`). |
| d1d42ee1c6 (12-06) | dictation | Names mended in every transcript (bots, the person's name, common products); vocabulary passed to the recognizer (2.13). |
| 8dbebd8850 (12-05) | push | Re-register when the place says `previewKey:false` and the app has a key (2.12). |
| ecc69adcbe (12-05) | pairing | Pairing must work without platform X25519 (fallback implementation, same key encodings); a missing API reports "unsupported", not "unreachable". |
| b99bc9e0e8 (12-03) | swipe reply | A message still sliding home after a swipe is caught where it is; a second swipe never snaps it back first. |
| 4ad37f4490 (12-03) | chat | No sources pill under replies. |
| a3a5f37482 (12-04) | routines | Open results opens the bot's starred main chat, never a routine's own thread. |
| e8543b9cf9, a95a7e90dd (12-03) | share | iPhone shares go to the selected bot, and shared images survive switching places. |
| 0c18c4b426 (12-06) | voice | Settings > Voice choices persist outside page storage (native: keep them in app preferences). |

### 4.2 Standing numbers from late November (still in force)

- **Scroll and jump-to-latest**: "at bottom" = within **4 px** (`src/lib/bottom-follow.ts:4`). A transcript resting at
  its end keeps following when its viewport shrinks (late inset, nav bar change; 64bcb67557). A long reply arriving
  with the keyboard up stops with its top just under the header (85fec1c899). The down arrow is a **32 px** circle with
  a 16 px arrow, centred, 8 px above the composer, shown only when not following the end; glass blur 16 px,
  saturate 180% (`src/components/JumpToLatestButton.tsx`, `mobile.css:232-240`). Focusing the composer scrolls to the
  newest row (`src/mobile/keyboard.ts:18-22`). Dragging the transcript down or tapping it dismisses the keyboard
  (`keyboard.ts:57-112`).
- **Composer** (8e09d6dc80, 6f1ac6eb7e): controls are **32 px** discs on one line: add, field, mic, call; Send replaces
  mic when there is text; only Send is a filled disc. No model chip in the composer. Call bar takes the composer's frame:
  **30** in from the sides, **12** above the dock, **48** high, 32 controls inset 8, crossfade **200 ms** both ways
  (dc70ef3581). The iOS native field numbers its edits so a late draft or a clear after Send never eats newer typing
  (60766b2095).
- **Keyboard**: iOS ride curve `cubic-bezier(.29,.51,.03,1)` (≈ spring 555.027 / 47.118), Android 0.28 s
  `cubic-bezier(.2,0,0,1)` (`src/mobile/motion.ts:145-151`). Fields in sheets scroll above the keyboard once it settles
  and again on focus change (c3dc78e331). Hide the iOS form accessory bar.
- **Haptics** (`src/mobile/haptics.ts:11-27`, 5f87be72e2): light (iOS impact light 0.7) for openChat, back, tap, send;
  selection for toggle, segment, pick, refresh; soft (impact soft 0.6) for sheet, reply; medium for swipeReply, hold,
  stop; success; error (iOS notification `.warning`). Repeats of one kind within **40 ms** collapse. Chat triggers
  (`src/mobile/use-chat-haptics.ts:23-80`): optimistic send → send; first reply text after it → reply; new error → error;
  approve → success. Pref `dusk.mobile.haptics` turns them off. Android: `HapticFeedbackConstants` KEYBOARD_TAP,
  LONG_PRESS, CONFIRM, REJECT, TEXT_HANDLE_MOVE (`HapticsPlugin.java:18-33`).
- **Press feedback**: taps never tint a row or button; row highlight 90 ms delay, 70 ms flash, 8 px scroll slop
  (`src/mobile/press.ts:13-15`).
- **Long press and swipe** (8c8cfe68f3; `motion.ts:5-51`, `swipe-reply.ts:8-18`): message menu at **320 ms** (120 ms
  still, then 200 ms shrink, inset 15); hold cancelled by 8 px movement. Swipe-to-reply threshold **45** incoming /
  **60** outgoing, max 180, rubber band range 100 × 0.4, direction decided after 10 px, back-swipe edge 24 px, release
  spring stiffness 700 damping 50. Swipe-back commits if the page would pass 187.5 pt 0.35 s later; the list beneath dims
  to 0.10. Push/pop start on the first frame; a tapped back uses the push's own spring; sheets close by reversing their
  opening spring; image viewer closes 220 ms decelerating; hold menu exits 130 ms decelerating; nothing accelerates away.
  System spring stiffness 600, damping 54; content moves 250 ms.
- **Glass scope** (owner rule): liquid glass only on the chat composer and the top bar (plus the jump button and the
  home top bar), done natively on iOS 26+; older iOS and Android use solid fallbacks (`--g-solid`), Android never blurs
  (95c5bd3daa, `mobile.css:232-267`). iOS surfaces drawn natively today: chat header (back, title with avatar and live
  state), composer capsule, jump button, call bar, home top bar (Search, New bot), swipe-reply orb, pull-to-refresh orb,
  image viewer controls, status pill (`src/mobile/native-glass.ts:41-129`, `GlassChromePlugin.swift`, `GlassHomeBar.swift`).
  The header and composer move with a chat's slide all the way (4082d8fbdc).
- **Sheets**: iOS Settings grouped style, white rows 2 px apart in 16 px corners on a grey page; title left, close
  right, back left on pushed pages (b926edf92d, 58bfe79c42). A closing sheet lets taps through as soon as it starts
  closing (bc329a2ce4).
- **Notifications**: tapped chat opens without a slide once the snapshot is in (7606dddae7); Android one notification
  per conversation with the bot's picture, cleared when read anywhere; iOS shows the bot's text and picture via the
  service extension; the app sets the icon count (41b93b742b, b71d098c05, a109fc6292, 16f69b55db).
- **Copy and chrome rules** (`~/.claude/agents/references/dusk.md`): "dusk bot" lowercase; phone app copy in Sentence
  case; no tool chips, "Worked for" lines or trace receipts in chat; error card = title + one plain sentence + fix button,
  raw cause only in logs; chat images and drawn pages capped at bubble width (8e6c68f10f).

---

## 5. Test fixture, end to end

### 5.1 Launch

Install deps in the checkout once (`corepack pnpm install --frozen-lockfile`), then run in its own terminal (not via pnpm,
which swallows Ctrl-C; `docs/verification/README.md:11-18`):

```sh
FAKE_CLAUDE_STREAM_CADENCE="6:40" \
FAKE_CLAUDE_REPLIES='["Hello from the fixture, streamed in small pieces."]' \
node --experimental-strip-types scripts/control-dusk.ts launch
```

Prints one JSON line (`scripts/control-dusk.ts:527`), for example:

```json
{ "ok": true, "url": "http://127.0.0.1:22564", "pid": 41873, "dataDir": "/var/folders/…/duskbot-verify-data-…", "logPath": "…/server-….log" }
```

- Free port each run (pin a range with `DUSK_TEST_PORTS=19975-19999`); temp data dir with its own HOME; one bot
  "Fixture Starter"; engine = fake Claude CLI `server/testing/fake-claude-cli.ts`; PATH sealed to node
  (`scripts/control-dusk.ts:22-24,131-177,305-309`).
- Stop with Ctrl-C (SIGINT); it removes the temp data (`control-dusk.ts:518-541`). From a script: SIGINT the launcher.
- Other verbs: `pnpm control:dusk <verb> --url http://127.0.0.1:PORT` (`control-dusk.ts:52-89`).
- Seeded phone demo instead: `pnpm mobile:preview --fixture` launches the fixture with 11 canned replies and seeds 7 bots
  (2 pinned) and a room (`apps/mobile/scripts/phone-preview.mjs:53-148`).

### 5.2 Scripted, deterministic replies

Only `FAKE_CLAUDE_*`, `FAKE_CODEX_TEXT_*`, `FAKE_CODEX_COMMAND*`, `FAKE_ACP_HANG_ON` pass into the fixture
(`control-dusk.ts:173-177`). Knobs (`server/testing/fake-claude-cli.ts:2-97`):

| Need | Variable |
|---|---|
| Replies in order | `FAKE_CLAUDE_REPLIES='["a","b"]'` (+ `FAKE_CLAUDE_REPLY_STATE=<file>` to keep the counter across restarts) |
| Reply chosen by a marker in the prompt | `FAKE_CLAUDE_MARKER_REPLIES=<path to {"marker":"reply"}>` |
| Streaming deltas | `FAKE_CLAUDE_STREAM_CADENCE="chars:ms"` (verified: `6:40` gave 5 `content.delta` frames); `FAKE_CLAUDE_MODE=stream` |
| Status steps, waits | `FAKE_CLAUDE_SCRIPT='[{"text":"ack"},{"tool":{"name":"set_status","input":{…},"ms":800}},{"waitMs":1500},{"text":"done"}]'` (`{"ifSteered":"…"}` for steer tests) |
| Tool calls / long turns | `FAKE_CLAUDE_TOOL_CALLS='[{name,input?,ok?,hold?}]'` (`hold` until `FAKE_CLAUDE_RELEASE` file exists), `FAKE_CLAUDE_TOOL_CALLS_FILE`, `FAKE_CLAUDE_MODE=hang` (test Stop) |
| Errors | `FAKE_CLAUDE_MODE=api-error\|usage-limit\|error-result\|exit-early\|malformed\|not-logged-in`; `FAKE_CLAUDE_API_ERROR_FILE` fails turns while the file exists |
| Cards (approval, widget) | `FAKE_CLAUDE_MCP_TOOLS='[{server?,tool,arguments?}]'` |
| What the engine received | `<dataDir>/fake-claude-dump.json` |

### 5.3 Getting a phone token for a simulator or emulator

There is no control-dusk verb for pairing; mint one over HTTP as the loopback owner (no `Origin`, Host `127.0.0.1`
→ owner, `server/request-auth.ts:701-728`). A bare fixture has no https origin and no relay, so a plain pairing answers
`409 {"code":"unreachable"}` (verified); pass the fixture URL as a companion route:

```sh
U=http://127.0.0.1:PORT
curl -s -X POST $U/api/mobile/pairing -H 'content-type: application/json' \
  -d "{\"companion\":[{\"url\":\"$U\",\"kind\":\"lan\",\"priority\":30}]}" > pairing.json
# pairing.json: { payload: { v:2, workspace, grant:{id,secret,expiresAt,issuedAt}, via:[{kind:"companion",url:U,net:"lan",priority:30}] },
#                 link: "duskbot://pair?m=…", code: null, expiresAt }
```

Then either:

- hand the app the `link` (deep link via `xcrun simctl openurl booted "<link>"` or `adb shell am start -a android.intent.action.VIEW -d "<link>"`), and let it redeem; or
- redeem from the test itself and inject the token:

```sh
S=$(python3 -c "import json;print(json.load(open('pairing.json'))['payload']['grant']['secret'])")
curl -s -X POST $U/api/mobile/redeem -H 'content-type: application/json' \
  -d "{\"secret\":\"$S\",\"attemptId\":\"$(uuidgen)\",\"device\":{\"name\":\"Sim iPhone\",\"platform\":\"ios\",\"app\":\"0.1\",\"install\":\"$(uuidgen)\"}}"
# → { token: "dusk_sess_…", device:{…}, workspace:{…}, scopes:["admin","client"] }
```

Addresses:

- **iOS Simulator**: shares the Mac's loopback. Use `http://127.0.0.1:PORT` (not `localhost`, which may resolve to `::1`
  while the server binds IPv4 only). Needs an ATS exception for local networking in debug builds.
- **Android emulator**: `http://10.0.2.2:PORT`. With the bearer this works: the session check runs before the loopback
  Host check (verified with `Host: 10.0.2.2:PORT` → 200 on `/api/auth/session`). Without a bearer it is
  `403 forbidden: loopback host required` (verified), so mint pairings from the Mac side, and put
  `http://10.0.2.2:PORT` (not 127.0.0.1) in the companion entry if the emulator app redeems by itself.
  `/api/mobile/redeem` itself is public and works from `10.0.2.2`. Alternative: `adb reverse tcp:PORT tcp:PORT` and use
  `127.0.0.1` on the device. `10.0.2.2` is an IP literal, so the cleartext rule allows it.
- Never send `Origin` (3.1, 1.8).

### 5.4 Smoke sequence a native test should run (all verified by hand on 2026-12-07)

```sh
A="Authorization: Bearer $TOKEN"
curl -s $U/api/auth/session -H "$A"                                   # kind:"session", scopes, environmentId
curl -s "$U/api/bots?messages=50" -H "$A" > bots.json                 # bot id, threadId, cursor
curl -sN "$U/api/events?screens=off" -H "$A" -H 'Accept: text/event-stream' &   # hello, then frames
curl -s -X POST $U/api/bots/$BOT/messages -H "$A" -H 'content-type: application/json' \
  -d "{\"text\":\"hi\",\"threadId\":\"$TH\",\"sendId\":\"$(uuidgen)\"}"   # 202 {ok, threadId, message}
# expect on SSE: runtime turn.started … content.delta ×N … message(bot text) … turn.completed … bot busy:false
curl -s "$U/api/threads/$TH/messages?limit=2" -H "$A"                 # {messages, hasMore, activeLeafId}
curl -s -X POST "$U/api/attachments?uploadId=$(uuidgen)" -H "$A" -H 'content-type: image/png' --data-binary @dot.png   # 201 {path,mime,bytes,media}
curl -s -X POST "$U/api/files?name=note.txt&uploadId=$(uuidgen)" -H "$A" -H 'content-type: text/plain' --data-binary @note.txt   # 201
curl -s -X POST $U/api/bots/$BOT/interrupt -H "$A" -H 'content-type: application/json' -d "{\"threadId\":\"$TH\"}"   # {ok:true}
curl -s -X PUT $U/api/mobile/presence -H "$A" -H 'content-type: application/json' -d '{"away":false,"threadId":null}'   # {ok:true}
curl -s $U/api/mobile/device -H "$A"                                  # {device, delivering, previewKey}
```

On the fixture `/api/instances` lists a placeholder `codex` instance as unavailable; model-picker tests should seed an
instance or accept that.

### 5.5 Existing references worth reading

- `scripts/mobile-sync-e2e.ts`: launches the fixture, pairs over a companion and over an in-process relay + link agent,
  redeems, sends, uploads, revokes (`docs/verification/mobile-sync.md`). The relay half is the best template for a native
  relay test without touching `link.dusk.bot`.
- `src/mobile/transport/direct.e2e.test.ts`: in-process link service + agent + direct WebRTC path.
- `scripts/phone-shipped-e2e.ts`, `scripts/phone-cold-start.ts`, `scripts/mobile-two-client-e2e.ts`,
  `scripts/mobile-organize-e2e.ts` (folders and reorder).
- Push payload docs: `docs/phone-push.md`.

---

## Open points for the native build

- Bundle id, App Group, Keychain access group and FCM project must stay the shipped ones, or the push relay
  (`apps/link-service/src/push-relay.mjs`), the share extension, the Notification Service Extension and Live Activities
  stop working; existing users' Keychain items (`token.<id>`, `relay.<id>`, `dusk.account`) must be readable by the new
  binary to avoid forcing every user to re-pair. Secrets are written by `@aparajita/capacitor-secure-storage` 8.0.1 under
  the key prefix `dusk.` (so `dusk.token.<id>`, `dusk.relay.<id>`, `dusk.dusk.account`), with older items under `omb.`
  (`apps/mobile/src/native-platform.ts:21-23,1033-1048`). The plugin's Keychain service / Keystore alias naming was not
  checked; read the plugin source before writing the migration.
- Preferences live in `@capacitor/preferences` 8.0.1 with no group configured (`apps/mobile/capacitor.config.ts` sets
  none), so the plugin default group applies (`CapacitorStorage`, by the plugin's documented default; not checked on a
  device). A native app replacing the Capacitor one must read `dusk.mobile.connections.v1`, `dusk.mobile.active.v1` and
  `dusk.mobile.install` from there on first launch.
- `spki` pinning is declared in the payload but unused by today's clients.
- Android has no notification action buttons and no share target today; adding them is new UI and needs the owner's OK.
