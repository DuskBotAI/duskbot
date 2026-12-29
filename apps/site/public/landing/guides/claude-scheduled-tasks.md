---
title: "Do Claude scheduled tasks run with your laptop closed?"
description: "Set up a weekly report in Claude Cowork and test it with the desktop app closed. See which Claude Code tasks catch up after your laptop wakes."
url: https://dusk.bot/guides/claude-scheduled-tasks
---

# which claude scheduled tasks run with your laptop closed?

**claude cowork and claude code can run cloud schedules with your laptop closed**. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/claude-scheduled-tasks#how-made)

local schedules in claude code desktop and cowork schedules that use a local folder need the computer awake and the app open. [1] [3] a local `/loop` needs a running session. [4] as of 30 december 2026, scheduling starts with claude pro at $20 a month or $200 a year. [7]

## which claude schedule should i use?

**use cowork for a weekly report from google drive and claude code for a github review.** claude code lists cloud and local tasks together under **scheduled** in the desktop app. [1] [3]

| schedule | can the laptop sleep? | how often can it run? |
| --- | --- | --- |
| claude cowork [1] [8] | yes for cloud tasks using files in your claude account. a local folder needs an awake laptop with claude desktop open | hourly, daily, on weekdays or weekly. choose manual to run on demand |
| claude code cloud [2] [3] | yes, even if you set it up in the desktop app | once an hour at most on a recurring schedule |
| claude code desktop, local [3] | no. keep claude desktop open | up to once an hour in the form, or every minute if you ask claude |
| claude code `/loop` [4] | no, the local session must keep running | as often as every minute, between replies |

## what does “require this computer” mean in claude cowork?

**the task can only run while your computer is awake and claude desktop is open.** choosing a local folder turns on **require this computer**. if your organisation has **computer access** turned off, you won’t see that option. [1] [8]

moving a task to the cloud leaves its folders on your laptop. **after the move, claude can read and change files there and run commands on them without asking, in any approval mode.** deleting a file there still needs your approval. [8] give the task a separate folder with only the files you intend it to touch.

