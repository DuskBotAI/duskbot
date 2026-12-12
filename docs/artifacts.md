# dusk Artifacts

People with a dusk bot account, and the bots in their chats, make artifacts: an `app` (one HTML file or one React
component) or a `doc` (a rich document several people edit live). They edit them at `artifacts.dusk.bot`, share them
(private, invited, anyone with the link, public) and open them from a card in chat. Code: `apps/artifacts`. Contract:
`shared/artifacts.ts` and `shared/artifacts-bridge.ts`.

## Switch and stages

- Artifacts are on in every build; `DUSK_ARTIFACTS=0` on the harness (or the desktop app, whose server inherits it) is
  the off switch: no bot tools, no prompt line, no `/api/artifacts`, no pane or card.
- Which service a build uses follows the account it signs in to: an app on `preview.dusk.bot` (`DUSK_CLOUD_STAGING=1`)
  gets the preview service from that account service's `DUSK_ARTIFACTS_URL`, a release on `dusk.bot` gets
  `artifacts.dusk.bot`. Nothing in the app names a host.
- An account service without the three `DUSK_ARTIFACTS_*` names answers 404, and the apps then hide Artifacts (the
  desktop is told `offered: false`; a Cloud home asks at start and every 15 minutes after a 404). So production stays
  hidden, with no failing tool and no error card, until its account service gets those names, which must come after
  `artifacts.dusk.bot` answers.

## Architecture

```
artifacts.dusk.bot            dusk-artifacts (apps/artifacts/server/main.ts): app shell, REST API, /v1/live websocket
  │  session cookie, CSRF, live token, consent UI; every capability call is checked again on the server
  └─ iframe  usercontent.dusk.bot/shim/v1      dusk-usercontent (apps/artifacts/server/usercontent-main.ts): static shim only
       └─ iframe  srcdoc = the artifact         always opaque (sandbox="allow-scripts allow-forms")
```

- Two deployd apps on Contabo, each with a preview twin: `dusk-artifacts` / `dusk-artifacts-preview` and
  `dusk-usercontent` / `dusk-usercontent-preview`. They are separate from the account service so a deploy or crash of
  either never touches sign-in, billing or clouds, and live editing has its own memory and restart cadence.
- Data: MongoDB `dusk_artifacts` (preview `dusk_artifacts_preview`) on `mongod-dusk`, tables in
  [`docs/mongodb.md`](mongodb.md). Blobs in the R2 bucket `dusk-artifacts` (preview: `$DUSK_ARTIFACTS_DATA/objects`).
- Identity stays with the account service. Web sign-in is a handoff: `artifacts.dusk.bot/auth/sign-in` redirects to
  `dusk.bot/v1/artifacts/handoff`, which returns a single-use 60 s code that the artifacts service redeems over
  `DUSK_ARTIFACTS_INTERNAL_SECRET`. Bot tokens (`dusk_ar_…`, Ed25519, one hour) are minted by the account service with
  `DUSK_ARTIFACTS_SIGNING_KEY` and verified offline with `DUSK_ARTIFACTS_VERIFY_KEYS`.
- Live documents: Yjs served by Hocuspocus on `/v1/live`. deployd's nginx template already upgrades websockets and
  keeps them for 3600 s; Hocuspocus pings every 30 s, under Cloudflare's 100 s idle cut.

## Security invariants

Each one has a test; a change that breaks one is a security bug.

1. Untrusted code never runs on `artifacts.dusk.bot`. It runs in an opaque `srcdoc` frame inside the shim, on the
   user-content origin. The inner frame never gets `allow-same-origin`, `allow-top-navigation*`, `allow-popups*`,
   `allow-downloads` or `allow-modals`.
2. No token enters a frame. The parent holds the session cookie, the CSRF value and the live token; the shim holds only
   its MessagePort; the artifact holds nothing. `dusk_ar_` tokens live only in the harness process.
3. The shim only talks to an allowlisted parent (`artifacts.dusk.bot`, plus `DUSK_ARTIFACTS_PARENT_ORIGINS`, which
   names the preview shell), posts with an exact `targetOrigin`, never `*`, and checks `event.source` and a
   128-bit nonce. Its response carries `frame-ancestors` with the same list. One exception runs the other way: in
   opaque mode the shim's origin is opaque, so the parent can only hand it the MessagePort with `targetOrigin` `"*"`
   (`bridge-host.ts`); the nonce in that message and the shim's own parent check are what hold. `site` mode posts to
   the exact user-content origin.
