# Dusk's MongoDB

New server-side Dusk data goes to Dusk's own MongoDB, reached through
`MONGODB_URI` (database `MONGODB_DB`, normally `dusk`). Do not add new JSON
state files for operator data; add a collection instead.

- Where: the Contabo VPS (169.58.211.160), a dedicated `mongod-dusk` systemd
  service on `127.0.0.1:29018` (loopback only, auth on). It is separate from
  make.design's mongod on 29017; never point Dusk at that one.
- App user: `dusk`, `readWrite` on `dusk` only, `authSource=admin`. Apps on
  the VPS use the URI as is. From a Mac, open a tunnel first:
  `ssh -N -L 29018:127.0.0.1:29018 root@169.58.211.160` (add `-J oracle`
  when the direct route is blocked) and use the same URI.
- Backups: daily `mongodump` at 03:17 server time, 7 days kept, in
  `/root/backups/mongo-dusk/` on the VPS. Off the box: `dusk-backup@dusk.timer`
  (`deploy/account/backup.sh`, set up per `backup.env.example`, installed with
  `backup-install.sh`) dumps it fresh with both account data folders and the link
  service's state, encrypts the archive with age and uploads it daily to the Oracle box
  (`/srv/dusk-backups/data`, SFTP-only user `duskbackup`) and to Cloudflare R2 (bucket
  `dusk-backups`); 7 dailies and 4 weeklies kept. `dusk-backup@make.timer` does the same
  for make.design's database (read-only `mongodump`). The age private key lives only on
  the operator's Mac (`~/.config/duskbot/backup-age.key`).
- Values: the operator's `.env` (repo root, git-ignored) and
  `~/.config/duskbot/dusk.env`. Never commit them.

The ops runbook (users, restore, rotation) is `dusk-ref/DUSK-MONGO.md` on the
operator's Mac.

## The account service

The account service (`apps/dashboard/server`, with the managed cloud) keeps all of its state here: it refuses to
start outside local development without `MONGODB_URI`. Each module still holds its state in memory and says when it
changed; `persistence/` writes the rows that changed as one document each, in one transaction per flush, and a
response leaves only once what its request changed is written (a failed write drops the connection rather than
claim a success). Tests and local fixtures keep JSON files in the data folder.

- Needs a replica set for transactions: `mongod-dusk` runs as the one-node set `rs-dusk` (key file
  `/etc/mongod-dusk-rs/keyfile`). Add `&replicaSet=rs-dusk` to the URI.
- One writer: the process holds the `locks` document `account-service` (30 s lease, renewed every 10 s, checked inside
  every transaction). A second process waits up to 75 s for it, then refuses to start; a process that loses it exits.
- `/v1/health` answers 503 while writes fail.
- Two services, two databases: production (`dusk.bot`, deployd app `dusk-account-prod`) writes `dusk_prod` as the user
  `dusk_prod` (`readWrite` on `dusk_prod`, `read` on `dusk` for the waitlist through `DUSK_WAITLIST_DB=dusk`); the
  staging copy (`preview.dusk.bot`, `dusk-account`) keeps `dusk`. Each holds its own database's lease, so they never
  block each other, and preview's test accounts and clouds never reach production. The daily dump covers both.
- Preview's admin reads dusk.bot's analytics (events, daily counts, accounts) from `dusk_prod` as the user `dusk_admin_ro`
  (`read` on `dusk_prod` only), through `DUSK_ADMIN_ANALYTICS_URI` and `DUSK_ADMIN_ANALYTICS_DB`. It never writes there;
  a switch in the admin sidebar shows preview's own instead.

