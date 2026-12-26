# Customer health watch

So we hear about a broken cloud before its customer tells us. Every 5 minutes the account service
(`apps/dashboard/server/admin/customer-health.ts`) reads each paying or trial customer's cloud against the signals
below, heals what is safe to heal, and emails the owner once when a line is crossed and once when it clears.

Which clouds: a live plan (active, in trial, or with a payment problem) on a cloud that is not ended, suspended or
deleted. Test accounts (`isAdminTestAccount`: `@qa.dusk.test`, `qa*@dusk.bot`, the e2e inboxes, reserved domains)
and App Review's demo cloud are left out.

## Signals and thresholds

All from data the service already has: the cloud's usage records (`usage_events`, turns and routine runs), its latest
workspace report, and the managed backend's record of the cloud. The numbers live in `HEALTH_RULES`.

| Signal | Crossed when | Clears | Heal |
|---|---|---|---|
| replies failing | 8 or more replies in 6 h and half of them failed; the mail names the main reason (rate limit, out of credit, timeout, engine crash, cloud asleep), its code and the engine | under 20% | none. A rate limit, no credit or a refused key is the customer's own AI account: counted and mailed, never healed |
| routines failing | 4 or more runs in 24 h (plan holds, the bot's own "failed" and unanswered questions not counted) and half failed | under 20% | none |
| bot stuck busy | the cloud is awake, its report is under 15 min old and a bot is marked busy with nothing moving for 2 h 15 min, or the home reports a turn or run hold stuck. A busy bot with no activity time is not judged | at once | restart 30 min after it opened (the home's own heal goes first), and only when nothing else holds the home: every busy bot is the stuck one, and no person, call, computer, upkeep or Team Cloud hold. The operator's pause, then a start once it is down; a restart that fails or does not finish in 20 min starts the home again. Once per incident |
| backups failing | the backend records a backup problem and the newest good backup is over 26 h old, for 6 h | at once | a backup now, while it is awake |
| wakes failing | 2 failed starts in a day, a wake pending over 10 min (never on a cloud stopped at its plan's end, which keeps the start time of its final backup's wake), or the start breaker open | at once | the pending wake asked again (never a wake nobody asked for, never while the breaker is open) |
| version behind | awake and 2 releases behind, or 1 release behind for 2 days | at once | none: the home's own updater installs at idle. Never its own email: the admin list, the daily list, or a fleet email |
| cloud not reporting | awake 15 min and no report for 30 min | at once | none |
| disk nearly full | 90% used | under 85% | none |

The replies, routines, busy bot, silence and disk signals, and the version a report names, count only while the cloud's
workspace is reported by a server (kind `vps`). A computer holding the cloud's link reports as the same workspace; its
disk, bots and replies are not the cloud's, so those signals have nothing to judge by.

A signal with nothing to judge by (no replies, asleep, no report) keeps its state; an incident with nothing to judge it
by for 3 days closes without an email. A firing incident recovers only after its signal has been clear for an hour, so
a line that flaps is one incident.

Fleet problems: 3 or more clouds at risk for the same signal at once (a release, a relay outage) is one problem. They
share one "fleet problem" email and one "fleet recovered" email, get no email of their own and no heals for that signal
until it is over.

Heals: at most 2 tries per incident, 30 min apart, at most 5 heals (2 restarts) a pass across the fleet. Nothing deletes
data and nothing forces an update. Heals run in production only; `DUSK_HEALTH_HEAL=on` turns them on elsewhere (preview),
`off` turns them off.

Left out besides test accounts: the admins' own accounts (`DUSK_ADMIN_EMAILS`, `DUSK_GROWTH_ADMIN_EMAILS`) and plans the
operator gave (comps, grants, App Review).

## Emails

Through the admin alerts (`alerts.ts`), production only, with `DUSK_ADMIN_ALERTS` set to `all` or including `health`:

- "cloud at risk: <email> (<signal>)": once per incident. Customer, paid or trial and plan, the problem in one sentence
  with its numbers, what was healed, a link to admin health.
- "cloud recovered: <email> (<signal>)": once, when it clears.
- "fleet problem: <signal> on <n> clouds" and "fleet recovered: <signal>": once each per fleet problem.
- "clouds at risk: <n> new": once a day after 08:00 UTC, the clouds that went at risk in the day before and still are;
  nothing on a day without. An incident already listed is never listed again.

An incident is saved before its email, and each email is behind an analytics mark, so a failed write or a restart
never sends it twice. Health emails have their own cap (10 an hour) apart from the money emails' (30), and a slot is
taken before the mark, so an email over a cap is not marked as sent. No reminders. A cloud that stops being a paying or
trial cloud closes its incidents without an email.

## Logs and admin

Every step prints one line, `health: <event> <signal> /clouds/<id>: <sentence>`, with events `problem`, `heal`,
`heal_failed`, `recovered`, `closed`, `mail_failed` and `pass_failed`. log-doctor groups them by signal and event
(`node scripts/log-doctor.mjs --remote --grep "^health:"`). The admin health page lists the open incidents under
"at risk" with their numbers and last heal.

## Blind spots

- Reply and routine rates are counted in the database (`usage_events`, grouped by how each ended) from usage records, which a customer who turned off "help improve dusk bot" never
  sends. Their clouds are judged on the other signals only.
- The in-app card for a customer's own AI limit is the failed reply's card in the app; this watch adds none.
