---
title: "How to set up Claude Code channels for Telegram and Discord"
description: "Set up Claude Code channels for Telegram or Discord, limit who can send requests, and see what happens to messages when you close the terminal."
url: https://dusk.bot/guides/claude-code-channels
---

# how do claude code channels work?

claude code channels are plugins that bring messages and alerts into a running claude code session. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-channels#how-made)

once you quit claude code, texting the bot won't start another session. [1] use channels to get replies in telegram, discord or imessage. [1] choose remote control to follow the whole conversation in the claude app or a browser. [2]

## should i use claude code channels or remote control?

if you need work to continue while your only computer is off, neither fits. both run commands on the computer running claude code. [1] [2]

| what matters | claude code channels | claude code remote control |
| --- | --- | --- |
| what you see [1] [2] | the reply in telegram, discord or imessage | the live conversation in the claude app or browser |
| how to connect [1] [2] | install bun, configure the plugin and pass its name with `--channels` at startup | enable remote control in the session, then open its link or scan its qr code |
| who can reach the session? [1] [2] | only senders on your allowlist for telegram and discord direct messages | you, through your signed-in claude account |
| can a message start a session? [1] [2] | no. events arrive only while the session is open | yes, if you leave the remote control server running and select its folder on your phone |
| can i use an api key? [1] [2] | yes, an anthropic console key | no. sign in on pro, max, ultra, team or enterprise |
| can i approve tool use from my phone? [2] [3] | yes, if the channel relays permission prompts to your chat | yes, in the connected claude app |

