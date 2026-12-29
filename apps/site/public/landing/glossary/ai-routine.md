---
title: "What is an AI routine? A weekly stock check you can copy"
description: "Set up a weekly stock check that flags shortages and stale figures. Learn how to tell a quiet result from a routine that missed its slot."
url: https://dusk.bot/glossary/ai-routine
---

# what is an ai routine?

**an ai routine is a job a bot repeats on a schedule or when something happens, without another prompt.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · [how we made this](https://dusk.bot/glossary/ai-routine#how-made)

for example, every thursday it can compare clay stocks with friday’s class list and tell you how many bags to order.

## in one line

a routine needs a starting signal, a source to read and a rule for when to tell you what it found.

## an example

**will there be enough clay for friday’s class?** in this example, florence keeps the stock count and the class list in the same spreadsheet. she sets aside a bag per student. here’s the message she could send.

```
every thursday at 4 pm, open the studio spreadsheet in the project folder. use the stock tab for bags of clay and the class list for this friday’s confirmed students.

if a tab is missing or unreadable, tell me which one and stop. if the count or its date is missing, or the count is over a week old, ask for a fresh count and stop.

allow one bag per student. if we’re short, tell me here how many more bags we need. otherwise stay quiet. leave the sheet alone.
```

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

a bot's routines sit beside its chat, each with its own switch. demo data.

## what should the routine do with a blank stock count?

**ask for a count. a blank cell tells you nothing about the shelf.** a zero means someone counted and found the shelf empty.

try these cases on a copy of the sheet with a class booked for friday.

| what’s in the stock tab | what you want back |
| --- | --- |
| enough bags, counted today | no alert |
| fewer bags than students, counted today | how many bags to order |
| zero bags, counted today | a bag for each confirmed student |
| a blank count or a missing date | a request for a fresh count |
| enough bags, counted over a week ago | the same request, even if the number looks reassuring |

try the last row first. if the bot says there’s plenty of clay, fix the date rule before you trust a quiet run.

## how do i set up a scheduled ai routine?

**give the bot a spreadsheet it can read, then text it the job.** in dusk bot, the desktop app we make for running ai bots, start with a test copy of the sheet in the bot’s project folder. [3] [4]

1. send the message above. read the schedule and next runs on the reply card. use **Edit** or **Undo** if needed. [1]
2. if the hour looks wrong, ask which time zone the routine uses. [2]
3. open the routine in the bot’s side panel. choose **Run now** to try it with your sample sheet before thursday. [1]

replace the test copy with the current sheet before the next run. watch the first few results. [1] if nobody updates the count, a reminder to count the clay is the better [scheduled task](https://dusk.bot/scheduled-ai-tasks).

## why didn’t i get a message?

**look for the run in the bot’s side panel.** quiet replies stay out of the starred chat and send no notification. after three failed runs in a row, the routine pauses itself and tells you once. [2] [5]

local routines stop when your computer sleeps or you close the app. [1] as of 30 december 2026, a run less than 12 hours late normally starts once when you return. older runs get skipped. [1]

you can set how late a run may start, or skip late runs entirely. [5] if the clay supplier closes before you get back, a late alert might be useless.

## can the routine run with my laptop closed?

**yes, if the bot runs on another computer that can reach the sheet.** [our cloud computer](https://dusk.bot/docs/dusk-cloud) wakes for scheduled jobs. if you share a folder, the cloud gets a read-only copy. it updates only while your computer is on. [6]

save the latest count and confirm the cloud copy has it before closing the laptop. [compare ways to run a bot while your laptop sleeps](https://dusk.bot/agents-when-laptop-closed).

see also: [agent memory](https://dusk.bot/glossary/agent-memory), [always-on ai agent](https://dusk.bot/glossary/always-on-ai-agent), [background agent](https://dusk.bot/glossary/background-agent)

**thursday’s clay check, with the sheet ready before lunch**

**the bot runs on your laptop**

1. **lunchtime** save the count
2. **4 pm** laptop asleep, no run
3. **after dinner** open the app for a late run

**the bot runs in the cloud**

1. **lunchtime** confirm the copy is current
2. **4 pm** compare stock and bookings
3. **after dinner** idle again

the local example assumes you return within 12 hours and allow late runs. [1] [5]

## questions

### can an event start an ai routine?

yes. an app that can send a webhook can start a routine at its own address. on your computer that needs **Remote access** on. another option is to tell the bot how often to look for changes in a connected app. [1]

### how do i stop the routine between terms?

choose **Pause** on the routine card. when classes resume, update the sheet and review the next run before relying on another report. [1]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: troubleshooting](https://dusk.bot/docs/troubleshooting)
3. [dusk bot docs: files and project folders](https://dusk.bot/docs/files-and-apps)
4. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
5. [dusk bot release notes on quiet replies, failed runs and late starts](https://dusk.bot/changelog)
6. [dusk bot docs: cloud routines and shared folders](https://dusk.bot/docs/dusk-cloud)

## read next

- [**which ai assistant is best for you?** what each does for $0 and where it stops.](https://dusk.bot/guides/best-ai-assistant)
- [**which ai data analyst should i use?** ask for the formula behind the total.](https://dusk.bot/guides/best-ai-for-data-analysis)
- [**how does the claude code /goal command work?** what counts as done, and when to stop.](https://dusk.bot/guides/claude-code-goal)
- [**how do i schedule a claude code routine?** what runs while the laptop sleeps?](https://dusk.bot/guides/claude-code-routines)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)
- [**put a new event in google calendar by asking** a new appointment, with the details checked.](https://dusk.bot/integrations/google-calendar/create-event)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
