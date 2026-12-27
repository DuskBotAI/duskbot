---
title: "routines / dusk bot docs"
description: "ask once and a bot does it on a schedule, or the moment something happens."
url: https://dusk.bot/docs/routines
---

# routines

ask once and a bot does it on a schedule, or the moment something happens.

a routine is a job a bot does without being asked again. you make one by saying it.

## make one by asking

- "summarise my inbox every weekday at 8."
- "check competitor prices every monday at 9 and tell me what changed."
- "remind me to send invoices on the last friday of the month."

the bot sets it up in its reply, with a card showing the schedule and the next few runs, plus **Edit**, **pause** and **Undo**. the bot's side panel lists its routines. open one for its recent runs and **Run now**; each run reports in the bot's chat.

## when something happens

a routine can look for something new and act on it. say how often to look:

- "every 15 minutes, look for new email from acme and draft a reply."
- "every 15 minutes, look for new github issues and triage them."

this needs the app to be [connected](https://dusk.bot/docs/files-and-apps#connected-apps). an app that can send a webhook can start the routine at its own address instead. on your own computer that needs remote access on.

## good routines

- **small and specific beats big and vague.** "flag invoices over €500" works better than "handle my finances".
- **say where the result goes.** "post it in the website group chat", "email it to me", "just tell me here".
- **say when to stay quiet.** "only tell me if something changed."
- **watch the first few runs** and correct it in the chat.

for whole jobs set up this way, with the message to send and the guard rails, see [use cases](https://dusk.bot/use-cases).

## your computer has to be on

routines run inside dusk bot. on your own computer, nothing runs while it's asleep or the app is closed. a run missed by less than 12 hours runs once when you're back; older ones are skipped.

for routines that must run on time, put your bots on [dusk cloud](https://dusk.bot/docs/dusk-cloud).

## when a run needs you

a routine asks before the scary stuff like any other chat. you get a notification naming the routine, and it waits for your answer.

stuck? write to [hello@dusk.bot](mailto:hello@dusk.bot) and a person answers.
