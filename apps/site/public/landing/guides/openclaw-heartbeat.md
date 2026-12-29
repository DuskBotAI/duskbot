---
title: "OpenClaw heartbeat: find the job and change its schedule"
description: "Find the job that replaced HEARTBEAT.md in OpenClaw, edit its checklist safely and tell a quiet model run from one that used no tokens."
url: https://dusk.bot/guides/openclaw-heartbeat
---

# what happened to openclaw heartbeat?

openclaw moved heartbeat to scheduled jobs. with the gateway running, use `openclaw cron list --all` to find your old job, including any you turned off. [1] [6]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-heartbeat#how-made)

openclaw no longer reads `HEARTBEAT.md` at runtime. [23] change the checklist in the job’s private notes, called scratch. on a fresh install, look for **Proactive check**. it starts disabled. [1] [5]

## where did my heartbeat go?

**look for an existing job before creating a second one.** openclaw moved heartbeat to **Automations** in `v2026.11.5`. managed updates that support the move convert compatible jobs automatically. [3] [24]

| what you had | where to look now | when it runs |
| --- | --- | --- |
| `heartbeat` settings [1] [4] | an automation with the old job's history | the same schedule and quiet hours. disabled jobs stay off |
| a checklist in `HEARTBEAT.md` [1] [5] | the job's private notes, called scratch | the job sets the interval. adding a note creates no schedule |
| valid `tasks:` entries in the file [5] [10] | separate automation jobs | each keeps its own schedule |
| a fresh install [1] [2] | one disabled **Proactive check** job | once enabled, every 30 minutes by default. hourly with anthropic oauth or token sign-in |

