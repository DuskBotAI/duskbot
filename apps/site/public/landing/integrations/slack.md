---
title: "Slack AI assistant: find decisions without rereading it all"
description: "Use dusk bot to read Slack threads, find decisions and draft replies in chat. Try three routines with source links and clear posting limits."
url: https://dusk.bot/integrations/slack
---

# a slack assistant that finds the decision in the thread

**get yesterday's decision without spending the morning in slack.** a dusk bot searches channels, reads the replies and brings you the outcome with a source link.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/slack#how-made)

you choose the ai behind it. keep a catch-up private in dusk chat, or let it propose a reply for you to post. read-only slack access is enough for both.

## what a bot can do in Slack

**get the answer at the end of the thread.** the opening message might suggest friday; ten replies later, everyone agreed thursday. give the bot a channel and question so it reads the conversation around each match.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search messages | read | find discussion of a launch date across the messages you can access |
| Fetch conversation history | read | collect the recent conversation in one named project channel |
| Retrieve conversation replies | read | read replies before deciding whether a question is still unanswered |
| Retrieve message permalink | read | include a link back to the message behind a summary |
| List pinned items in a channel | read | read the pinned instructions before drafting a channel update |
| Lookup users by email | read | identify the teammate you mean before addressing a message |
| Search Slack files | read | locate the file shared during a discussion |
| Send message | send: emails wait for your yes, the rest can go out alone | post the wording you requested, subject to the bot's send controls |

composio, the connection service behind dusk bot's apps, lists **171 Slack actions** (version 20261101_00, read 12 november 2026 [5]). dusk bot treats 67 as reads, 8 as sends and 96 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like send message.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [reddit](https://dusk.bot/integrations/reddit)

![The Connect apps window in dusk bot, listing Gmail, Google Calendar, Google Drive, Slack, GitHub, Notion and more, each with a Connect button.](https://dusk.bot/art/shots/apps.webp?v=e6d21e90)

connect apps, in the sidebar. you sign in on each app's own page.

## more things a bot can do in Slack

- [add reaction to message](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [create slack canvas](https://dusk.bot/integrations/slack/create-slack-canvas)
- [slack to-do lists](https://dusk.bot/integrations/slack/create-slack-list-item)
- [read conversation history](https://dusk.bot/integrations/slack/fetch-conversation-history)
- [list unread channel messages](https://dusk.bot/integrations/slack/list-unread-channel-messages)
- [schedule message](https://dusk.bot/integrations/slack/schedule-message)
- [search messages](https://dusk.bot/integrations/slack/search-messages)
- [send message](https://dusk.bot/integrations/slack/send-message)
- [update a message](https://dusk.bot/integrations/slack/update-a-slack-message)

## connect Slack

1. open **Connected apps** in the sidebar.
2. pick Slack and sign in on Slack's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Slack.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**start with a channel and reading access.**

connect slack from **connected apps** and select the bot that may read it. slack handles sign-in; the bot never sees your password.

name the channel and any threads to exclude before scheduling a catch-up.

## routines to copy

**pick the moment you keep losing time to.** these routines cover catching up, spotting support questions and preparing handovers. send one to your bot and name the channel.

### yesterday's decisions

```
every weekday at 11, read yesterday's #cresselwick-launch messages and their replies. list decisions, open questions and proposed dates here, with a message link for each. keep proposals separate from agreements. never post or change slack.
```

weekdays at 11:00 · a private catch-up with source links and proposals clearly separated

### questions that still need a reply

```
every 30 minutes on weekdays, read new messages in #cresselwick-help and find the ones asking a product question. read each thread before deciding whether it still needs a reply. if one does, show the question and suggested wording here. if none do, stay quiet. never post or react.
```

weekdays, every 30 minutes · a suggested reply in dusk chat, after reading the thread

### friday handover

```
every friday at noon, read this week's #cresselwick-operations discussion and pinned instructions. draft a handover here with unfinished work and people named for it. mark missing owners unknown. never assign work or post the draft.
```

fridays at 12:00 · a handover draft with unfinished work and named owners

see also: [claude code in chat apps](https://dusk.bot/guides/claude-code-telegram-discord-slack), [microsoft teams](https://dusk.bot/integrations/microsoft-teams)

## what it asks you first

**a private catch-up only needs reading access.** the bot can draft in dusk chat while posting, reactions and channel changes stay blocked.

want it to post? allow the send action and choose **Ask every time** for an **Allow** or **Deny** card. you can grant a daily amount instead.

a new bot starts on **Full access**, where posts and replies can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

scheduling a message and editing a posted one count as writes, not sends. exclude them, or put "ask me before you change anything" in the routine. channel settings and other writes need that review rule too.

## what it cannot do

- **find conversations the account cannot access.** a workspace search does not reveal every company discussion.
- **post with reading access alone.** it can propose text in dusk chat. posting needs the allowed action and follows sending rules.
- **work overnight on a sleeping desktop.** routines need a running machine. dusk cloud keeps routines running.

see also: [discord](https://dusk.bot/integrations/discord)

## keep the source beside the claim

**a useful summary lets you open the discussion.** ask for message links. keep decisions apart from ideas that nobody confirmed.

the [channel digest routine](https://dusk.bot/routines/slack-channel-digest) gives you a recurring version. exclude sensitive channels unless the brief actually needs them.

## follow the link to the work

**keep the reference beside the decision.** the work may live in [github](https://dusk.bot/integrations/github), or the agreed plan in [notion](https://dusk.bot/integrations/notion). include those links in the summary.

if the bot needs to open that workspace, connect the app separately. slack access covers the discussion; the linked work has its own access.

## what it looks like

invented launch discussion with made-up teammates

before

```
beatrice: could we move the demo to friday?
marco: thursday works better.
beatrice: agreed, thursday it is.
```

after the bot

```
decision: demo moves to thursday.

the confirming reply stays beside the decision, so you can open it before changing your plans.
```

an illustration with made-up names and numbers.

## mistakes people make

**summarising only the parent message**

read the replies. they may reverse the original proposal.

**granting posting access for a private brief**

keep it read only. drafts can stay in dusk chat.

## questions

### can a slack ai bot summarise a whole thread?

**yes.** the thread action reads replies. ask for those before summarising, especially when the opening message only proposes an idea.

### will it talk in my channels on its own?

**read-only access blocks posting.** if you allow sends, choose **Ask every time** to read each post before it goes out.

### can i read the catch-up from my phone?

**yes, after pairing to the bots' home.** a paired computer must stay awake with dusk open. dusk cloud works with your computer off.

## sources

1. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: scheduled work](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending controls](https://dusk.bot/docs/computer)
4. [dusk bot docs: phone access](https://dusk.bot/docs/phone)
5. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**permanently delete one gmail conversation with ai** permanent means every message in it.](https://dusk.bot/integrations/gmail/delete-thread)
- [**turn meeting notes into a decision log** keep the words behind each decision.](https://dusk.bot/use-cases/meeting-notes)
- [**add new airtable rows without rewriting existing records** the sign-in sheet becomes attendance rows.](https://dusk.bot/integrations/airtable/create-records)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