| Collection | What | Key | Indexes |
| --- | --- | --- | --- |
| `accounts` | accounts | `id` | `email` unique |
| `identities` | Google and Apple sign-ins | `provider:subject` | `accountId` |
| `sessions` | web and app sessions (token hashes only) | `id` | `tokenHash` unique, `accountId`, `expiresAt` |
| `workspaces`, `workspace_accounts` | linked workspaces and their latest report | `id` | `ownerAccountId`, `publicKey` |
| `billing_*` | customers, checkouts, subscriptions, licenses, invoices, credits, webhook events, feedback, closures, refunds, provider cancels, ledger (immutable money and subscription moments) | `id` (customers: `accountId`) | `accountId`; `providerPaymentId` unique; `(reason, ref)` unique; `providerSubscriptionId` unique when set; ledger `key` unique, `(accountId, at)`, `at` |
| `billing_trial_checks` | the trial rules' record of an account: keyed hashes of its mailbox, sign-ins, network, mail domain and payer name (never the values), each with its own end (14 to 365 days), its risk and what was decided, and `uncounted` (facts only recorded), `unseen`, `quiet` (its browser asked not to be tracked), `refusedAt`, and `use`: the newest look at its running trial's machine (points, facts by name, one percentage; never what anyone writes to a bot) | `id` | `accountId`, `expiresAt` TTL |
| `clouds` | dusk cloud records with the managed lifecycle | `id` | `accountId`, `status` |
| `pages`, `slack_edge_regs`, `slack_edge_events` | published pages, Slack wake edge | `id` / `cloudId` | |
| `stores` | each module's small fields (queues, counters, provider start ledger, sweep) | module name | |
| `managed_audit` | append-only lifecycle audit, ids and codes only | | `(cloudId, at)`, `at` |
| `analytics_events` | raw product events (allowlisted props, no content); written directly by `server/analytics/sink.ts`, outside the writer lease | `id` | `at` TTL 400 days, `(accountId, at)`, `(name, at)`, `(ctx.session, at)`, `(ctx.visitor, at)`, `(ctx.install, at)` |
| `analytics_daily`, `analytics_marks` | daily counts (kept); once-only marks | `day\|name` / key | `(day, name)`; marks: `expiresAt` TTL |
| `admin_audit` | the admin panel's actions and record views, kept | `id` | `at` |
| `admin_web_warm` | the overview's readers (time zone and panel switches, kept 7 days after last seen) and their `/web` answers for today, 7, 30 and 90 days on every surface, computed ahead every 10 minutes and gzipped; written outside the writer lease | `viewer\|…` / `answer\|…` | `expiresAt` TTL, `(kind, at)` |
| `analytics_notes` | chart notes the admin adds (a day and a line of text), kept | `id` | `at` |
| `health_watch` | the customer health watch: one row per paying or trial cloud and signal, its incident state and heals (`docs/customer-health.md`); written outside the writer lease | `cloudId\|signal` | `state`, `cloudId` |
| `infra_usage_daily` | each managed cloud's InstaBox usage and cost per UTC day, collected hourly (yesterday and today rewritten in place); written outside the writer lease | `day\|cloudId` | `day`, `(cloudId, day)` |
| `locks` | the writer lease | | |

A free trial paused by the trial rules is on its `billing_subscriptions` row: `status: "payment_problem"` with a
trial's `paymentProblem` and `trialHold` (`since`, points, facts). `trialResumed` says an operator's allow lifted it,
when, and how much time was given back; `pending` stays until the payment provider renews it again. A card's kind is
`card.country`, `card.network` and `card.type` on `billing_checkouts` (`network` is absent on older rows). A paid
trial (`DUSK_TRIAL_PAID`) has `trialFee` (cents, product) on its checkout, `trialFeeCents` on its subscription and
`trialFee: true` on the invoice of its charge, which counts as no payment for a plan anywhere (`paidFor` in
`billing/store.ts`, `withoutTrialCharges` in `admin/money-mode.ts`). `feeWait` holds a start the provider announced
before that charge was seen. None of these needs a migration or an index, and a build that does not know them still
loads the rows: it treats a paused trial as an unpaid one.

Every row carries `_n`, its insertion number, so arrays load back in order. Sessions expire in the service itself
(`expiresAt` is a number, not a TTL date).

Import a data folder of JSON files once: `node apps/dashboard/scripts/import-json-state.ts <data folder>` with
`MONGODB_URI` and `MONGODB_DB` set (refuses a database that already holds account state).

## What else uses it

