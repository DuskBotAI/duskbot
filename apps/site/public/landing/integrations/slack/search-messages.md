---
title: "Search Slack with AI: track down a specific message"
description: "Search Slack by phrase, person, channel or date with a bot. Get a focused set of matches and understand why a search hit is only part of a thread."
url: https://dusk.bot/integrations/slack/search-messages
---

# find the slack message behind a question

**find the promise before you walk into the supplier call.** give the bot a phrase, person, slack channel or date.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/slack/search-messages#how-made)

it searches by relevance or time and gathers more results when needed. use the match to open the thread: a later reply may have changed the deal. searching leaves slack alone.

## what it does

**start with the phrase you half remember.** add the channel, person or month if you know them. the bot returns matching wording with its author and time. ask for oldest first to trace the first mention.

then read the conversation. search and thread reading are separate actions, and later replies can turn a promising offer into a rejected one.

want the whole stretch around a hit? [fetch the conversation history](https://dusk.bot/integrations/slack/fetch-conversation-history) for that window. found the answer someone needed? [reply with send message](https://dusk.bot/integrations/slack/send-message) once you approve it.

## when you would use it

- find the first proposal for a supplier discount
- locate the missing-adapter message in the equipment channel
- collect mentions of the old product name before a rename
- trace a delivery promise inside a known date window

## try it

paste this into a chat with your bot

```
each wednesday at 14:35, search #vendor-terms for freight surcharges mentioned in the previous seven days. show the matches oldest first here, with author, date and exact relevant words. read matching threads separately when replies could change the meaning. report failed reads. never post a reply or call a proposed price an agreed one.
```

**when**

wednesdays at 14:35

**needs**

slack with read only for message search and thread reading

what comes back looks like this (an example)

```
freight surcharge discussion
- ren, hollow pine supply, monday: proposed a winter surcharge
- leonie, tuesday: asked whether it covers returns
replies returned: still discussing it; no agreement found.
```

## set it up

1. connect slack and give the search bot read only.
2. give a phrase plus a channel or person. see whether the first matches fit.
3. choose relevance or date order. ask for more results if the first batch leaves gaps.
4. schedule the recurring search and read its next runs on the routine card.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `query` | yes | Search query supporting various modifiers for precise filtering: **Location Modifiers:** - `in:#channel-name` - Messages in specific channel - `in:@username` - Direct messages with user **User Modifiers:** - `from:@username` - Messages from specific user |
| `page` | no | Page number for manual pagination control. |
| `sort` | no | Sort results by `score` (relevance) or `timestamp` (chronological). |
| `count` | no | Without auto_paginate: Number of messages per page (max 100). |
| `cursor` | no | Cursor for cursor-mark pagination. |
| `team_id` | no | ID of the Slack workspace (team) to operate on, e.g. |

from composio's catalog for Slack (action `SLACK_SEARCH_MESSAGES`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Search messages** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Slack asks for to run it: `search:read`.

## where it stops

- **the first batch may be incomplete.** ask for all matches when the count matters.
- **connect the account that can see the conversation.** search cannot reveal private messages outside its access.
- **a sleeping laptop cannot start the search.** leave dusk running on an awake machine or use dusk cloud.

## more a bot can do in Slack

- [add reaction to message](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [list unread channel messages](https://dusk.bot/integrations/slack/list-unread-channel-messages)
- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [add list item](https://dusk.bot/integrations/slack/create-slack-list-item)
- [read conversation history](https://dusk.bot/integrations/slack/fetch-conversation-history)
- [schedule message](https://dusk.bot/integrations/slack/schedule-message)
- [send message](https://dusk.bot/integrations/slack/send-message)
- [update a message](https://dusk.bot/integrations/slack/update-a-slack-message)

[everything a bot can do in Slack](https://dusk.bot/integrations/slack)

## what it looks like

an invented example, with made-up names.

before

```
in #vendor-terms, falk proposes a freight surcharge.
a search for "surcharge" finds that message.
```

after the bot

```
search result: falk proposed a surcharge.
later reply: rejected.
the returned conversation contains no agreed surcharge.
```

an illustration with made-up names and numbers.

## try it in 2 minutes

1. connect slack with read only access
2. ask for one phrase in a named channel during the last week
3. open the matching thread before treating the message as an answer

the reply that changes everything is often one message below the search hit.

## mistakes people make

**quoting the proposal as the final price**

read the replies. later messages may change or reject it.

**asking for the oldest mention but accepting relevance order**

say "oldest first" and compare the dates.

## questions

### can i search only messages from one person?

**yes.** name the person and the bot can narrow by sender. it can also narrow by channel and dates.

### can it find the oldest mention instead of the best match?

**yes, ask for oldest first.** sorting by relevance can put a newer message at the top.

### does searching slack tell me whether the question was answered?

**follow the match into its thread.** the replies tell you whether anyone answered the question.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**let a bot acknowledge a slack message with a reaction** an acknowledgement with an agreed meaning.](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [**a slack assistant that finds the decision in the thread** catch up without losing the thread.](https://dusk.bot/integrations/slack)
- [**claude code from telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**an end-of-day digest of the slack channels you choose** read the decisions, then follow the thread.](https://dusk.bot/routines/slack-channel-digest)
- [**turn a request into a slack reminder** a reminder with a clear recipient.](https://dusk.bot/integrations/slack/create-a-reminder)
- [**put a new row in the slack list you chose** one request, placed in its list.](https://dusk.bot/integrations/slack/create-slack-list-item)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
