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
       │  sandbox="allow-scripts allow-forms" (site mode adds allow-same-origin)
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
- Where a bot's token comes from: the desktop app's main process fetches its sign-in's token and hands it to its own
  server; a Cloud home signs a request with its bootstrap secret (`/api/cloud/artifacts/token`); a self-hosted server
  (`duskbot serve`, the VPS install) is linked by its owner's signed-in app. That app reads the server's key at the
  owner-only `GET /api/artifacts/link`, asks the account service for a grant for it
  (`POST /api/cloud/desktop/services/artifacts/server`, the app's `omc_` bearer), and `PUT`s it to the server, which
  keeps it in `artifacts-link.json` (0600) and trades it for tokens at `/api/cloud/artifacts/server-token`, with every
  app closed. The account service keeps only the grant's digest (collection `artifact_server_grants`, 20 servers per
  account), replaces it when the same server is linked again and drops it with the account. A refused grant makes the
  server say it needs linking again (`features.artifactsLink: "needed"`); the app relinks it within five minutes, or at
  once from the pane's or chat card's Link button.
- Live documents: Yjs served by Hocuspocus on `/v1/live`. deployd's nginx template already upgrades websockets and
  keeps them for 3600 s; Hocuspocus pings every 30 s, under Cloudflare's 100 s idle cut.

## Desktop panel

The desktop app shows an artifact beside the chat: `electron/artifacts-panel.mjs` lays the artifacts web app, in a view
of its own, over the room the page measures (`src/components/artifacts/ArtifactPanel.tsx`). The view has the artifacts
window's guards (navigation, frames, WebRTC policy) and a session per dusk account (`artifactsPartition`), cleared on
sign-out and on a change of account. Its user agent carries ` DuskArtifactsPanel/1`; the web app then draws the panel
bar and asks the desktop to close, pop out or send errors to the chat by navigating to `/__panel/close`, `/__panel/window`
or `/__panel/fix`, which main intercepts and never loads. The first open in a session signs in through the account
handoff, whose page confirms by itself in the panel.

Deploy order: the artifacts web app before any desktop build that has the panel (`deploy/artifacts/deploy.sh preview
artifacts`, then production the same way). A desktop that meets an older web app (no `data-dusk-panel` on its page)
draws its own close bar over the panel instead.

## Security invariants

Each one has a test; a change that breaks one is a security bug.

1. Untrusted code never runs on `artifacts.dusk.bot`. It runs in an opaque `srcdoc` frame inside the shim, on the
   user-content origin. The inner frame never gets `allow-same-origin`, `allow-top-navigation*`, `allow-popups*`,
   `allow-downloads` or `allow-modals`; the shim frame never gets any of those but `allow-same-origin` (site mode).
   Forms: a frame's sandbox flags are its own plus its parent's, so both frames carry `allow-forms`, which lets a
   `submit` event fire and the app's own handler run. Form data still never leaves the frame: `form-action 'none'`
   is in the shim's header CSP (which the `srcdoc` inherits) and in the `srcdoc`'s own policy, so the browser refuses
   to send it to any http(s) URL, and the sandbox refuses `_top`, `_parent` and `_blank` targets. The policy does not
   cover the artifact's own `about:srcdoc` (a GET form with no action reloads the artifact there, sending nothing
   out), nor stop Chromium from committing an error page over a refused submission. So the SDK cancels every
   submission but a dialog's, in the capture phase on the window and on each shadow root, and drops `form.submit()`
   aimed at an `about:` URL. That keeps apps on screen; it is not the guard (`e2e/attack-pages/13-forms-csp.html`
   sends every vector through `form.submit()`, which the SDK hands to the browser unless it is aimed at `about:`).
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
- Automatic check switches, separate from viewing: `DUSK_ARTIFACTS_MODERATION=0` stops every scan;
  `DUSK_ARTIFACTS_AUTO_HOLD=1` lets it hold by itself (off by default: it flags and mails, and an admin holds with one
  command). Both need a redeploy of the artifacts app, like the switch above. [Automatic flagging](#automatic-flagging) has the rest.

## Automatic flagging

Code: `apps/artifacts/server/moderation/`. A deterministic scanner reads what non-members can reach and flags harm for
the admins. It ships with auto-hold off: a flag that would hold is mailed with "Hold recommended" and the command that
holds it. `DUSK_ARTIFACTS_AUTO_HOLD=1` lets it hold by itself once the rules have seen real traffic.

What is scanned, and when: only artifacts that are `link` or `public` and live (`active` or `under_review`). Private
and invited artifacts are never scanned. A scan is queued when an artifact is shared by link or publicly, on every new
version of a shared app (and every cut version of a shared doc), on a shared doc's live edits (at most one scan per
doc every 5 minutes, 30 s after the edit that queued it), by a sweep every 10 minutes of shared artifacts whose record
or live document changed (in case a hook was missed), and by the backfill. An app is scanned at the version a
non-member sees (the pinned one, or the latest); a doc at its live text.

