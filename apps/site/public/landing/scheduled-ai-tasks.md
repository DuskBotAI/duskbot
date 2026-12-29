---
title: "Claude scheduled tasks compared with ChatGPT, Gemini and Grok Bot"
description: "Set up a recurring task in Claude, test a weekday prompt and compare prices, timing and missed runs across ChatGPT, Gemini, Grok Bot and dusk bot."
url: https://dusk.bot/scheduled-ai-tasks
---

# how do i schedule tasks in claude and other ai apps?

on a paid claude plan, ask for the job and its schedule in chat, then click **Schedule**. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/scheduled-ai-tasks#how-made)

claude runs it in the cloud while your laptop sleeps unless you choose a local folder. [2] for a daily report without a subscription, chatgpt free allows 3 active tasks in broad time windows like morning. [1] choose dusk bot if you want each routine to use a bot with its own ai. [8] [17]

## how many tasks can i schedule and what does it cost?

**chatgpt free allows 3 active tasks. gemini allows 10 active schedules.** [1] [5] for a fourth daily digest, look for **Scheduled** in gemini before paying for an upgrade. you'll need history on. google is still rolling out schedules to personal accounts. [5]

monthly prices in us dollars as of 30 december 2026.

| app | monthly cost | how often | limit | laptop asleep? |
| --- | --- | --- | --- | --- |
| claude chat and cowork [2] [3] | pro $20 | hourly, daily, weekdays, weekly or on demand | no task count listed | yes, unless you select a local folder |
| claude code cloud [4] [3] | pro $20 | once an hour at most per schedule, or on a github event or api call | 100 scheduled runs per hour across the account | yes |
| claude code desktop (local) [10] [3] | pro $20 | up to hourly in the form, every minute if you ask claude | one catch-up run per task | no |
| chatgpt scheduled tasks [1] | from $0 | once a day on free, up to hourly on eligible paid plans, or on supported events with work on eligible plans from plus up | 3 on free or go, 5 on plus, 10 on business or edu, 15 on pro or enterprise | yes for cloud tasks |
| gemini schedules [5] | no paid plan listed for personal accounts | daily, weekly or monthly | 10 active schedules | yes |
| grok bot routines [6] [7] | $30 for premium on the x subscription | as often as every 5 minutes, or on an event | 50 routines per bot | yes |
| dusk bot routines [8] [9] | $0 for personal use on your computer, $12 for a work license | set in chat, for example every 15 minutes | no routine count listed | only if the bot runs elsewhere, like dusk cloud (from $20) or an awake server |

