---
title: "Claude Code in Telegram, Discord and Slack: which works?"
description: "Text a running Claude Code session in Telegram or Discord. See what happens when the laptop sleeps, who can approve commands and who pays in Slack."
url: https://dusk.bot/guides/claude-code-telegram-discord-slack
---

# can i text claude code from telegram, discord or slack?

text claude code in telegram or discord through a channel while your session stays open on an awake computer. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-telegram-discord-slack#how-made)

in slack, claude tag replaces the old integration on team and enterprise. [3] we make dusk bot, a desktop app for running ai bots with their own jobs, memories and schedules. local jobs stop when your computer sleeps. [7] [9]

## where does the work run when i text claude?

choose by what the job needs to reach. a slack thread and an unsaved local change live in different places. options as of 30 december 2026.

| route | where you text | where it runs | what to use it for |
| --- | --- | --- | --- |
| claude code channel [1] [2] | telegram, discord or imessage | the computer with the session open | ask about a change in that working folder |
| claude code remote control [4] | the claude app or claude.ai/code | your computer with claude running | follow the full conversation on your phone |
| claude tag [3] [10] | a slack channel where you can tag claude | a temporary sandbox away from your computer | turn a team discussion into a task |
| a bot in our desktop app [5] [6] [7] [9] | telegram, discord, sms, email or the phone app | your computer or server, or a hosted computer | repeat a job on a schedule and keep notes between chats |

## how do i connect claude code to telegram?

