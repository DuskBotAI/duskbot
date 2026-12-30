---
title: "OpenClaw Slack setup with two tokens and no public URL"
description: "Connect OpenClaw to Slack in Socket Mode. See where the xapp- and xoxb- tokens go, what to send your workspace admin and how to get a first reply."
url: https://dusk.bot/guides/openclaw-slack
---

# how do i set up an openclaw slack bot?

the openclaw slack plugin lets you chat with your ai agent in channels and direct messages. [1] create a slack app in socket mode and you won't need a public url. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-slack#how-made)

put the `xapp-` app token in `SLACK_APP_TOKEN` and the `xoxb-` bot token in `SLACK_BOT_TOKEN`. [1] if slack asks for approval, tell your admin which channels the bot needs. keep both tokens private.

## which slack token goes where in openclaw?

get both tokens from the same slack app. [18] openclaw uses the app token to connect and the bot token to send replies. [1] [2]

| what you need | in slack | in openclaw |
| --- | --- | --- |
| app token `xapp-` [1] [2] | under **basic information**, open **app-level tokens**. generate a token with `connections:write` | set `SLACK_APP_TOKEN` for `channels.slack.appToken` |
| bot token `xoxb-` [1] [2] | under **oauth & permissions**, install the app and copy the **bot user oauth token** | set `SLACK_BOT_TOKEN` for `channels.slack.botToken` |
| connection [3] | enable socket mode in the app | the openclaw gateway connects to slack without a public address or tunnel |
| approval, if required [4] [5] [9] | explain why the bot needs to read history and post replies | say where the gateway runs and which model receives messages |
| first direct message [16] [17] | send a direct message from the app's **messages** tab | approve your sender id under **dm access requests** |
| first channel reply [6] [16] | add the bot to the channel and mention it with `@` | list the channel id under `channels.slack.channels` |

## what will my slack workspace admin ask?

your admin may ask why openclaw needs channel history if it waits for a mention. if your workspace requires approval, the owner or app manager sees the permissions you request. [4] use the comment to say what the bot will do and who'll maintain it. [5]

here's a sample request for a team using a local model.

i'd like openclaw to summarize threads in `#incident-drills` when i mention it. the bot needs permission to read channel history and post under its own name. i'll maintain openclaw and run the model on our team mac.

