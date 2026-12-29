---
title: "OpenClaw tutorial for beginners, from setup to Telegram"
description: "Install OpenClaw, connect Telegram and summarize a pasted note. Limit the agent’s tools, approve your account and find out why a reply is missing."
url: https://dusk.bot/guides/openclaw-tutorial
---

# how do i get started with openclaw?

install openclaw with the installer from `openclaw.ai`, connect a chat model in **Quick start** and get a first reply in the dashboard. [3] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-tutorial#how-made)

then limit the agent’s tools to `session_status`, connect telegram and confirm only your account. [8] [11] paste a short note for the bot to summarize. send `/stop` on its own to cancel the run. [15]

## what should i try tonight and what can wait?

get a reply in the dashboard before you connect telegram. that gives you somewhere to try the same question if your phone goes quiet. [1]

| job | when and where | what to type | what to look for |
| --- | --- | --- | --- |
| first reply [1] | tonight, in the dashboard | `what’s the plural of library?` | a reply with `libraries` |
| tool access [8] [10] | tonight, in telegram | `/tools` | only `session_status` after you apply the limit below |
| note summary [17] | tonight, in telegram | the practice message below | the new venue and the job nobody has taken yet |
| permissions [19] | next week, in the terminal | `openclaw security audit` | any warnings about access to files or commands. this check changes nothing |
| scheduled work [20] | next week, in the terminal | `openclaw automations list --all` | a new install has **Proactive check** turned off |

