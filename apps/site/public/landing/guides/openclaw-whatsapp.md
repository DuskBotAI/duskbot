---
title: "OpenClaw WhatsApp setup with a second number and QR code"
description: "See which WhatsApp number scans the QR code, which one goes on the allowlist and what to do if you get a pairing code instead of a reply."
url: https://dusk.bot/guides/openclaw-whatsapp
---

# how do i connect openclaw to whatsapp?

run `openclaw channels login --channel whatsapp` to get a qr code. [21] scan it with your second whatsapp account to add openclaw as a linked device. [2] [21]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-whatsapp#how-made)

set `dmPolicy` to `allowlist` and put your everyday number in `allowFrom`. [1] keep the gateway running and text the second number. [2] whatsapp restricts auto-messaging. [3]

## which code do i need for whatsapp?

if your number is already on the allowlist, expect a reply without a pairing code. [4] you still need the login qr to connect the assistant’s account. [1]

| what you see | who uses it | what it grants |
| --- | --- | --- |
| whatsapp login qr [1] [2] | you scan it in whatsapp on the phone with the assistant’s number | openclaw becomes a linked device on the account you selected |
| 8 characters in a private chat [1] [4] | the sender gets the code. you review the request in openclaw | approval lets that sender chat privately. codes last 1 hour, with up to 3 requests pending per account |
| qr from `openclaw qr` [1] [5] | the openclaw mobile app scans this one. keep it private | it connects the mobile app to your gateway. you can skip it for whatsapp setup |