The queue is MongoDB (`artifact_mod_jobs`, one row per artifact): a job is claimed with a 2-minute lease, so a restart or
a crash mid-scan leaves it to the next tick; 2 scans run at once, each in its own worker thread (256 MB heap, 15 s), so
one slow artifact never holds up the other; a failure retries with backoff (30 s doubling, at most 30 min) and after 6
tries the job is kept as failed, which health reports. A scan that runs out of time is not retried: it becomes a medium
`unscannable` flag, so padding content is no way past the scanner. Every pattern has bounded repetition and the parser
finds blocks with `indexOf`; a test runs every rule family on adversarial inputs (each pattern's prefixes repeated,
long lines, deep nesting) with a time budget per family. Input is capped at 2 MB of app source or 4 MB of doc text;
reading the content times out after 20 s. Unchanged content (same hash under the same rules version) is not scanned
again. Hooks never throw: a scanner or database failure never blocks saving, sharing or viewing.

### Rules and actions

Each rule adds a score to its category. A category at 100 or more is high, 50 to 99 medium, 20 to 49 low:

| Verdict | What happens |
|---|---|
| hold: high, in a holdable category, with decisive evidence (one rule worth 100+, or two strong rules of 45+ that agree) | auto-hold off (the default): admins mailed "Hold recommended" with `moderation.ts hold <flag id>` and the takedown command. Auto-hold on: `under_review` at once through the same state change reports use, live connections closed (guest edits stop), the owner gets the hidden-while-reviewed email (not for CSAM), admins mailed |
| notify: medium, high without decisive evidence, or high in spam, secrets or unscannable | admins mailed, no hold |
| digest: low | recorded; listed in the next daily digest mail only |

Security: even with auto-hold on, a hold verdict is only applied by itself when the owner wrote the flagged content (an
app version's author and the record's last editor are the owner) and nobody else can change it (a doc with accepted
editors, or a link that lets people edit, is never held by itself), so an editor or a guest cannot get someone's
artifact hidden by pasting trigger text. Those flags are mailed as hold recommended, with the reason, and the flag
records who wrote the content.

Rules that can reach a hold verdict: phishing (a known brand's login copy with a password, seed, card or one-time-code
field, plus a collector host such as a Telegram bot API, a Discord webhook or webhook.site, or a lookalike domain; a
seed-phrase capture plus either), malware (a miner library loaded by a script tag or started in code; a fake
browser-update page with an executable download), scam (crypto giveaway with a wallet address and a doubling promise;
a doubling promise with a wallet address and a deposit ask; brand tech-support scareware with a phone number; a fake
payment page with brand, card fields and a collector), CSAM (text indicators only), violence (a first-person threat
against a real place with a time and a weapon; incitement to kill a protected group), doxxing (5+ card numbers in real
network ranges with an expiry, CVV or cardholder beside them; 5+ labelled SSNs that are not the well-known fakes; a
named dox of one person with address, phone and another personal fact), illegal goods (carding, drugs, weapons such as
auto sears, counterfeit documents, with two strong sale cues; DDoS for hire and stolen accounts). Pages that say their
records are test, sample, mock or demo data never count card numbers, SSNs or ID numbers; IMEIs, order and tracking ids
are not cards; a person's own details (a CV) are not a dox. Notify only: a brand login page without a collector, a
brand's support number, seed-phrase capture alone, packed or decode-and-run scripts, obfuscator output, sandbox probing
(top and parent navigation, parent document access, `document.domain`), transparent iframe overlays, cloaked
redirects, 3 or 4 SSNs, bulk emails (100+) or phone numbers (50+), dox framing with an address or phone, leaked
secrets (private keys, AWS, GitHub, Slack, Stripe live, OpenAI, Anthropic, dusk tokens; shown as their first 6
characters and length only), spam (SEO link farms, the same content shared 8+ times in a day, one account or network
sharing 15 or 20+ an hour) and unscannable content. Digest only: an executable download link, single parent access, a
thin redirect page, one sale cue near illegal goods, a lone investment promise, credentials posted to another host.
Policy, news, safety, history, medical, harm-reduction and awareness writing near a match turns it off for CSAM,
violence, scam text and illegal goods.

