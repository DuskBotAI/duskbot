---
title: "Claude scheduled tasks compared with ChatGPT, Gemini and Grok Bot"
description: "Set up a recurring task in Claude, test a weekday prompt and compare prices, timing and missed runs across ChatGPT, Gemini, Grok Bot and dusk bot."
url: https://dusk.bot/scheduled-ai-tasks
---

# how do i schedule tasks in claude and other ai apps?

in claude chat, describe the job and when to repeat it, then click **Schedule**. [2] claude pro ($20 a month) supports hourly runs. [2] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/scheduled-ai-tasks#how-made)

it can run while your laptop sleeps unless you select a local folder. [2] to schedule across several ais, use dusk bot, the desktop app we make: each bot has its own ai and routines. those stop when your computer sleeps, unless you use dusk cloud. [8] for daily briefings, chatgpt free allows 3 active tasks. [1]

## how many tasks can i schedule and what does it cost?

**chatgpt free allows 3 active tasks. gemini allows 10.** [1] [5] if you need a fourth daily digest, look for **Scheduled** in gemini before paying for an upgrade. you'll need history on. google is still rolling out schedules to personal accounts. [5]

monthly prices in us dollars as of 28 december 2026.

| app | monthly cost | how often | limit | laptop asleep? |
| --- | --- | --- | --- | --- |
| claude chat and cowork [2] [3] | pro $20 | hourly, daily, weekdays, weekly or on demand | no task count listed | yes, unless you select a local folder |
| claude code cloud [4] [3] | pro $20 | once an hour at most per schedule, or on a github event or api call | 100 scheduled runs per hour across the account | yes |
| claude code desktop (local) [10] [3] | pro $20 | up to hourly in the form, every minute if you ask claude | one catch-up run per task | no |
| chatgpt scheduled tasks [1] | from $0 | once a day on free, up to hourly on eligible paid plans, or on a gmail, slack or github event from plus up | 3 on free or go, 5 on plus, 10 on business or edu, 15 on pro or enterprise | yes for cloud tasks |
| gemini schedules [5] | no paid plan listed for personal accounts | daily, weekly or monthly | 10 active schedules | yes |
| grok bot routines [6] [7] | $30 for premium on the x subscription | as often as every 5 minutes, or on an event | 50 routines per bot | yes |
| dusk bot routines [8] [9] | $0 for personal use on your computer, $12 for a work license | set in chat, for example every 15 minutes | no routine count listed | yes on dusk cloud (from $20) or your own server |