see also: [ai routine](https://dusk.bot/glossary/ai-routine), [claude code scheduled tasks](https://dusk.bot/guides/claude-code-routines)

## how do i set up a scheduled task in claude?

**in claude chat, ask for the report and its schedule in one message.** if chat and cowork appear separately, open [Scheduled](https://claude.ai/scheduled-task) in cowork. choose **New task**, then **Create with Claude**. [2]

for this example, connect google drive first. [11] the tricky part of a weekday report is monday. ask for files added “since yesterday” and you'll miss a proposal that came in at 4 pm on friday.

```
every weekday at 8 am london time, read the proposals folder in google drive.
include files added since 8 am on the previous weekday and before 8 am today.
on monday, start at 8 am on friday.
give me one line per proposal in this chat.
include a link, the deadline and one open question.
if you can't confirm a date, write “unknown”.
if there are no new files, say “no new proposals”.
if you can't read the folder, say so instead.
don't edit files or send anything.
```

review the time and instructions, then click **Schedule**. open **Scheduled** to run the task on demand and see past results. [2] for a monday test, use the example below. if a friday afternoon file is missing, ask which folder and time zone claude used.

**if a run fails, widen the next report.** say monday failed and the next run is tuesday. a normal tuesday report starts on monday at 8 am. ask for a one-off report from friday at 8 am to monday at 8 am to fill the gap.

**which proposals belong in monday's 8 am report?**

- **friday, 7:59 am** leave it out. it belonged in friday's report.
- **friday, 4 pm** include it. a search for yesterday's files would miss it.
- **monday, 8 am** save it for tuesday. monday's window ends just before 8.

this example uses the time the file arrived in the folder, in london time. a missing timestamp needs a second look.

## can claude run scheduled tasks when my computer is off?

**yes, if claude can reach everything it needs in the cloud.** cowork can build a report from connected apps and files saved to your claude account. [2]

on pro, max and ultra, cowork moves existing schedules from your computer to the cloud automatically. on team and enterprise, the same move happens if your organisation enables cowork in the cloud. [2]

if your organisation allows computer access, choosing a local folder turns on **Require this computer**. leave the computer awake with claude desktop open for that task. [2]

## which claude code scheduler should i use?

**use a cloud task for a github repository and a local task for changes you haven't pushed.** [10]

- **cloud tasks** start from a fresh copy of your repository and count towards your plan's usage. type `/schedule` in claude code. to review each new pull request, choose a github trigger. [4]
- **local tasks** need claude desktop open and your computer awake. in the code tab, open **Scheduled**, then **New task**. turn on **Only on this computer** in **Advanced settings** and pick your folder. try **Run now** to catch permission prompts. leave **Worktree** off to include your uncommitted edits. [10]
- **`/loop`** can watch a build every minute while you work. it needs an open session and an awake computer. [10]

for a [claude code cloud task](https://dusk.bot/guides/claude-scheduled-tasks), the 100 scheduled runs per hour apply to the whole account. a single schedule still can't run every 15 minutes. a task set for the top of the hour can start several minutes late. [4]

## what happens if my laptop sleeps through the 8 am run?

**wake your laptop at 9 pm and claude code desktop still runs the 8 am job.** a local dusk bot with its default settings skips it. the job is 13 hours late. [10] [8]

- **claude code desktop** looks back 7 days when the app opens or the computer wakes. if a daily task missed six mornings, it runs once for the last one. [10]
- **dusk bot on your computer** catches up once if the run is less than 12 hours late. you can change how late each routine may start or tell it never to catch up. [8] [13]
- **dusk cloud** runs the job on schedule while your laptop sleeps. [8]

for a 10 am meeting, add “skip the brief if it's already 10 am or later.” if your bot needs a file on your laptop, make sure it has today's copy before you close the lid.

## why is my 8 am report late or out of date?

**8 am is a target start time on eligible paid chatgpt plans. in gemini, it’s a delivery time.** [1] [5]

| app | where to set the time | what to expect |
| --- | --- | --- |
| [chatgpt](https://dusk.bot/guides/chatgpt-scheduled-tasks) | open **Scheduled** on the web and select **New task** | free offers a window such as morning. on eligible paid plans, chatgpt can schedule the start up to 5 minutes early or late. delivery can take longer. [1] |
| [gemini](https://dusk.bot/guides/gemini-scheduled-actions) | put the time in your prompt and review the schedule gemini returns | gemini can prepare an 8 am digest as early as 7 am. fine for news, poor for live prices or scores. [5] |
| [grok bot](https://dusk.bot/guides/grok-tasks) | describe the routine in chat, then open **When to run** | if the hour is wrong, open **Settings**, then **Bot** and look at **Timezone**. [6] [12] |

## when should i use a bot for a recurring job?

**use a bot with a browser if you need to work on a site without a connector.** grok bot, xai's agent app, runs a browser in the cloud. [15] a dusk bot can use its [own browser and desktop](https://dusk.bot/docs/computer).

both can remember your corrections. [15] [16] for an exact comparison with last week's report, save the report and name the file in the routine.

## is there one app to schedule tasks across chatgpt, claude and gemini?

**dusk bot, the app we make, lets you pick a different ai for each bot.** [17] use chatgpt for a morning brief and claude for a friday review. a routine can read another routine's latest report or start when it finishes. [13]

say the brief needs to be ready before the review. if you schedule them both for 8 am, the review might read yesterday's brief. ask for the review to start when the brief finishes. if you only need a daily digest from one ai, its built-in scheduler is simpler.

## how do i schedule a routine in dusk bot?

**ask for the routine in the bot's chat.** for a connected inbox, try “every weekday at 8 am, summarise my inbox here. leave the emails untouched.”

1. the bot replies with a schedule card. read the next run times. choose **Edit**, **Pause** or **Undo** there.
2. open the routine in the bot's side panel and choose **Run now**.
3. read the result in chat. the side panel keeps the recent runs. [8]

[dusk cloud](https://dusk.bot/pricing) wakes up for the routine when your computer is off. [8] plus costs $20 a month for personal use. pro includes a work license at $50 a month. [9] if the bot uses your ai subscription, each run still counts towards that plan's limits. [14]

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

the top routine in this dusk bot demo reads the inbox every 2 hours. on a new install, ask the bot to look for new mail on a schedule.

## questions

### are claude scheduled tasks free?

no. claude includes scheduling on every paid plan, starting with pro at $20 a month. [2] [3] chatgpt free suits a daily digest if any time in the morning will do. [1]

### can grok bot check a web page for changes every 5 minutes?

no. grok bot can run a scheduled task every 5 minutes. [6] its web page watcher looks for changes at most once every 15 minutes. you can watch up to 5 pages across all routines. [6]

### why did my scheduled task stop?

claude cowork can pause for approval or finish without using a tool that needs your permission. [2] chatgpt can pause a task if you archive its chat. [1] gemini can turn off an inactive schedule. open **Scheduled** to resume it. [5]

### can a scheduled task send email without asking?

yes. in dusk bot, **Allow a daily amount** can let emails go out without approval. a new bot starts on **Full access**. by default, gmail sends through composio wait for your yes. messages, comments and posts can go out without asking, up to 25 a day.

choose **Sending on your behalf**, then **Ask every time** for composio sends. don't rely on this for pasted app tokens or browser clicks. outlook's send draft, reply all and forward skip the email card. for a first run, ask for drafts in chat.

## sources

1. [openai help: scheduled tasks](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 30 december 2026
2. [claude help: scheduled tasks in cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 30 december 2026
3. [claude pricing](https://claude.com/pricing), checked 30 december 2026
4. [claude code docs: cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 30 december 2026
5. [google help: schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 30 december 2026
6. [grok bot docs: routine triggers and limits](https://docs.grok.com/grok-bot/routine-triggers), checked 30 december 2026
7. [x subscription prices](https://docs.x.ai/x-subscription/pricing.md), checked 30 december 2026
8. [dusk bot docs: routines](https://dusk.bot/docs/routines)
9. [dusk bot pricing](https://dusk.bot/pricing)
10. [claude code docs: desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks), checked 30 december 2026
11. [claude help on connecting google drive](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 30 december 2026
12. [grok bot schedules and time zones](https://docs.grok.com/grok-bot/skills-routines-and-automations.md), checked 30 december 2026
13. [dusk bot 0.2.30 on late runs](https://dusk.bot/changelog)
14. [dusk cloud and ai usage](https://dusk.bot/docs/dusk-cloud)
15. [grok bot faq on browsing and memory](https://docs.x.ai/grok-bot/faq.md), checked 30 december 2026
16. [dusk bot memory](https://dusk.bot/docs/memory)
17. [dusk bot docs on choosing a model for each bot](https://dusk.bot/docs/bots)

## read next

- [**claude vs chatgpt vs gemini vs grok** one pick per job and a pair worth keeping.](https://dusk.bot/vs/claude-chatgpt-gemini-grok)
- [**how much water does chatgpt use?** cooling is only part of the water bill.](https://dusk.bot/guides/how-much-water-does-chatgpt-use)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)
- [**claude vs chatgpt: which should you use?** five projects or five files per project.](https://dusk.bot/vs/claude-vs-chatgpt)
- [**claude vs gemini** both can read a photo. one can make it.](https://dusk.bot/vs/claude-vs-gemini)
- [**google ai vs chatgpt** when to search and when to stay in chat.](https://dusk.bot/vs/google-ai-vs-chatgpt)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
