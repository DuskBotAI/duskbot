---
title: "Read Slack channel history with AI before your handover"
description: "Catch up on a Slack channel for the dates you missed. Get announcements in order, with threads flagged when their replies need a separate read."
url: https://dusk.bot/integrations/slack/fetch-conversation-history
---

# read a stretch of slack channel history with ai

**come back from holiday knowing what the team announced.** name a slack channel or direct conversation and the dates you missed.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/slack/fetch-conversation-history#how-made)

a bot reads the main timeline your account can access and brings back a recap. thread replies need their own read, so ask it to flag those. read only access keeps the catch-up from changing slack.

## fetch conversation history, in plain words

**get the week's announcements without scrolling the whole channel.** give the bot a conversation and a date window. it finds the place and narrows the timeline by time.

a parent message shows whether replies exist. a separate thread read gets those replies, including decisions made after the announcement. ask for a timeline recap first and open the flagged threads next.

looking for one phrase rather than a date window? [search messages](https://dusk.bot/integrations/slack/search-messages) instead. need a recap posted later? [schedule it](https://dusk.bot/integrations/slack/schedule-message).

## a routine to copy

paste this into a chat with your bot

```
each saturday at 10:45, read the past week's main timeline in harborflint-dispatch on slack. list announced collection times and changed pickup locations here, with posting times. flag messages that have thread replies. don't treat the parent message as final until you read those replies separately. never post, react or edit anything in slack.
```

**when**

saturdays at 10:45

**needs**

slack connected as read only for channel lookup and conversation history

what comes back looks like this (an example)

```
harborflint dispatch timeline
- beatriz announced a friday pickup at the north gate.
- hugh posted a revised collection window. its replies remain unread.
open that thread before treating the window as final.
```

## good jobs for it

- **catch the announcements you missed on holiday.** keep the summary within those dates.
- **rebuild an outage timeline.** pick which threads need a closer read next.
- **prepare a handover.** read the recent timeline of a direct conversation you can access.
- **start the monday sync from the right place.** read the channel since friday evening, then open the busy threads.

## before it runs

dusk bot counts **Fetch conversation history** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Slack asks for to run it: `channels:history`, `groups:history`, `im:history`, `mpim:history`.

## how to start

1. connect slack as **read only** for this bot.
2. name the channel or conversation. confirm the account can open it.
3. give the time window. decide whether to allow a separate thread read too.
4. try a dated extract. schedule it when the coverage looks right; find later runs in **automations**.

## limits worth knowing

- **history leaves thread replies out.** the bot reads those separately.
- **busy channels need several batches.** keep reading until the whole week is covered.
- **keep going while slack says more history remains.** it can return fewer messages than requested before reaching the end.

## the details it works from

| input | required | what it is |
| --- | --- | --- |
| `channel` | yes | The ID of the public channel, private channel, direct message, or multi-person direct message to fetch history from. |
| `limit` | no | Maximum number of messages to request in this single Slack API call (1-1000). |
| `cursor` | no | Pagination cursor from `response_metadata.next_cursor` of a previous response. |
| `latest` | no | End of the time range of messages to include in results. |
| `oldest` | no | Start of the time range of messages to include in results. |
| `inclusive` | no | When true, includes messages at the exact 'oldest' or 'latest' boundary timestamps in results. |

from composio's catalog for Slack (action `SLACK_FETCH_CONVERSATION_HISTORY`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in Slack

- [update a message](https://dusk.bot/integrations/slack/update-a-slack-message)
- [add reaction to message](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [add list item](https://dusk.bot/integrations/slack/create-slack-list-item)
- [list unread channel messages](https://dusk.bot/integrations/slack/list-unread-channel-messages)
- [schedule message](https://dusk.bot/integrations/slack/schedule-message)
- [search messages](https://dusk.bot/integrations/slack/search-messages)
- [send message](https://dusk.bot/integrations/slack/send-message)

[everything a bot can do in Slack](https://dusk.bot/integrations/slack)

## try it in 2 minutes

1. connect slack as read only
2. name one channel and yesterday's date window
3. ask for the main announcements and unread threads
4. open one flagged thread before acting on its parent message

ask for 'timeline only, unread threads flagged' when you want a quick first pass.

## what it looks like

before

```
stellan asks for #launch from tuesday to thursday.
the channel has 380 messages in that window.
```

after the bot

```
messages read in 4 batches.
12 announcements summarised.
3 have replies worth opening.
replies themselves not included yet.
```

an illustration with made-up names and numbers.

## mistakes people make

**treating the first announcement as the final decision**

read its replies. the plan might have changed there.

**stopping when a batch looks short**

ask whether slack has more history to return.

**expecting thread replies in the timeline**

this read returns the main channel only. replies need a separate thread read.

## before you act on the recap

- the channel and dates match
- the bot covered the whole time window
- unread threads have visible flags
- you read the replies behind any final decision

## questions

### why did the summary miss a reply inside a thread?

**history returns the main timeline only.** the bot needs the separate conversation-replies action for the thread under a message.

### can it read private channels and direct messages?

**yes, where the connected account has access.** those conversation types work. it cannot open conversations outside that account's reach.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**an end-of-day digest of the slack channels you choose** read the decisions, then follow the thread.](https://dusk.bot/routines/slack-channel-digest)
- [**correct the slack message people already have** one existing message, corrected carefully.](https://dusk.bot/integrations/slack/update-a-slack-message)
- [**a slack assistant that finds the decision in the thread** catch up without losing the thread.](https://dusk.bot/integrations/slack)
- [**claude code from telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**let a bot acknowledge a slack message with a reaction** an acknowledgement with an agreed meaning.](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [**turn a request into a slack reminder** a reminder with a clear recipient.](https://dusk.bot/integrations/slack/create-a-reminder)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
