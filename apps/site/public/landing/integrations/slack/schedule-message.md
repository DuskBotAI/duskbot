---
title: "Schedule Slack messages with AI for the right local time"
description: "Queue a Slack message for the start of someone else’s day. Choose the channel, thread and local delivery time before the bot schedules it."
url: https://dusk.bot/integrations/slack/schedule-message
---

# queue a slack message for later

**write it on friday. let slack deliver it when the monday shift starts.** a bot can queue a channel message, direct message or thread reply for a future time.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/slack/schedule-message#how-made)

give the destination, wording, time and time zone. once queued, slack posts it later without another yes, so review the note before scheduling.

## schedule message, in plain words

**your working day need not become someone else’s notification.** slack accepts future messages up to 120 days ahead. give your local time zone; the bot handles the conversion. delivery must still be in the future when it queues.

the connected account must belong to the destination channel. for a thread, link the original message. layout attachments mean formatting here; document uploads need another action.

find the thread to answer with [search messages](https://dusk.bot/integrations/slack). for a nudge only to yourself, a [reminder](https://dusk.bot/integrations/slack/create-a-reminder) suits better.

see also: [slack channel digest](https://dusk.bot/routines/slack-channel-digest), [openclaw on slack](https://dusk.bot/guides/openclaw-slack), [slack outages, day by day](https://dusk.bot/status/slack)

## a routine to copy

paste this into a chat with your bot

```
every friday at 14:40, prepare this note for #larkvale-studio: "please put monday’s equipment requests in the booking list".

- show the text and channel here
- propose delivery next monday at 08:45 europe/london
- wait for my agreement before scheduling

after queueing, report the confirmed delivery time here. if the result is unclear, look for the queued note before trying again. never queue a second copy blindly.
```

**when**

fridays at 14:40; monday delivery follows your review

**needs**

slack connected with read and write; membership in #larkvale-studio

what comes back looks like this (an example)

```
larkvale studio reminder
channel: #larkvale-studio
delivery: monday, 08:45 europe/london
preview ready: the booking-list reminder will enter the queue after your agreement.
```

## good jobs for it

- **respect a later shift.** queue a reminder for when colleagues start.
- **prepare workshop instructions.** schedule the reviewed text in the session thread.
- **time an office closure notice.** write it during your working day for delivery later.

## before it runs

dusk bot counts **Schedule message** as a change: it alters something in Slack, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Slack asks for to run it: `chat:write`.

## how to start

1. **allow scheduling deliberately.** connect slack with read and write for this bot.
2. **name the destination.** give the channel and local time zone. link the parent message for a thread reply.
3. **require a pause.** say "wait for my agreement before scheduling"; send approval does not cover queueing.
4. **open the queued note.** confirm its delivery time before setting a weekly reminder.

## limits worth knowing

- **past times fail.** so do dates beyond 120 days ahead.
- **private channels still need membership.** a name does not grant access.
- **link previews may still appear.** avoid links whose preview could reveal private details.

## more a bot can do in Slack

- [add reaction to message](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [update a message](https://dusk.bot/integrations/slack/update-a-slack-message)
- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [slack to-do lists](https://dusk.bot/integrations/slack/create-slack-list-item)
- [create slack canvas](https://dusk.bot/integrations/slack/create-slack-canvas)

[everything a bot can do in Slack](https://dusk.bot/integrations/slack)

## what it looks like

before

```
yvette writes at 18:40 in london.
the tidewell team in sydney starts at 9.
```

after the bot

```
scheduled for 9:00 sydney time.
channel: #tidewell-ops
confirmed time shown back in your zone.
queued only after your yes.
```

an illustration with made-up names and numbers.

## mistakes people make

**trusting "ask every time" for scheduled notes**

add a wait-for-agreement instruction. scheduling does not use send approval.

**saying "9 tomorrow" across time zones**

state the time zone and compare it with the confirmed delivery time.

## questions

### will send approval stop it from scheduling?

**no, scheduling counts as a write.** tell the bot to wait for your agreement before it queues anything.

### can it attach a document to the scheduled note?

**not through this action.** it schedules message content and layout. uploading a file takes a separate action.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**how to connect claude code to telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**which apps can i connect to grok bot?** your bots share the apps you connect.](https://dusk.bot/guides/grok-bot-connectors)
- [**how does grok bot work for teams?** private chats can use a shared login.](https://dusk.bot/guides/grok-bot-for-teams)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
