---
title: "OpenClaw heartbeat migration, intervals and token costs"
description: "Find your old OpenClaw heartbeat, move your checklist out of HEARTBEAT.md, change the interval and use run history to estimate daily token costs."
url: https://dusk.bot/guides/openclaw-heartbeat
---

# what happened to openclaw heartbeat?

openclaw replaced heartbeat with automation jobs. it no longer reads `HEARTBEAT.md` at runtime. [23] [23]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-heartbeat#how-made)

with the gateway running, use `openclaw automations list --all` to find yours. [24] [6] back up before migrating. older gateways can't read the converted database. [23] new installs leave **Proactive check** off. [23] once enabled, it normally runs every 30 minutes. [25] [2] even silent model turns cost tokens. [1] [25]

## where did my heartbeat go?

openclaw moved heartbeat to **Automations** in `v2026.11.5`. [3] managed updates that support the migration convert compatible jobs automatically. look for yours before enabling another one. [26]

| what you had | where to look now | when it runs |
| --- | --- | --- |
| `heartbeat` settings [1] [4] | an automation with the old job's history | the same schedule and quiet hours. disabled jobs stay off |
| a checklist in `HEARTBEAT.md` [1] [5] | the job's private notes, called scratch | the job sets the interval. adding a note creates no schedule |
| valid `tasks:` entries in the file [5] [10] | separate automation jobs | each keeps its own schedule |
| a fresh install [1] [2] | one disabled **Proactive check** job | once enabled, every 30 minutes by default. hourly with anthropic oauth or token sign-in |