**make a telegram bot with BotFather and connect it to the project session you want to reach.** channels are in research preview. install [bun](https://bun.sh) first. use a claude.ai sign-in or an anthropic console api key. [1]

on team or enterprise an owner must enable channels. leave feature flag fetching on. channels are not available on bedrock, google cloud agent platform or foundry. [1]

1. message `@BotFather` in telegram. send `/newbot`, name the bot and choose a unique username ending in `bot`. keep the token private. [1]
2. in claude code, run `/plugin install telegram@claude-plugins-official`. choose **Install for you**. [1]
3. run `/telegram:configure` followed by the token. the plugin saves it in `~/.claude/channels/telegram/.env`. keep that file out of support requests. [2]
4. exit claude code. run the following in a terminal in your project folder. [1]

```
claude --channels plugin:telegram@claude-plugins-official
```

back at the claude code prompt, enter `/mcp reconnect plugin:telegram:telegram`. send a greeting to the bot. the greeting gets you a pairing code. it won’t reach the coding session. [1] [11]

enter `/telegram:access pair` followed by your code. run `/telegram:access policy allowlist` so strangers stop getting pairing codes. send your first request as a new message. [2] [11]

## can i use the same setup on discord or imessage?

**discord needs a bot and a server invitation. imessage needs a mac.** for discord, enable **Message Content Intent** in the developer portal. follow the [discord setup steps](https://dusk.bot/guides/claude-code-channels) to install and pair the plugin. [1]

after starting the discord channel, enter `/mcp reconnect plugin:discord:discord` in claude code before sending a direct message. read the answer in discord. the terminal can show delivery without displaying the reply. [1]

the imessage plugin reads your messages database. the app that starts bun needs full disk access. messages to yourself bypass the sender list. if you’d rather keep that database private, choose a different channel. [1]

see also: [discord](https://dusk.bot/integrations/discord)

## why does @claude say my slack workspace isn’t set up?

**the old claude code integration in slack has retired.** on team or enterprise, an owner can pair the workspace with claude tag. pro, max and ultra subscribers can start a [cloud session](https://dusk.bot/run-claude-code-24-7) instead. [3] [10]

a slack request runs in a temporary sandbox. if the job depends on a local change you haven’t pushed, use a channel or [remote control](https://dusk.bot/claude-code-from-your-phone) to reach that computer. [4] [10]

in a shared channel, ask for a small first step. the channel can see the exchange. work there draws on the organisation’s usage balance. [10]

```
@Claude read this thread and list the steps to reproduce the missing receipt. separate what the customer saw from what we guessed. don’t open a ticket.
```

by default, anyone in the paired workspace can tag claude in a channel where it’s present. an owner can narrow access. confirm who’s in the channel before sharing a customer report. [10]

see also: [slack](https://dusk.bot/integrations/slack)

**where to ask about a missing receipt**

- **local change** ask the telegram channel to inspect your edited file.
- **support thread** tag claude in slack to pull out the steps to reproduce it.
- **full conversation** use remote control to see the local session on your phone.

## what happens if i close my laptop?

**your telegram bot can’t wake a closed claude code session.** keep the session open on a machine that stays awake. a [persistent terminal](https://dusk.bot/guides/claude-code-tmux) can keep the session open after you disconnect. it can’t keep a sleeping computer working. [1] [4]

try asking for the filenames that changed in the project, without edits. look for the incoming request in the terminal before you leave. if claude stops at a permission question, answer it there or through a channel that relays approvals. [1]

for a job that should outlast the coding session, you can give a bot in [our desktop app](https://dusk.bot/docs/getting-started) its own telegram bot. ask it to connect, paste the botfather token and claim it with the pairing link or code. only you can talk to it until you allow someone else. [5] [17]

your own computer or server needs to stay on. on the [hosted plus plan](https://dusk.bot/docs/dusk-cloud), a telegram message wakes the bot. personal use costs $20 billed monthly. your ai provider’s limits and charges still apply. [16] [17]

## who can approve a command from chat?

**any allowed sender can approve or deny tool use when the channel relays permission requests.** keep that list as short as the list of people you’d trust with your terminal. [1]

in telegram and discord, an empty direct-message allowlist lets nobody through. pairing mode sends a code to unknown senders. allowlist mode stays silent. group access has [separate rules](https://dusk.bot/guides/claude-code-channels). [11] [12]

eligible interactive terminal sessions start in auto mode by default from claude code 2.1.283. claude can run commands and edit files without asking you. use ShiftTab to switch to manual mode for more control. [15]

in our app, a new bot starts on **Full access**. set it to **Ask for approval** before inviting anyone else. that makes commands and file changes wait for your decision. [8]

## questions

### does claude code on telegram use my existing plan?

yes, if the session uses your pro, max or ultra subscription. usage draws on the same limits as other claude work. if you set `ANTHROPIC_API_KEY`, claude code uses api billing instead. use `/usage` to see what the session consumes. [13] [14]

### can i use claude code remote control with an api key?

no. remote control requires pro, max, ultra, team or enterprise. team and enterprise owners must turn it on. channels accept an anthropic console key. [4] [1]

### can a discord bot use my chatgpt plan instead?

yes, in our desktop app. choose chatgpt for the bot and sign in. connect discord with the bot token and claim it with a link or code. that gives you a separate bot, not access to a claude code session. [5] [17]

### can i text a bot by sms?

our app supports sms through your own twilio number. twilio bills you. sms can’t approve an action because someone can fake a sender number. our app also supports email, but doesn’t support whatsapp, signal or imessage. [5]

## sources

1. [claude code docs: channels](https://code.claude.com/docs/en/channels), checked 30 december 2026
2. [anthropic's telegram plugin for claude code](https://github.com/anthropics/claude-plugins-official/blob/main/external_plugins/telegram/README.md), checked 30 december 2026
3. [claude code docs: slack](https://code.claude.com/docs/en/slack), checked 30 december 2026
4. [claude code docs: remote control](https://code.claude.com/docs/en/remote-control), checked 30 december 2026
5. [dusk bot changelog](https://dusk.bot/changelog)
6. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
7. [dusk bot docs: bots and chats](https://dusk.bot/docs/bots)
8. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
9. [running a routine on your computer](https://dusk.bot/docs/routines)
10. [anthropic on claude tag access, usage charges and slack threads](https://claude.com/docs/claude-tag/overview), checked 30 december 2026
11. [telegram plugin rules for pairing and direct messages](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/external_plugins/telegram/ACCESS.md), checked 30 december 2026
12. [discord plugin rules for pairing and direct messages](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/external_plugins/discord/ACCESS.md), checked 30 december 2026
13. [claude code and subscription limits](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 30 december 2026
14. [anthropic on api billing and the usage screen](https://code.claude.com/docs/en/costs), checked 30 december 2026
15. [anthropic on automatic and manual approval in claude code](https://code.claude.com/docs/en/permission-modes), checked 30 december 2026
16. [hosted plan prices and billing](https://dusk.bot/docs/account-and-billing)
17. [using your ai sign-in in the desktop app](https://dusk.bot/docs/getting-started)

## read next

- [**which telegram ai bot should i use?** who reads the message and who pays for the ai.](https://dusk.bot/guides/telegram-ai-agent)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how do i get ai to react to a slack message?** an acknowledgement with an agreed meaning.](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [**turn a request into a slack reminder** a reminder with a clear recipient.](https://dusk.bot/integrations/slack/create-a-reminder)
- [**how do i create a to-do list in slack?** turn a slack message into a task.](https://dusk.bot/integrations/slack/create-slack-list-item)
- [**queue a slack message for later** choose the time before it is queued.](https://dusk.bot/integrations/slack/schedule-message)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
