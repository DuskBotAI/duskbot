---
title: "What is an AI routine? Give a repeat job a clear finish"
description: "Turn a recurring question into an AI routine. Choose when it starts, what a useful answer looks like, and what silence should mean."
url: https://dusk.bot/glossary/ai-routine
---

# what is an ai routine?

**an ai routine is a job you describe once and have a bot repeat.** a time or an event starts it.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · [how we made this](https://dusk.bot/glossary/ai-routine#how-made)

the useful part is the judgment you want each time, like spotting a shortage before a class. tell the bot what deserves your attention and when it can stay quiet.

## in one line

an ai routine pairs a repeatable task with a time or event that tells the bot when to do it.

see also: [always-on ai agent](https://dusk.bot/glossary/always-on-ai-agent), [background agent](https://dusk.bot/glossary/background-agent), [claude code scheduled tasks](https://dusk.bot/guides/claude-code-routines)

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

a bot's routines sit beside its chat, each with its own switch. demo data.

## an example

**florence counts bags of clay on thursdays.** here's a sample routine for her studio.

“every thursday at four, compare the clay count in the stock tab of the studio sheet with friday's class list in the same sheet. tell me here if we're short. if the count is over a week old, ask for a fresh count. otherwise, stay quiet if we have enough.”

## what makes silence useful?

**missing information deserves its own answer.** an empty shelf and a blank entry mean different things. give the routine an old count on purpose for its first run. it should flag the date. if it reports plenty of clay, fix that instruction before relying on it.

## set the rhythm in dusk bot

**text the job to your bot and read the next run on its card.** the card lets you edit, pause or undo the routine. ask which time zone it uses if the hour looks odd. [1] [2]

open the routine in the bot's side panel to see its recent runs. if you expected a shortage report and got silence, first look for a run at the right time. [1]

## when a reminder is enough

**use a calendar reminder if all you need is a nudge to count the clay.** dusk bot earns its place when someone needs to compare the count with another piece of information. if nobody records stock, a routine has nothing reliable to compare.

see also: [agent memory](https://dusk.bot/glossary/agent-memory)

## questions

### does a routine need a clock?

no. an event in a connected app can start a dusk bot routine too. choose the event when the work has to follow a change. [1]

### what do i do when the class takes a break?

pause the routine on its card. when term starts again, review the next run and update the stock and class lists before you rely on another report. [1]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: troubleshooting](https://dusk.bot/docs/troubleshooting)

## read next

- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)
- [**put a new event in google calendar by asking** a new appointment, with the details checked.](https://dusk.bot/integrations/google-calendar/create-event)
- [**how do i triage github issues with ai?** two similar reports, one useful question.](https://dusk.bot/routines/github-issue-triage)
- [**draft the weekly report from the work log in google docs** let dated notes carry the weekly report.](https://dusk.bot/routines/google-docs-weekly-report-draft)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