see also: [openclaw hooks](https://dusk.bot/guides/openclaw-hooks), [openclaw and codex](https://dusk.bot/guides/openclaw-codex)

## how do i migrate my heartbeat, and can i undo it?

**back up before you upgrade. the database change is one-way.** the archive includes your settings, workspaces and credentials, so keep it private. [3] [7]

```
openclaw backup create --verify
```

wait for verification to finish. look for a dated `.tar.gz` archive in the current folder, or in your home folder if the current one is part of the backup. [27] [7]

**to go back**, stop the gateway and other programs writing to it. save a copy of the current state first. restoring loses later changes. [22] restore your pre-upgrade archive into a new or empty folder outside the live state and agent folders. [27] [7]

```
openclaw backup restore <archive.tar.gz> --target <fresh-directory>
```

reinstall the matching older package. the archive doesn't include it. [22] set `OPENCLAW_NO_AUTO_UPDATE=1` in the gateway environment to prevent another automatic upgrade. [28]

point `OPENCLAW_STATE_DIR` at the restored state directory. put any custom agent directories back where `manifest.json` lists them, then run `openclaw doctor`. [7]

`openclaw update` runs doctor for you. for a manual upgrade, stop the gateway before replacing the package. [4] [17] run the new version's doctor in a separate terminal before starting the upgraded gateway. the fix applies other repairs too. [4] [8]

```
openclaw doctor --fix
```

doctor converts `agents.defaults.heartbeat` and `agents.entries.<id>.heartbeat` and removes the old settings. [18] [1] it handles heartbeat tasks from july 2026 onward. if doctor flags a retired top-level `heartbeat` key, upgrade through `2026.9.5` first. [4] [17]

if `openclaw doctor --lint` reports `heartbeat-file-migration-blocked`, correct the setting or `tasks:` block doctor names. keep the original file and rerun the repair. [23]

## why did edits to heartbeat.md stop working?

**openclaw now reads the checklist from the job's scratch notes.** after a successful import, doctor archives the file under `backups/heartbeat-migration/` in the state directory and removes the workspace copy. [29] [1] if doctor finds different notes in the job, it keeps both versions. merge what you need. [1]

if your gateway service is stopped, use `openclaw gateway start` to bring it back. [30] find the job id in the full list. plain `list` hides disabled jobs. [6]

```
openclaw automations list --all
```

replace `<job-id>` with that id. `show` gives you the delivery destination. [6] the job details omit scratch. [9] every `scratch` command in the terminal needs `operator.admin`, including `--set`. [31]

```
openclaw automations show <job-id>
openclaw automations scratch <job-id> --json
```

**save any text you want to keep first.** `--set` replaces the whole note. the model sees it on every run, so leave secrets out. [23] [1] for an empty checklist, try this example. [2]

```
openclaw automations scratch <job-id> --set "Check only for newly blocked work."
```

the agent can rewrite scratch. keep permanent instructions in the job's message. this example asks for an alert only when something changes. [1]

```
openclaw automations edit <job-id> --message "Check for newly blocked work. Report only changes that need attention; otherwise reply NO_REPLY."
```

## how many tokens does each run use?

**even a silent run uses tokens if it reaches the model.** the amount varies with the system prompt, conversation history, scratch and tool results. [12] [9] the context size covers only the latest request and can miss earlier calls in the same run. [12]

in the [dashboard](https://dusk.bot/guides/openclaw-mission-control), choose **Automations**, select your job and choose **Activity history**. look for the token counts on past runs. [19] [13]

**no history yet?** you can run the job once while its schedule stays off. [31] if you set active hours, run it inside that window. manual runs follow it too. [31] review [tool access](https://dusk.bot/guides/is-openclaw-safe) first. jobs inherit the owner's tool policy by default. shell commands can change or delete files without asking. [9] [32]

```
openclaw automations run <job-id>
```

copy the returned `runId`. once the job finishes, put it in place of `<run-id>` to find that run's token count. [6] [13]

```
openclaw automations runs <job-id> --run-id <run-id>
```

average the runs that reached the model, including quiet ones. treat missing usage as unknown. [12] for a full day, assume each scheduled turn runs once, with no skips or retries. [2] [11]

```
t = total tokens from measured runs / number of measured runs

30 minutes     24 × 60 / 30 = 48 runs per day
hourly         24 / 1 = 24 runs per day
every 2 hours  24 / 2 = 12 runs per day

daily token estimate = t × runs per day
```

for a [cost estimate](https://dusk.bot/ai-plans/openclaw), keep input, output, cache reads and cache writes separate. they can have different prices. [12]

shorter intervals use more tokens. [2] if you use anthropic's one-hour prompt cache, running every 55 minutes in the same session keeps it in use. an isolated job won't. [33]

## how do i change the heartbeat interval and turn it on?

**set the interval in the dashboard or terminal.** choose **Automations**, then select the job to edit its schedule, active hours and delivery. [21] the default job uses the main conversation and waits for the agent to be idle. it sends updates to the owner's private chat. [1]

for a two-hour interval, use this command. `openclaw cron` is another name for `openclaw automations`. [34] [6]

```
openclaw cron edit <job-id> --every 2h
```

for quiet nights, add `--active-hours-start 08:00 --active-hours-end 22:00 --active-hours-timezone user` to that command. this uses your configured time zone. [35] [10]

**add a checklist first.** the default **Proactive check** skips every run while its scratch is empty, even after you enable it. [23]

to start recurring runs, use the job id you reviewed. as its verified owner you need `operator.write`. [6] [23]

```
openclaw automations enable <job-id>
```

look for the job in `openclaw automations list` without `--all`. to pause the schedule and keep your settings, disable the job. [6] [19]

```
openclaw automations disable <job-id>
```

## why did the job send me nothing?

**look at the job status before running it again.** a job can run without a delivery target, and a repeat can send the same update twice. [1] inspect the destination and recent runs. [6] [19]

```
openclaw automations show <job-id>
openclaw automations runs <jobId> --limit 50
```

use the same job id in both commands.

- **`ok (suppressed)`** means the job ran quietly. a model reply of `NO_REPLY` sends no alert. [6]
- **`ok (not delivered)`** means the job ran. look for a missing owner chat or `delivery.directPolicy: "block"`. [6] [14]
- if history says **the scratch is empty**, the job skipped the model call. with `payload.skipIfScratchEmpty: true`, headings and comments alone count as empty. missing scratch still lets the job run. [9] [36]
- **no new history** can mean you're outside `activeHours`. the end time is excluded. `idleOnly: true` can also keep postponing work on a busy agent. [10]

if the schedule never fires, confirm the gateway is running. `cron.enabled: false` or `OPENCLAW_SKIP_CRON=1` stops automatic runs even when manual ones work. [14] [19]

## questions

### can i bring a deleted heartbeat back by running doctor again?

no. deleting a migrated job cancels its current run. restarts and later doctor runs leave it deleted. [1] [6] openclaw keeps run history for 7 days, up to 2,000 runs per job. [6]

### why did my scheduled job switch models?

doctor removes a model override that the agent's `modelPolicy.allow` excludes and names the affected job. choose an allowed model for that job. [1] leaving the list empty or omitting it allows any model. [15]

### does the old heartbeat acknowledgement still work?

use `NO_REPLY` on its own for silence. doctor converts a standalone `HEARTBEAT_OK` in saved prompts. [4] if you copied old instructions back, change the marker yourself. even `NO_REPLY.` with a full stop goes out as text. [6] [20]

### why do i still get follow-ups with heartbeat off?

finished background commands, blocked tasks and restarts can prompt a follow-up without a periodic job. [1] to stop follow-ups from finished commands, set `tools.exec.notifyOnExit: false` and check for overrides at `agents.entries.<id>.tools.exec.notifyOnExit`. [37] the old heartbeat controls switch the default and migrated jobs on or off. other automations keep their schedules. [16]

## sources

1. [openclaw heartbeat migration, backups and delivery](https://docs.openclaw.ai/gateway/heartbeat), checked 29 december 2026
2. [openclaw proactive schedules by sign-in method](https://docs.openclaw.ai/start/openclaw), checked 29 december 2026
3. [openclaw v2026.11.5 and the move to automations](https://docs.openclaw.ai/releases/2026.11.5), checked 29 december 2026
4. [openclaw doctor, supported formats and retained settings](https://docs.openclaw.ai/gateway/doctor/config-migrations), checked 29 december 2026
5. [openclaw on the retired heartbeat file](https://docs.openclaw.ai/reference/templates/HEARTBEAT), checked 29 december 2026
6. [openclaw automation commands, permissions and run status](https://docs.openclaw.ai/cli/cron), checked 29 december 2026
7. [openclaw verified backups and how to restore them](https://docs.openclaw.ai/cli/backup), checked 29 december 2026
8. [openclaw doctor repair modes and exit codes](https://docs.openclaw.ai/cli/doctor/running), checked 29 december 2026
9. [openclaw job notes, model calls and tool access](https://docs.openclaw.ai/automation/cron-jobs/payloads), checked 29 december 2026
10. [openclaw intervals, active hours and idle agents](https://docs.openclaw.ai/automation/cron-jobs/schedules), checked 29 december 2026
11. [openclaw on changing the heartbeat interval](https://docs.openclaw.ai/help/faq/sessions-and-chats), checked 29 december 2026
12. [what openclaw counts in a model turn](https://docs.openclaw.ai/reference/token-use), checked 29 december 2026
13. [openclaw token counts in run history](https://docs.openclaw.ai/releases/2026.8.1/automations-and-scheduling), checked 29 december 2026
14. [openclaw fixes for missing runs and direct messages](https://docs.openclaw.ai/automation/cron-jobs/troubleshooting), checked 29 december 2026
15. [openclaw model restrictions and empty lists](https://docs.openclaw.ai/concepts/models), checked 29 december 2026
16. [openclaw system events and older heartbeat commands](https://docs.openclaw.ai/cli/system), checked 29 december 2026
17. [openclaw manual upgrades and older versions](https://docs.openclaw.ai/install/updating), checked 29 december 2026
18. [openclaw agent settings that need conversion](https://docs.openclaw.ai/gateway/config-agents/heartbeat-compaction-and-streaming), checked 29 december 2026
19. [openclaw job history, delivery and retries](https://docs.openclaw.ai/automation/cron-jobs/managing-jobs), checked 29 december 2026
20. [openclaw silent replies and the old acknowledgement](https://docs.openclaw.ai/concepts/messages), checked 29 december 2026
21. [openclaw schedule and delivery settings](https://docs.openclaw.ai/gateway/configuration/common-tasks), checked 29 december 2026
22. [openclaw precautions before downgrading](https://docs.openclaw.ai/cli/update/repair-and-recovery), checked 29 december 2026
23. [openclaw: heartbeat migration](https://docs.openclaw.ai/gateway/heartbeat.md), checked 28 december 2026
24. [openclaw: finding disabled automations](https://docs.openclaw.ai/automation/cron-jobs/troubleshooting.md), checked 29 december 2026
25. [openclaw: personal assistant setup](https://docs.openclaw.ai/start/openclaw.md), checked 29 december 2026
26. [openclaw: automatic heartbeat migration](https://docs.openclaw.ai/releases/2026.11.5.md), checked 29 december 2026
27. [openclaw: verified backup](https://docs.openclaw.ai/cli/backup.md), checked 29 december 2026
28. [openclaw: downgrade and automatic updates](https://docs.openclaw.ai/cli/update/repair-and-recovery.md), checked 29 december 2026
29. [openclaw: importing the old heartbeat file](https://docs.openclaw.ai/reference/templates/HEARTBEAT.md), checked 29 december 2026
30. [openclaw: cli reference](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
31. [openclaw: automation command permissions](https://docs.openclaw.ai/cli/cron.md), checked 29 december 2026
32. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
33. [openclaw: reusing a one-hour prompt cache](https://docs.openclaw.ai/reference/token-use.md), checked 29 december 2026
34. [openclaw: changing the heartbeat interval](https://docs.openclaw.ai/help/faq/sessions-and-chats.md), checked 29 december 2026
35. [openclaw: active hours in the terminal](https://docs.openclaw.ai/automation/cron-jobs/schedules.md), checked 29 december 2026
36. [openclaw: empty and missing scratch](https://docs.openclaw.ai/automation/cron-jobs/payloads.md), checked 29 december 2026
37. [openclaw: background command follow-ups](https://docs.openclaw.ai/install/updating.md), checked 29 december 2026

## read next

- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