see also: [ai routine](https://dusk.bot/glossary/ai-routine), [claude code scheduled tasks](https://dusk.bot/guides/claude-code-routines)

## how do i set up a scheduled task in claude?

**in claude chat, ask for the report and its schedule in one message.** if chat and cowork appear separately, open [Scheduled](https://claude.ai/scheduled-task) in cowork. choose **New task**, then **Create with Claude**. [2]

for this example, connect google drive first. [11] the tricky part of a weekday report is monday. ask for files added “since yesterday” and you'll miss a proposal that came in at 4 pm on friday.

```
every weekday at 8 am london time, read the proposals folder in google drive.
include files added since 8 am on the previous weekday and before 8 am today.
on monday, start at 8 am on friday.
give me one line per proposal in this chat.
include a link, the sender, the deadline and one open question.
if there are no new files, say “no new proposals”.
if you can't read the folder, say so instead.
don't edit files or send anything.
```

review the time and instructions, then click **Schedule**. open **Scheduled** to run the task on demand and see past results. [2] test it with a proposal you know arrived in that time window.

## can claude run scheduled tasks when my computer is off?

**yes, if claude can reach everything it needs in the cloud.** cowork can build a report from connected apps and files saved to your claude account. [2]

on pro, max and ultra, cowork moves existing schedules from your computer to the cloud automatically. on team and enterprise, the same move happens if your organisation enables cowork in the cloud. [2]

if your organisation allows computer access, choosing a local folder turns on **Require this computer**. leave the computer awake with claude desktop open for that task. [2]

## which claude code scheduler should i use?

**use a cloud task for a github repository and a local task for changes you haven't pushed.** [10]

- **cloud tasks** start from a fresh copy of your repository and count towards your plan's usage. type `/schedule` in claude code. to review each new pull request, choose a github trigger. [4]
- **local tasks** need claude desktop open and your computer awake. in the code tab, open **Scheduled**, then **New task**. turn on **Only on this computer** in **Advanced settings** and pick your folder. try **Run now** to catch permission prompts. [10]
- **`/loop`** can watch a build every minute while you work. it needs an open session and an awake computer. [10]

for a [claude code cloud task](https://dusk.bot/guides/claude-scheduled-tasks), the 100 scheduled runs per hour apply to the whole account. a single schedule still can't run every 15 minutes. [4]

## what happens if my laptop sleeps through the 8 am run?

**if you wake the laptop at 9 pm, claude code desktop still runs the 8 am job.** a local dusk bot skips it. [10] [8]

claude code desktop looks back 7 days when the app opens or the computer wakes. if a daily task missed six mornings, it runs once for the last one. [10]

on your computer, dusk bot only runs while the app is open. it catches up once if the run is less than 12 hours late. it skips older runs. [8]

if the brief is for a 10 am meeting, add “skip the brief if it's already 10 am or later”.

## why is my 8 am report late or out of date?

**8 am is a start time in chatgpt and a delivery time in gemini.** [1] [5]

| app | where to set the time | what to expect |
| --- | --- | --- |
| [chatgpt](https://dusk.bot/guides/chatgpt-scheduled-tasks) | open **Scheduled** on the web and select **New task** | free offers a window such as morning. on eligible paid plans, chatgpt can schedule the start up to 5 minutes early or late. delivery can take longer. [1] |
| [gemini](https://dusk.bot/guides/gemini-scheduled-actions) | put the time in your prompt and review the schedule gemini returns | gemini can prepare an 8 am digest as early as 7 am. fine for news, poor for live prices or scores. [5] |
| [grok bot](https://dusk.bot/guides/grok-tasks) | describe the routine in chat, then open **When to run** | if the hour is wrong, open **Settings**, then **Bot** and look at **Timezone**. [6] [12] |

## when should i use a bot for a recurring job?

**use a bot with a browser if you need to work on a site without a connector.** grok bot, xai's agent app, runs a browser in the cloud. [15] a dusk bot can use its [own browser and desktop](https://dusk.bot/docs/computer).

both can remember your corrections. [15] [16] for an exact comparison with last week's report, save the report and name the file in the routine.

## is there one app to schedule tasks across chatgpt, claude and gemini?

**dusk bot does this.** give one bot chatgpt, another claude and another gemini, and each can have its own routines. say “summarise my inbox every weekday at 8” and the bot replies with a card showing the schedule and the next runs. [8]

on your computer nothing runs while it sleeps. dusk cloud, from $20 a month, runs routines on time. [8] [9] if all your work is in one ai, its built-in scheduler is simpler.

## how do i schedule a routine in dusk bot?

**ask for the routine in the bot's chat.** for a connected inbox, try “every weekday at 8 am, summarise my inbox here. leave the emails untouched.”

1. read the next run times on the card. choose **Edit**, **Pause** or **Undo** there.
2. open the routine in the bot's side panel and choose **Run now**.
3. read the result in chat. the side panel keeps the recent runs. [8]

[dusk cloud](https://dusk.bot/pricing) wakes up for the routine when your computer is off. [8] dusk cloud plus costs $20 a month for hosting. [9] if the bot uses your ai subscription, each run still counts towards that plan's limits. [14]

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

the top routine in this dusk bot demo reads the inbox every 2 hours. on a new install, ask the bot to look for new mail on a schedule.

## questions

### are claude scheduled tasks free?

no. claude includes scheduling on every paid plan, starting with pro at $20 a month. [2] [3] chatgpt free suits a daily digest if any time in the morning will do. [1]

### can grok bot check a web page for changes every 5 minutes?

no. grok bot can run a scheduled task every 5 minutes. [6] its web page watcher looks for changes at most once every 15 minutes. you can watch up to 5 pages across all routines. [13]

### why did my scheduled task stop?

claude cowork can pause for approval or finish without using a tool that needs your permission. [2] chatgpt can pause a task if you archive its chat. [1] gemini can turn off an inactive schedule. open **Scheduled** to resume it. [5]

### can a scheduled task send email without asking?

yes, if you choose **Allow a daily amount** in dusk bot. a new bot starts on **Full access**. through connected apps, emails wait for your yes by default. messages, comments and posts can go out without asking, up to 25 a day.

set **Sending on your behalf** to **Ask every time** to review each send through a connected app. this setting doesn't stop a bot clicking **Send** on a web page. for a first run, ask for drafts in chat.

## sources

1. [openai help: scheduled tasks](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 28 december 2026
2. [claude help: scheduled tasks in cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 28 december 2026
3. [claude pricing](https://claude.com/pricing), checked 28 december 2026
4. [claude code docs: cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
5. [google help: schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 28 december 2026
6. [grok bot docs: routine triggers and limits](https://docs.x.ai/grok-bot/routine-triggers.md), checked 28 december 2026
7. [x subscription prices](https://docs.x.ai/x-subscription/pricing.md), checked 28 december 2026
8. [dusk bot docs: routines](https://dusk.bot/docs/routines)
9. [dusk bot pricing](https://dusk.bot/pricing)
10. [claude code docs: desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks), checked 28 december 2026
11. [claude help on connecting google drive](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 28 december 2026
12. [grok bot schedules and time zones](https://docs.grok.com/grok-bot/skills-routines-and-automations.md), checked 28 december 2026
13. [grok bot limits on watching web pages](https://docs.grok.com/grok-bot/routine-triggers), checked 28 december 2026
14. [dusk cloud and ai usage](https://dusk.bot/docs/dusk-cloud)
15. [grok bot faq on browsing and memory](https://docs.x.ai/grok-bot/faq.md), checked 28 december 2026
16. [dusk bot memory](https://dusk.bot/docs/memory)

## read next

- [**claude vs chatgpt vs gemini vs grok** one pick per job and a pair worth keeping.](https://dusk.bot/vs/claude-chatgpt-gemini-grok)
- [**what's the best ai for excel?** get the formula without sharing payroll.](https://dusk.bot/guides/best-ai-for-excel)
- [**what's the best ai for an editable powerpoint?** click the title before you send the deck.](https://dusk.bot/guides/best-ai-for-powerpoint)
- [**how much water does chatgpt use?** cooling is only part of the water bill.](https://dusk.bot/guides/how-much-water-does-chatgpt-use)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)
- [**claude vs chatgpt: which should you use?** five projects or five files per project.](https://dusk.bot/vs/claude-vs-chatgpt)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
