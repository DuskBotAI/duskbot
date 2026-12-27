---
title: "Do Claude scheduled tasks run when your laptop is asleep?"
description: "Cowork and Claude Code cloud tasks run with the laptop asleep. Desktop tasks and /loop do not. Which plans have them, how often they run, and fixes."
url: https://dusk.bot/guides/claude-scheduled-tasks
---

# claude scheduled tasks: do they run with your laptop asleep?

**yes, if they are cowork tasks or claude code cloud tasks.** both run on anthropic's computers, so your laptop can be asleep.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/guides/claude-scheduled-tasks#how-made)

no, if they are claude code desktop tasks or a `/loop`: those need the computer awake and the app or session open. you need a paid plan, from pro at $20 a month. a cowork task that uses a folder on your computer still needs it awake.

## current cowork schedules keep going remotely

**your current cowork schedule can run while you sleep.** saved prompts run remotely on a schedule or on demand. pro, max, ultra, team and enterprise support them; free does not. [1]

manual setup offers hourly, daily, weekly, weekdays and manual. each run starts its own cowork session and can use connectors, skills and plugins. [1]

on pro, max and ultra, scheduled tasks you made on your computer moved to the cloud automatically. one that uses a folder there still needs it awake and claude desktop open. scheduled tasks cannot use linked personal finance accounts. [1]

see also: [muse vs claude](https://dusk.bot/vs/muse-vs-claude)

## claude code has three other meanings of schedule

**pick the schedule that can reach your work.** claude code offers cloud, desktop and loop, each with its own behaviour. [2] [3] [4]

- code cloud schedules, formerly routines, package prompts, repositories and connectors
- local tasks in the desktop app need the app open and computer awake
- `/loop` repeats a prompt inside an open code session

loop needs the machine on and has a minimum interval of one minute. [4] the [code routines guide](https://dusk.bot/guides/claude-scheduled-tasks) covers cloud setup and its separate limits.

see also: [claude code for marketing](https://dusk.bot/guides/claude-code-for-marketing), [claude code scheduled tasks](https://dusk.bot/guides/claude-code-routines)

## match your plan to where you want to work

**see which features your plan gives you on the phone.** as of 12 november 2026, cowork web and mobile support pro, max, ultra and team. team access is beta. [6]

claude desktop supports macos, windows and linux beta on all paid plans. schedules support pro, max, ultra, team and enterprise. [1] [6]

new pro, max and ultra cowork tasks run in the cloud. the local-only option went away on 6 october 2026. [6] try the task with its source files before leaving it unattended.

## ten jobs that have a reason to repeat

**put the work that changes on a schedule.** point these prompts at a connected app or a folder the task can read.

1. monday: read new product briefs in the brief folder. list three open questions per brief.
2. mornings: read new experiment results in the tracker. suggest one next test per result.
3. friday: find conflicting dates in the current milestone sheet.
4. weekdays: read new policy drafts in the review folder. explain one unclear clause per draft.
5. sunday: read changed business-plan files. challenge one changed assumption.
6. tuesday: read new interview notes. suggest one unanswered customer question.
7. monthly: find active project constraints that need a fresh decision.
8. thursday: read new pitch drafts. suggest a simpler opening for each.
9. evenings: read the current study file. test me on vocabulary still marked for practice.
10. wednesday: read new documents awaiting review. propose a short checklist for each.

name the source and output length. tell it what to do if files are missing. if nothing changed, ask for one quiet line.

## diagnose before moving the job

**find the failed step before rebuilding the setup.** open the task's schedule, time zone and usage account. local jobs need the host and app awake. for a cloud job, look at the remote run.

in dusk, ask a named bot for a routine. its card shows upcoming runs, and the bot's side panel shows past ones. local dusk routines still need an awake host. [5]

provider terms and usage allowances follow you between schedulers. read current terms before unattended work. the [scheduler comparison](https://dusk.bot/scheduled-ai-tasks) helps once you know which failure you need to fix.

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

a bot's routines sit beside its chat, each with its own switch. demo data.

## try it in 2 minutes

1. open the task that missed a run
2. identify cowork, code cloud, desktop local or loop
3. read its next run and time zone; try opening its source
4. run one small test before changing hosts

## mistakes people make

**fixing sleep settings for a remote task**

identify the task type before changing the laptop.

**repeating the same old brief every week**

point the job at new or changed records and add a quiet rule.

## questions

### can a scheduled task use my personal finance accounts?

**no, not through scheduled tasks.** anthropic excludes linked personal finance accounts as of 12 november 2026. access elsewhere in claude does not carry over. [1]

### why are claude scheduled tasks not working when my laptop sleeps?

**a local task needs that laptop.** code desktop needs the app open and computer awake. current cowork and code cloud schedules run remotely; a cowork task tied to a folder on your computer still needs it awake. [1] [2] [3]

### are claude code routines and scheduled tasks different?

**code cloud routines changed names.** as of 12 november 2026, they are cloud scheduled tasks. that does not make them cowork tasks or session loops. [2] [4]

## sources

1. [anthropic: cowork scheduling](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 28 december 2026
2. [anthropic: code cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
3. [anthropic: desktop tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks), checked 28 december 2026
4. [anthropic: session scheduling](https://code.claude.com/docs/en/scheduled-tasks), checked 28 december 2026
5. [dusk bot: routines](https://dusk.bot/docs/routines)
6. [anthropic: cowork on web, desktop and mobile](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), checked 12 november 2026

## read next

- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**how much does claude cowork cost?** pro includes cowork for $20 a month.](https://dusk.bot/guides/claude-cowork-pricing)
- [**how do i use claude code from my phone?** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
