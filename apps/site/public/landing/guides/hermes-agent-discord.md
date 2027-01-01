---
title: "Hermes Agent Discord setup and fixes for a silent bot"
description: "Connect Hermes Agent to Discord, pick the right intents and fix a bot that answers direct messages but ignores your channel."
url: https://dusk.bot/guides/hermes-agent-discord
---

# how do i set up hermes agent on discord?

to connect hermes agent, create an app in the discord developer portal. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/hermes-agent-discord#how-made)

enable **Message Content Intent** and, for usernames or roles, **Server Members Intent**. [1] [2] run `hermes gateway setup` and choose **Discord**. [12] paste your bot token, allow your account and invite the bot. [1] start the gateway, then tag the bot in a server channel. [4] [12]

## which settings can keep hermes from replying?

if the bot stays offline, start with the discord switches. if it comes online but ignores you, start with the hermes settings. [1]

| setting | where to set it | what it controls | if off or empty |
| --- | --- | --- | --- |
| Message Content Intent [1] [3] | **Bot** > **Privileged Gateway Intents** | message text. discord doesn't state the switch default | discord rejects the connection because hermes always requests it |
| Server Members Intent [1] [3] | **Bot** > **Privileged Gateway Intents** | member lookup. member events are off by default | numeric user ids alone work. username or role rules can block the connection |
| `DISCORD_ALLOWED_USERS` [1] [5] | `~/.hermes/.env` | who can use the agent | no one gets access through this list. other access rules still apply |
| `DISCORD_REQUIRE_MENTION` [1] | `~/.hermes/.env` | whether new channel posts need a tag. defaults to `true` | ordinary posts from allowed users can start work across channels |