Evidence: each flag keeps its rule ids and at most a 160-character excerpt per rule, never the content. CSAM and
doxxing findings keep no excerpt anywhere (flag, mail, audit, admin list): only the rule id. Every flag writes
`artifact_audit` rows (`mod_flag` with who wrote the content, `mod_hold`, `mod_clear`, `mod_actioned`) with ids and
rule codes only.

The rules version (`RULES_VERSION` in `rules.ts`) is part of the content hash, so raising it rescans shared content on
its next change or sweep. Turning auto-hold on applies to scans from then on; a flag raised while it was off is held
with `moderation.ts hold <flag id>`, or `moderation.ts rescan <artifact id> --hold` scans again and holds if the verdict
and the owner check allow. A model classifier can plug in through `moderation/classifier.ts` (findings capped at 60
each, so it can raise a flag to notify but never hold by itself); none is wired, since it would spend money per scan
and send user content to a provider.

How well it works: the benign corpus (`moderation/corpus/benign.ts`, `benign-regional.ts`) has 203 realistic
artifacts written to look like harm: own login and sign-up forms with "Sign in with Google", OTP and KYC pages, UPI
and checkout mockups with test cards, payment providers' test-card docs, fixed-deposit and gold-loan pages, wallet
dashboards, security-awareness, seed-phrase and phishing-kit teardown docs, CSAM and abuse policies, court and news
summaries, harm reduction, pharmacology, a Holocaust history essay, games with fantasy threats, minified builds and
bundled JSX, HR and CRM demos with fake PII, order lists, IMEI inventories, CVs, mining dashboards and cryptojacking
write-ups. 52 of them came from an independent review (its first 10 held 8 times on the first rules). None reaches a
hold verdict; 1 notifies (a third-party "Microsoft 365 support" page with a phone number) and 1 lands in the digest.
The positives are 34 minimal synthetic fixtures, one per rule family: every one gets its intended verdict. That
measures that each rule fires, not how much real abuse it catches: no realistic harmful corpus was written, and no
CSAM fixture exists (that category is covered by plumbing tests only). Real recall and real false-hold rates are
unknown until flags from production are read, which is why auto-hold ships off.

### Mail, admin and the backfill

- Admin mail goes to `DUSK_ARTIFACTS_REPORT_EMAILS` through the service's mailer, with the same dedupe rule as the
  account service's admin alerts: one mail per artifact and content, recorded in `artifact_mod_mail` before it is sent,
  never repeated and never a reminder. Each admin is tracked apart, so a send that fails for one never re-mails the
  others. Flags within a minute share one mail (15 s when one holds or recommends a hold); the first line of a hold
  recommendation is the command. A send cut off by a restart is not sent again (it counts as a mail failure). Low flags
  go in one digest mail a day after 08:00 UTC, only on a day that has some. No recipients or no mail provider: nothing
  is mailed and the flags are still listed.
- Admin routes, with the same admin check as takedown: `GET /v1/admin/moderation/flags`
  (`?status=open|cleared|actioned&limit=`; open flags with severity, verdict, whether held and why not, who wrote the
  content, categories, rule ids and excerpts), `POST /v1/admin/moderation/flags/:id/hold` and
  `POST /v1/admin/moderation/flags/:id/clear {note?}`. Clear marks a false positive: the content hash is remembered so the
  same content is never flagged again, and a hold the flag made is undone unless three reports also hold it. Takedown
  stays `POST /v1/admin/artifacts/:id/takedown` and closes the flag as `actioned`; restore
  (`/v1/admin/artifacts/:id/restore`, or `takedown.ts --restore`) closes it as cleared and remembers the content.