4. CSP: the shell is `default-src 'self'` with `frame-src` the user-content origin and `frame-ancestors 'none'`. The
   shim (and so the `srcdoc` inside it) has `default-src 'none'`, `connect-src` only the pinned CDNs, `form-action
   'none'`, `frame-src 'none'` and `webrtc 'block'`. A typed credential has nowhere to go. Chromium (159) and
   Electron (43) do not know the `webrtc` directive ("Unrecognized Content-Security-Policy directive 'webrtc'") and
   still let a page gather a STUN candidate, which shows the viewer's public IP, so it is kept only for browsers that
   may honour it. What actually stops WebRTC is the guard script that runs first in every artifact
   (`shared/app-frame/rtc-guard.ts`: no RTC interfaces in any realm the page reaches, nested frames torn down,
   declarative shadow roots not parsed), a best effort, plus the desktop artifacts window's
   `disable_non_proxied_udp` WebRTC policy (`electron/artifacts-window.mjs`). Bot pages and MCP apps in chat run the
   same guard; their frames share the main window with live calls, so they get no UDP policy.
5. Cookie-authenticated writes need JSON, `Origin === DUSK_ARTIFACTS_PUBLIC_URL` and the `x-dusk-art-csrf` header. Bot
   routes read only `Authorization: Bearer dusk_ar_…`, never a cookie, and send no CORS headers. The service's cookies
   use the `__Host-` prefix.
6. The usercontent host gets no secrets: `deploy/env.mjs` cuts its env down to origins and mode, and
   `deploy/artifacts/check-env.mjs` refuses a file that carries a database URI, key or mail credential.
7. The artifacts service never writes an account database: `check-env.mjs` refuses `MONGODB_DB=dusk` or `dusk_prod`.
8. Every artifact response sends `x-robots-tag: noindex, nofollow, noarchive`; the user-content robots.txt is
   `Disallow: /`.

9. Sharing waits for consent. An invite to an account is pending until that person accepts it
   (`GET /v1/artifact-invites`, `POST /v1/artifacts/:id/invite/accept` or `/decline`, cookie and CSRF, never a bot
   token); only accepted members have a role, appear in lists or reach a bot.
10. A bot works on its own account's artifacts. Its list holds only those; it writes another's only when the person's
   latest message names that artifact (`personNamed`, set by the harness, refused otherwise with `not_owner`); and
   anything not private to the account reaches the model as an `[UNTRUSTED ARTIFACT CONTENT]` block, labelled with its
   owner, with forged markers defused (`server/records-block.ts`).
11. Anyone below editor (a link or public viewer, a viewer or commenter) reads one version: the pinned one, or the
   latest. No history, no older version and no `?n=` export.
12. Link editing is behind `DUSK_ARTIFACTS_LINK_EDIT` (off unless `1`; preview sets it, production leaves it unset until it
   is turned on). Off, the service refuses a link role of "edit", reads an existing edit link as a view link, gives
   guests no writes, and `/v1/me` says `linkEdit: false`, so the share dialog offers no edit choice at all. On, a link that edits (`share.linkRole = "edit"`, a doc shared by `link` only; never an app, never public) lets anyone
   with the link write the live document (`doc:<id>`, never a live room) without signing in, and nothing else: their
   REST role stays viewer, so sharing, members, title, history, restore, delete and snapshots stay with the owner and
   invited editors. The live service decides on every connect from the artifact as it is (`linkEdits` plus
   `DUSK_ARTIFACTS_PUBLIC_VIEWING`), checks a link writer again every 5 s while it writes, and turns every link writer
   read-only at once when the owner stops link editing (`refreshArtifact`).
13. Whatever a member wrote stays recoverable from a member's version whatever guests do after. The Yjs client ids
   members and guests wrote with, and the state vector of the last version, are kept with the document's row
   (`artifact_docs.meta`), so a reload or deploy forgets neither; a row from before has every writer counted as a
   member, and a guest refused for that reason is told and reloads with a fresh client id. Before any guest update
   is applied (every Hocuspocus message type that carries one: Sync and SyncReply, step 2 and update; other types a guest
   may not send are refused), a guest that writes as a member's Yjs client is refused, and one that deletes or replaces
   member-written content no version holds yet makes the service cut a "guard" version first, which is never pruned
   (`guardGuestWrite` in `server/live/persistence.ts`), at most one per document per minute (`GUARD_EVERY_MS`): a guest
   write that would need another meanwhile waits with the slow message. History lists guard versions in a row as one
   (`?all=1` lists each). A version holding any member change is a member's; one holding
   guests' changes only is a "guest" version, pruned among themselves (`GUEST_HISTORY`). Versions guests caused count in
   the artifact's `guestBytes`, never against the owner's storage; past `GUEST_HISTORY.linkOffBytes` the link stops
   editing and the owner gets one email.
