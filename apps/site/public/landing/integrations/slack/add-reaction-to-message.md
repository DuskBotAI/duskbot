---
title: "Add Slack emoji reactions with AI under clear rules"
description: "Have a bot add a specific Slack reaction to qualifying messages. Set the meaning of the emoji and learn why reaction changes do not ask first."
url: https://dusk.bot/integrations/slack/add-reaction-to-message
---

# let a bot acknowledge a slack message with a reaction

**acknowledge the handoff without adding another reply to the channel.** a bot can put an existing workspace emoji on the exact slack message you name.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/slack/add-reaction-to-message#how-made)

agree that eyes means received for review, so nobody mistakes it for approval. reactions count as writes and bypass sending approval. tell the bot to ask before reacting if you want each one reviewed.

## where it helps

- **stock handoffs:** mark a count received when it includes a location and date.
- **shift reports:** acknowledge one after checking its required details.
- **expense requests:** use eyes to mean seen, rather than approved.
- **delivery updates:** add the agreed receipt marker to the exact message.

## the short version

**the reaction belongs on one exact message.** the bot finds it through search or channel history before adding the emoji.

give the workspace emoji's name without colons. it must already exist. if the connected account already added that reaction, slack reports success. the same account cannot stack copies of its reaction.

## step by step

1. **connect the workspace.** allow read and write for this bot's reaction job.
2. **agree on the meaning.** choose an existing emoji and explain what it signals.
3. **try one message.** open the message the bot found before it reacts.
4. **watch early runs.** inspect automations. pause if incomplete reports get acknowledgements.

## send this to your bot

paste this into a chat with your bot

```
when a message arrives in #stock-handoffs, look for a completed count report with a location and count date. add eyes only to complete reports. it means received for review, not approved. tell me here which report you acknowledged. leave incomplete reports alone. never use a check mark, post a message or claim the figures are correct.
```

**when**

when a message arrives in #stock-handoffs

**needs**

slack read and write for reading messages and adding reactions

what comes back looks like this (an example)

```
conor: east loft count report, dated today
- eyes added to the report
- quantities still need review
```

## what can go wrong

- **two similar posts?** the bot should ask which one you mean.
- **custom emoji must already exist.** a new name won't create one.
- **an existing reaction counts as success.** the same account will not add a second copy.
- **slack events arrive at once.** your local bot still needs an awake computer and an open dusk app.

## permissions and asking first

dusk bot counts **Add reaction to message** as a change: it alters something in Slack, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Slack asks for to run it: `reactions:write`.

## more a bot can do in Slack

- [search messages](https://dusk.bot/integrations/slack/search-messages)
- [schedule message](https://dusk.bot/integrations/slack/schedule-message)
- [send message](https://dusk.bot/integrations/slack/send-message)
- [update a message](https://dusk.bot/integrations/slack/update-a-slack-message)
- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [slack to-do lists](https://dusk.bot/integrations/slack/create-slack-list-item)
- [read conversation history](https://dusk.bot/integrations/slack/fetch-conversation-history)
- [list unread channel messages](https://dusk.bot/integrations/slack/list-unread-channel-messages)

[everything a bot can do in Slack](https://dusk.bot/integrations/slack)

## what it looks like

before

```
conor posts an east loft count with a date. nobody knows if it reached the reviewer.
```

after the bot

```
eyes appears on that report.
meaning: received for review. figures still need review.
```

an illustration with made-up names and numbers.

## mistakes people make

**using a check mark for "received"**

choose an emoji your team won't mistake for approval.

**assuming success means a new reaction**

look at who already added that emoji.

## questions

### does adding a reaction use the message sending approval?

**no. it counts as a write.** tell the bot to ask before each reaction if you want that checkpoint.

### can i use our custom handoff emoji?

**yes, if the workspace has it.** give the exact name without the outer colons.

### will it keep stacking the same emoji on a message?

**no. the same account cannot stack copies.** slack treats an existing reaction as success.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**how to connect claude code to telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**an end-of-day digest of the slack channels you choose** read the decisions, then follow the thread.](https://dusk.bot/routines/slack-channel-digest)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**turn your handover notes into a new slack canvas** a new canvas for a specific handover.](https://dusk.bot/integrations/slack/create-slack-canvas)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