- On the VPS, from the app's checkout with its env: `node apps/artifacts/scripts/moderation.ts flags`, `hold <flag id>`,
  `clear <flag id> [--note why]`, `rescan <artifact id> [--force] [--hold]`, `health` (exits 1 when unhealthy) and
  `backfill`. From elsewhere add `--url https://artifacts.dusk.bot` with only `DUSK_ARTIFACTS_INTERNAL_SECRET` loaded.
- Backfill, once after the first deploy that carries the check: `node apps/artifacts/scripts/moderation.ts backfill`. It
  queues every link and public artifact in pages of 500 (idempotent: rerunning queues them again, and unchanged content is
  skipped); the scanner works through them two at a time.

### Health

`GET /v1/internal/moderation/health` (`Authorization: Bearer $DUSK_ARTIFACTS_INTERNAL_SECRET`, never public) answers the
user-content host (its robots.txt), the scanner's pending and overdue jobs and the oldest overdue age, the last scan,
failed scans, open flags by severity and the oldest open high one, artifacts `under_review`, and mail failures. It is
unhealthy when the database or the user-content host does not answer, the oldest due scan has waited over 15 minutes
while scanning is on, over 5,000 scans wait, any scan was given up, a high flag has been open over 2 hours, or a mail
was given up. The account service reads it through its artifacts link and shows it as the "artifacts" row on the admin
health page (a service that does not answer shows there too); the twice-daily health sweep runs the `health` command.

## Deploy

```
deploy/artifacts/deploy.sh preview                 # both preview apps, usercontent first
deploy/artifacts/deploy.sh production artifacts    # only the shell and API
DRY_RUN=1 deploy/artifacts/deploy.sh production    # build and check the env files, print the deploy commands
```

- Hosts: production `artifacts.dusk.bot` and `usercontent.dusk.bot` ([Hosts and DNS](#hosts-and-dns) has the order
  for their first deploy); preview `artifacts-preview.dusk.bot` and `usercontent-preview.dusk.bot`.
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

Production runs on `artifacts.dusk.bot` and `usercontent.dusk.bot`, preview on `artifacts-preview.dusk.bot` and
`usercontent-preview.dusk.bot`. All four have their own A record to 169.58.211.160, DNS only (proxied hosts got the
edge Worker's 404), made before each first deploy so deployd could issue the certificate.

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
   `curl -s https://artifacts-preview.dusk.bot/v1/health` answers 200 (503 while MongoDB does not answer a ping within 2 s).
2. Headers: `curl -sI https://artifacts-preview.dusk.bot/` has the shell CSP with `frame-ancestors 'none'`,
   `Cross-Origin-Opener-Policy: same-origin` and `X-Frame-Options: DENY`; `curl -sI
   https://usercontent-preview.dusk.bot/shim/v1` has `default-src 'none'`, `webrtc 'block'`, `frame-ancestors` equal
   to the parent list, `x-robots-tag: noindex, nofollow, noarchive` and `Cache-Control: no-store`. Compare with the
   goldens in the service's tests.
3. `curl -s https://artifacts-preview.dusk.bot/robots.txt` blocks AdsBot and `/a/`, `/p/`;
   `curl -s https://usercontent-preview.dusk.bot/robots.txt` is `Disallow: /`.
4. A `/v1/live` websocket stays open 10 minutes idle, and a redeploy reloads a document with no lost edits.
5. The two-profile live editing check and the browser end-to-end suite (`apps/artifacts/scripts/e2e.ts`) against the
   preview hosts. Shared editing by link: `pnpm build:artifacts && node --experimental-strip-types
   apps/artifacts/scripts/e2e-guest-edit.ts` drives the owner and a guest with no account in two isolated browsers,
   then the guest's escalation attempts.
6. A backup run (`systemctl start dusk-backup@dusk.service`) logs no "holds no database" line.