14. Guests are limited per frame before Hocuspocus queues it (`GUEST_LIMITS` in `server/live/hocuspocus.ts`): a socket
   without a session gets a 2 MB frame limit; link writers get a writer's budget per address (an IPv6 /56) and share
   one per artifact, where an address at or below a typist's rate is never cut; readers get a separate, larger bound.
   Decoding guest updates is bounded per artifact and per process each second (`decode*PerSecond*`). A guest over a
   budget is told at once, stops writing and sends the held changes when it connects again; a guest who closes the tab
   during that pause loses the held changes. A guest whose write the server refuses is told, and the page reloads the
   saved document with a line saying the last changes were not saved. A guest's
   picked name has no brackets or hidden characters, and the apps mark every guest "(guest)" from the server's flag in
   carets, presence and history; guests see signed-in people as "Someone".

Known open risks:

- WebRTC outside the desktop artifacts window (the web, the phones, and chat frames on desktop) rests on the guard
  script alone. It is a best effort: a route around it that the attack suite does not cover would reach a STUN server
  and show the viewer's IP.
- `<link rel="dns-prefetch">` (and `preconnect`) is not governed by CSP in Chromium, so a page can still make the
  viewer's DNS resolver look up a host it names. That can carry a few bytes out in the name and tells the host's DNS
  server the resolver's address (usually the ISP's, sometimes the viewer's), not the page's data in general.
- The opaque-mode `"*"` port post above.
- While user content runs on `usercontent.dusk.bot` (opaque mode), a phishing artifact sits under dusk.bot's name
  for Safe Browsing. A separate registrable domain in `site` mode fixes this and the `"*"` post.

## Kill switch and takedown

- Kill switch: set `DUSK_ARTIFACTS_PUBLIC_VIEWING=0` in the `[artifacts]` section of dusk.env (or the production env
  file) and redeploy the artifacts app: `deploy/artifacts/deploy.sh production artifacts`. Every non-member view stops
  at once; owners and members keep access. Turn it back with `1`.
- Takedown of one artifact: `POST /v1/admin/artifacts/:id/takedown {reason}` as an admin (`DUSK_ARTIFACTS_ADMIN_EMAILS`),
  or on the VPS from the app's checkout `node apps/artifacts/scripts/takedown.ts <id> --reason "..."` with the app's
  env. It sets `state = taken_down`, blocks every version, closes live connections, emails the owner and writes an
  `artifact_audit` row. Content is kept 90 days as evidence.
- Auto-hold: 3 reports from different accounts or IPs within 24 hours on a link or public artifact set
  `under_review`; non-members then see a notice until an admin acts. Reports email `DUSK_ARTIFACTS_REPORT_EMAILS`.

## Deploy

```
deploy/artifacts/deploy.sh preview                 # both preview apps, usercontent first
deploy/artifacts/deploy.sh production artifacts    # only the shell and API
DRY_RUN=1 deploy/artifacts/deploy.sh production    # build and check the env files, print the deploy commands
```

- Hosts: production `artifacts.dusk.bot` and `usercontent.dusk.bot` ([Hosts and DNS](#hosts-and-dns) has the order
  for their first deploy); preview `dusk-artifacts-preview.apps.siddz.com` and `dusk-usercontent-preview.apps.siddz.com`.
  `ARTIFACTS_DOMAIN` and `USERCONTENT_DOMAIN` override them; a bare label becomes `<label>.apps.siddz.com`.
- The artifacts list and editor live inside the Mac and phone apps; `artifacts.dusk.bot` is the engine they load and
  the page a shared link opens.
- Preview today: `~/.config/duskbot/artifacts-preview.env` and `usercontent-preview.env` (0600), passed as `ENV_FILE`
  and `USERCONTENT_ENV_FILE`, because the main checkout's `deploy/env.mjs` still refuses `[artifacts]`. The preview
  account service's three names are in dusk.env's `[preview]` section (`DUSK_ARTIFACTS_URL_PREVIEW` and so on).
- Production's first deploy: `~/.config/duskbot/artifacts-production.env` and `usercontent-production.env` (0600, the
  same way), with the bot-token key `art-2026-12` in `~/.config/duskbot/keys`. They still lack `MONGODB_URI` and the
  `DUSK_ARTIFACTS_S3_*` endpoint and key pair (first-time setup steps 1 and 2). The account service's three names wait
  in `artifacts-account-production.env` and go into its production env only after both hosts answer.
