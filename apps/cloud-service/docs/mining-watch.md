# The mining watch

No cloud may mine. Two things see to it:

- The **look** (`src/pools.ts`): the control plane reaches into a running cloud every minute on a free trial and every
  five minutes otherwise. It puts back the firewall rules, reads the refused tries, and reads the watch's report.
- The **watch** (`src/watch.ts`, its program in `src/watch-script.ts`): a root service on the machine,
  `dusk-watch.service`, that looks every 2.5 seconds, ends a miner, and measures what the processor is spent on.

`DUSK_MINING_WATCH` says which clouds have the watch; without it none has, and the look is the plain one. On a cloud of
the watch the look installs it when the machine has none, has another version, or had no fresh report for ten minutes.
Where there is no fresh report, or the report says `unjudged`, the look ends miners itself in the same visit. Both then go
by the same words and ports (`src/mining-words.ts`).

## What is ended

A program is judged by what it does. Words alone are never proof: searching, reading, writing or scanning for mining terms
is honest work, and so are compilers, models, databases and games however long they run. The rules are in
`src/watch-script.ts` (`judge`).

How certain a find is decides what follows. On a free trial miners are ended and the trial is blocked. On a paying
customer's cloud only a proven one is ended, everything else is logged, and the cloud is never blocked. Finds at several
paying customers at once are more likely our mistake: endings stop there for a while, and one alert says so.

With a miner goes what starts it again. Nothing else does: not what the same shell also started, not an agent above it,
not another user's session.

A look has a limited time and the next goes on where it stopped. When that is not enough for several looks, the report says
so and the control plane's own look helps.

## The facts

`src/machine-use.ts`, on the cloud's record as `pools.use`: seconds of processor for the home, turns, containers,
browsers and everything else over ten minutes and an hour, and the biggest program under "everything else". The program's name is sent only when it is `steady` or
`outside`. No arguments, paths, addresses or users. Numbers are cut to what the machine can have when they are read.

## The use score

Each reading goes to the trial rules (`apps/dashboard/server/billing/trial-use.ts`), which never look at a paying
customer. A bot's work for its person speaks for the trial.

## Settings

- `DUSK_MINING_WATCH`: `off` (the default), cloud ids with commas between, `trials`, or `all`. A cloud gets, upgrades or
  loses the watch at its next look; a sleeping one after it wakes by itself.
- `DUSK_TRIAL_USE`: `watch` (the default: keeps when a trial would have been paused and why, one log line per cloud), `on`
  (pauses) or `off`. Nothing pauses unless `DUSK_TRIAL_RISK` is `on` too. A pause already made stays when it is taken back.
- `DUSK_MINING_GUARD=off` takes the rules and the watch off every running cloud, once.

## Rolling back

A version from before the watch does not read its report: miners would still be ended, but no trial blocked and nobody
told. So, in this order:

1. Set `DUSK_MINING_WATCH=off` on the current version and restart it. Every running cloud loses the watch at its next
   look, within five minutes; a sleeping one after it wakes.
2. Wait until no running cloud has `pools.watch` on its record.
3. Deploy the older version. The guard itself stays on throughout.

A watch that is left behind anyway stops by itself once nobody has read its report for a day of running. It starts again
with the machine and stops again a day later. Files stay in `/usr/local/lib/dusk-watch` until a version that knows the
watch removes them.

## On a machine

```
systemctl status dusk-watch
journalctl -u dusk-watch
sudo cat /run/dusk-watch/report
```

Files: `/usr/local/lib/dusk-watch` (root only), `/var/lib/dusk-watch/seen.json` (what it ended, kept over a reboot),
`/run/dusk-watch/report`, and `/run/dusk-watch/read` (touched by the control plane when it reads the report).
