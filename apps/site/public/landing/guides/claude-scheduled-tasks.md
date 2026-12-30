---
title: "Do Claude scheduled tasks run with your laptop closed?"
description: "Set up a weekly report in Claude Cowork and test it with the desktop app closed. See which Claude Code tasks catch up after your laptop wakes."
url: https://dusk.bot/guides/claude-scheduled-tasks
---

# which claude scheduled tasks run with your laptop closed?

claude cowork and claude code can run scheduled tasks in the cloud while your laptop sleeps. [1] [2] scheduling starts with claude pro at $20 a month or $200 a year. [7]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-scheduled-tasks#how-made)

local claude code tasks and cowork tasks that use a local folder need your laptop awake with claude desktop open. [1] [3] a local `/loop` stops when the computer sleeps or the session ends. [4]

## which claude schedule should i use?

**use cowork for a weekly report from google drive and claude code for a github review.** claude code lists cloud and local tasks together under **scheduled** in the desktop app. [1] [3]

| schedule | can the laptop sleep? | how often can it run? |
| --- | --- | --- |
| claude cowork [1] [8] | yes for files in your claude account. a local folder requires an awake laptop with claude desktop open | hourly, daily, on weekdays or weekly. choose manual to run on demand |
| claude code cloud [2] [3] | yes, even if you set it up in the desktop app | once an hour at most on a recurring schedule |
| claude code desktop, local [3] | no. keep claude desktop open | up to once an hour in the form, or every minute if you ask claude |
| claude code `/loop` [4] | no, the local session must keep running | as often as every minute, between replies |

## what does “require this computer” mean in claude cowork?

**the task can only run while your computer is awake and claude desktop is open.** choosing a local folder turns on **require this computer**. moving the schedule to the cloud leaves that folder on your laptop. [1] [8]