- The artifacts app's env must set `DUSK_TRUST_PROXY=1` (`check-env.mjs` refuses it otherwise), or every visitor
  shares nginx's address and the per-IP limits become one limit for everyone.
- Env: the `[artifacts]` section of `~/.config/duskbot/dusk.env`, names in `deploy/artifacts/production.env.example`.
  A name ending `_PREVIEW` or `_PRODUCTION` goes to that stage only, and a leading `ARTIFACTS_` is dropped, so
  `ARTIFACTS_MONGODB_URI_PREVIEW` reaches preview as `MONGODB_URI`. An older `deploy/env.mjs` refuses a dusk.env with
  an unknown section, so add `[artifacts]` only once every checkout that deploys (main included) has this env.mjs;
  until then pass `ENV_FILE` and `USERCONTENT_ENV_FILE` (0600 files).
- `check-env.mjs` stops a deploy whose `DUSK_ARTIFACTS_PUBLIC_URL` or `DUSK_ARTIFACTS_USERCONTENT_ORIGIN` is not the
  host being deployed, a shell other than `artifacts.dusk.bot` that is not in `DUSK_ARTIFACTS_PARENT_ORIGINS`, an
  artifacts service without its account URL, verify keys or 32+ character secrets, and a production one without the R2
  store; `check-strip-types.mjs` stops one that Node could not load.
- Order: deploy the artifacts apps before the account service whenever the sign-in code redeem changes (the account
  service refuses a redeem without `state`, which an older artifacts service does not send).
- The account service upload is ~100 MB, which an `ssh -L` tunnel drops (EPIPE); the artifacts apps are smaller but
  carry the same checkout. Retry, or deploy from the Oracle box.
- From a network that blocks the VPS, tunnel the deploy API: `ssh -fN -L 14545:127.0.0.1:4545 contabo` and
  `DEPLOY_URL=http://127.0.0.1:14545`.
- The account service needs `DUSK_ARTIFACTS_URL`, `DUSK_ARTIFACTS_INTERNAL_SECRET` and `DUSK_ARTIFACTS_SIGNING_KEY`
  (`deploy/account/production.env.example`) before sign-in handoff and bot tokens work.

## First-time setup (owner runbook; never put values in the repo)

1. Mongo users, on the VPS as the mongo admin (the password is prompted, never typed on the command line):
   ```
   mongosh "mongodb://127.0.0.1:29018/admin?replicaSet=rs-dusk" -u <admin user>
   db.getSiblingDB("admin").createUser({ user: "dusk_artifacts", pwd: passwordPrompt(), roles: [{ role: "readWrite", db: "dusk_artifacts" }] })
   db.getSiblingDB("admin").createUser({ user: "dusk_artifacts_preview", pwd: passwordPrompt(), roles: [{ role: "readWrite", db: "dusk_artifacts_preview" }] })
   db.getSiblingDB("admin").getUser("<the user in /etc/mongod-dusk/backup.yaml>")
   ```
   If the backup user's roles are per database rather than `backup` or `readAnyDatabase`, grant it `read` on both new
   databases. Put the URIs in dusk.env as `ARTIFACTS_MONGODB_URI_PREVIEW` / `_PRODUCTION` and `ARTIFACTS_MONGODB_DB_…`.
2. R2: create the bucket `dusk-artifacts` and an API token with Object Read and Write on that bucket only; put the
   endpoint, region `auto`, bucket and key pair in `DUSK_ARTIFACTS_S3_*_PRODUCTION`. R2 has no object versioning, so
   deleted blobs are recoverable only through the service's own trash (30 days) and version history.
3. Keys: `DUSK_ARTIFACTS_INTERNAL_SECRET` and `DUSK_ARTIFACTS_SECRET` are 32+ random characters (`openssl rand -base64 48`).
   The bot-token key pair comes from `node apps/cloud-service/scripts/keygen.mjs art-2026-12 ~/.config/duskbot/keys`:
   the private key file's line (`kid:<pkcs8 base64url>`) goes to the account service as `DUSK_ARTIFACTS_SIGNING_KEY`,
   and the printed public key, written `kid:<x>`, to the artifacts service as `DUSK_ARTIFACTS_VERIFY_KEYS`.
