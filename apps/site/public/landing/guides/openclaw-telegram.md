---
title: "OpenClaw Telegram setup from BotFather to your first reply"
description: "Connect OpenClaw to Telegram, approve the pairing code when your bot goes quiet and get a group reply with privacy mode still on."
url: https://dusk.bot/guides/openclaw-telegram
---

# how do i set up an openclaw telegram bot?

an openclaw telegram bot lets you text your ai agent. [13] create a bot with `@BotFather`, paste its token into openclaw and confirm your telegram account in setup. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-telegram#how-made)

if you skip confirmation, your first private message gets a pairing code. approve that code in the terminal, then ask again. [2] for a group, allow both the chat and the people who can use the bot. [4]

## how do i get my first reply on telegram?

first, send a short question in the openclaw dashboard. if you get no answer there, check your [chat model](https://dusk.bot/guides/best-model-for-openclaw) before adding telegram. [6]

commands are from the docs, read 28 december 2026. [2] [3]

| where you are | what to do | what comes next |
| --- | --- | --- |
| telegram [1] [2] | create a bot in a chat with `@BotFather` | you choose a username and get a private token |
| openclaw [2] | add telegram as a channel and paste the token at the prompt | openclaw verifies the token with telegram |
| setup offers a link [2] | open the link or scan the qr code. tap **start** in telegram and confirm your account back in openclaw | ask your bot a question in private. you can skip pairing |
| no account linked yet [2] [4] | send your new bot a private message | look for a pairing code and your telegram user id |
| a code, then silence [3] | in the openclaw dashboard, go to **settings** > **channels** > **dm access requests**. match your user id and choose **approve** | ask again in telegram to get your first answer |
| private chat works, group stays quiet [4] [5] | add the bot to the group. put the chat id under `groups` and your user id in `groupAllowFrom` | send the bot a status command in the group. reply to its message with your question |

## how do i get a telegram bot token into openclaw?

open a chat with `@BotFather`, telegram's tool for creating bots. check the handle carefully, then send this in the chat. [1] [2]

```
/newbot
```

pick a display name and a username ending in `bot`. botfather sends you a token. anyone with that token can control your bot, so keep it out of messages and screenshots. [1]

open a terminal on the computer that runs openclaw. start telegram setup with this command and paste the token at the prompt. [2] [11]

```
openclaw channels add --channel telegram
```

if setup offers to connect your account, open the link or scan the qr code. tap **start** in telegram. back in openclaw, confirm only your own account. this option appears on new accounts using pairing, before you add senders or chat rules. [2]

now leave the botfather chat. find your new bot by the username you chose. if you confirmed your account, ask a question. if you skipped that step, send a greeting to get a pairing code. [2]

## why did my telegram bot send a code and then go quiet?

openclaw is waiting for you to approve the sender. the code means your message got through. while the request is pending, openclaw doesn't answer more messages from that account. [3]

an openclaw pairing code expires after 1 hour. [3] if yours expired, message the bot again for a new one.

list pending requests in your terminal. if the openclaw gateway is running, both pairing commands need `operator.admin` access. [10]

```
openclaw pairing list telegram
```

approval lets the sender talk to your agent. match the code in the list to the one in your private chat. [3] replace `<CODE>` including the brackets with that pairing code. keep the botfather token out of this command. [2]

```
openclaw pairing approve telegram <CODE>
```

back in telegram, ask your bot which day comes after friday. look for saturday in the reply. that confirms your agent can answer a question in the chat.

see also: [openclaw pairing required](https://dusk.bot/guides/openclaw-pairing-required), [openclaw vs gemini spark](https://dusk.bot/vs/openclaw-vs-gemini-spark)

## why is my telegram bot silent even in a private chat?

check the telegram connection from the computer running your gateway. that's the part of openclaw that handles messages. [2] [12]

```
openclaw channels status --probe
```

**telegram connected.** if `dmPolicy` is `allowlist`, openclaw ignores accounts outside `allowFrom` without sending a code. switch to the telegram account you confirmed in setup. [3] [4]

**token error.** a `401` from `getMe` means telegram rejected the token. [7] copy the token again from botfather and update it in openclaw.

**gateway offline.** if you installed the gateway as a background service, start it from the terminal. [2]

```
openclaw gateway start
```

without the service, run the gateway in a terminal and leave that window open. [2] [6]

```
openclaw gateway
```

## how do i let openclaw reply in a telegram group?

openclaw needs the group's chat id and your own telegram user id. approving a pairing code covers private messages only. [3] [4]

add the bot to your group. on the computer running openclaw, start watching the log. [2] [4]

```
openclaw logs --follow
```

send this in the group. replace `<bot_username>` with the username you chose in botfather. keep the `@` sign. the bot may stay quiet until you allow this group. [4]

```
/status@<bot_username>
```

- **group chat id.** find `chat.id` in the log for that message. keep the minus sign. a supergroup id starting with `-100` belongs under `channels.telegram.groups`. [2] [4]
- **your user id.** copy the number from the pairing message. if you connected through the setup link, look in `channels.telegram.allowFrom` for your number. [2] [4]

for your first group, keep [access limited to you](https://dusk.bot/guides/is-openclaw-safe). in `~/.openclaw/openclaw.json` find `channels.telegram` and merge in these fields. keep your token and private chat settings. replace both bracketed names with the ids above, keeping the quotes. [4] [11]

```
{
  "groupPolicy": "allowlist",
  "groupAllowFrom": ["<YOUR_TELEGRAM_USER_ID>"],
  "groups": {
    "<GROUP_CHAT_ID>": { "requireMention": true }
  }
}
```

if `groups` already contains a `*` entry, that allows other groups too. keep only the chat ids you want. [4] [5]

`groupAllowFrom` sets who can talk to the bot across those groups. if you leave it out, openclaw uses `allowFrom` for group senders. private pairing approvals don't carry over. [4]

keep at least one id in the list. if both lists are empty, everyone in a group you listed by id can write to the bot. [4]

see also: [ai talking to ai](https://dusk.bot/guides/ai-agents-talking-to-each-other)

## why does the bot answer a command but miss my @mention?

telegram's privacy mode can hide a plain mention from the bot. telegram still delivers commands addressed to the bot and replies to its messages. [2] [7]

send the status command again in the group. when the bot answers, tap **reply** on that message and ask your question. openclaw counts a direct reply as a mention by default. [5] you can leave privacy mode on.

if the status command gets no answer, look for a reason in the log. confirm the bot belongs to the group and compare the ids with your settings. [7]

## questions

### do i need a public url or a webhook for openclaw on telegram?

no. openclaw uses long polling by default. the gateway asks telegram for new messages, so your computer needs no public address. a webhook needs a public https address. [13] [9]

### why does openclaw keep using my old telegram token?

openclaw looks for `tokenFile` first, then `botToken`. both take priority over the environment variable. TELEGRAM_BOT_TOKEN works for the default account only. [2] if you changed the gateway service's environment, restart the service to load the change. [2]

### why does telegram keep returning a 409 error?

repeated `409` errors from telegram's `getUpdates` mean another gateway or script is polling with the same bot token. [8] keep the openclaw gateway you want and stop the other copy from polling.

### can openclaw read group messages without replying?

yes. openclaw can save messages the bot receives from allowed senders even with `requireMention` on. the agent can use them as context later. [8] keep privacy mode on and leave the bot as a regular member to limit what telegram delivers. an admin bot receives all group messages. [1] [2]

## sources

1. [telegram on botfather, bot usernames and privacy mode](https://core.telegram.org/bots/features), checked 28 december 2026
2. [openclaw telegram setup and account confirmation](https://docs.openclaw.ai/channels/telegram/setup.md), checked 28 december 2026
3. [openclaw pairing codes and direct message approvals](https://docs.openclaw.ai/channels/pairing), checked 28 december 2026
4. [openclaw telegram user ids and group access](https://docs.openclaw.ai/channels/telegram/access-control), checked 28 december 2026
5. [openclaw on replies that count as mentions](https://docs.openclaw.ai/channels/groups), checked 28 december 2026
6. [openclaw model setup and dashboard chat](https://docs.openclaw.ai/start/getting-started), checked 28 december 2026
7. [openclaw fixes for silent telegram groups and token errors](https://docs.openclaw.ai/channels/troubleshooting-teams-slack-telegram), checked 28 december 2026
8. [openclaw telegram polling conflicts and group history](https://docs.openclaw.ai/channels/telegram/messaging), checked 28 december 2026
9. [openclaw telegram polling and webhooks](https://docs.openclaw.ai/channels/telegram/transports), checked 28 december 2026
10. [openclaw pairing commands and permissions](https://docs.openclaw.ai/cli/pairing), checked 28 december 2026
11. [openclaw configuration file and how to edit it](https://docs.openclaw.ai/gateway/configuration), checked 28 december 2026
12. [how the openclaw gateway connects chat channels](https://docs.openclaw.ai/concepts/architecture), checked 28 december 2026
13. [openclaw: telegram](https://docs.openclaw.ai/channels/telegram.md), checked 28 december 2026

## read next

- [**openclaw architecture explained through one telegram message** follow a telegram message there and back.](https://dusk.bot/guides/openclaw-architecture)
- [**how do i use codex in openclaw?** same model, different bill.](https://dusk.bot/guides/openclaw-codex)
- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)
- [**how do i use gemini in openclaw?** ultra can cover chat while search bills a key.](https://dusk.bot/guides/openclaw-gemini)
- [**how do i connect openclaw to imessage?** keep system integrity protection on.](https://dusk.bot/guides/openclaw-imessage)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