see also: [hermes agent review](https://dusk.bot/guides/hermes-agent-review)

## where do i create the discord bot?

**create an application in the discord developer portal. discord adds the bot automatically.** [1]

if you need to [install hermes](https://hermesagent.com/docs/getting-started/installation), review the script first. the command-line installers run a remote script directly in your shell. [13]

run `hermes chat` in your terminal and ask a question. [7] [14] if you get no answer, exit the chat and run `hermes model` to set up your [model provider](https://dusk.bot/guides/best-model-for-hermes-agent) in the terminal. [8]

1. sign in at `https://discord.com/developers/applications` and choose **New Application**. [1]
2. give it a name, accept the developer terms and click **Create**. find the **Application ID** on **General Information**. [1]
3. choose **Bot** in the sidebar. under **Authorization Flow**, set **Public Bot** to **ON** as hermes recommends. leave **Require OAuth2 Code Grant** off. [1]

see also: [hermes vs claude code](https://dusk.bot/vs/hermes-agent-vs-claude-code)

## do i need both discord intents?

**with numeric user ids alone, you only need Message Content Intent.** [1] [2]

the hermes setup table lists both switches as required. [12] under **Bot** > **Privileged Gateway Intents**, follow the rules hermes uses when it connects. [1]

**Message Content Intent** must be on. discord makes exceptions for direct messages and mentions, but hermes always requests this intent at login. discord rejects the connection if it's off. [3] [12]

**Server Members Intent** must be on if you use usernames or allowed roles. skip **Presence Intent**. click **Save Changes**. [1]

anyone with the token can control your bot. under **Token**, choose **Reset Token** and enter your two-factor code if asked. discord shows the token once. copy it straight into a password manager. [1]

## how do i invite the bot from hermes?

**use the invite link that hermes prints after it verifies your bot token.** [1]

run this in a terminal on the computer that runs hermes. [12]

```
hermes gateway setup
```

choose **Discord** with the arrow keys. paste the bot token at the prompt. hermes rejects stale tokens and links to the switch if message content is off. put your account on the allowed list when offered. [1] [4]

the wizard's link asks for **Connect** and **Speak** in voice channels too. [12] use this manual link for text and threads without voice. if **Public Bot** is off, use it instead of the **Installation** tab. [12] replace `YOUR_APP_ID` with the **Application ID** from the portal. [1] [2]

```
https://discord.com/oauth2/authorize?client_id=YOUR_APP_ID&scope=bot+applications.commands&permissions=309237763136
```

open your chosen link. pick your server in **Add to Server**, then choose **Continue** and **Authorize**. complete the CAPTCHA if prompted. [1] if the server is missing, ask someone with **Manage Server** to open the invite. the bot should appear offline in the member list until the gateway starts. [1]

## who can use hermes if the allowed list is empty?

**nobody, unless another rule grants access. that's the default since hermes 0.18.** [12]

if someone outside the list gets through, look for approved pairings, `GATEWAY_ALLOWED_USERS` and `DISCORD_ALLOWED_ROLES` in your settings. by default, roles grant access in their own server only. [1] [5]

a nonempty `DISCORD_ALLOWED_CHANNELS` list can grant access in those server channels. both `DISCORD_ALLOW_ALL_USERS` and `GATEWAY_ALLOW_ALL_USERS` default to `false`. [1]

start with your own account. anyone you allow can use the agent's tools, including the terminal. [12] [4] the default `smart` mode lets low-risk commands run without asking. [15] [5]

by default, each person in a shared channel gets a separate session (`group_sessions_per_user: true`). [12] every allowed user can run every slash command. [12]

in `~/.hermes/config.yaml` under `gateway.platforms.discord.extra`, list admin ids in `group_allow_admin_from` for server channels and `allow_admin_from` for direct messages. [1] [5] an empty list (`[]`) means no admins. non-admins get `/help`, `/whoami` and any commands you allow in `group_user_allowed_commands` or `user_allowed_commands` respectively. [1]

if setup added you as the owner, skip this edit. otherwise, in discord choose **Settings** > **Advanced** > **Developer Mode** and turn it on. right-click your name and choose **Copy User ID**. [1]

in `~/.hermes/.env` replace `your-user-id` below with that number. separate additional ids with commas. hermes never matches server nicknames or display names. [1] [2]

```
DISCORD_ALLOWED_USERS=your-user-id
```

if the gateway is already running, use `hermes gateway restart` after editing the file. [1]

see also: [openclaw on discord](https://dusk.bot/guides/openclaw-discord)

## how do i get my first reply in a channel?

**start the gateway, then try the same question privately and in a regular text channel.** [1] [4]

accept the wizard's offer to start or restart it. if it asks about running at login, **Yes** is the default. [4] [9] the gateway also runs scheduled jobs and connects your other configured chats. [4]

if you skipped startup and have no service, run this and leave the terminal open. [4] [14]

```
hermes gateway
```

**direct message.** once the bot comes online, open its profile and choose **Message**. ask which month follows june. expect a reply without a tag. [2]

**channel.** send the same question as a new post. expect silence. now type `@` and select the bot user. a role can have the same name. [2] [12]

**thread.** send the tagged question. look for the reply in a new thread. by default, you can ask a follow-up there without tagging hermes again. [12]

## why is my hermes discord bot offline or silent?

**the gateway log tells you if discord refused the connection or hermes refused the sender.** [1]

in another terminal, read the last 100 lines. [14]

```
hermes logs gateway -n 100
```

**offline.** if `hermes gateway status` shows a stopped service, run `hermes gateway start` to bring it online. [4] if you reset the token, update `DISCORD_BOT_TOKEN` in `~/.hermes/.env` and run `hermes gateway restart` to load it. [1]

**`PrivilegedIntentsRequired` or `4014`** means discord refused an intent. enable the switch named in the log, click **Save Changes** and restart the gateway. [1] [3]

**online, silent everywhere.** look for `No Discord access policy configured` in the log. add your user id and restart the gateway. [1]

**only one channel fails.** in the channel's **Permissions**, give the bot's role **View Channel**, **Read Message History** and **Send Messages**. a channel in `DISCORD_IGNORED_CHANNELS` stays silent even when tagged. [1]

**error `50001` when creating a thread.** check **Create Public Threads** and **Send Messages in Threads** in the parent channel. a category or channel can override the server role. [1]

see also: [discord](https://dusk.bot/integrations/discord), [discord status](https://dusk.bot/status/discord)

## should i require a mention in a busy server?

**yes. keep mentions on and limit who can use the bot first.** [1]

ordinary messages from allowed people can trigger hermes across the server if you set `DISCORD_REQUIRE_MENTION=false` globally. [12]

for a dedicated help channel, right-click it with **Developer Mode** on and choose **Copy Channel ID**. put that id in `DISCORD_FREE_RESPONSE_CHANNELS` in your `.env` file and restart the gateway. [1] [12]

the list starts empty, with no exceptions. listed channels get inline replies by default, and their threads inherit the exception. [1]

a mention can also bring in earlier messages from other people. by default, hermes scans back up to 50 messages, stopping at its last reply. [12] [1]

to require tags even in active threads and stop automatic history lookup, leave `DISCORD_FREE_RESPONSE_CHANNELS` empty. merge this block into `~/.hermes/config.yaml` and restart the gateway. matching settings in `~/.hermes/.env` take priority. [1]

```
discord:
  require_mention: true
  thread_require_mention: true
  history_backfill: false
```

## questions

### where is the official hermes agent discord server?

nous research lists `https://discord.gg/NousResearch` as its community invite. keep your bot token out of support messages. [10] [1]

### when does discord require a review for privileged intents?

discord reviews continued access at 10,000 unique users who can access your app across servers. the owner gets a notice and has 90 days to apply. [6] separately, discord requires app verification at 100 servers. verified apps need approval for privileged intents. [3]

### can someone else approve a command i asked for?

yes. by default, any admitted member of a shared chat can answer a pending approval. [16] set `approvers: []` under `approvals` in `~/.hermes/config.yaml` to limit that to the requester and the admins for that chat. [5]

### does hermes send usage metrics to nous by default?

no. the terminal defaults to **No thanks**. if you previously chose **Share with Nous**, run `hermes setup telemetry` to turn sharing off. [11]

## sources

1. [hermes discord setup, permissions and troubleshooting](https://hermesagent.com/docs/user-guide/messaging/discord), checked 29 december 2026
2. [hermes on numeric discord ids and selecting the bot in a mention](https://hermesagent.com/docs/user-guide/features/voice-mode), checked 29 december 2026
3. [discord gateway intents, verification and close code 4014](https://docs.discord.com/developers/events/gateway), checked 29 december 2026
4. [hermes messaging setup, gateway commands and discord tools](https://hermesagent.com/docs/user-guide/messaging), checked 29 december 2026
5. [hermes user access, pairing and command approvals](https://hermesagent.com/docs/user-guide/security), checked 29 december 2026
6. [discord on who counts toward privileged intent review](https://support-dev.discord.com/hc/en-us/articles/4404772028055-Message-Content-Privileged-Intent-FAQ), checked 29 december 2026
7. [hermes quickstart and how to verify a model before connecting chat](https://hermesagent.com/docs/getting-started/quickstart), checked 29 december 2026
8. [hermes terminal commands and gateway logs](https://hermesagent.com/docs/reference/cli-commands), checked 29 december 2026
9. [hermes on the choice to run at login](https://hermesagent.com/docs/developer-guide/gateway-internals), checked 29 december 2026
10. [official hermes sites and the nous research discord invite](https://hermesagent.com/docs/getting-started/official-domains), checked 29 december 2026
11. [hermes usage metrics and consent](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
12. [hermes: discord](https://hermesagent.com/docs/user-guide/messaging/discord.md), checked 28 december 2026
13. [hermes: installation](https://hermesagent.com/docs/getting-started/installation.md), checked 28 december 2026
14. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026
15. [hermes: configuration](https://hermesagent.com/docs/user-guide/configuration.md), checked 29 december 2026
16. [hermes: security](https://hermesagent.com/docs/user-guide/security.md), checked 29 december 2026

## read next

- [**how do i keep hermes agent running on a vps?** log out, then text your bot.](https://dusk.bot/guides/hermes-agent-vps)
- [**what's the best ai bot for discord?** who pays for a reply and who can ask.](https://dusk.bot/guides/discord-ai-bot)
- [**how do i open the hermes agent dashboard?** your old port can open the new webapp.](https://dusk.bot/guides/hermes-agent-dashboard)
- [**how do i use kanban in hermes agent?** give the reviewer the brief and the draft.](https://dusk.bot/guides/hermes-agent-kanban)
- [**how do i install and enable hermes agent plugins?** see which plugins can run and when.](https://dusk.bot/guides/hermes-agent-plugins)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