for an overnight report, give cowork a link to the spreadsheet through the [google drive connector](https://dusk.bot/guides/claude-connectors). if you ask claude to open the sheet in your browser, you’ll need claude desktop running again. [6] [8]

on 6 october 2026, anthropic removed **only on your computer** for new cowork tasks on pro, max and ultra. claude desktop automatically moved eligible schedules to the cloud on those plans. [6] on team and enterprise, the move depends on your organisation’s cloud settings. [1]

## how do i schedule a weekly report in claude cowork?

**ask for the report in a conversation and say when you want it.** if you still see separate **chat** and **cowork** options, open [scheduled](https://claude.ai/scheduled-task), select **new task**, then **create with claude**. [1]

1. connect google drive. choose two files where you know one date differs. paste this request with links in place of the bracketed text. `every friday at 8 am london time, compare milestone dates in [product brief] and [delivery tracker] using google drive. if a file won’t open, name it and stop. otherwise, link both files in the report. list up to five milestones where the dates disagree. show both dates for each. if all dates match, say so in one line. leave both files unchanged.`
2. answer claude’s questions. review the name, schedule and instructions, then select **schedule**. [1]
3. quit claude desktop. open **scheduled** on the web and run the task on demand. select the run to read the report. [1] [6]

look for the mismatch you already know about. if claude says the dates agree, open both links to see which versions it compared.

## why aren’t my claude cowork scheduled tasks working?

**open scheduled to see whether the task started.** compare the last run with the next one due. [1]

- **no run.** look for a paused task. if you chose **manual** for the frequency, switch to a recurring schedule. [1]
- **wrong files.** each run starts a fresh cowork session with access to your connectors, skills and plugins. put the links and date range in the saved instructions. [1] [8]
- **incomplete report.** if a connector tool is set to **always ask**, claude may wait for you or finish without that tool. your organisation can require approval on every run. [1]
- **missing web page.** in manual approval mode, include the exact address. claude can also follow links it finds through a search or a page it already fetched. [8]

edit the task on the web or desktop. pause it if you need time to investigate. deleting it can remove past results too. [8]

see also: [claude dispatch](https://dusk.bot/guides/claude-dispatch)

## how do i schedule a code review in claude code?

**for a github repository, type `/schedule` in claude code or open [cloud scheduled tasks](https://claude.ai/code/routines).** choose the repository and keep only the connectors the review needs. save a schedule and a prompt like this one. [2]

```
every morning at 8 am, review pull requests merged in the past 24 hours. flag changes to sign-in that lack a matching test. link to the pull request and name the test you’d add. don’t post comments or change files.
```

select **run now**, then open the session under **history**. if a review starts at the wrong hour, look at the time zone. presets use local time. a five-field cron schedule without a time zone uses utc. [2]

for files that only exist on your laptop, open **scheduled** in the **code** tab and choose **new task**. under **advanced settings**, open **general** and turn on **only on this computer**. if you see a choice of local or cloud, pick **local**. [3]

## can claude code run a task every 15 minutes?

**yes, ask claude in a local desktop session to set it up.** the form rejects intervals under an hour. for a short wait in the terminal, try `/loop 15m tell me whether the build has finished` and keep the session running. [3] [4]

a recurring cloud task can run once an hour. the **100 scheduled runs per hour** limit covers your whole account. it won’t let a single task run more often. runs also use your plan allowance. [2]

if you want a review whenever someone opens a pull request, use a github event. the [claude code routines guide](https://dusk.bot/guides/claude-code-routines) covers other ways to start a cloud task, including api calls. [2]

see also: [claude code for marketing](https://dusk.bot/guides/claude-code-for-marketing)

## will claude catch up when i reopen my laptop?

**claude code desktop catches up once per local task.** it looks back 7 days. if your laptop slept through five morning reviews, only the most recent one runs when it wakes. [3]

a local `/loop` skips the intervals it missed while the session was closed. [4]

if a late report would be useless, put a cutoff in the desktop task’s prompt. try “if it’s past 10 am london time, skip the morning briefing.”

## do i need another app for a weekly report?

**no. if you already pay for claude, use cowork for the google drive report.** [1]

if you want the same schedule on another ai, dusk bot lets each bot use claude, chatgpt, gemini or grok and keep its own routines. we make it. it’s a desktop app, and each bot has its own job and memory. [5] [9]

ask a bot to review new product briefs every monday. its routine card shows upcoming runs. open the routine in that bot’s side panel to see recent runs or choose **run now**. [5]

local routines need dusk bot open and your computer awake. dusk bot catches up once if you return less than 12 hours late. reopen at 9 pm and it skips an 8 am briefing. [5]

dusk cloud runs the briefing on time. plus costs $20 a month for personal use. [5] [10] before [changing schedulers](https://dusk.bot/scheduled-ai-tasks), review your ai provider’s terms and usage limits for unattended work.

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

in dusk bot, the switch beside each routine pauses that job. the inbox in this example uses demo data.

## questions

### can i schedule claude tasks on my phone?

yes. open **scheduled** in claude on iphone or android. web and mobile support pro, max and ultra. team access is in beta. on enterprise, an owner has to enable it. [6] all five paid plans include scheduling on claude desktop for macos, windows and linux (beta). claude free doesn’t include scheduling. [1] [7]

### do i need to recreate a cowork task i scheduled before 6 october 2026?

usually, no. on pro, max and ultra, claude desktop automatically moved eligible schedules to the cloud. [6] if the task still uses a local folder, leave the computer awake and claude desktop open. some tasks stay local, including those tied to a project saved on your computer. [8]

### are claude code routines the same as scheduled tasks?

yes. anthropic renamed claude code routines to cloud scheduled tasks. the old name still appears in the web address. local desktop tasks and `/loop` are separate ways to repeat work. [2] [4]

### can a claude scheduled task read my linked personal finance accounts?

no. claude cowork excludes accounts linked through personal finance from scheduled runs, even if you can use them in a conversation. [1]

## sources

1. [anthropic: cowork scheduling](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 28 december 2026
2. [anthropic: code cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
3. [anthropic: desktop tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks), checked 28 december 2026
4. [anthropic: session scheduling](https://code.claude.com/docs/en/scheduled-tasks), checked 28 december 2026
5. [dusk bot: routines](https://dusk.bot/docs/routines)
6. [anthropic: cowork on web, desktop and mobile](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), checked 28 december 2026
7. [anthropic: claude plans and pricing](https://claude.com/pricing), checked 28 december 2026
8. [anthropic: cowork task setup, approvals and moving tasks to the cloud](https://claude.com/docs/cowork/scheduled-tasks), checked 28 december 2026
9. [dusk bot: jobs and memory](https://dusk.bot/docs/bots)
10. [dusk bot: plans and billing](https://dusk.bot/docs/account-and-billing)

## read next

- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**what are the best claude skills to install?** four of these are already in claude.](https://dusk.bot/guides/best-claude-skills)
- [**how much does claude cowork cost?** pro includes cowork for $20 a month.](https://dusk.bot/guides/claude-cowork-pricing)
- [**do i need claude design or a claude design skill?** a canvas to edit or rules to reuse.](https://dusk.bot/guides/claude-design-skill)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