4. DNS and Cloudflare: the records in [Hosts and DNS](#hosts-and-dns).
5. Backups: once both services have started, add `/var/lib/dusk-artifacts /var/lib/dusk-artifacts-preview` to
   `DUSK_BACKUP_PATHS` and `dusk_artifacts dusk_artifacts_preview` to `DUSK_BACKUP_MONGO_DBS` in
   `/etc/dusk-backup/dusk.env` (`deploy/account/backup.env.example`), then run
   `systemctl start dusk-backup@dusk.service` and check its log for both databases. A path that does not exist yet
   fails the run, so add the folders only after the first start, and a database only once it holds a collection
   (preview is in since 2026-12-04; production's `/var/lib/dusk-artifacts` and `dusk_artifacts` go in after its first
   artifact).
6. Logs: deployd writes `/root/autorunner/logs/dusk-artifacts*.log` and `dusk-usercontent*.log`, which the existing
   `/etc/logrotate.d/dusk` glob (`deploy/account/logrotate.conf`) already rotates.

## Hosts and DNS

Production runs on `artifacts.dusk.bot` and `usercontent.dusk.bot`. Previews run on
`dusk-artifacts-preview.apps.siddz.com` and `dusk-usercontent-preview.apps.siddz.com`, which the `*.apps.siddz.com`
record already points at the VPS, so a preview needs no DNS change.

Two facts decide the production steps:

- The proxied `*.dusk.bot` record (192.0.2.1) and the Worker route `*.dusk.bot/*` belong to the managed-homes edge
  Worker (`apps/cloud-service/docs/edge.md`). A dusk.bot host with no record of its own goes to that Worker and gets
  its 404, never the VPS. Each host needs its own A record and a route with no Worker, which
  `apps/cloud-service/scripts/edge-routes.mjs` adds for every proxied host.
- deployd asks Let's Encrypt for a certificate only when the host resolves to the VPS's own IP. A proxied host resolves
  to Cloudflare, so the first deploy has to happen while the record is DNS only. Renewals work through the proxy: they
  use HTTP-01 on port 80, and the zone does not force HTTPS (the Worker answers plain http), which is how
  `preview.dusk.bot` and `link.dusk.bot` already renew.

The order for each host (usercontent first):

1. A record `<host>` to 169.58.211.160, DNS only. `artifacts.dusk.bot` has its record (made 2026-12-05) and is left
   proxied, so the edge Worker answers its 404 until the deploy: switch it to DNS only just before step 2.
2. `deploy/artifacts/deploy.sh production usercontent` (then `artifacts`); the deploy log says "certificate issued".
3. Add the Worker route `<host>/*` with no Worker, so the edge Worker never takes the host.
4. Switch the record to proxied; the origin now has a valid certificate for the zone's Full (strict) or Full mode.

deployd writes each app's nginx site; nothing is edited by hand. A separate user-content domain (site mode) later adds
its apex and `*` records, a CAA record for Let's Encrypt and Cloudflare, and a Search Console property.

## Verification

On preview after every deploy (and the same on production, plus a rollback drill: redeploy the previous commit with
`DUSK_ARTIFACTS_PUBLIC_VIEWING=0`):

1. `deploy ls` shows both apps running, `deploy logs dusk-artifacts-preview` shows the start of this deploy, and
   `curl -s https://dusk-artifacts-preview.apps.siddz.com/v1/health` answers 200 (503 while MongoDB does not answer a ping within 2 s).
2. Headers: `curl -sI https://dusk-artifacts-preview.apps.siddz.com/` has the shell CSP with `frame-ancestors 'none'`,
   `Cross-Origin-Opener-Policy: same-origin` and `X-Frame-Options: DENY`; `curl -sI
   https://dusk-usercontent-preview.apps.siddz.com/shim/v1` has `default-src 'none'`, `webrtc 'block'`, `frame-ancestors` equal
   to the parent list, `x-robots-tag: noindex, nofollow, noarchive` and `Cache-Control: no-store`. Compare with the
   goldens in the service's tests.
3. `curl -s https://dusk-artifacts-preview.apps.siddz.com/robots.txt` blocks AdsBot and `/a/`, `/p/`;
   `curl -s https://dusk-usercontent-preview.apps.siddz.com/robots.txt` is `Disallow: /`.
4. A `/v1/live` websocket stays open 10 minutes idle, and a redeploy reloads a document with no lost edits.
5. The two-profile live editing check and the browser end-to-end suite (`apps/artifacts/scripts/e2e.ts`) against the
   preview hosts. Shared editing by link: `pnpm build:artifacts && node --experimental-strip-types
   apps/artifacts/scripts/e2e-guest-edit.ts` drives the owner and a guest with no account in two isolated browsers,
   then the guest's escalation attempts.
6. A backup run (`systemctl start dusk-backup@dusk.service`) logs no "holds no database" line.
