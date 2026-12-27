---
title: "How to schedule Grok Bot routines and estimate weekly usage"
description: "Schedule a Grok Bot routine in chat. Copy an account research prompt, estimate weekly usage and see what happens if you hit a limit overnight."
url: https://dusk.bot/guides/grok-tasks
---

# how do i schedule a task in grok bot?

to schedule a grok bot routine, type “brief me on my accounts every weekday at 8 am” in chat. [1] for new subscribers, grok bot starts at $30 a month on premium. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/grok-tasks#how-made)

each bot can have up to 50 routines. the shortest schedule is every 5 minutes. [2] routines run in the cloud with your computer off. [1] each run uses your weekly allowance, then prepaid credit if available. [6]

## how often can grok bot run a task?

**a grok bot routine can run every 5 minutes on a schedule.** events can trigger runs more often, up to the hourly limits. [2]

| grok bot routines | limits and prices on 28 december 2026 |
| --- | --- |
| runs per hour [2] | 200 per routine, 300 across all routines |
| routines per bot [2] | up to 50 |
| triggers per routine [2] [10] | up to 8. a gmail trigger or an app watch must be the only trigger |
| run history [2] | last 20 runs per routine |
| x subscription [3] | premium $30, super $100 or ultra $200 a month |

## how do i set up a daily brief in grok bot?

**send the bot a schedule in chat.** on your phone, tap **add routine** in its profile. [1]

1. try the job once in chat. open a source link to confirm the company and date.
2. replace “open accounts” with your sheet's name and send this to the same bot. `every weekday at 8 am, read the open accounts sheet. find news since the last brief, or from the past 24 hours on the first run. reply here with three lines per company. include what changed, a dated link and one question for my call. distinguish “no news” from “couldn't reach the source”. if the sheet won't open, tell me. don't use an old copy. don't contact anyone or edit any records.`
3. on desktop, click the bot's name. open the routine in **details**. read **when to run** and choose **edit** to correct it. [1]
4. if you see **test**, remove any sending steps before you click it. a test can send real messages. [1]

compare the first scheduled brief with the sheet. every company should appear, even on a quiet day.

