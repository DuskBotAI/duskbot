---
title: "Claude Code from Telegram, Discord or Slack: routes"
description: "Compare a custom chat bridge with Claude Remote Control and dusk bot chat, and separate talking to a bot from posting into a team channel."
url: https://dusk.bot/guides/claude-code-telegram-discord-slack
---

# claude code from telegram, discord or slack

**text your bot from the couch without turning slack into a remote terminal.**

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/guides/claude-code-telegram-discord-slack#how-made)

a custom bridge needs someone to handle who can direct it, how approvals return and which computer stays on. anthropic’s remote control and dusk’s own chats offer other routes. [1] [2] most people asking for this just want to text their bot from the couch. that part needs no bridge.

## what do you want the chat app to do?

**decide whether you want to talk to the bot or hear from it.** “claude code in slack” can mean very different jobs:

- control a session by sending a slack message
- let a bot read team discussion
- post a finished report into a channel

a posting action handles the last job. it does not give channel members control of the session. decide who may issue instructions before building that route. skip that and anyone in #general can tell your agent to run commands.

## a bridge needs an owner

**a weekend bridge project with your github token in it is how accounts get emptied.** someone has to own more than the message box:

- **who:** which person or channel may issue requests?
- **context:** does a message continue a job or start another?
- **approval:** where do questions arrive, and how do answers return?
- **uptime:** which computer keeps the session running?
- **failure:** how do you spot a lost connection?

if you can’t answer those five questions, don’t build it.

## remote control keeps the session on your machine

**your phone is a window, not the computer doing the work.** as of 12 november 2026, remote control connects claude.ai/code or claude’s ios and android app to your local session. [1]

the computer must stay on with claude running. this route does not use telegram, discord or slack. the [phone guide](https://dusk.bot/claude-code-from-your-phone) compares where the session lives.

see also: [claude connectors](https://dusk.bot/guides/claude-connectors)

## dusk gives each bot its own conversation

**want claude code in your pocket? text the bot from your phone.** pair once by scanning a code. paired with your computer, it works while that computer is on. paired with dusk cloud, it works with the laptop shut. [3]

dusk keeps named bots with jobs, chats, memory and an ai choice for each. it runs official ai command-line apps where the bots live. [2]

you talk in dusk. each bot has a conversation you can come back to, without another team-chat channel to maintain.

## slack can receive the result

**put the finished report where your team already reads.** dusk’s slack actions include message search and sending. prepare the result in the bot’s chat, then name its channel. see the [slack integration](https://dusk.bot/integrations/slack). [4]

a new bot starts on **Full access**. emails still wait for your yes there, but messages and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [8]

reading jobs can stay read only. other app edits do not automatically ask; tell a writer “ask me before you change anything”. [5]

discord’s action list covers account and server membership, with no message-posting action as of 12 november 2026. the [discord connection](https://dusk.bot/integrations/discord) handles different jobs from slack. [6]

see also: [add list item in slack](https://dusk.bot/integrations/slack/create-slack-list-item)

## choose the route you can keep running

**use the smallest route that answers the actual need.** remote control suits a window into your running local session. dusk suits its own bot conversations and app connections.

a custom bridge makes sense when that chat entry point matters enough to maintain it. decide who will fix it after a broken connection.

use the [computer safety guide](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) to limit what the session can reach. if the yes/no prompt doesn’t reach you, the bridge is broken. fix that first.

## try it in 2 minutes

1. choose control, reading or posting as the job
2. write down who may direct the session
3. choose where approval questions should arrive
4. name the machine that must stay awake

## which one fits

| you want | route to inspect |
| --- | --- |
| a window into local claude code | anthropic remote control |
| separate bot conversations | dusk’s own chat |
| control through a specific team chat | a custom bridge you can maintain |
| a report in slack | slack sending, separate from session control |

## questions

### is there an official telegram bridge for claude code?

**we do not know of one.** anthropic’s published phone route is remote control. [1]

### can i use a slack post to control a dusk bot?

**you chat with the bot in dusk.** slack events can start a routine and arrive at once. the bot can post back, but slack does not become its chat interface. [2] [4] [7]

### does the discord connection include posting messages?

**the checked action list does not include it.** that is the discord catalog as of 12 november 2026. [6]

## sources

1. [claude code: remote control](https://code.claude.com/docs/en/remote-control), checked 12 november 2026
2. [dusk bot docs: bots](https://dusk.bot/docs/bots)
3. [dusk bot docs: phone](https://dusk.bot/docs/phone)
4. [composio: slack actions](https://docs.composio.dev/toolkits/slack), checked 12 november 2026
5. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
6. [composio: discord actions](https://docs.composio.dev/toolkits/discord), checked 12 november 2026
7. [dusk bot docs: routines and app events](https://dusk.bot/docs/routines)
8. [dusk bot docs: sending and full access](https://dusk.bot/docs/computer)

## read next

- [**let a bot acknowledge a slack message with a reaction** an acknowledgement with an agreed meaning.](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [**turn a request into a slack reminder** a reminder with a clear recipient.](https://dusk.bot/integrations/slack/create-a-reminder)
- [**read a stretch of slack channel history with ai** the announcements you missed, in order.](https://dusk.bot/integrations/slack/fetch-conversation-history)
- [**catch up on unread slack posts without posting a reply** a private catch-up from unread posts.](https://dusk.bot/integrations/slack/list-unread-channel-messages)
- [**queue a slack message for later** choose the time before it is queued.](https://dusk.bot/integrations/slack/schedule-message)
- [**find the slack message behind a question** a focused search beats a remembered phrase.](https://dusk.bot/integrations/slack/search-messages)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
