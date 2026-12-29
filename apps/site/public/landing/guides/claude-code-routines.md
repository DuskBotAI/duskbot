---
title: "Claude Code routines, scheduled tasks and /loop compared"
description: "Set up a Claude Code routine for a morning review. See which timers run with the laptop closed, what happens after a missed run and which limits apply."
url: https://dusk.bot/guides/claude-code-routines
---

# how do i schedule a claude code routine?

type `/schedule` in claude code to create a cloud scheduled task, formerly called a routine.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-routines#how-made)

it can run with your laptop closed on a schedule, after a github event or from an api call. [1] if the files live only on your laptop, use a local desktop task or `/loop` and keep the computer awake. [2] [3]

## should i use a cloud routine, a desktop task or /loop?

**choose the timer that can see your files.** a review of commits on github can run in the cloud. edits you haven't pushed are still on your computer. [1] [2]

minimum intervals and plan requirements as of 30 december 2026. a minimum interval doesn't promise an exact start time. [1] [3]

| claude code timer | where it runs | shortest repeat | when to pick it |
| --- | --- | --- | --- |
| cloud scheduled task [1] | anthropic's cloud by default, even with your laptop off | one hour | review the latest changes on github each morning |
| local desktop task [2] | your computer, awake with the desktop app open | one hour in the form or one minute if claude sets it | look for new files in a local folder after lunch |
| `/loop` [3] | your running claude code session | one minute | watch a build while you work in the terminal |