see also: [openclaw hooks](https://dusk.bot/guides/openclaw-hooks), [openclaw and codex](https://dusk.bot/guides/openclaw-codex)

## how do i migrate my heartbeat, and can i undo it?

**back up before upgrading. an older gateway can’t read the converted database.** run this command on the gateway computer in a private folder. a full archive includes credentials. [23] [7]

```
openclaw backup create --verify
```

wait for verification. look for a dated `.tar.gz` file in the current folder. if that folder is part of the backup, look in your home folder. [25] [7]

`openclaw update` runs the new version’s doctor before using the new settings. [4] if it already moved the job, skip to the checklist below.

for a manual upgrade, stop the gateway before replacing the package. run the new version’s doctor from a separate terminal before starting the upgraded gateway. [17] [18]

the first command reports problems without making changes. the second can stop the gateway and apply other repairs too. read the report before running it. [8]

```
openclaw doctor --lint
openclaw doctor --fix
```

doctor converts `agents.defaults.heartbeat` and `agents.entries.<id>.heartbeat` and removes the old settings. [18] [1] it handles heartbeat tasks from july 2026 onward. for a retired top-level `heartbeat` key, upgrade through `2026.9.5` first and run that version’s doctor. [4] [17]

if you see `heartbeat-file-migration-blocked`, keep the original file. fix the setting or `tasks:` block doctor names, then rerun the repair. [23]

**to go back**, stop the gateway and other programs writing to it. save your current state first. restoring a backup loses later changes. [22]

replace `backup.tar.gz` with the verified pre-upgrade archive’s filename. choose a new folder outside the live state and agent folders. [25] [7]

```
openclaw backup restore backup.tar.gz --target ./restored
```

reinstall the matching older package. the archive doesn’t include it. [22] set `OPENCLAW_NO_AUTO_UPDATE=1` in the gateway environment to prevent another automatic upgrade. [26]

use `manifest.json` in the restored backup to find the state folder. point `OPENCLAW_STATE_DIR` there and put any custom agent folders back where the manifest lists them. then run `openclaw doctor`. [7]

## why did edits to heartbeat.md stop working?

**the job now reads its own notes.** after a successful import, doctor saves the old file under `backups/heartbeat-migration/` in the state directory. it removes the workspace copy. if the job already has different notes, doctor keeps both versions for you to compare. [27] [1]

if your gateway service is stopped, run `openclaw gateway start`. [28] `openclaw cron` and `openclaw automations` are the same command. include `--all` to see paused jobs. [6]

```
openclaw cron list --all
```

copy the id for the right agent and replace `JOB_ID` throughout these examples. read the job’s schedule and destination first. `show` leaves the checklist out, so read it separately. even reading scratch from a terminal requires `operator.admin`. [6] [9]

```
openclaw cron show JOB_ID
openclaw cron scratch JOB_ID --json
```

**save the current text before editing.** `--set` replaces the entire note. keep secrets out. the model sees this note on every run. [23]

say you’re waiting for a printer to approve a proof. in an empty checklist, record where things stand. replace `REVISION` with the number you just read. if someone has changed the note, read it again and merge the changes. [1] [6]

```
openclaw cron scratch JOB_ID --set "The print proof is waiting for approval." --expected-revision REVISION
```

the agent can rewrite that note. put the rule for when to speak up in the job’s message. save the existing message before replacing it. this example assumes updates land in the main conversation, where the default job runs. [1]

```
openclaw cron edit JOB_ID --message "Read the latest print proof update in this chat. Alert me only if approval is overdue. If there is no deadline or nothing is due, reply NO_REPLY."
```

add the actual deadline to your chat. without it, silence would be the right answer even if you’re still waiting.

**what belongs where while the printer decides?**

- **scratch** record the last known state of the proof.
- **main conversation** put the agreed deadline and the printer’s latest reply here.
- **job message** ask for an alert only when approval is overdue.

in this example the agent can update the notes without changing the alert rule. [1]

## how many tokens does each run use?

**even a silent run uses tokens if it reaches the model.** the amount varies with the system prompt, conversation history, scratch and tool results. [12] [9] the context size covers only the latest request and can miss earlier calls in the same run. [12]

in the [dashboard](https://dusk.bot/guides/openclaw-mission-control), choose **Automations**, select your job and choose **Activity history**. look for token counts on past runs, including ones without an alert. [19] [13]

**no history yet?** you can run the job once while its schedule stays off. a manual run can send a real alert. [29] if you set active hours, run it inside that window. manual runs follow it too. [29]

review [tool access](https://dusk.bot/guides/is-openclaw-safe) first. jobs inherit the owner's tool policy by default. shell commands can change or delete files without asking. [9] [30]

```
openclaw cron run JOB_ID
```

copy the returned `runId`. once the job finishes, put it in place of `RUN_ID` to find that run's token count. [6] [13]

```
openclaw cron runs JOB_ID --run-id RUN_ID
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

shorter intervals can send more requests to the model. [2] if you use anthropic's one-hour prompt cache, running every 55 minutes in the same session keeps it in use. an isolated job won't. [31]

## how do i change the heartbeat interval and turn it on?

**edit the existing job to change how often it runs.** in the dashboard, choose **Automations** and select the job. review its schedule, active hours and destination. a fresh **Proactive check** waits for the agent to be idle and sends updates to the owner’s private chat. [21] [1]

for a two-hour interval, use the job id from the full list. [32] [11]

```
openclaw cron edit JOB_ID --every 2h
```

for quiet nights, add `--active-hours-start 08:00 --active-hours-end 22:00 --active-hours-timezone user` to that command. the window uses your configured time zone. a run due at exactly 22:00 falls outside it. [33] [10]

if the printer needs an answer by a particular time, use a scheduled reminder instead. a busy agent can put off an idle check indefinitely. [10]

**read the checklist before enabling the schedule.** the default job skips a run if its notes are empty. [23]

as the verified owner you need `operator.write` to start recurring runs. [6] after enabling, look for your job in the list of active schedules. [6] [19]

```
openclaw cron enable JOB_ID
openclaw cron list
```

once the printer approves the proof, pause the job with `openclaw cron disable JOB_ID`. this keeps your settings for next time. [6] [19]

## why did the job send me nothing?

**look at the job status before running it again.** a job can run without a delivery target, and a repeat can send the same update twice. [1] inspect the destination and recent runs. [6] [19]

```
openclaw cron show JOB_ID
openclaw cron runs JOB_ID --limit 50
```

- **`ok (suppressed)`** means the job ran quietly. a model reply of `NO_REPLY` sends no alert. [6]
- **`ok (not delivered)`** means the job ran. look for a missing owner chat. if you set `delivery.directPolicy: "block"`, direct messages stay off. [6] [14]
- if history says **the scratch is empty**, the job skipped the model call. with `payload.skipIfScratchEmpty: true`, headings and comments alone count as empty. missing scratch still lets the job run. [9] [34]
- **no new history** can mean you're outside `activeHours`. the end time is excluded. `idleOnly: true` can also keep postponing work on a busy agent. [10]

if the schedule never fires, confirm the gateway is running. `cron.enabled: false` or `OPENCLAW_SKIP_CRON=1` stops automatic runs even when manual ones work. [14] [19]

**why did the phone stay quiet?**

**no model call**

- the job skips a saved but empty checklist

**a quiet answer**

- the model replies `NO_REPLY`
- include the turn in your token estimate

**delivery failed**

- read the destination before retrying
- confirm the owner has a private chat

an empty checklist skips the turn when `skipIfScratchEmpty` is on. missing notes can still trigger a run. [9] [14]

## questions

### can i bring a deleted heartbeat back by running doctor again?

no. deleting a migrated job cancels its current run. restarts and later doctor runs leave it deleted. [1] [6] as of 30 december 2026, openclaw keeps run history for 7 days, up to 2,000 runs per job. [6]

### why did my scheduled job switch models?

doctor removes a model override that the agent's `modelPolicy.allow` excludes and names the affected job. choose an allowed model for that job. [1] leaving the list empty or omitting it allows any model. [15]

### does the old heartbeat acknowledgement still work?

use `NO_REPLY` on its own for silence. doctor converts a standalone `HEARTBEAT_OK` in saved prompts. [4] if you copied old instructions back, change the marker yourself. even `NO_REPLY.` with a full stop goes out as text. [6] [20]

### why do i still get follow-ups with heartbeat off?

finished background commands, blocked tasks and restarts can prompt a follow-up without a periodic job. [1] to stop follow-ups from finished commands, set `tools.exec.notifyOnExit: false` and check for overrides at `agents.entries.<id>.tools.exec.notifyOnExit`. [35] the old heartbeat controls switch the default and migrated jobs on or off. other jobs keep their schedules. [16]

## sources

1. [openclaw heartbeat migration, backups and delivery](https://docs.openclaw.ai/gateway/heartbeat), checked 30 december 2026
2. [openclaw proactive schedules by sign-in method](https://docs.openclaw.ai/start/openclaw), checked 30 december 2026
3. [openclaw v2026.11.5 and the move to automations](https://docs.openclaw.ai/releases/2026.11.5), checked 30 december 2026
4. [openclaw doctor, supported formats and retained settings](https://docs.openclaw.ai/gateway/doctor/config-migrations), checked 30 december 2026
5. [openclaw on the retired heartbeat file](https://docs.openclaw.ai/reference/templates/HEARTBEAT), checked 30 december 2026
6. [openclaw automation commands, permissions and run status](https://docs.openclaw.ai/cli/cron), checked 30 december 2026
7. [openclaw verified backups and how to restore them](https://docs.openclaw.ai/cli/backup), checked 30 december 2026
8. [openclaw doctor repair modes and exit codes](https://docs.openclaw.ai/cli/doctor/running), checked 30 december 2026
9. [openclaw job notes, model calls and tool access](https://docs.openclaw.ai/automation/cron-jobs/payloads), checked 30 december 2026
10. [openclaw intervals, active hours and idle agents](https://docs.openclaw.ai/automation/cron-jobs/schedules), checked 30 december 2026
11. [openclaw on changing the heartbeat interval](https://docs.openclaw.ai/help/faq/sessions-and-chats), checked 30 december 2026
12. [what openclaw counts in a model turn](https://docs.openclaw.ai/reference/token-use), checked 30 december 2026
13. [openclaw token counts in run history](https://docs.openclaw.ai/releases/2026.8.1/automations-and-scheduling), checked 30 december 2026
14. [openclaw fixes for missing runs and direct messages](https://docs.openclaw.ai/automation/cron-jobs/troubleshooting), checked 30 december 2026
15. [openclaw model restrictions and empty lists](https://docs.openclaw.ai/concepts/models), checked 30 december 2026
16. [openclaw system events and older heartbeat commands](https://docs.openclaw.ai/cli/system), checked 30 december 2026
17. [openclaw manual upgrades and older versions](https://docs.openclaw.ai/install/updating), checked 30 december 2026
18. [openclaw agent settings that need conversion](https://docs.openclaw.ai/gateway/config-agents/heartbeat-compaction-and-streaming), checked 30 december 2026
19. [openclaw job history, delivery and retries](https://docs.openclaw.ai/automation/cron-jobs/managing-jobs), checked 30 december 2026
20. [openclaw silent replies and the old acknowledgement](https://docs.openclaw.ai/concepts/messages), checked 30 december 2026
21. [openclaw schedule and delivery settings](https://docs.openclaw.ai/gateway/configuration/common-tasks), checked 30 december 2026
22. [openclaw precautions before downgrading](https://docs.openclaw.ai/cli/update/repair-and-recovery), checked 30 december 2026
23. [openclaw: heartbeat migration](https://docs.openclaw.ai/gateway/heartbeat.md), checked 28 december 2026
24. [openclaw: automatic heartbeat migration](https://docs.openclaw.ai/releases/2026.11.5.md), checked 29 december 2026
25. [openclaw: verified backup](https://docs.openclaw.ai/cli/backup.md), checked 29 december 2026
26. [openclaw: downgrade and automatic updates](https://docs.openclaw.ai/cli/update/repair-and-recovery.md), checked 29 december 2026
27. [openclaw: importing the old heartbeat file](https://docs.openclaw.ai/reference/templates/HEARTBEAT.md), checked 29 december 2026
28. [openclaw: cli reference](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
29. [openclaw: manual automation runs](https://docs.openclaw.ai/cli/cron.md), checked 29 december 2026
30. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
31. [openclaw: reusing a one-hour prompt cache](https://docs.openclaw.ai/reference/token-use.md), checked 29 december 2026
32. [openclaw: changing the heartbeat interval](https://docs.openclaw.ai/help/faq/sessions-and-chats.md), checked 29 december 2026
33. [openclaw: active hours in the terminal](https://docs.openclaw.ai/automation/cron-jobs/schedules.md), checked 29 december 2026
34. [openclaw: empty and missing scratch](https://docs.openclaw.ai/automation/cron-jobs/payloads.md), checked 29 december 2026
35. [openclaw: background command follow-ups](https://docs.openclaw.ai/install/updating.md), checked 29 december 2026

## read next

- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
