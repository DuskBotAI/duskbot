---
title: "Edit a Slack message with AI using the exact message"
description: "Ask a bot to update one Slack message after finding the exact message. Review replacement wording and keep thread broadcasts under your instructions."
url: https://dusk.bot/integrations/slack/update-a-slack-message
---

# correct the slack message people already have

**fix the announcement people already bookmarked.** paste its slack link and ask the bot to read the original, then show replacement wording.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/slack/update-a-slack-message#how-made)

it can update that message instead of creating a competing announcement. edits count as writes, so sending approvals do not pause them. tell the bot to wait for your agreement before replacing the text.

## where it helps

- **keep bookmarks useful.** correct the check-in address in an existing event announcement.
- **show the current promise.** replace a status message’s old delivery time with the confirmed one.
- **keep a correction in its thread.** update a reply without broadcasting it to the channel.

## the short version

**fix the old announcement before posting a competing one.** point the bot at the message with the wrong address or deadline. have it read that text before drafting a correction.

ordinary wording uses markdown. slack’s layout blocks are another option for more complex content. choose one approach for the visible message.

attachments must already be in slack. uploading a fresh local file is a separate job.

## step by step

1. **limit the editor.** connect slack with read and write for reading and updating messages.
2. **give the message link.** ask the bot to confirm its channel and original text.
3. **require your review.** say “ask me before updating”. sending’s ask-every-time setting does not cover this edit.
4. **open the original link.** read the saved correction there. pause recurring maintenance when the announcements stop.

## send this to your bot

paste this into a chat with your bot

```
every friday at 08:50, read this week’s depot collection times in the operations tracker in google sheets. find the corresponding weekly announcements in slack’s depot collections channel. compare their times with the tracker. show each mismatch with the original message link and proposed replacement here. ask me before you change anything. update only messages i choose, using ordinary markdown with thread broadcast off. never post a second announcement or edit unrelated messages.
```

**when**

fridays at 08:50

**needs**

google sheets read only for the operations tracker; slack read and write for finding and updating messages

what comes back looks like this (an example)

```
brackley depot announcement
original: collection at 15:00, east entrance.
tracker: collection at 16:00.
proposed: collection at 16:00, east entrance.
waiting before replacing the original wording.
```

see also: [patch event details in google calendar](https://dusk.bot/integrations/google-calendar/patch-event), [claude code in chat apps](https://dusk.bot/guides/claude-code-telegram-discord-slack)

## what can go wrong

- **a channel has many messages.** read the linked original before replacing anything.
- **thread broadcasts are optional.** keep that choice off when the correction belongs only in the thread.

## permissions and asking first

dusk bot counts **Update a Slack message** as a change: it alters something in Slack, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Slack asks for to run it: `chat:write`.

## more a bot can do in Slack

- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [read conversation history](https://dusk.bot/integrations/slack/fetch-conversation-history)
- [add reaction to message](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [slack to-do lists](https://dusk.bot/integrations/slack/create-slack-list-item)
- [schedule message](https://dusk.bot/integrations/slack/schedule-message)
- [send message](https://dusk.bot/integrations/slack/send-message)
- [list unread channel messages](https://dusk.bot/integrations/slack/list-unread-channel-messages)
- [search messages](https://dusk.bot/integrations/slack/search-messages)

[everything a bot can do in Slack](https://dusk.bot/integrations/slack)

## mistakes people make

**giving only a channel name**

paste the exact message link and compare its original text.

**trusting sending settings to pause an edit**

put an ask-before-updating rule in the request.

after an edit, open the original message link. that is where the correction needs to live.

## questions

### will editing show a sending approval card?

**no automatic sending checkpoint applies.** this is a write. tell the bot to ask before updating if you need review.

### can it attach a new local file during the edit?

**only files already in slack can join the edit.** upload a new file separately first.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**an end-of-day digest of the slack channels you choose** read the decisions, then follow the thread.](https://dusk.bot/routines/slack-channel-digest)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**turn your handover notes into a new slack canvas** a new canvas for a specific handover.](https://dusk.bot/integrations/slack/create-slack-canvas)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
