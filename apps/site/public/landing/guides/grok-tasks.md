---
title: "Grok Bot routines: how to schedule one, limits and cost"
description: "Schedule a Grok Bot routine in one message. The 5-minute minimum, 50 routines per bot, what each run does to your weekly usage, and what happens at the limit."
url: https://dusk.bot/guides/grok-tasks
---

# grok bot routines: how to schedule a task, and what it costs you

tell the bot what to do and when, in one message: "every weekday at 8am, read the rail notices for my route and post what changed." it makes the routine and runs it in the cloud, with your laptop shut.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/grok-tasks#how-made)

runs can be as close as five minutes apart. every run uses your weekly allowance, and grok bot needs x premium at $30 a month or higher.

## the limits

from x's own docs, read on 28 december 2026.

| limit | value |
| --- | --- |
| time between scheduled runs [2] | 5 minutes at least |
| routines per bot [2] | 50 |
| triggers per routine [2] | 8 |
| runs an hour, one routine [2] | 200 |
| runs an hour, all your routines [2] | 300 |
| past runs kept [2] | 20 per routine |
| plans that include it [3] | premium $30, super $100, ultra $200 a month |

## set up a routine

1. pick the bot that should own the job, and do the job once in chat. fix it until you like the result.
2. ask for the routine. say the time, the source, where the answer goes, and what to do if the source is down.
3. open the bot's details and read **when to run**. if it misunderstood, choose **edit**.
4. press **test**. careful: a test does the real work, including any sending. [1]
5. look at the first scheduled run.

```
every weekday at 8:00 am, read the open accounts sheet and today's news
about each company. post three lines per account here, with links.
don't contact anyone. if the sheet won't open, tell me instead of
using yesterday's data.
```

two surprises. a new routine waits for its next time, so one made at 8:05 for 8:00 starts tomorrow. and it follows the time zone in settings, under **bot**, not the one in your head. [1]

## start it from an event instead

a routine can wait for something to happen: a slack or teams message, a github pull request, a linear issue, a sentry or pagerduty alert, new gmail, or a call from another service. you describe it and the bot picks the trigger. [2]

name one channel, one repository or one sender. a trigger on a busy slack channel can burn a week of usage in a day. [1]

## how to estimate usage before you schedule

x doesn't publish a price per run, so measure one.

1. note your **weekly usage** in settings, **usage & billing**.
2. run the job once by hand.
3. look again. the difference is one run.

```
one run x runs per week = share of your week
```

say one run moves the meter by 2%. five a week is 10%. every hour, day and night, is 168 runs, which is more than three full weeks. that 2% is an example, so use your own number. the settings page also splits usage **by bot** and **by source**. [4]

## what happens at the limit

the bot stops when the week's allowance is gone, and that includes routines due overnight. it comes back at the weekly reset. to keep going sooner, you add prepaid credit or move up a plan. [5]

for a job that must finish by morning, look at the meter the evening before. pause the routines you don't need. ask the bot to widen the schedule before you pay for more. [1]

grok bot can also pause routines by itself. if you've been away a long time it may ask whether to keep them running, and it pauses them if you don't answer. [1]

see also: [grok bot pricing](https://dusk.bot/guides/grok-bot-pricing)

## can it work while i'm in meetings or offline?

yes. the work runs on a cloud computer, so closing the app, the laptop or the phone doesn't stop it. [6]

approvals are the catch. if a routine stops to ask you something, that request expires after about 30 minutes. [6] for overnight work, ask for research and drafts, and leave sending for the morning.

## grok tasks, automations, routines: which is which

**grok bot routines** are the ones described here. they belong to a bot with its own computer.

**automations** are a separate feature at grok.com, listed with cloud agents on premium and above. [7] an old link to grok.com/tasks now lands there.

for a plain daily summary without the $30 plan, [chatgpt's free tasks](https://dusk.bot/guides/chatgpt-scheduled-tasks) or [gemini schedules](https://dusk.bot/guides/gemini-scheduled-actions) will do.

see also: [scheduled ai tasks](https://dusk.bot/scheduled-ai-tasks)

## doing the same in dusk bot

you say it the same way, and a card shows the next runs with edit, pause and undo. [8] the difference is what it runs on. each bot uses the ai you already pay for, so there's no second subscription for the thinking.

the free app runs routines only while your computer is awake. a run missed by less than 12 hours happens once when you're back. [8] [dusk cloud](https://dusk.bot/pricing), from $20 a month, runs them on time. already have routines in grok bot? [bring them over](https://dusk.bot/guides/move-from-grok-bot), paused, and switch them one at a time.

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

a bot's routines sit beside its chat, each with its own switch. demo data.

## questions

### how do i schedule a grok bot task?

ask the bot in chat, with a time and a job: "every monday at 9am, list new tenders in my region." it creates the routine, and you can read it under the bot's details. [1]

### how often can a grok bot routine run?

every five minutes at the most. one routine can run up to 200 times an hour when events start it. [2]

### does a grok bot routine run when my computer is off?

yes. it runs in the cloud and posts the result in the bot's chat. [1] [6]

### what happens if grok bot hits its limit overnight?

it stops until the weekly reset, unless you have prepaid credit for it to use. [5]

### does a paused routine use my allowance?

no. only runs do, and a test counts as a run. [1]

## sources

1. [grok bot docs: skills and routines](https://docs.x.ai/grok-bot/skills-routines-and-automations.md), checked 28 december 2026
2. [grok bot docs: routine triggers and limits](https://docs.x.ai/grok-bot/routine-triggers.md), checked 28 december 2026
3. [x subscription prices](https://docs.x.ai/x-subscription/pricing.md), checked 28 december 2026
4. [grok bot docs: usage and billing settings](https://docs.x.ai/grok-bot/settings-and-notifications.md), checked 28 december 2026
5. [grok bot docs: usage limit reached](https://docs.x.ai/grok-bot/troubleshooting.md), checked 28 december 2026
6. [grok bot faq](https://docs.x.ai/grok-bot/faq.md), checked 28 december 2026
7. [grok plans and what each includes](https://grok.com/pricing), checked 28 december 2026
8. [dusk bot docs: routines](https://dusk.bot/docs/routines)

## read next

- [**what are the best free and paid grok bot alternatives?** what it costs and which chats come with you.](https://dusk.bot/alternatives/grok-bot)
- [**which ai agents keep working when your laptop is closed?** what keeps running, on which plan, at what price.](https://dusk.bot/agents-when-laptop-closed)
- [**how to run claude code 24/7, even with your laptop closed** four ways to keep it going overnight.](https://dusk.bot/run-claude-code-24-7)
- [**openclaw hosting or a different cloud bot app?** the host is only part of the bill.](https://dusk.bot/alternatives/openclaw-hosting)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what is an always-on ai agent, and how do you keep one running?** five ways to keep one running.](https://dusk.bot/glossary/always-on-ai-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