| Data | Store | Status |
| --- | --- | --- |
| dusk.bot waitlist | `dusk.waitlist` + `dusk.counters` (`apps/site`) | live |
| dusk Artifacts | `dusk_artifacts` (artifacts.dusk.bot, user `dusk_artifacts`) and `dusk_artifacts_preview` (user `dusk_artifacts_preview`), `apps/artifacts`, tables below | phase 1 |
| composio broker installs, triggers, events | Cloudflare D1 `duskbot-composio` | stays (runs on Workers, cannot reach a loopback DB) |
| link-service sessions and tunnels | `link-service/src/store.mjs` JSON | stays for now (ephemeral) |
| companion, self-hosted bot | local files on the user's machine | stays (user-side data) |
| sealed cloud backups, secrets files, error spool | files under `DUSK_DASHBOARD_DATA` | blobs and keys stay on disk |

## dusk Artifacts

The artifacts service (`apps/artifacts`, [`docs/artifacts.md`](artifacts.md)) keeps its own databases on `mongod-dusk`,
never the account ones: production `dusk_artifacts` as the user `dusk_artifacts`, preview `dusk_artifacts_preview` as
the user `dusk_artifacts_preview`, each `readWrite` on its own database only, `authSource=admin&replicaSet=rs-dusk`.
It holds no writer lease, so an artifacts deploy never waits on or blocks the account service. Blobs (app sources,
doc snapshots, exports) live in the R2 bucket `dusk-artifacts` (preview: files under `DUSK_ARTIFACTS_DATA/objects`).
The `dusk` backup set dumps both databases; `DUSK_BACKUP_MONGO_DBS` fails a run whose dump misses one.

| Collection | What | Key | Indexes |
| --- | --- | --- | --- |
| `artifacts` | one row per artifact: owner, kind, format, state, share, head version, bytes, who made it | `a` + 21 base36 | `(ownerId, updatedAt -1)`, `(state, share.level, updatedAt -1)`, `trashedAt` partial |
| `artifact_members` | invited people and their role, matched by email at sign-in | `artifactId:email` | `(accountId, invitedAt -1)`, `email`, `artifactId` |
| `artifact_versions` | every version's metadata; the content is an object key | `id:vN` | `(artifactId, n -1)` unique |
| `artifact_docs` | live documents and rooms, the compacted Yjs state | `doc:<id>` / `room:<id>` | `updatedAt -1` (the automatic check's sweep) |
| `artifact_reports` | reports from viewers (ids, reason, an IP hash) | `id` | `(status, createdAt)`, `(artifactId, createdAt)` |
| `artifact_sessions` | artifacts web sessions (token hashes only) | `id` | `tokenHash` unique, `accountId`, `expiresAt` TTL |
| `artifact_usage` | per-account daily counters | `accountId\|day` | |
| `artifact_audit` | append-only actions, ids and codes only, kept | | `(artifactId, at)`, `at` |
| `artifact_views` | once-per-visitor-per-day view marks | `id\|day\|visitorHash` | `expiresAt` TTL (2 days) |
| `artifact_mod_jobs` | the automatic check's queue: one row per artifact ever queued, pending or not, with its last scan for the debounce | artifact id | `(pending, dueAt)`, `dead` partial |
| `artifact_mod_scans` | each shared artifact's last scanned content hash, a normalised hash for repeated content, owner and sharer network hash | artifact id | `(fuzzy, scannedAt -1)`, `(ownerId, firstSharedAt -1)`, `(sharerIp, firstSharedAt -1)` partial |
| `artifact_mod_flags` | flags: severity, action, categories, rule ids and short excerpts (none for CSAM or doxxing), who wrote the content, status open, cleared or actioned, kept | `flag_…` | `artifactId` unique where open, `(status, createdAt -1)`, `(status, severity, createdAt)` |
| `artifact_mod_clears` | content an admin cleared as a false positive, never flagged again | `artifactId:hash` | |
| `artifact_mod_mail` | each admin mail's dedupe key, written before the send | key | `(status, createdAt)` |
| `artifact_mod_state` | last scan, last sweep, scan and mail failure counts | `scanner` | |

Phase 2 adds `artifact_db` (per-artifact app data) and `artifact_comments`. Deleting an account removes its artifacts,
sessions and memberships through the account service's `onAccountDeleted` hook.