for an overnight report, give cowork a link to the spreadsheet through the [google drive connector](https://dusk.bot/guides/claude-connectors). if you ask claude to open the sheet in your browser, you’ll need claude desktop running again. [6] [8]

on 6 october 2026, anthropic removed **only on your computer** for new cowork tasks on pro, max and ultra. claude desktop automatically moved eligible schedules to the cloud on those plans. [6] on team and enterprise, the move depends on your organisation’s cloud settings. [1]

## how do i schedule a weekly report in claude cowork?

**ask for the report in a conversation and say when you want it.** if you still see separate **chat** and **cowork** options, open [scheduled](https://claude.ai/scheduled-task), select **new task**, then **create with claude**. [1]

1. connect google drive. choose two non-sensitive files where you know one date differs. paste this request with links in place of the bracketed text. `every friday at 8 am london time, compare milestone dates in [product brief] and [delivery tracker] using google drive. if a file won’t open, name it and stop. otherwise, link both files in the report. list up to five milestones where the dates disagree. show both dates for each. if all dates match, say so in one line. leave both files unchanged.`
2. answer claude’s questions. review the name, schedule and instructions, then select **schedule**. open the task to review its approval mode. tasks claude creates start in **auto** if your organisation allows it. [1] [8]
3. quit claude desktop. open **scheduled** on the web and run the task on demand. select the run to read the report. [1] [6]

look for the mismatch you already know about. for example, if the brief says 14 may and the tracker says 21 may, the report should show both dates beside the same milestone. if it says the dates agree, follow the links to see which versions it read.

see also: [claude chat vs cowork](https://dusk.bot/vs/claude-chat-vs-cowork)

**how to judge the first friday report**

**schedule looks good**

- both links open
- one milestone shows 14 may and 21 may

**investigate**

- a date is missing
- the link opens an old copy

**pause the task**

- it reports a match despite the different dates
- it edited either source

use the dates from your own sample files when you repeat this test.

## why aren’t my claude cowork scheduled tasks working?

**open scheduled to see whether the task started.** compare the last run with the next one due. [1]

- **no run.** look for a paused task. if you chose **manual** for the frequency, switch to a recurring schedule. [1]
- **wrong files.** each run starts a fresh cowork session with access to your connectors, skills and plugins. put the links and date range in the saved instructions. [1] [8]
- **incomplete report.** if a connector tool is set to **always ask**, claude may wait for you or finish without that tool. your organisation can require approval on every run. tools marked as needing a person get skipped. [1] [8]
- **missing web page.** in manual approval mode, include the exact address. claude can also follow links it finds through a search or a page it already fetched. [8]

edit the task on the web or desktop. pause it if you need time to investigate. deleting it can remove past results too. [8]

## how do i schedule a code review in claude code?

**for a github repository, type `/schedule` in claude code or open [cloud scheduled tasks](https://claude.ai/code/routines).** choose the repository and keep only the connectors the review needs. save a schedule and a prompt like this one. [2]

```
daily at 8:07 am london time, review pull requests merged on the previous calendar day in london. flag changes to sign-in that lack a matching test. link to the pull request and name the test you’d add. don’t post comments or change files.
```

**why 8:07?** cloud runs set for the hour can start several minutes late. [2] if yesterday’s run started at 8:01 and today’s at 8:07, “the past 24 hours” would miss a merge at 8:04 yesterday. using calendar days keeps it in today’s review.

select **run now**, then open the session under **history**. if the next review is due at the wrong hour, look at the time zone. presets use local time. a five-field cron schedule without a time zone uses utc. [2]

for files that only exist on your laptop, open **scheduled** in the **code** tab and choose **new task**. under **advanced settings**, open **general** and turn on **only on this computer**. if you see a choice of local or cloud, pick **local**. [3]

## can claude code run a task every 15 minutes?

**yes, ask claude in a local desktop session to set it up.** the form rejects intervals under an hour. for a short wait in the terminal, try `/loop 15m tell me whether the build has finished` and keep the session running. [3] [4]

as of 30 december 2026, a recurring cloud schedule can run once an hour. the **100 scheduled runs per hour** limit covers your whole account. extra scheduled runs wait until that limit resets. runs also use your plan allowance. [2]

if you want a review whenever someone opens a pull request, use a github event. the [claude code routines guide](https://dusk.bot/guides/claude-code-routines) covers other ways to start a cloud task, including api calls. [2]

see also: [claude code for marketing](https://dusk.bot/guides/claude-code-for-marketing)

## will claude catch up when i reopen my laptop?

**claude code desktop catches up once per local task.** when the app starts or the computer wakes, it looks back seven days. only the most recent missed run in that window starts. [3]

say you close the laptop on sunday and open it at noon on wednesday. a daily 8 am task gets one catch-up run. if the prompt asks for yesterday’s commits, it covers tuesday. you’ll need a separate review for sunday and monday.

| what you need | what to ask for |
| --- | --- |
| a briefing before the morning meeting | “if it’s past 10 am london time, skip the briefing.” |
| a complete review after a trip | “group commits by date, from sunday through tuesday in london. show any day with no commits.” |
| an update on one build | “look up the current status of [build link]. if it finished, link to the result.” |

a restored local `/loop` skips intervals missed while the session was closed. [4] the seven-day rule applies to claude code desktop. anthropic’s [cowork scheduling guide](https://claude.com/docs/cowork/scheduled-tasks) doesn’t promise the same catch-up for **require this computer**. [8]

**three mornings away from a daily claude code review**

**local desktop schedule**

1. **mon, 8 am** the laptop sleeps.
2. **tue, 8 am** the laptop misses another run.
3. **wed, noon** only wednesday’s missed run starts when you wake the laptop.

**cloud schedule**

1. **mon, 8 am** sunday’s review is due.
2. **tue, 8 am** monday’s review is due.
3. **wed, noon** look in history for all three runs, including tuesday’s review.

example with an 8 am schedule to review the previous day. starting a run doesn’t guarantee a finished review. [2] [3]

## do i need another app for a weekly report?

**no. if you already pay for claude, use cowork for the google drive report.** [1]

if you want to run the same prompt on another ai, we make dusk bot. each bot has its own job, memory and routines. choose claude, chatgpt, gemini or grok. [5] [9] your ai provider’s terms and usage limits still apply.

ask a bot to review new product briefs every monday. its routine card shows upcoming runs. open the routine in that bot’s side panel to see recent runs or choose **run now**. [5]

a local routine needs the app open and your computer awake. by default, it catches up once if you’re less than 12 hours late. reopen at 9 pm and it skips an 8 am briefing. [5] you can change the cutoff or turn off catch-up for that routine. [11]

our [hosted computer](https://dusk.bot/docs/dusk-cloud) runs the routine even if your laptop is off. as of 30 december 2026, plus costs $20 monthly for personal use. [5] [10] [compare schedulers](https://dusk.bot/scheduled-ai-tasks) if your main constraint is how often a task can run.

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

the switch beside each routine pauses that job. the inbox in this example uses demo data.

## questions

### can i schedule claude tasks on my phone?

yes. open **scheduled** in claude on iphone or android. web and mobile support pro, max and ultra. team access is in beta. on enterprise, an owner has to enable it. [1] [6] all five paid plans include scheduling on claude desktop for macos, windows and linux (beta). [1] [6] claude free doesn’t include scheduling. [7] [8]

### do i need to recreate a cowork task i scheduled before 6 october 2026?

usually, no. on pro, max and ultra, claude desktop automatically moved eligible schedules to the cloud. [6] if the task still uses a local folder, leave the computer awake and claude desktop open. some tasks stay local, including those that run more than once an hour or use a project saved on your computer. [8]

### are claude code routines the same as scheduled tasks?

yes. anthropic renamed claude code routines to cloud scheduled tasks. the old name still appears in the web address. local desktop tasks and `/loop` are separate ways to repeat work. [2] [4]

### can a claude scheduled task read my linked personal finance accounts?

no. claude cowork excludes accounts linked through personal finance from scheduled runs, even if you can use them in a conversation. [1]

## sources

1. [anthropic: cowork scheduling](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 30 december 2026
2. [anthropic: code cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 30 december 2026
3. [anthropic: desktop tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks), checked 30 december 2026
4. [anthropic: session scheduling](https://code.claude.com/docs/en/scheduled-tasks), checked 30 december 2026
5. [dusk bot: routines](https://dusk.bot/docs/routines)
6. [anthropic: cowork on web, desktop and mobile](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), checked 30 december 2026
7. [anthropic: claude plans and pricing](https://claude.com/pricing), checked 30 december 2026
8. [anthropic: cowork task setup, approvals and moving tasks to the cloud](https://claude.com/docs/cowork/scheduled-tasks), checked 30 december 2026
9. [dusk bot: jobs and memory](https://dusk.bot/docs/bots)
10. [dusk bot: plans and billing](https://dusk.bot/docs/account-and-billing)
11. [dusk bot release notes on missed runs in 0.2.30](https://dusk.bot/changelog)

## read next

- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**which claude cowork alternative fits my files and schedule?** the report ran. did it see the new invoice?](https://dusk.bot/alternatives/claude-cowork)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**how much does claude cowork cost?** pro includes cowork for $20 a month.](https://dusk.bot/guides/claude-cowork-pricing)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