see also: [claude code in chat apps](https://dusk.bot/guides/claude-code-telegram-discord-slack), [claude code with openrouter](https://dusk.bot/guides/claude-code-openrouter)

## do claude code channels still work if i close the terminal?

a regular claude code session ends when you close its terminal. a channel can keep working if the session stays open in the background. [1] [4]

**while claude is busy**, new messages wait. claude code can deliver several together on the next turn. [3]

**after you quit**, telegram can hold an undelivered message for up to 24 hours. [5] that doesn't guarantee claude code will get it later. restart with the channel enabled and look for the request in the terminal before sending it again. [1] [3]

to [keep claude code running](https://dusk.bot/run-claude-code-24-7), use a persistent terminal on a computer that stays awake. even a background session pauses when the computer sleeps. [1] [4]

if you use claude code's agent view, pin the background session with CtrlT. otherwise, claude code can stop an idle session after an hour with no terminal attached. [4]

## what do i need before i connect a chat app?

each supported channel plugin needs bun installed on the computer running claude code. [1] bun runs the [mcp server](https://dusk.bot/guides/what-is-mcp), the part of the plugin that passes messages to claude. [1]

claude code channels are in research preview. sign in through claude.ai on pro, max, ultra, team or enterprise. [1] an anthropic console api key also works. anthropic bills [api use separately](https://dusk.bot/guides/claude-subscription-vs-api) by the token. [1] [11]

on team and enterprise, an owner must enable channels in the organization's claude code settings. console organizations with managed settings also need to enable channels. leave feature flag fetching on. [1] channels are not available on bedrock, google cloud agent platform or foundry. [1]

the setup commands are from the docs, read 28 december 2026. [1] in your project folder, confirm bun prints a version before starting claude code.

```
bun --version
claude
```

choose user scope when installing either plugin. if the installer asks for a reload, enter this at the claude code prompt before configuring the token. [1]

```
/reload-plugins
```

## how do i set up the claude code telegram channel?

start by sending this command to `@BotFather` in telegram. [1]

```
/newbot
```

pick a display name and a unique username ending in `bot`. keep the token private. at the claude code prompt, install the plugin. [1]

```
/plugin install telegram@claude-plugins-official
```

replace `<token>` with the token from botfather. [1]

```
/telegram:configure <token>
```

exit claude code. in your terminal, start the session that should receive telegram messages. [1]

```
claude --channels plugin:telegram@claude-plugins-official
```

send a greeting to your new bot. the plugin discards that message and sends you a pairing code. with permission relay on, anyone you pair can approve tool use. [1]

in claude code, replace `<code>` with your own code. after pairing succeeds, enter the second line so strangers can't get pairing codes. [6]

```
/telegram:access pair <code>
/telegram:access policy allowlist
```

now ask the bot which folder claude code is working in. compare the reply with the project you meant to leave open before requesting edits.

## how do i set up the claude code discord channel?

add the bot to a discord server you belong to so you can message it privately. [8] for direct messages alone, the bot needs no server permissions. [8]

in the discord developer portal, choose **new application**. under **bot**, enable **message content intent**. use **reset token** on the new bot and save the token privately. [8]

under **oauth2**, open **url generator**. choose the `bot` scope and **guild install**. open the link discord generates and invite the bot to your server. [8]

in claude code, install the plugin. [1]

```
/plugin install discord@claude-plugins-official
```

enter the discord bot token in place of `<token>`. [1]

```
/discord:configure <token>
```

exit claude code and start it again from your terminal. [1]

```
claude --channels plugin:discord@claude-plugins-official
```

send the bot a direct message to get a code. paired senders can approve commands if permission relay is on. [1] in claude code, replace `<code>` with your own code. switch to the allowlist once pairing succeeds. [7]

```
/discord:access pair <code>
/discord:access policy allowlist
```

send the task in a new direct message. the discord plugin drops the message that triggered pairing. [7]

## who can message claude code if the allowlist is empty?

nobody can reach claude by direct message on telegram or discord with an empty sender list. the default pairing policy sends an unknown sender a code. under the allowlist policy the bot stays silent. [6] [7]

telegram groups and discord server channels are off by default. in an enabled room with an empty sender list, any member can trigger the bot with a mention or reply. restrict the room to trusted sender ids or keep it off. [6] [7]

## can someone else approve changes from chat?

yes. when a channel relays permission prompts, an allowed sender can approve or deny tool use. claude code takes the first answer from chat or the terminal. [1] [3] only the terminal asks you to trust a project or connect an mcp server. [3]

in auto mode, claude code can edit files and run commands without asking you. a classifier model reviews actions in your place. [9] eligible interactive terminal sessions start in auto mode by default from version 2.1.283 onward. [9] press ShiftTab until you see manual mode to review most edits first. [9]

keep a backup. if a bash command deletes a file that claude's editing tools never touched, rewind can't restore it. [10]

## why isn't my telegram or discord bot replying?

look for your message in the claude code terminal first. if you see it there, the channel delivered it. [1]

- **no pairing code.** look for the plugin name and any warning at startup. even an installed [claude code plugin](https://dusk.bot/guides/claude-code-plugins) needs `--channels` each time you start a session. [1]
- **message in the terminal, no reply.** claude code may be waiting for you to approve the reply itself. [1]
- **the terminal confirms delivery.** read the reply in the chat app. the terminal shows the tool call and confirmation without the reply text. [1]

if messages stopped after you switched to the allowlist, compare your account with the list. in claude code, use the command for your app to see the sender ids and pending requests. [6] [7]

```
/telegram:access
```

```
/discord:access
```

## how do i use remote control without setting up a bot?

turn on remote control inside the session you want to continue. on team and enterprise, an owner must enable remote control separately from channels. [2]

use a trusted device. anyone using that connection can work with your local files. enter this at the claude code prompt. [2]

```
/remote-control
```

confirm if asked. enter the same command again to show the qr code. scan it to [continue on your phone](https://dusk.bot/claude-code-from-your-phone). leave claude code running on the computer. [2]

## questions

### can i use claude code channels with imessage?

yes, on macos. the plugin reads your messages database. the app that starts bun needs full disk access. choose telegram or discord if you don't want to grant that access. texts to yourself bypass the imessage allowlist. add other contacts by phone number or apple id email. [1]

### why is the channels flag missing from claude code help?

anthropic leaves `--channels` out of the help listing during the research preview. the startup notice tells you if claude code rejected the plugin. an organization's `allowedChannelPlugins` list replaces anthropic's list. an empty list blocks every plugin requested with `--channels`. [1]

## sources

1. [anthropic's claude code channels setup and organization settings](https://code.claude.com/docs/en/channels), checked 28 december 2026
2. [anthropic's remote control requirements and session options](https://code.claude.com/docs/en/remote-control), checked 28 december 2026
3. [anthropic's channels reference on delivery and permission relay](https://code.claude.com/docs/en/channels-reference), checked 28 december 2026
4. [anthropic on background sessions, sleep and idle processes](https://code.claude.com/docs/en/agent-view), checked 28 december 2026
5. [telegram bot api on pending updates](https://core.telegram.org/bots/api#getting-updates), checked 28 december 2026
6. [anthropic's telegram plugin access rules](https://github.com/anthropics/claude-plugins-official/blob/main/external_plugins/telegram/ACCESS.md), checked 28 december 2026
7. [anthropic's discord plugin access rules](https://github.com/anthropics/claude-plugins-official/blob/main/external_plugins/discord/ACCESS.md), checked 28 december 2026
8. [anthropic's discord bot setup for direct messages](https://github.com/anthropics/claude-plugins-official/blob/main/external_plugins/discord/README.md), checked 28 december 2026
9. [anthropic on claude code permission modes](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
10. [anthropic on what checkpoints can restore](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
11. [anthropic on claude console billing](https://code.claude.com/docs/en/costs), checked 28 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