- **can the bot read messages without a mention?** yes. with the right history permission, slack lets the bot read messages in channels it has joined. [7] the mention rule controls when openclaw replies. [6]
- **who else sees the messages?** openclaw saves conversations on the computer running its gateway. if you [choose a hosted model](https://dusk.bot/guides/best-model-for-openclaw), openclaw also sends messages to that provider. [9]
- **can teammates use my personal tools?** yes, if you give them access to your personal agent. give the team a separate gateway with work accounts. [10] review [what openclaw can reach](https://dusk.bot/guides/is-openclaw-safe) before inviting anyone.

see also: [openclaw raspberry pi](https://dusk.bot/guides/openclaw-raspberry-pi)

## how do i create the slack app?

for direct messages and channel mentions in one workspace, use openclaw's **minimal** manifest. [2] a manifest tells slack which permissions and events the bot needs. [11] choose **recommended** instead if the bot needs files or reactions. [2]

once your openclaw agent can answer you, install the slack plugin on the gateway computer. [1] [2] all commands are from the docs, read 28 december 2026.

```
openclaw plugins install @openclaw/slack
```

1. open `api.slack.com/apps` and choose **create new app**, then **from a manifest**. select your workspace. [2]
2. openclaw uses socket mode by default. [21] in openclaw's slack setup instructions, find **quick setup** and copy the **socket mode** manifest you chose. [2] paste it into slack. review the permissions and choose **create**.
3. under **basic information**, choose **app-level tokens**, then **generate token and scopes**. add `connections:write`, choose **generate** and copy the app token. [2]
4. open **oauth & permissions** and install the app in your workspace. copy the **bot user oauth token**. [1]

minimal still requests `channels:history` for public channels, `groups:history` for private ones and `im:history` for direct messages. [2] [11] `chat:write` lets the bot reply. [11]

see also: [openclaw sandbox](https://dusk.bot/guides/openclaw-sandbox)

## where do i put the tokens so openclaw can use them?

save both tokens in `~/.openclaw/.env` on the computer running the gateway. a background service won't see variables you set in a terminal. [12] keep the file private. [10]

for the default slack account, put `SLACK_APP_TOKEN` and `SLACK_BOT_TOKEN` on separate lines. follow each name with `=` and the full token, including its prefix. [1] [2]

by default, the tokens alone won't start the slack plugin. [6] merge the settings below into `~/.openclaw/openclaw.json` and keep your existing channels. [13] leave the token names as they are. [2]

- right-click your slack channel and choose **copy link**. replace `C12345678` with the channel id at the end of the link. [6]
- open your slack profile and choose **more**, then **copy member id**. [14] replace `U123` with that id to limit channel requests to you. [6] [8] don't leave `users` out or empty: then any person in that channel can use the bot. [20]

with `groupPolicy: "allowlist"`, an empty `channels` list means nobody can use the bot in channels. [19] `dmPolicy: "pairing"` makes each new person wait for your approval. `dmPolicy: "open"` with `"*"` in `allowFrom` lets anyone send it direct messages. [17]

the `users` list limits who can start a reply. by default, messages from other people can still reach the model as context. [19]

when openclaw joins an allowed slack channel, it can read up to 100 recent messages to write its introduction. [8] `joinIntro: false` turns off that greeting. [6]

```
{
  channels: {
    slack: {
      enabled: true,
      mode: "socket",
      appToken: { source: "env", provider: "default", id: "SLACK_APP_TOKEN" },
      botToken: { source: "env", provider: "default", id: "SLACK_BOT_TOKEN" },
      dmPolicy: "pairing",
      groupPolicy: "allowlist",
      joinIntro: false,
      channels: {
        C12345678: {
          enabled: true,
          requireMention: true,
          users: ["U123"]
        }
      }
    }
  }
}
```

for direct messages only, set `groupPolicy` to `"disabled"` and leave out the inner `channels` block. [6] [19]

if the gateway runs as a service, restart it to pick up the new variables. wait for any active replies to finish first. [15]

```
openclaw gateway restart
```

if the gateway isn't running, you can start it in a terminal instead. [2]

```
openclaw gateway
```

see also: [openclaw on discord](https://dusk.bot/guides/openclaw-discord)

## why did openclaw send me a code instead of an answer?

by default, openclaw waits for you to approve a new sender before answering a slack direct message. [21] [17]

send a direct message from the app's **messages** tab in slack. [16] in openclaw, go to **settings**, **channels**, then **dm access requests**. match the sender to your slack member id and choose **approve**. [17]

if you prefer the terminal, replace `<code>` with the code from your own direct message. run this on the gateway computer. [6]

```
openclaw pairing approve slack <code>
```

send your question again after approval. a slack pairing code from openclaw lasts an hour. [17] sending another message while you wait won't get you a new code. [17]

## why does openclaw reply in a dm but ignore a channel?

pairing grants access to direct messages only. [17] in the slack channel header, open **agents & apps** and add openclaw. start a new message and select the bot from slack's `@` menu. [16]

if you get no reply, compare the channel id and your member id with the settings above. the `users` list under that channel controls who can ask for a reply. [6] [18]

if only private channels fail, look for the `message.groups` event and the `groups:history` permission in slack. after changing permissions, reinstall or reauthorize the app. [11] your workspace may require a fresh review. [4]

see also: [slack outages, day by day](https://dusk.bot/status/slack)

## why won't openclaw connect when both slack tokens are set?

a token can be in the right file and still be unreadable to the gateway. look for slack in the channel status report. [18]

```
openclaw channels status --probe --json
```

- `configured_unavailable` means openclaw couldn't read the secret. look at `appTokenStatus` or `botTokenStatus` to see which variable to fix. [18]
- `slack token mismatch` in the logs means the tokens came from different slack apps. [18] if you've already replaced a token, look for an old value in the settings. a token saved directly there overrides the environment variable. [2]

## questions

### do i need to open a port for openclaw to reach slack?

no. in socket mode the openclaw gateway starts an outbound connection. if your network filters traffic, ask whether it allows secure websockets to `wss-primary.slack.com`. [3] slack's http mode needs a public address and uses a signing secret in place of the app token. [1]

### can i add the openclaw bot to an existing group dm?

no. mentioning the bot won't bring it into an existing slack group conversation. for a private discussion, create a private channel, allow it in openclaw and invite the bot there. [6]

### will the openclaw slack bot post as me?

no. the bot posts under the app's name. [11] in the separate user identity mode, openclaw can read and post as the human who authorizes the slack app. [2]

## sources

1. [slack's openclaw plugin guide and token prefixes](https://docs.slack.dev/ai/openclaw-slack-plugin/), checked 28 december 2026
2. [openclaw slack setup and the minimal socket mode manifest](https://docs.openclaw.ai/channels/slack/setup.md), checked 28 december 2026
3. [openclaw on socket mode and public addresses](https://docs.openclaw.ai/channels/slack/transports), checked 28 december 2026
4. [slack on who reviews app requests and what they see](https://slack.com/help/articles/360024269514-Manage-app-requests-for-your-workspace), checked 28 december 2026
5. [slack's questions for an app security review](https://slack.com/help/articles/360001670528-Security-recommendations-for-approving-apps), checked 28 december 2026
6. [openclaw slack channel access, mentions and pairing](https://docs.openclaw.ai/channels/slack/access-control), checked 28 december 2026
7. [slack on which conversations a bot token can read](https://docs.slack.dev/reference/methods/conversations.history/), checked 28 december 2026
8. [openclaw slack settings and history used for introductions](https://docs.openclaw.ai/gateway/config-channels/workplace-chat), checked 28 december 2026
9. [openclaw on local storage and messages sent to model providers](https://docs.openclaw.ai/help/faq/where-things-live-on-disk), checked 28 december 2026
10. [openclaw on separate gateways for team agents](https://docs.openclaw.ai/gateway/security/secrets-and-storage), checked 28 december 2026
11. [openclaw on slack permissions and events](https://docs.openclaw.ai/channels/slack/manifest-and-scopes), checked 28 december 2026
12. [how the openclaw gateway loads environment variables](https://docs.openclaw.ai/help/faq/env-vars), checked 28 december 2026
13. [openclaw on editing existing settings](https://docs.openclaw.ai/gateway/configuration), checked 28 december 2026
14. [slack on copying your member id](https://slack.com/help/articles/360003827751-Create-a-link-to-a-members-profile-), checked 28 december 2026
15. [openclaw gateway restarts after environment changes](https://docs.openclaw.ai/cli/gateway/restart-and-supervision), checked 28 december 2026
16. [slack on messaging an agent and adding it to a channel](https://slack.com/help/articles/33076000248851-Work-with-AI-agents-in-Slack), checked 28 december 2026
17. [openclaw pairing requests and code expiry](https://docs.openclaw.ai/channels/pairing), checked 28 december 2026
18. [openclaw on silent slack channels and mismatched tokens](https://docs.openclaw.ai/channels/troubleshooting-teams-slack-telegram#slack), checked 28 december 2026
19. [openclaw group settings for direct messages only](https://docs.openclaw.ai/channels/groups), checked 28 december 2026
20. [openclaw source code for the slack sender list](https://github.com/openclaw/openclaw/blob/main/extensions/slack/src/monitor/auth.ts), checked 28 december 2026
21. [openclaw: slack](https://docs.openclaw.ai/channels/slack.md), checked 28 december 2026

## read next

- [**how do i use codex in openclaw?** same model, different bill.](https://dusk.bot/guides/openclaw-codex)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)
- [**how do i use gemini in openclaw?** ultra can cover chat while search bills a key.](https://dusk.bot/guides/openclaw-gemini)
- [**how do i connect openclaw to imessage?** keep system integrity protection on.](https://dusk.bot/guides/openclaw-imessage)
- [**how do i set up openclaw on my iphone?** your phone still needs a running gateway.](https://dusk.bot/guides/openclaw-ios)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
