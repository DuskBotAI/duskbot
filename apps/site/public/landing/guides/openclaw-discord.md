---
title: "OpenClaw Discord setup for DMs and server channels"
description: "Connect OpenClaw to Discord, approve your first DM and limit replies to one channel. Find the exact rule blocking a server mention."
url: https://dusk.bot/guides/openclaw-discord
---

# how do i set up an openclaw discord bot?

install the openclaw discord plugin, create a bot and enable **Message Content Intent** for ordinary server messages. [21] [21]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-discord#how-made)

invite it to your server, set its token privately on the openclaw machine and start the gateway. [1] new dm senders need pairing by default. [22] allow your server separately, restrict access to your user id and @mention the bot. [2]

## why does the bot answer a dm but ignore a server message?

discord controls what the bot can read. openclaw decides who can get a reply. [1] [2] approving a direct message gives that sender access in private only. openclaw ignores group dms by default. [3] [2]

| where you wrote | what discord needs | openclaw's default | what to try first |
| --- | --- | --- | --- |
| private dm [1] [3] | **Direct Messages** on for your server. message content access is optional here | a new sender gets a pairing code | look under **Settings** > **Channels** > **DM access requests** |
| server @mention [1] [12] | a direct mention works without the intent in the fallback setup below | an empty server list blocks every server | compare your server id with the entries under `guilds` |
| plain server message [1] [2] | **Message Content Intent** to read the text | even in an allowed channel, the bot waits for a mention | ask again with an @mention or reply to the bot |
| thread or forum post [1] [2] | **Send Messages in Threads** to post a reply | the parent channel's rule applies unless the thread has its own entry | look for the parent channel in your server's `channels` list |

