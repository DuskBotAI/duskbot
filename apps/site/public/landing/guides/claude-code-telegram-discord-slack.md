---
title: "How to use Claude Code from Telegram, Discord or Slack"
description: "Claude Code has an official Telegram, Discord and iMessage channel. The setup, what has to stay on, what replaced Slack, and when a bot app fits better."
url: https://dusk.bot/guides/claude-code-telegram-discord-slack
---

# how to connect claude code to telegram, discord or slack

**claude code has its own telegram route: a channel.** you make a bot with botfather, install anthropic's telegram plugin and start claude with `--channels`.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-telegram-discord-slack#how-made)

discord and imessage work the same way. it's a research preview, and it answers only while that session is open on a computer that's on. for slack, team and enterprise plans have claude tag. to text a bot with a memory and a schedule instead, use dusk bot, the desktop app we make.

## every route, side by side

read from anthropic's docs on 28 december 2026.

|  | where you text | what has to stay on | good for |
| --- | --- | --- | --- |
| claude code channel [1] [2] | telegram, discord or imessage | a computer with that session open | steering one coding session |
| claude code remote control [4] | the claude app or claude.ai/code | a computer with claude running | watching and answering a local session |
| claude tag in slack [3] | slack, by tagging claude | nothing of yours | team and enterprise plans only |
| a bot in dusk bot [5] [6] | telegram, discord, sms, email or its phone app | your computer or server; on dusk cloud a message wakes it | ongoing jobs with a memory and a schedule |

see also: [discord](https://dusk.bot/integrations/discord), [claude code channels](https://dusk.bot/guides/claude-code-channels)

## how do you connect claude code to telegram?

you need [bun](https://bun.sh) installed and a claude sign-in or a console api key. channels don't work on bedrock or google cloud. [1]

1. in telegram, message **@botfather**, send `/newbot` and copy the token.
2. in claude code, run `/plugin install telegram@claude-plugins-official`.
3. run `/telegram:configure` followed by the token.
4. close claude code and start it again with the channel on:

```
claude --channels plugin:telegram@claude-plugins-official
```

1. send your bot any message. it replies with a pairing code. run `/telegram:access pair` with that code.
2. run `/telegram:access policy allowlist`, so only you can text it. [1] [2]

don't skip step 6. until you do, strangers who message the bot get a pairing code back.

## does it work in discord and slack too?

**discord: yes.** the same steps, with anthropic's discord plugin and a bot from discord's developer page. turn on message content intent there and invite the bot to your server first. [1]

**imessage: yes, on a mac.** it's the third channel in the preview. [1]

**slack: not the old way.** anthropic retired the earlier claude code app for slack. team and enterprise plans have claude tag. on pro, max and ultra, anthropic points you to cloud sessions instead. [3]

see also: [slack outages, day by day](https://dusk.bot/status/slack), [discord outages, day by day](https://dusk.bot/status/discord)

## why does the bot stop answering?

- **the session closed.** messages arrive only while claude code is open with `--channels`. for all day, keep it in tmux on a machine that stays on. [1]
- **the laptop slept.** same cure. [ways to keep claude code running](https://dusk.bot/run-claude-code-24-7) has the commands.
- **it's waiting for a yes.** a permission question can stop the work until you answer it.
- **you hit a plan limit.** texting uses the same allowance as typing.

## when dusk bot fits better

a channel steers one coding session. dusk bot is a desktop app that keeps bots with a job, a memory and a schedule, and each one can have its own telegram bot.

ask the bot to set it up, paste the botfather token, then claim it with a pairing link. only you can talk to it until you let someone in by name. discord, sms through your own twilio number and email work too. whatsapp, signal and imessage don't. [5]

it runs anthropic's own claude code app, and you sign in yourself. it answers while the computer or server running it is on. on [dusk cloud](https://dusk.bot/docs/dusk-cloud), $20 a month, a message wakes it.

for one repo and one session, use anthropic's channel. it's free with your plan and made for that.

## who should be allowed to text it?

**treat the chat like a key to the computer.** a stranger in the channel can ask for anything the session can reach.

- keep the list to people you'd hand your laptop to.
- keep it off machines with private work you haven't backed up.
- in dusk bot, a new bot starts on **Full access**. set it to **Ask for approval** before you let anyone else in. [8]

the [computer safety guide](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) covers the rest.

## mistakes people make

**leaving the bot open after pairing**

switch its access policy to the allowlist, so only paired people get through.

**expecting replies with the laptop shut**

a channel lives inside an open session. move the session to a computer that stays on.

## questions

### is there an official telegram bot for claude code?

yes. anthropic publishes a telegram plugin for claude code, as part of channels, a research preview. you bring your own bot token from botfather. [1] [2]

### does claude code on telegram work with my computer off?

no. messages arrive only while the claude code session is open. run it on a server or another machine that stays on. [1]

### can i run a discord bot on my claude or chatgpt plan?

**yes, with dusk bot, which we make.** a bot in the app can answer in discord and telegram while it thinks with the claude or chatgpt plan you signed in to. [5] [7]

paste the bot's token, then claim it with a pairing link or code. only you can talk to it until you let in a person or a group.

it answers while the computer or server running dusk bot is on. on dusk cloud, a message wakes it. for one claude code session, anthropic's own discord channel is simpler. [1]

### can i use claude code in slack?

the earlier slack app is retired. team and enterprise plans can use claude tag. it isn't available on pro, max or ultra. [3]

## sources

1. [claude code docs: channels](https://code.claude.com/docs/en/channels), checked 28 december 2026
2. [anthropic's telegram plugin for claude code](https://github.com/anthropics/claude-plugins-official/blob/main/external_plugins/telegram/README.md), checked 28 december 2026
3. [claude code docs: slack](https://code.claude.com/docs/en/slack), checked 28 december 2026
4. [claude code docs: remote control](https://code.claude.com/docs/en/remote-control), checked 28 december 2026
5. [dusk bot changelog](https://dusk.bot/changelog)
6. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
7. [dusk bot docs: bots and chats](https://dusk.bot/docs/bots)
8. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)

## read next

- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i use claude in slack?** ask in the thread or keep the reply private.](https://dusk.bot/integrations/slack)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**let a bot acknowledge a slack message with a reaction** an acknowledgement with an agreed meaning.](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [**turn a request into a slack reminder** a reminder with a clear recipient.](https://dusk.bot/integrations/slack/create-a-reminder)
- [**how do i create a to-do list in slack?** turn a slack message into a task.](https://dusk.bot/integrations/slack/create-slack-list-item)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
