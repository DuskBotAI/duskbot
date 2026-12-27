---
title: "Add Slack List items with AI, with the right fields"
description: "Turn a specific request into a Slack List row with a bot. Give the list link and say what goes in each column, or create a subtask under an existing item."
url: https://dusk.bot/integrations/slack/create-slack-list-item
---

# put a new row in the slack list you chose

**rescue the repair request before channel scroll buries it.** a bot adds a slack list item with starting values, copies an existing row or creates a subtask.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/slack/create-slack-list-item#how-made)

give the list link and columns to fill. ask for a row preview before creation: this counts as a write, so the sending setting won't pause it for you.

## what it does

**a list row keeps a request out of channel scroll.** paste the list link and say what belongs in each column. the bot creates the row with those starting values. this action doesn't post a channel message.

for a subtask, name its parent row. for a copy, name the original and the values to replace. the connection handles slack's rich text for ordinary text values.

see also: [slack channel digest](https://dusk.bot/routines/slack-channel-digest)

## when you would use it

- **capture the repair request.** add the facilities problem and the location you gave.
- **split a packing job.** create a subtask beneath the existing event-preparation row.
- **reuse the setup structure.** copy a checklist row and replace its title for the new session.

## try it

paste this into a chat with your bot

```
every weekday at 15:25, read today's messages in the alderwick hall facilities-intake slack channel. use requests marked ready for list there.

compare them with the repairs list and skip requests already represented. show proposed rows here before adding anything. after i approve, create those rows and report which ones succeeded. stop on an uncertain match. leave unknown owners blank. never copy yesterday's requests or post a channel message.
```

**when**

weekdays at 15:25

**needs**

slack read and write; channel and list reads plus list creation; connect an account that can edit the list

what comes back looks like this (an example)

```
alderwick hall repairs preview
request: replace meeting room door sign
location: west corridor
owner: blank

row ready for review.
```

see also: [create slack canvas in slack](https://dusk.bot/integrations/slack/create-slack-canvas)

## set it up

1. **connect an account that can edit the list.** give this bot slack read and write.
2. **map one request.** paste the list link, name the columns and ask for a row preview only.
3. **leave gaps visible.** say which fields may stay blank and which missing details should stop the job.
4. **open one new row.** read its cells before scheduling daily intake.

## how dusk bot handles it

dusk bot counts **Create Slack List item** as a change: it alters something in Slack, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Slack asks for to run it: `lists:write`.

## where it stops

- **the account needs list access.** channel membership alone doesn't promise it can edit this list.
- **values must fit their columns.** dates belong in date columns. preview the mapping before creation.
- **duplicates still become rows.** compare today's marked requests with existing entries before adding more.

## more a bot can do in Slack

- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [list unread channel messages](https://dusk.bot/integrations/slack/list-unread-channel-messages)
- [update a message](https://dusk.bot/integrations/slack/update-a-slack-message)
- [add reaction to message](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [read conversation history](https://dusk.bot/integrations/slack/fetch-conversation-history)
- [schedule message](https://dusk.bot/integrations/slack/schedule-message)
- [search messages](https://dusk.bot/integrations/slack/search-messages)
- [send message](https://dusk.bot/integrations/slack/send-message)

[everything a bot can do in Slack](https://dusk.bot/integrations/slack)

## mistakes people make

**inventing an owner to fill the row**

leave ownership blank or ask. an empty cell beats assigning the wrong person.

**copying a row with old values intact**

name the values to replace. a new title alone can leave yesterday's details behind.

one request per row makes the next action clearer. put packing details beneath it as subtasks when needed.

## questions

### can it add a subtask instead of a top-level row?

**yes, name the parent row.** the bot can attach the new entry beneath it.

### does adding a list row count as sending a slack message?

**it counts as a write.** ask for a review in the routine itself; the sending setting does not pause list creation.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**how to connect claude code to telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**an asana assistant for the work between tasks** find the work holding up the handoff.](https://dusk.bot/integrations/asana)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