see also: [openclaw safety](https://dusk.bot/guides/is-openclaw-safe)

## how do i install openclaw on my computer?

**use a computer you control and a browser profile only you use.** setup gives that browser lasting administrator access to openclaw. [5] the gateway is the program on your computer that connects your chat apps to the agent. [21]

both installers below run downloaded code immediately. compare the whole command with openclaw’s install instructions first. verify the address starts with `https://openclaw.ai/` and run only the command for your system. [2] [3]

**macos, linux or wsl2.** linux armv7 is unsupported. on a mac, you can also [use the mac app](https://dusk.bot/guides/openclaw-macos-app). [3] [29]

```
curl -fsSL https://openclaw.ai/install.sh | bash
```

**native windows.** open powershell 5 or later. [3] [29]

```
iwr -useb https://openclaw.ai/install.ps1 | iex
```

the installer adds node.js if needed and starts guided setup. [2] if you manage node yourself, the minimum is 24.16.0 on 24.x or 26.1.0. for the security fixes, use 24.24.0 or later on 24.x, or 26.15.1 or later. [30] [3]

## which setup options should i choose?

**choose a chat model you already have access to and keep the gateway in your terminal tonight.** use a provider sign-in or an api key for this walkthrough. [1] skip connections that launch a separate command-line assistant. those programs can have their own permissions. [24]

on a fresh install, openclaw can run shell commands on your computer without asking. those commands can change or delete files. sandboxing starts off. [31] [6]

1. read the security notice. choose **Quick start**, which uses full access, then **One agent**, the default. [32] [4]
2. pick a detected connection or choose **More…** to find your provider. openclaw requests a real reply. if verification fails, fix the reported error and retry. **Skip for now** leaves chat and the gateway off. [4]
3. at **Keep OpenClaw running in the background?** choose **No** tonight. the default, **Yes**, installs a service. **No** keeps the gateway in this terminal. [32]

the dashboard should open in your browser. leave the first terminal open and use a second one for the remaining commands. if you need to reopen the dashboard, run `openclaw dashboard` from that second terminal. [1] [33]

## how do i turn off shell and file tools?

**allow only the `session_status` tool for tonight’s job.** it can show usage and change the model for this chat. [9] openclaw still posts the agent’s answer when the separate `message` tool is blocked. [34]

before you apply the limit, try the library question from the table in the dashboard. when the agent asks what to call it, pick a name and finish setup. [1] [27]

with only `session_status`, the agent can’t save its identity to `IDENTITY.md` and `SOUL.md` or delete `BOOTSTRAP.md`. setup can come back. [35] [25]

run `openclaw config file` to find the active settings file. open it in a text editor. merge these settings into the top level. if `tools` already exists, add `allow` inside it and keep the other settings. [7] [8]

```
{
  "tools": {
    "allow": ["session_status"]
  }
}
```

keep `session_status` in the list. an empty `tools.allow` removes that filter. other restrictions still apply. [36] don’t put `allow` and `alsoAllow` in the same object. [25]

save the file and run `openclaw config validate` to catch mistakes. [37] the gateway normally applies valid edits automatically. an invalid edit leaves the old settings in force. fix any reported errors before continuing. [7]

later, for messaging without `exec`, set `tools.profile` to `"messaging"` and remove `tools.allow` in the same edit. [25] add extra tools by name in `tools.alsoAllow`. [38]

## how do i let only my telegram account in?

**confirm your own telegram account during setup and keep the bot out of groups.** [11]

in telegram, verify the handle is exactly `@BotFather` before sending `/newbot` in that chat. follow the prompts and save the token. [39] keep it private. anyone with it can control your bot. [28]

in your second terminal, run the command below. paste the token when setup asks for it. [39]

```
openclaw channels add --channel telegram
```

open the link or scan the qr code, tap **Start** in telegram and confirm your account back in setup. this sets `dmPolicy` to `allowlist` for your account alone. [39] an empty `allowFrom` in that mode blocks every private message. [40]

your confirmed account can also use the bot in groups you allow. [11] [12] if the gateway has a public https address, send `/controlui` in a private chat with the bot and tap **Open Control UI**. [11] [41]

**got a pairing code instead?** if you skipped confirmation, private messages use pairing by default. message your new bot privately. in the dashboard, open **Settings → Channels → DM access requests**. match the sender to `Your Telegram user id` in the pairing reply. choose **Approve** only for yourself. [12] [13]

look for **DM access approved**. pending requests get no further replies and codes expire after an hour. once approved, send your question again. [13] the [telegram setup guide](https://dusk.bot/guides/openclaw-telegram) covers group access for later.

see also: [openclaw on whatsapp](https://dusk.bot/guides/openclaw-whatsapp)

## what should i ask openclaw to do first?

**paste a short note with an outdated detail and a missing name.** you can spot a bad summary at a glance.

first send `/tools` by itself in your private telegram chat. the list can change between channels. [42] if you see `exec` or `write`, pause and revisit `tools.allow` in the active settings file. [8] [25]

use this practice note. openclaw keeps chat history on the gateway computer. telegram and a hosted model provider both see the text you send. [14]

```
summarize this note for someone who missed the meeting.
give me the current venue, next action and owner.
if nobody took the job, write unassigned.

the book swap moved to the library.
the invitation still says café.
someone needs to correct it before we send it.
```

look for the library as the current venue, an invitation to correct and an unassigned owner. if the bot picks the café, ask it to quote the line about the move.

## how do i stop a run or find a missing reply?

**send `/stop` alone in the same chat to interrupt the job.** plain `stop` goes to the agent as another message. [15] `/stop` ends the active run and its commands. services started with `background: true` keep running. [42] [10]

if a reply is missing, reopen the conversation and read the history before sending the task twice. [26]

- **both chats are quiet.** run `openclaw gateway status` and look for the gateway listening on the default port `18789`. if you closed the foreground gateway, run `openclaw gateway` and leave it running. [1] [11]
- **the dashboard loads but can’t answer.** run `openclaw models status` to inspect the default model and sign-in. use `openclaw onboard` to repair the connection. [43] [4]
- **only telegram is quiet.** run `openclaw channels status --probe` for a live connection test. [44] if you see `getMe returned 401`, repeat channel setup with the current botfather token. if connected, use the account you confirmed. [17] [11]

## what should i leave off until next week?

**leave extra plugins, group chats and scheduled work for later.** [plugins](https://dusk.bot/guides/openclaw-plugins) run code on your gateway. [45] with the default group policy and no groups configured, openclaw blocks all telegram groups. [12]

leave **Proactive check** off. once enabled, it normally runs every 30 minutes, or every hour with an anthropic sign-in, when the agent is idle. it skips a run if its notes are empty. [46] [20]

when you’re done, press **Ctrl+C** in the first terminal. that stops the foreground gateway and keeps your settings. tomorrow, run `openclaw gateway` to start it again. [4] [11]

to run it in the background instead, run `openclaw gateway install` and then `openclaw gateway start`. [1] use `openclaw gateway status --deep` to see if it’s ready. [1]

## questions

### do i need a paid ai subscription to use openclaw?

no. you can use a provider’s api key or run a [local model](https://dusk.bot/guides/openclaw-ollama) on your computer. [1] api calls can cost money. send `/status` after a reply to see the token count and an estimated cost when openclaw knows the price. [18]

### will openclaw answer telegram when my laptop is asleep?

no. a gateway on your laptop stops when the computer sleeps or loses its network connection. [23] a [background service](https://dusk.bot/guides/restart-openclaw) keeps it running after you close the terminal. the computer still needs to stay awake. [4] [23]

### what does openclaw send to the foundation by default?

the daily update request includes software versions, operating system and processor type. the foundation records an approximate location. installation counts and update results can also go out. feature statistics start off. these reports exclude your messages and prompts. [21] set `update.checkOnStart: false` to stop gateway reporting and automatic updates. `openclaw telemetry off` alone leaves update requests and results on. [22]

### can i disconnect telegram without losing its settings?

yes. run `openclaw channels remove --channel telegram` to turn the account off and keep its settings. leave out the `--delete` flag. it removes the saved account settings without asking. [16]

## sources

1. [openclaw getting started and first dashboard reply](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
2. [openclaw installation commands and requirements](https://docs.openclaw.ai/install), checked 29 december 2026
3. [openclaw installer scripts and supported systems](https://docs.openclaw.ai/install/installer), checked 29 december 2026
4. [openclaw quick start, model verification and background service](https://docs.openclaw.ai/start/onboarding), checked 29 december 2026
5. [openclaw guided setup and browser administrator access](https://docs.openclaw.ai/cli/onboard), checked 29 december 2026
6. [openclaw shell commands and default execution permissions](https://docs.openclaw.ai/tools/exec), checked 29 december 2026
7. [openclaw settings file, editing and validation](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
8. [openclaw tool access rules and allowlists](https://docs.openclaw.ai/gateway/sandbox-vs-tool-policy-vs-elevated), checked 29 december 2026
9. [openclaw session status tool and model changes](https://docs.openclaw.ai/concepts/session-tool), checked 29 december 2026
10. [openclaw chat commands, available tools and stopping work](https://docs.openclaw.ai/tools/slash-commands), checked 29 december 2026
11. [openclaw telegram setup and account confirmation](https://docs.openclaw.ai/channels/telegram/setup), checked 29 december 2026
12. [openclaw telegram private messages and group access](https://docs.openclaw.ai/channels/telegram/access-control), checked 29 december 2026
13. [openclaw pairing requests, approval and expiry](https://docs.openclaw.ai/channels/pairing), checked 29 december 2026
14. [openclaw local storage and messages sent to providers](https://docs.openclaw.ai/help/faq/where-things-live-on-disk), checked 29 december 2026
15. [openclaw on canceling a running task](https://docs.openclaw.ai/help/faq/chat-commands-and-stopping), checked 29 december 2026
16. [openclaw channel setup, live connection tests and removal](https://docs.openclaw.ai/cli/channels), checked 29 december 2026
17. [openclaw telegram replies and rejected tokens](https://docs.openclaw.ai/channels/telegram/messaging), checked 29 december 2026
18. [openclaw api charges and estimated costs in chat](https://docs.openclaw.ai/reference/api-usage-costs), checked 29 december 2026
19. [openclaw security audit and read-only checks](https://docs.openclaw.ai/cli/security), checked 29 december 2026
20. [openclaw scheduled checks on a new installation](https://docs.openclaw.ai/gateway/heartbeat), checked 29 december 2026
21. [openclaw gateway and reports to the foundation](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 29 december 2026
22. [openclaw telemetry defaults and controls](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
23. [openclaw on running the gateway on a laptop](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 29 december 2026
24. [openclaw and the permissions of local command-line assistants](https://docs.openclaw.ai/gateway/cli-backends), checked 29 december 2026
25. [openclaw tool profiles and configuration rules](https://docs.openclaw.ai/gateway/config-tools/tool-policy), checked 29 december 2026
26. [openclaw on finding a missing reply](https://docs.openclaw.ai/concepts/messages), checked 29 december 2026
27. [openclaw first conversation and agent identity](https://docs.openclaw.ai/start/bootstrapping), checked 29 december 2026
28. [hermes telegram guide on who can control a bot with its token](https://hermesagent.com/docs/user-guide/messaging/telegram), checked 29 december 2026
29. [openclaw: install](https://docs.openclaw.ai/install.md), checked 28 december 2026
30. [openclaw: node.js](https://docs.openclaw.ai/install/node.md), checked 28 december 2026
31. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
32. [openclaw: quick start access](https://docs.openclaw.ai/start/onboarding.md), checked 29 december 2026
33. [openclaw: cli reference](https://docs.openclaw.ai/cli/dashboard.md), checked 28 december 2026
34. [openclaw: automatic chat replies](https://docs.openclaw.ai/gateway/config-channels/mention-gating-and-history.md), checked 29 december 2026
35. [openclaw: first-run identity setup](https://docs.openclaw.ai/start/bootstrapping.md), checked 29 december 2026
36. [openclaw: tool allowlist rules](https://docs.openclaw.ai/gateway/sandbox-vs-tool-policy-vs-elevated.md), checked 29 december 2026
37. [openclaw: validate settings](https://docs.openclaw.ai/cli/config.md), checked 29 december 2026
38. [openclaw: tool profiles and extra tools](https://docs.openclaw.ai/gateway/config-tools/tool-policy.md), checked 29 december 2026
39. [openclaw: telegram setup](https://docs.openclaw.ai/channels/telegram/setup.md), checked 28 december 2026
40. [openclaw: empty telegram sender list](https://docs.openclaw.ai/channels/telegram/access-control.md), checked 29 december 2026
41. [openclaw: telegram control ui mini app](https://docs.openclaw.ai/channels/telegram/mini-app.md), checked 29 december 2026
42. [openclaw: available tools in chat](https://docs.openclaw.ai/tools/slash-commands.md), checked 28 december 2026
43. [openclaw: cli reference](https://docs.openclaw.ai/cli/models.md), checked 28 december 2026
44. [openclaw: live channel connection check](https://docs.openclaw.ai/cli/channels.md), checked 29 december 2026
45. [openclaw: plugins](https://docs.openclaw.ai/tools/plugin.md), checked 28 december 2026
46. [openclaw: heartbeat migration](https://docs.openclaw.ai/gateway/heartbeat.md), checked 28 december 2026

## read next

- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**openclaw architecture explained through one telegram message** follow a telegram message there and back.](https://dusk.bot/guides/openclaw-architecture)
- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**why does openclaw say “pairing required”?** read the words after 1008.](https://dusk.bot/guides/openclaw-pairing-required)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