see also: [ai routine](https://dusk.bot/glossary/ai-routine)

## how do i set up a morning review with /schedule?

**start with a task you can judge from one commit.** pick a repository where you know a command changed recently. the first run should point to the changed line and the example it broke.

run this at the claude code prompt, or open `claude.ai/code/routines` and choose **new task** or **new**. the old command `/routines` still works. commands from anthropic's docs, read 30 december 2026. [1]

```
/schedule
```

try this prompt for a project with a command-line tool and a readme. adjust the schedule and the lookback together.

```
every day at 9 am local time, compare the last day's changes
to command names and flags with examples in the readme.
report only examples that would now fail.
for each one, give the commit, the readme line and a corrected example.
if you can't read the history, say so. don't edit files or post comments.
```

select the github repository and review its cloud environment. **remove every connector you don't need** before saving. on the web, expand **advanced settings** and look under **connectors**. then choose **create** and open **run now** on the task to inspect a run. [1]

a scheduled run normally starts from a fresh copy of the default branch. if the change is on another branch, name it in the prompt. [1]

see also: [claude code /goal](https://dusk.bot/guides/claude-code-goal)

## what can a cloud task do without asking?

**claude code can run shell commands and write through connected apps under your name.** the task starts with all your claude.ai connectors included. asking for a report alone leaves those tools available. [1]

you don't pick a permission mode when creating a cloud task. new sessions on anthropic's cloud start in auto when available. a model reviews actions that would otherwise need approval. a matching ask rule can still pause the run. open the run from the task to answer. [1]

if claude pushes changes, it normally uses a branch starting with `claude/`. the prompt can direct it elsewhere. use github branch protections that apply to the account you connected. [1]

## what happens if my laptop sleeps through a run?

**a local desktop task can catch up once.** on wake or app launch, claude desktop looks back seven days and starts the most recent missed run. a monday report could arrive on tuesday. tell the task to name the dates it covered. [2]

a fixed `/loop` doesn't replay missed intervals after you resume. for example, enter the following in a session that can already read your build log. [3]

```
/loop 10m read build.log and tell me which test failed first
```

that schedule can start up to five minutes late. recurring tasks created in claude code 2.1.330 or later expire after 30 days. earlier fixed loops keep their seven-day limit. [3] for a long-running job with the [laptop closed](https://dusk.bot/agents-when-laptop-closed), choose a cloud schedule.

**a daily review due at dawn**

**claude code cloud task**

1. **night** schedule saved
2. **dawn** can review github
3. **midday** open the run

**local desktop task**

1. **night** laptop asleep
2. **dawn** misses the review
3. **midday** wake up for one catch-up

example with the desktop app left open. a permission prompt can still stall the cloud run. [1] [2]

## how often can a claude code routine run?

**once an hour is the fastest repeating cloud schedule.** as of 30 december 2026, claude code offers cloud tasks in research preview on pro, max, ultra, team and enterprise. an organization can turn them off. [1]

these limits count different ways of starting cloud runs. [1]

| what starts the run | hourly limit | what happens next |
| --- | --- | --- |
| a schedule, including a one-time run | 100 across the account | the next run waits |
| run now, api calls and rescheduling a one-time task combined | 30 per task | further requests fail until reset |
| run now and rescheduling a one-time task combined | 100 across the account | further requests fail until reset |
| api calls | 100 across the account, counted separately | further requests fail until reset |

the account allowance can't turn one cloud schedule into a minute timer. for review on each new pull request, choose a github event trigger instead. [1]

cloud runs also use your [claude plan allowance](https://dusk.bot/ai-plans/claude-limits). organizations with usage credits on can pay for extra use after the subscription limit. without credits, claude rejects new runs until the usage window resets. [1]

## why did the review start at the wrong time?

**look at the time zone before changing the hour.** cloud presets use local time. a plain five-field cloud cron expression uses utc. a `CRON_TZ=` prefix changes the zone. local desktop cron uses local time. [1] [2]

for example, `0 9 * * 1-5` means weekdays at 9 am utc on a cloud schedule with no prefix. paste it into the local desktop form and you get 9 am in your own zone. either can start a few minutes late. [1] [2]

if the run never started, look at the task history. a lost github connection makes claude skip runs. reconnect within 72 hours for automatic recovery. after that, reconnect and turn the task back on. [1]

## what if the routine has nothing to do with code?

**stay in claude code for github events.** for a brief from connected apps, [claude cowork schedules](https://dusk.bot/guides/claude-scheduled-tasks) can run remotely. on pro, max and ultra, older computer schedules move to the cloud automatically. on team and enterprise, that depends on cloud access. [4]

for a schedule you can edit from a chat card, there's dusk bot, a desktop app for running ai bots. we make it. tell a bot the job and time. its card shows upcoming runs and lets you edit, pause or undo. open the bot's side panel for recent runs. [5]

on your computer, tasks stop while the app is closed or the machine sleeps. by default, a run less than 12 hours late catches up once. older runs skip. [hosted routines](https://dusk.bot/scheduled-ai-tasks) can run with your computer off. [5]

for an inbox brief, give the bot read-only access. a new bot starts on **Full access** and can change records in a connected app without asking. pick **Ask for approval** before you let it edit. [6] [7]

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

a bot's routines sit beside its chat, each with its own switch. demo data.

## before the first unattended review

- the changed command is on the branch the task will read
- the task has no unrelated connectors
- the first report points to a commit i can open
- the schedule shows the right time zone

## questions

### can i see my claude code routines on the web?

yes. open `claude.ai/code/routines`. the new name is cloud scheduled tasks. tasks you create with `/schedule` in the terminal also appear there. [1]

### can i schedule a claude code routine every minute?

no. the cloud scheduler rejects recurring intervals under an hour. ask claude in a local desktop session to set a one-minute schedule, or use `/loop` in an open session. [2] [3]

### does keep computer awake let a local task run with my laptop shut?

no. claude desktop's **keep computer awake** prevents idle sleep. shutting the lid can still put the computer to sleep. a cloud task works without your laptop. [2]

### can i run a routine just once?

yes. use `/schedule` with a date and time. claude code confirms the time before saving. after the run, the task switches itself off and shows **completed** on the web. [1]

## sources

1. [claude code: cloud scheduled tasks, formerly routines](https://code.claude.com/docs/en/routines), checked 28 december 2026
2. [claude code: desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks), checked 30 december 2026
3. [claude code: scheduled tasks and loop](https://code.claude.com/docs/en/scheduled-tasks), checked 30 december 2026
4. [anthropic: cowork scheduled tasks](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 30 december 2026
5. [dusk bot docs: routines](https://dusk.bot/docs/routines)
6. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
7. [dusk bot docs: permissions and sends](https://dusk.bot/docs/computer)

## read next

- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**how do i use claude code for marketing?** does a $50 order qualify?](https://dusk.bot/guides/claude-code-for-marketing)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what is an always-on ai agent?** will the report be ready by 7 am?](https://dusk.bot/glossary/always-on-ai-agent)
- [**what is a background agent?** know what you will come back to.](https://dusk.bot/glossary/background-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