see also: [openclaw and codex](https://dusk.bot/guides/openclaw-codex), [openclaw pairing required](https://dusk.bot/guides/openclaw-pairing-required), [openclaw on discord](https://dusk.bot/guides/openclaw-discord), [openclaw on imessage](https://dusk.bot/guides/openclaw-imessage)

## what do whatsapp’s terms say about bots and business use?

**whatsapp lists auto-messaging and bulk messaging as examples of illegal or impermissible communications.** [3] its general terms require authorization for non-personal use. whatsapp can suspend or disable an account for violations. [3]

openclaw’s plugin uses whatsapp web through baileys. [21] its setup guide doesn’t confirm compatibility with the whatsapp business app or describe a business api connection. [1]

before automating customer replies, confirm that whatsapp authorizes your use. a successful scan only proves you linked the account. [3] [1] whatsapp links to separate terms for the european region and the uk. [3]

## why use a second number for openclaw?

**a second number keeps messages meant for you out of the assistant’s inbox.** openclaw recommends a separate sim, esim or prepaid number. use that account for the scan and your personal one to send questions. [2]

if you choose your personal number during onboarding, openclaw adds it to `allowFrom`, selects `allowlist` and turns on `selfChatMode`. you can then talk to the assistant by messaging yourself. [1]

## how do i add the whatsapp plugin?

**whatsapp login offers to install the plugin if it’s missing.** [21]

install it first if you want to validate the access rules before linking. [8] [22]

start with [openclaw set up](https://dusk.bot/guides/openclaw-tutorial) and a working chat model. for node.js security fixes, use 24.24.0 or later on 24.x, or 26.15.1 or later. [7]

you need admin access to the gateway, the part of openclaw that keeps whatsapp connected. [8] [23] [plugins run code](https://dusk.bot/guides/openclaw-plugins) on that computer. review the plugin before installing it and pin its version in production. [24]

```
openclaw plugins install @openclaw/whatsapp
```

if the plugin is disabled, run `openclaw plugins enable whatsapp` to turn it on. [8] [19] on daytona, skipping this step leaves the channel configured but untrusted. [25]

## how do i let only my number message the bot?

**put your everyday number on the list and switch off incoming group messages.** [1] for a first whatsapp connection, merge these settings into `~/.openclaw/openclaw.json` and keep your other settings. replace `+15555550123` with your **personal** number, including the plus sign and country code. [9] [1]

```
{
  "channels": {
    "whatsapp": {
      "dmPolicy": "allowlist",
      "allowFrom": ["+15555550123"],
      "selfChatMode": false,
      "groupPolicy": "disabled"
    }
  }
}
```

- **private messages.** unlisted numbers get no reply or code. an empty list admits no new senders. [4] as of openclaw 2026.12.18, terminal setup requires at least one sender for this option. [26]
- **self-chat.** `false` ignores messages the linked number sends itself. leaving this unset normally lets them through. [1]
- **groups.** the default `allowlist` policy uses `groupAllowFrom` for group senders. leave it out and openclaw falls back to `allowFrom`. with both lists empty, nobody can trigger a group reply. [11] [21]

if you’ve approved senders before, those approvals can still count alongside your list. [1] run `openclaw config validate` before linking. fix any reported errors. a running gateway keeps its last valid settings when an edit fails. [22] [9]

## where do i scan the whatsapp qr code?

**on the assistant’s phone, open whatsapp and go to Settings → Linked Devices → Link a Device.** [25]

in a terminal on the computer running your gateway, start login. [6] [21] to link a second account named `work`, add `--account work` to the command below. [21]

```
openclaw channels login --channel whatsapp
```

scan the live code in the terminal. a screenshot sent from a remote server can expire on the way. [1] if login reports an expired qr, run the command again. if it timed out confirming a scan, inspect the connection before you retry. [26]

**`status=408 Request Time-out` behind a proxy?** make sure the gateway inherits your proxy settings and `NO_PROXY` doesn’t match `mmg.whatsapp.net`. [21]

run `openclaw gateway status` and look for `Runtime: running` with a successful connection. [16] if the installed service is stopped, run `openclaw gateway start` to bring it back. [27] without a service, run `openclaw gateway` and leave that terminal open. [10]

from your everyday number, message the assistant’s whatsapp number. [2]

## whose whatsapp pairing code should i approve?

**approve only a request you can match to a sender you trust.** with `dmPolicy` unset, openclaw defaults to `pairing` for whatsapp. the classic wizard’s **QuickStart** defaults to `allowlist` and asks for a phone number. [21] [28]

in pairing mode, openclaw sends an unknown number a code and leaves the message unprocessed. repeat messages get no reply while the request waits. [4]

[review tool access](https://dusk.bot/guides/is-openclaw-safe) before inviting anyone else. if the assistant has `exec`, shell commands on the gateway computer can change or delete files without asking by default. [29]

in the openclaw dashboard, open **Settings → Channels → DM access requests**. pick the whatsapp account, verify the sender id and choose **Approve**. once you see **DM access approved**, ask the sender to send a fresh question. [4]

in the terminal, both pairing commands require `operator.admin` while the gateway runs. [12] by default, `pairing list` shows requests for all accounts. add `--account work` to both pairing commands to limit them to `work`. [12] list requests first. [20]

```
openclaw pairing list whatsapp
```

match the sender and replace `<code>` with the code from the chat, leaving out the brackets. [20] approval grants private chat access. command ownership and group access stay separate. [21] [4]

```
openclaw pairing approve whatsapp <code>
```

**expired code?** after 1 hour, send a fresh direct message for another code. [21]

**all 3 slots full?** look for `queue-full` in the log. choose **Dismiss** on an unwanted request to free a slot. that sender can request access again. [4]

## why is whatsapp linked but silent?

**look for a blocked sender before scanning again.** even `OK` in the health table from `openclaw status --deep` only tells you the whatsapp channel is running. [14]

read the account status and the `whatsapp` settings. leave the log running while you send a message. [6] [18]

```
openclaw channels status --channel whatsapp --probe
openclaw config get channels
openclaw logs --follow
```

- **no incoming message.** make sure the linked phone is online and your sending number matches `allowFrom`. [17]
- **`Inbound message blocked (reason=...)`** means an access rule stopped the message. compare `dmPolicy` with the setting you meant to use. look for duplicate keys in the file. the last one wins. [1] [18]
- **the dashboard shows a reply.** look for `auto-reply delivery failed` in the log. if openclaw reports pending delivery, let it reconnect. don’t resend it. [1]

**logged out or stuck reconnecting?** relink if the logs show `loggedOut` or status codes `409-515`. [30] for a reconnect loop, fix the host’s connection and timing first. relink if the loop continues. [1]

logout clears the saved sign-in. first back up the account’s auth directory, normally `~/.openclaw/credentials/whatsapp/<accountId>`. [1] for a named account, add `--account work` to both commands, replacing `work` with your account id. [17]

```
openclaw channels logout --channel whatsapp && openclaw channels login --channel whatsapp --verbose
```

## questions

### what if i scanned the qr with the wrong whatsapp account?

logging out stops the listener and deletes the saved sign-in. that alone doesn’t confirm whatsapp revoked access. [31] for the default account, run `openclaw channels logout --channel whatsapp` and review linked devices on the phone. run `openclaw channels login --channel whatsapp` again with the intended account. [6] [1]

### can people who text my assistant share chat history?

yes. direct messages share the agent’s main session by default. [21] before inviting another person, set `session.dmScope` to `"per-channel-peer"` to separate conversations by channel and sender. this leaves tool permissions unchanged. [13]

### will openclaw answer messages that arrived while it was offline?

it can. after startup or reconnection, openclaw can automatically answer messages up to 20 minutes old in existing conversations. [21]

### does openclaw include my whatsapp chats in usage reports?

no. openclaw collects update details and installation counts by default. feature statistics are off. `update.checkOnStart: false` stops gateway reporting and automatic updates. set `CLAWHUB_DISABLE_TELEMETRY=1` in each process using clawhub to stop install reporting. requests to whatsapp and your model provider are separate. [15]

## sources

1. [openclaw whatsapp linking, sender rules and troubleshooting](https://docs.openclaw.ai/channels/whatsapp), checked 29 december 2026
2. [openclaw personal assistant setup with a dedicated number](https://docs.openclaw.ai/start/openclaw), checked 29 december 2026
3. [whatsapp terms of service and acceptable use](https://www.whatsapp.com/legal/terms-of-service), checked 29 december 2026
4. [openclaw direct message policies and pairing requests](https://docs.openclaw.ai/channels/pairing), checked 29 december 2026
5. [openclaw mobile app qr codes and gateway access](https://docs.openclaw.ai/cli/qr), checked 29 december 2026
6. [openclaw channel login, logout and account status](https://docs.openclaw.ai/cli/channels), checked 29 december 2026
7. [openclaw setup requirements and chat model verification](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
8. [openclaw plugin installation and administrator requirements](https://docs.openclaw.ai/tools/plugin), checked 29 december 2026
9. [openclaw configuration file and validation](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
10. [running the openclaw gateway in a terminal](https://docs.openclaw.ai/cli/gateway/running), checked 29 december 2026
11. [openclaw whatsapp group senders and mentions](https://docs.openclaw.ai/channels/group-messages), checked 29 december 2026
12. [openclaw pairing command permissions](https://docs.openclaw.ai/cli/pairing), checked 29 december 2026
13. [openclaw direct message privacy and session separation](https://docs.openclaw.ai/gateway/security/access-control), checked 29 december 2026
14. [what openclaw status can confirm about whatsapp](https://docs.openclaw.ai/cli/status), checked 29 december 2026
15. [openclaw and clawhub usage reporting controls](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
16. [openclaw gateway health and connection signals](https://docs.openclaw.ai/gateway/troubleshooting), checked 29 december 2026
17. [openclaw fixes for missing incoming whatsapp messages](https://docs.openclaw.ai/gateway/health), checked 29 december 2026
18. [openclaw channel delivery and access diagnostics](https://docs.openclaw.ai/gateway/troubleshooting/channel-delivery-and-tools), checked 29 december 2026
19. [openclaw whatsapp plugin activation and phone scanning instructions](https://docs.openclaw.ai/install/daytona), checked 29 december 2026
20. [openclaw whatsapp pairing commands and contact access](https://docs.openclaw.ai/help/faq/security-and-access-control), checked 29 december 2026
21. [openclaw: whatsapp](https://docs.openclaw.ai/channels/whatsapp.md), checked 28 december 2026
22. [openclaw: validate settings](https://docs.openclaw.ai/cli/config.md), checked 29 december 2026
23. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
24. [openclaw: plugins](https://docs.openclaw.ai/tools/plugin.md), checked 28 december 2026
25. [openclaw: whatsapp on daytona](https://docs.openclaw.ai/install/daytona.md), checked 29 december 2026
26. [openclaw: whatsapp allowlist setup requirement](https://docs.openclaw.ai/releases/2026.12.18.md), checked 29 december 2026
27. [openclaw: cli reference](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
28. [openclaw: classic quickstart defaults](https://docs.openclaw.ai/start/onboarding.md), checked 29 december 2026
29. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
30. [openclaw: whatsapp reconnection and logout](https://docs.openclaw.ai/gateway/health.md), checked 29 december 2026
31. [openclaw: channel logout](https://docs.openclaw.ai/cli/channels.md), checked 29 december 2026

## read next

- [**how do i set up an openclaw telegram bot?** a pairing code means your message got through.](https://dusk.bot/guides/openclaw-telegram)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)
- [**how do i use gemini in openclaw?** ultra can cover chat while search bills a key.](https://dusk.bot/guides/openclaw-gemini)
- [**how do i set up openclaw on my iphone?** your phone still needs a running gateway.](https://dusk.bot/guides/openclaw-ios)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)
- [**what happened to openclaw qmd memory search?** your notes stay put. search changes.](https://dusk.bot/guides/openclaw-qmd)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