see also: [grok bot alternatives](https://dusk.bot/alternatives/grok-bot)

## can grok bot research accounts while i'm in meetings or offline?

**yes. grok bot works on a cloud computer even with your laptop or phone off.** closing the app won't interrupt it. your bots share files and sign-ins there. [6]

if a routine needs approval, you have about 30 minutes to respond. after that, the request expires and the action won't run. [5] [6] ask for drafts in chat overnight and leave sending for the morning.

## how can i estimate weekly usage for several grok bot routines?

**measure one run of each job and multiply by its weekly frequency.** grok bot doesn't publish a flat price per run. [6]

in **settings** → **usage & billing** → **usage limits**, note the percentage before and after each job. run it alone so you don't count other work. the chart also breaks usage down **by bot** or **by source**. [4]

here's a marketing team's weekly estimate using example readings.

```
one news brief    32% − 30% = 2% of the week
weekday briefs     5 × 2% = 10%
competitor scans   2 × 3% =  6%
newsletter draft   1 × 4% =  4%
weekly estimate   10% + 6% + 4% = 20%
```

at the same rate, an hourly brief alone would need over three weeks of usage.

```
24 × 7 = 168 runs a week
168 × 2% = 336% of one week's allowance
```

if you only read the brief before your first call, schedule it once each weekday. leave room for grok chats, which use the same allowance. [3]

## what happens if grok bot hits its weekly limit overnight?

**on the x subscription, grok bot switches to prepaid credit if you have any.** without it, work stops until the weekly reset, a top-up or a [plan upgrade](https://dusk.bot/guides/grok-bot-pricing). [5] [9]

before signing off, look at the reset time in **usage limits**. if you're close to the limit, pause less urgent routines. [1] [4] if the brief stops halfway through, ask for only the missing accounts after the reset.

**auto top-up** is off by default. grok bot can still spend existing credit. set a **monthly additional usage limit** in [billing & invoices](https://grok.com/dashboard/billing) under **additional usage credits**. at that cap, extra usage stops even with credit left. [9]

on legacy plans, a running job can finish slightly over the **on-demand monthly limit**. [5]

## what can trigger a grok bot routine?

**a new message in slack, microsoft teams or gmail can start a routine.** grok bot also supports github pull requests, linear issues, sentry or pagerduty alerts and webhooks from other services. [2]

describe the event in chat and grok bot picks the trigger. name one repository, sender or channel. a busy slack channel can use a week's allowance in a day. [1] for slack, invite the grok build app to the channel first, or the trigger never runs. [2]

```
when a new message in #sales includes “demo booked”,
find the company's latest announcement. reply here
with the link. don't post back to slack.
```

## why didn't my grok bot routine run?

**run history shows why a run failed.** on your phone, open the bot's profile and select the routine. [1]

- **no first run.** create an 8 am weekday brief at 8:05 am on friday and it waits until monday. schedules use **settings** → **bot** → **timezone**. [1]
- **paused.** after a long absence, grok bot may ask whether to keep running routines. it can pause them if you don't reply. choose **resume**. [1]
- **late.** grok bot retries scheduled runs when the service is busy. [10]
- **hourly limit.** if you see `Automation run rate limit exceeded`, grok bot won't retry. narrow the trigger and rerun the job yourself. [10]

## can i move grok bot routines to my own computer?

**yes. dusk bot, the desktop app we make for running ai bots, can [import grok bot routines](https://dusk.bot/guides/move-from-grok-bot).** scheduled ones arrive paused. routines started by an event don't come over as routines. switch each one off in grok bot before enabling it in dusk bot.

you can use your existing ai plan. its limits still apply. [13] ask for a schedule in chat. the card shows upcoming runs with **edit**, **pause** and **undo**. [8]

local routines need dusk bot open and your computer awake. a run missed by less than 12 hours happens once when you return. dusk bot skips older runs. [8]

if you already pay for premium and need overnight briefs, keep them in grok bot. [1] [3] for personal use, dusk bot costs $0 on your computer. [dusk cloud plus](https://dusk.bot/pricing) runs routines with your computer off for $20 a month. work requires a license. [8] [14]

see also: [scheduled ai tasks](https://dusk.bot/scheduled-ai-tasks)

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

in dusk bot, the switch beside the inbox sweep pauses that routine alone. the shop and orders are demo data.

## questions

### where did grok tasks go?

[grok.com/tasks](https://grok.com/tasks) now takes you to [automations](https://grok.com/automations). grok lists cloud agents and automations on premium and above. [7] [11] in grok bot, the separate agent app, look for routines in the bot's **details** tab. [1] [6]

### can grok bot watch a pricing page every 5 minutes?

no. grok bot can watch up to 5 web pages. it checks each one at most once every 15 minutes. [10]

### does a paused grok bot routine use my allowance?

no. only runs use your allowance, and **test** counts as a run. [1]

### do i need the $30 plan for a daily summary?

no. [chatgpt free](https://dusk.bot/guides/chatgpt-scheduled-tasks) allows 3 active tasks, each running once a day in a window like morning. [12] [gemini](https://dusk.bot/guides/gemini-scheduled-actions) allows 10 active schedules on eligible accounts with history on. [15]

## sources

1. [grok bot docs: skills and routines](https://docs.x.ai/grok-bot/skills-routines-and-automations.md), checked 28 december 2026
2. [grok bot docs: routine triggers and limits](https://docs.x.ai/grok-bot/routine-triggers.md), checked 28 december 2026
3. [x subscription prices](https://docs.x.ai/x-subscription/pricing.md), checked 28 december 2026
4. [grok bot docs: usage and billing settings](https://docs.x.ai/grok-bot/settings-and-notifications.md), checked 28 december 2026
5. [grok bot docs: usage limit reached](https://docs.x.ai/grok-bot/troubleshooting.md), checked 28 december 2026
6. [grok bot faq](https://docs.x.ai/grok-bot/faq.md), checked 28 december 2026
7. [grok plans and what each includes](https://grok.com/pricing), checked 28 december 2026
8. [dusk bot docs: routines](https://dusk.bot/docs/routines)
9. [the x subscription and prepaid credit](https://docs.x.ai/x-subscription/prepaid-balance.md), checked 28 december 2026
10. [grok bot triggers, web page watches and failed runs](https://docs.grok.com/grok-bot/routine-triggers), checked 28 december 2026
11. [grok tasks redirect to automations](https://grok.com/tasks), checked 28 december 2026
12. [openai help on scheduled tasks in chatgpt](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 28 december 2026
13. [dusk bot docs on choosing an ai plan](https://dusk.bot/docs/getting-started)
14. [dusk bot docs on plans and billing](https://dusk.bot/docs/account-and-billing)
15. [google help on schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 28 december 2026

## read next

- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**how to run claude code 24/7, even with your laptop closed** four ways to keep it going overnight.](https://dusk.bot/run-claude-code-24-7)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what is an always-on ai agent?** will the report be ready by 7 am?](https://dusk.bot/glossary/always-on-ai-agent)
- [**what is a background agent?** know what you will come back to.](https://dusk.bot/glossary/background-agent)
- [**what does it really cost to keep an ai agent running?** laptop, spare computer, server or cloud.](https://dusk.bot/tools/always-on-cost)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