see also: [openclaw on whatsapp](https://dusk.bot/guides/openclaw-whatsapp)

## how do i install the discord plugin?

**install the plugin on the computer running your openclaw gateway.** that's what keeps your chat channels connected. [23]

start with a private discord server and a working [chat model](https://dusk.bot/guides/best-model-for-openclaw). if you skipped model setup, run `openclaw onboard` and choose a provider. get a reply in the openclaw dashboard before adding discord. [1] [7]

run `openclaw channels list --all` and look for `installed` beside discord. [6] if it's missing, [review the plugin](https://dusk.bot/guides/openclaw-plugins) first. it runs code on your machine. [24]

clawhub receives a label saying where the install started. if you're signed in, openclaw also reports which plugin you installed. set `CLAWHUB_DISABLE_TELEMETRY=1` before installing to opt out. [9]

with gateway administrator access, install the discord plugin. [17] [21]

```
openclaw plugins install @openclaw/discord
```

## which discord switch lets the bot read server messages?

**turn on Message Content Intent under Bot > Privileged Gateway Intents.** without it, discord leaves out the text of ordinary messages that don't mention the bot. [1] [2]

1. open `https://discord.com/developers/applications` in your browser. click **New Application** and give it a name. [1]
2. select **Bot** and set **Username**. scroll to **Privileged Gateway Intents** and enable **Message Content Intent**. [1]
3. enable **Server Members Intent** for role restrictions or looking up people by name. **Presence Intent** is optional. [1]

openclaw requests message content by default. if discord can't grant it, set `channels.discord.intents.messageContent` to `false` and keep `requireMention: true` on every server channel. dms and direct @mentions still work. [5] [25]

see also: [openclaw on slack](https://dusk.bot/guides/openclaw-slack)

## where do i put the discord bot token?

**keep the token on the openclaw machine and out of discord, even in a dm.** on a new bot, click **Reset Token** on the **Bot** page to generate your first token. copy it. [21] [1]

for the default account, open `~/.openclaw/.env` in a text editor. add this line, replacing `YOUR_BOT_TOKEN` with the token you copied. [1] [9]

```
DISCORD_BOT_TOKEN="YOUR_BOT_TOKEN"
```

if the gateway runs as a service, wait for active replies to finish. a plain restart interrupts them and picks up the environment change. run `openclaw gateway restart` now. [26] [20]

if you run the gateway in a terminal, press **Ctrl+C** there. you'll start it again after saving the discord settings. [7]

## how do i invite the bot and get my discord ids?

**build the invite in the developer portal under OAuth2 > OAuth2 URL Generator.** select both `bot` and `applications.commands` under scopes. [1]

under **Bot Permissions**, select **View Channels** in **General Permissions**. in **Text Permissions**, select **Send Messages**, **Read Message History**, **Embed Links** and **Attach Files**. add **Send Messages in Threads** for threads and forum posts. [1]

open the generated link, select your private server and click **Continue**. the bot should appear in your server. [1]

in the discord app, turn on **User Settings** > **Developer** > **Developer Mode**. on mobile, look under **App Settings** > **Advanced**. [1]

- right-click the server icon and choose **Copy Server ID**. [1]
- right-click your own avatar and choose **Copy User ID**. [1]
- right-click the server icon again and turn on **Privacy Settings** > **Direct Messages** so the bot can send your pairing code. [1]

## how do i limit the bot to my account in one channel?

**list your server, your user id and the channel together.** openclaw calls a server a guild. `groupPolicy` defaults to `allowlist`, so an empty `guilds` list blocks every server. [27] [12]

start with your own account. everyone who can message the agent shares its tools. by default, it can [run commands on the gateway computer](https://dusk.bot/guides/is-openclaw-safe) without asking. [8]

the token variable alone won't start discord in a normal setup. [27] for a fresh connection, save the following as `discord.patch.json5` in your current folder. replace both ids inside the quotes. change `support` to your channel name without the `#` sign. [1] [5]

```
{
  channels: {
    discord: {
      enabled: true,
      token: { source: "env", provider: "default", id: "DISCORD_BOT_TOKEN" },
      joinIntro: false,
      groupPolicy: "allowlist",
      guilds: {
        "YOUR_SERVER_ID": {
          users: ["YOUR_USER_ID"],
          requireMention: true,
          channels: { "support": { enabled: true } },
        },
      },
    },
  },
}
```

by default, openclaw can introduce itself when it joins an allowed server. with **Read Message History**, it can use up to 100 recent messages for that post. `joinIntro: false` skips the introduction. [28] [19]

without a `channels` block, every visible channel in the allowed server qualifies. add one entry and unlisted channels are blocked. [27] without a user or role restriction, any member in an allowed channel can trigger a reply. [2]

if only you use the bot, openclaw recommends a dm allowlist over pairing. under `channels.discord`, add `dmPolicy: "allowlist"` and `allowFrom: ["YOUR_USER_ID"]` with your own id. the list can't be empty. [29] [2]

run the first line to preview the patch. if it passes, run the second to save it. patches merge objects, so existing server and channel entries can remain. [1] [10]

```
openclaw config patch --file ./discord.patch.json5 --dry-run
openclaw config patch --file ./discord.patch.json5
```

without a background service, run `openclaw gateway` and leave that terminal open. [1] in another terminal, run `openclaw channels status --probe` and look for a connected discord account. [4] [6]

if discord blocks or rate-limits the application lookup at startup, set `channels.discord.applicationId` to the application id from the developer portal. [21]

see also: [hermes on discord](https://dusk.bot/guides/hermes-agent-discord)

## how do i approve my first discord dm?

**with the default pairing policy, message the bot privately and approve the request matching your discord user id.** openclaw sends a code and waits for approval before processing messages from a new sender. [1] [3]

dm approval alone doesn't give you owner-only commands or exec approval prompts. [3] [13] if no owner exists, an admin can select **Also make this sender the first command owner** or add `--owner` to `openclaw pairing approve` when approving your id. [29] [3]

in the openclaw dashboard, go to **Settings** > **Channels** > **DM access requests**. match your id, choose **Approve** and look for **DM access approved**. [3]

or use the terminal. both commands need `operator.admin` access while the gateway runs. list requests first. replace `CODE` with the pairing code from your dm before running the second command. [1] [11]

```
openclaw pairing list discord
openclaw pairing approve discord CODE
```

openclaw allows up to 3 pending dm requests per channel account. [29] repeat messages get no reply while a request is pending. the code expires after 1 hour. if it expires, message the bot again. [3] [21]

once approved, ask a question in private. then ask it again in your chosen server channel with an @mention. a direct reply to the bot also counts as a mention. [1] [27]

on a private server with **Message Content Intent** enabled, you can let the bot reply without an @mention. replace `YOUR_SERVER_ID` with your server id and run this on the gateway machine. [21] [2]

```
openclaw config set 'channels.discord.guilds.YOUR_SERVER_ID.requireMention' false
```

## why is the bot still silent when i mention it?

**ask openclaw which rule applies to that exact channel.** put your server name, channel and handle in the first command. replace `123` in the second with the numeric channel id from the result. [6] [30]

```
openclaw channels resolve --channel discord "My Server/#support" "@someone"
openclaw channels capabilities --channel discord --target channel:123
```

- **blocked channel.** even an empty `channels.discord.accounts.default.guilds` overrides the server list you edited. put your rule in the list the account uses. [31]
- **allowed channel.** the result shows whether mentions are required. test sender access separately by mentioning the bot from the account in `users`. [6]
- **`Used disallowed intents`** means it's time to revisit the portal switches. enable **Message Content Intent** and [restart the gateway](https://dusk.bot/guides/restart-openclaw) after changing intents. [4]

## questions

### can openclaw read server messages that don't mention it?

yes, with **Message Content Intent** on. set `requireMention: false` to let the bot reply as those messages arrive. [2] [1] if you mention it later, openclaw needs **Read Message History** in that channel to fetch earlier messages for context. [4] [18]

`channels.discord.historyLimit` defaults to `20`. setting it to `0` stops automatic history reads. explicit reads and the message you're replying to can still reach the agent. [4] [18]

### does the bot remember my dms in a server channel?

each server channel has its own session. openclaw loads `MEMORY.md` automatically in discord dms only. it can still look up notes with memory tools. [1] [13] by default, people you approve for dms share the agent's main session. set `session.dmScope` to `"per-channel-peer"` for separate conversations. [14]

### does discord need to approve message content intent?

below 10,000 users you can turn it on in the portal. at 10,000, discord requires review for continued access. it counts unique people with access across all servers where you installed the app. you have 90 days to apply. [15] [15]

### where can i join the official openclaw discord server?

open `https://openclaw.ai/install` and choose **Community** > **Discord** for the project's community server. [16]

## sources

1. [openclaw discord setup, invites and bot tokens](https://docs.openclaw.ai/channels/discord/setup), checked 29 december 2026
2. [openclaw discord server, channel and sender rules](https://docs.openclaw.ai/channels/discord/access-control), checked 29 december 2026
3. [openclaw dm requests, approval and expiry](https://docs.openclaw.ai/channels/pairing), checked 29 december 2026
4. [openclaw fixes for discord intents and blocked channels](https://docs.openclaw.ai/channels/troubleshooting), checked 29 december 2026
5. [openclaw defaults for discord intents and channel names](https://docs.openclaw.ai/gateway/config-channels/community-chat), checked 29 december 2026
6. [openclaw channel status, name lookup and permissions](https://docs.openclaw.ai/cli/channels), checked 29 december 2026
7. [openclaw model setup and dashboard chat](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
8. [who can use an openclaw agent's tools](https://docs.openclaw.ai/gateway/security/trust-model), checked 29 december 2026
9. [openclaw environment files and clawhub install reports](https://docs.openclaw.ai/help/environment), checked 29 december 2026
10. [how openclaw previews and applies a configuration patch](https://docs.openclaw.ai/cli/config), checked 29 december 2026
11. [openclaw pairing commands and administrator access](https://docs.openclaw.ai/cli/pairing), checked 29 december 2026
12. [openclaw group access, mentions and message context](https://docs.openclaw.ai/channels/groups), checked 29 december 2026
13. [openclaw discord introductions and chat sessions](https://docs.openclaw.ai/channels/discord/messaging), checked 29 december 2026
14. [how to separate private chats in openclaw](https://docs.openclaw.ai/gateway/security/access-control), checked 29 december 2026
15. [discord on access to privileged intents and review](https://support-dev.discord.com/hc/en-us/articles/4404772028055-Message-Content-Privileged-Intent-FAQ), checked 29 december 2026
16. [openclaw's community menu and discord invite](https://openclaw.ai/install), checked 29 december 2026
17. [openclaw plugin permissions and install sources](https://docs.openclaw.ai/tools/plugin), checked 29 december 2026
18. [openclaw discord history and reply context](https://docs.openclaw.ai/channels/discord/sessions-and-events), checked 29 december 2026
19. [what an openclaw introduction reads and where it posts](https://docs.openclaw.ai/channels), checked 29 december 2026
20. [openclaw restarts after environment changes](https://docs.openclaw.ai/cli/gateway/restart-and-supervision), checked 29 december 2026
21. [openclaw: discord setup](https://docs.openclaw.ai/channels/discord/setup.md), checked 28 december 2026
22. [openclaw: discord](https://docs.openclaw.ai/channels/discord.md), checked 28 december 2026
23. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
24. [openclaw: plugins](https://docs.openclaw.ai/tools/plugin.md), checked 28 december 2026
25. [openclaw: discord without message content access](https://docs.openclaw.ai/gateway/config-channels/community-chat.md), checked 29 december 2026
26. [openclaw: restart and supervision](https://docs.openclaw.ai/cli/gateway/restart-and-supervision.md), checked 28 december 2026
27. [openclaw: discord server access](https://docs.openclaw.ai/channels/discord/access-control.md), checked 29 december 2026
28. [openclaw: automatic discord introductions](https://docs.openclaw.ai/channels/discord/messaging.md), checked 29 december 2026
29. [openclaw: dm pairing policies](https://docs.openclaw.ai/channels/pairing.md), checked 29 december 2026
30. [openclaw: discord channel permissions](https://docs.openclaw.ai/cli/channels.md), checked 29 december 2026
31. [openclaw: discord server list precedence](https://docs.openclaw.ai/channels/troubleshooting.md), checked 29 december 2026

## read next

- [**how do i set up an openclaw telegram bot?** a pairing code means your message got through.](https://dusk.bot/guides/openclaw-telegram)
- [**where do i find my openclaw gateway token?** share the chat link. keep the token private.](https://dusk.bot/guides/openclaw-gateway-token)
- [**why does openclaw say “pairing required”?** read the words after 1008.](https://dusk.bot/guides/openclaw-pairing-required)
- [**how do i use codex in openclaw?** same model, different bill.](https://dusk.bot/guides/openclaw-codex)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)
- [**how do i use gemini in openclaw?** ultra can cover chat while search bills a key.](https://dusk.bot/guides/openclaw-gemini)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
