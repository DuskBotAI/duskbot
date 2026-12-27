---
title: "Scheduled AI tasks: ChatGPT, Claude, Gemini and Grok compared"
description: "How many scheduled tasks ChatGPT, Claude, Gemini and Grok Bot allow, how often they run, whether your laptop can be shut, and which one suits your job."
url: https://dusk.bot/scheduled-ai-tasks
---

# scheduled ai tasks: which app, how many, and what it costs

chatgpt, claude, gemini and grok bot can all run a prompt on a schedule in the cloud, with your laptop shut.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/scheduled-ai-tasks#how-made)

for free, use chatgpt (3 tasks, once a day each) or gemini (10 schedules). for hourly work, use claude or chatgpt on a paid plan. for a job that needs a browser, use grok bot from $30 a month. the table has the limits.

## the limits side by side

each row comes from that company's own page, read on 28 december 2026.

|  | how many | how often | cheapest plan | laptop can be shut? |
| --- | --- | --- | --- | --- |
| chatgpt scheduled tasks [1] | 3 free and go, 5 plus, 10 business, 15 pro | once a day on free; hourly on eligible paid plans | free | yes |
| claude scheduled tasks (chat and cowork) [2] [3] | no number given | hourly, daily, weekdays or weekly | pro, $20 a month | yes, unless it uses a folder on your computer |
| claude code cloud tasks [4] [3] | counts toward your plan's usage | hourly at most, or on a github event or api call | pro, $20 a month | yes |
| gemini schedules [5] | 10 active | daily, weekly, monthly | no paid plan named; still rolling out | yes |
| grok bot routines [6] [7] | 50 per bot | every 5 minutes at most, or on an event | x premium, $30 a month | yes |
| dusk bot routines [8] [9] | no plan limit listed | any schedule you ask for | free on your computer; $20 a month hosted | only on dusk cloud or your own server |

see also: [claude code scheduled tasks](https://dusk.bot/guides/claude-code-routines)

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

a bot's routines sit beside its chat, each with its own switch. demo data.

## pick by the job

- **a morning digest from the web:** chatgpt or gemini, free. gemini writes it up to an hour early, so avoid it for prices or live scores. [5]
- **a report built from your files and apps:** claude. it can make the document as well as the summary.
- **anything in a code repository:** claude code cloud tasks. they start from a fresh copy of the repo and can react to a pull request. [4]
- **clicking through a website that has no app connection:** grok bot, or a dusk bot with its own desktop.
- **a job that should remember last week's answer and your corrections:** a bot with memory. that's grok bot or dusk bot.

## write a task that stays useful

four things turn a nice demo into something you still read in march:

1. **a source that changes.** "read new files in this folder" beats "give me marketing tips".
2. **a shape.** "five lines, link on each."
3. **a quiet rule.** "if nothing changed, say so in one line."
4. **a limit.** "don't send, delete or book anything."

```
every weekday at 8, read what's new in the proposals folder since yesterday.
for each: who it's from, the deadline, and one question it leaves open.
if there's nothing new, just say "nothing new".
don't edit or send anything.
```

run it by hand once. fix the wording, then schedule it.

## why a scheduled task didn't run

| what happened | usual cause |
| --- | --- |
| nothing arrived at all | the computer was asleep, or the app was closed. applies to local tasks and dusk bot on your own computer |
| it ran late | chatgpt may start up to 5 minutes either side of the time, and delivery can lag [1] |
| the news was old | gemini prepared it in the hour before [5] |
| it stopped after a few weeks | gemini turns off schedules it thinks you've stopped using [5] |
| it's stuck | it's waiting for you to approve something |
| wrong hour | the time zone. grok bot uses the one in settings, under bot [6] |

## local or cloud: ask this first

claude code has three schedulers and the names confuse everybody. **cloud** tasks run on anthropic's machines, once an hour at most. **desktop** tasks run on yours, and only while it's awake with the app open. **/loop** lasts as long as the session you typed it in. [10] [the claude guide](https://dusk.bot/guides/claude-scheduled-tasks) compares them.

if the job has to happen, choose cloud. if it needs files that only exist on your computer, choose local and accept that a shut lid means a missed run.

## scheduling in dusk bot

say it in the chat: "every weekday at 8, summarise my inbox." a card shows the schedule and next runs, with edit, pause and undo. the bot's side panel lists its routines and their recent runs. [8]

on your own computer, a run missed by less than 12 hours happens once when you're back. older ones are skipped. on [dusk cloud](https://dusk.bot/pricing) they run on time. [8]

it uses the ai you already pay for, so ten routines a day eat into that plan. if chatgpt's or gemini's scheduler already does the job, keep it.

see also: [ai routine](https://dusk.bot/glossary/ai-routine)

**an 8am routine in dusk bot**

**on your own computer**

1. **11pm** the computer sleeps
2. **8am** the routine is missed
3. **10am** you're back, and it runs once

**on dusk cloud**

1. **11pm** your computer can be off
2. **8am** it runs on time
3. **10am** the result is in the chat

a run missed by more than 12 hours is skipped.

## questions

### which ai can run scheduled tasks for free?

chatgpt's free plan allows 3 active tasks, each once a day at most. gemini allows 10 schedules and its help page names no paid plan. dusk bot is free on your own computer while it's awake. [1] [5] [9]

### can ai run a task every hour?

yes. chatgpt on an eligible paid plan, claude's scheduled tasks and grok bot can all run hourly. grok bot goes down to every five minutes. [1] [2] [6]

### can claude run scheduled tasks when my computer is off?

yes, on any paid plan, as long as the task doesn't need a folder on your computer. [2]

### can a scheduled task send emails for me?

some can, if you connect your mail and allow it. ask for drafts first. an unattended task that sends is the hardest kind of mistake to take back.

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

## read next

- [**how many scheduled tasks can you have in chatgpt?** one weekday briefing uses one slot.](https://dusk.bot/guides/chatgpt-scheduled-tasks)
- [**gemini scheduled actions: how to set one up, and the limit of 10** 10 schedules, ready up to an hour early.](https://dusk.bot/guides/gemini-scheduled-actions)
- [**grok bot routines: how to schedule a task, and what it costs you** one message, every morning, laptop shut.](https://dusk.bot/guides/grok-tasks)
- [**which apps can use your chatgpt, claude, gemini or grok subscription?** what each plan allows, with the date.](https://dusk.bot/guides/apps-that-use-your-ai-subscription)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how much does claude cowork cost?** pro includes cowork for $20 a month.](https://dusk.bot/guides/claude-cowork-pricing)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
