---
title: "How to set up OpenClaw with iMessage after BlueBubbles"
description: "Set up the official OpenClaw iMessage plugin and imsg, pair your phone and fix missing replies while keeping System Integrity Protection on."
url: https://dusk.bot/guides/openclaw-imessage
---

# how do i connect openclaw to imessage?

openclaw dropped bluebubbles. [19] install the official `@openclaw/imessage` plugin on the gateway and `imsg` on the mac signed in to messages. [19] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-imessage#how-made)

grant the process running `imsg` **Full Disk Access** and **Automation**. [20] enable `channels.imessage` and approve your pairing code. [1] keep system integrity protection on. openclaw can still text you back. [21] [2]

## can openclaw reply with system integrity protection on?

**yes. openclaw can send a new text in the same chat.** [2] [5] a threaded reply points back to a particular message. that needs the private api. [3] [19]

system integrity protection (sip) guards the whole mac against modified system code. turning it off also stops ios apps from installing or running on apple silicon. [21]

stay in basic mode and skip the `imsg launch` step. the private api also needs library validation off on macos 11 or later. [2] openclaw hides private actions while sip is on, even though their switches default to enabled. [2] [3]

| what you want | what the messages mac needs | can sip stay on? |
| --- | --- | --- |
| send and receive texts, list chats or read history [1] [2] | `imsg` in basic mode, the default | yes |
| send or receive photos [2] [15] | basic mode. turn on `includeAttachments` for incoming files | yes |
| reply in a thread or add a tapback [2] [3] | the private api helper inside `Messages.app` | no |
| edit or unsend a text [3] [4] | the private api. only texts the gateway sent qualify. mac recipients need macos 13 or later | no |
| effects, polls, typing indicators, read receipts or group controls [2] [3] | the private api | no |

## where do i install the imessage plugin and imsg?

**the simplest setup runs both on the mac signed in to messages.** you can use a [mac you already have](https://dusk.bot/guides/openclaw-mac-mini). [22]

for a separate inbox, create a macos user for the bot and sign in to messages with its own apple id. [6] under `channels.imessage.accounts.<id>`, point `cliPath` at the ssh wrapper below and `dbPath` at that user's `chat.db`. [23] sign in as that user for any first-run permission prompts. [6]

after [openclaw setup](https://dusk.bot/guides/openclaw-tutorial), ask a question in the dashboard. no answer? run `openclaw models status` to inspect your model connection. [10] [24]

install as a gateway administrator on the computer running openclaw. [plugins run code](https://dusk.bot/guides/openclaw-plugins) there, so match the official package name. [19] [25]

```
openclaw plugins install @openclaw/imessage
```

a running local gateway loads the plugin immediately. if activation fails, fix the reported error and choose **Reload** in the plugin settings. [11]

on the mac, use homebrew under the account signed in to messages. [1] [19]

```
brew install steipete/tap/imsg
imsg --version
imsg rpc --help
```

look for the version and help text. if `imsg` reports that rpc is unsupported, update it and try again. [7] [1]

```
brew update && brew upgrade imsg
```

see also: [openclaw gui/501 error](https://dusk.bot/guides/openclaw-gui-501-gateway-error)

## which mac permissions does imsg need?

**give both permissions to the process that starts `imsg` on the mac.** a grant to terminal won't cover a background service. [1] [7] run `openclaw gateway status --deep` to see which program the service runs. [7]

- **Full Disk Access** lets it read the messages database. if you see `unable to open database file` or `authorization denied`, grant access and reopen the program. [4]
- **Automation** lets it send. open **System Settings → Privacy & Security → Automation** and allow **Messages** for that program. [7] over ssh, the switch may be missing. [1]

to trigger a missing prompt, run the matching command from that same process. the first lists a recent chat. the second sends a real text, so replace `<handle>` with your own phone number or email address before running it. [1] [15]

```
imsg chats --limit 1
imsg send <handle> "test"
```

## can the gateway stay on linux or windows?

**yes. the gateway can run `imsg` on the mac over ssh.** [19] [1]

over ssh, `channels status --probe` can pass while sends fail with `-1743`. macos assigns **Automation** to the ssh server (`/usr/libexec/sshd-keygen-wrapper`) and may show no switch for it. [20] [1]

use ssh keys for unattended access. verify the mac's host key and save it in `~/.ssh/known_hosts` on the gateway computer. [6] [1]

on a gateway with bash, save this as an executable script. replace `messages-mac` with the ssh destination for the signed-in mac user. [1] [6]

```
#!/usr/bin/env bash
exec ssh -T messages-mac imsg "$@"
```

set `channels.imessage.cliPath` to the script's absolute path on the gateway. if you set `dbPath`, use the absolute path to `chat.db` on the mac. confirm the test send works through the wrapper before enabling imessage. [1] [6]

## how do i turn on imessage for private texts?

**enable `channels.imessage`. on a fresh setup, keep groups closed for the first test.** openclaw ignores the old `channels.bluebubbles` block. [4] leave out the old `serverUrl`, `password` and webhook urls. there's no server, webhook or port to set up. [4] [19]

run `openclaw config file` to find the active file. back it up, usually `~/.openclaw/openclaw.json` on the gateway computer. if you already have a `channels` section, add only the `imessage` part inside it. [12] [4]

**moving from bluebubbles?** copy your old `allowFrom` and `groupAllowFrom` instead of starting with the empty list below. bring over `groups` too. keep `"*"` as is and change other group keys to numeric `chat_id` values. [4]

```
{
  "channels": {
    "imessage": {
      "enabled": true,
      "cliPath": "/opt/homebrew/bin/imsg",
      "dmPolicy": "pairing",
      "groupPolicy": "allowlist",
      "groupAllowFrom": []
    }
  }
}
```

`cliPath` defaults to `imsg`. [26] a background service can miss tools your shell finds. [18] use the full path to your local `imsg` installation or your ssh script. [4]

by default, the gateway applies valid edits automatically and keeps the last working settings if an edit fails. run `openclaw config validate` to find errors. [13]

- **private chats** start with pairing by default. [27] bluebubbles history and pairing approvals don't transfer. pair again or copy trusted sender handles into `allowFrom` to skip pairing. [26]
- **groups** default to `allowlist` mode. [5] the explicit `groupAllowFrom: []` blocks every group sender. omit that line and openclaw uses `allowFrom` for groups too. [27]

see also: [openclaw on telegram](https://dusk.bot/guides/openclaw-telegram), [imessage outages, day by day](https://dusk.bot/status/imessage)

## how do i get my first answer in messages?

**approve your pairing code, then ask the bot a question.** start a stopped service with `openclaw gateway start` or run `openclaw gateway` in a terminal if you have no service. [28] [1]

run this on the gateway computer and look for `works` beside imessage. [4]

```
openclaw channels status --probe --channel imessage
```

if your phone and mac share an apple id, use the separate bot account above for this test. [6] from your phone, send a private text to the account signed in to messages on the mac. [1]

an unknown sender gets a pairing code. [8] it expires after 1 hour. repeat messages get no answer while the request is pending. [29]

list pending requests. both pairing commands need `operator.admin` while the gateway runs. [1] [9]

```
openclaw pairing list imessage
```

by default, openclaw can [run commands on its host](https://dusk.bot/guides/is-openclaw-safe) without asking. [30] [14] match your sender address and replace `CODE` with the code on your phone. approval grants private chat access only. [1] [9]

```
openclaw pairing approve imessage CODE
```

now ask which month comes after april. look for may as a new text in the same chat. [5]

before deleting your bluebubbles server, test private messages, an allowed group and attachments separately. [19] openclaw has no bluebubbles channel to switch back to. [4]

## why does the status say works when no text comes back?

**a successful probe tells you openclaw can read chats. sending needs its own test.** [31] run `openclaw channels status` to see any send warning. [7]

| what you see | what to do |
| --- | --- |
| `-1743` | macos denied automation. allow messages for the process in the error. [7] if ssh has no switch, run the gateway or at least the `imsg` bridge in the signed-in messages user's local session. you can also start the gateway with a LaunchAgent for that user after granting both permissions there. [1] |
| `-1712` | the send timed out. look for a hidden permission prompt or a frozen messages app. review queued replies before resending. [7] |
| `imsg rpc timeout (chats.list)` | remove pipes from the ssh script. it must pass input and output through immediately and keep errors separate. [1] |

**texts go out but never come in?** on the mac, run the first command to find the chat id. replace `<chat-id>` in the second, then text the bot again. look for a new event. [7]

```
imsg chats --limit 10 --json
imsg watch --chat-id <chat-id> --json
```

if the text never reaches the mac's messages database, fix messages on the mac first. ask again through the same gateway. a successful send clears the warning. [7]

## questions

### why did my bluebubbles groups go quiet?

replace bluebubbles group identifiers with numeric `chat_id` keys in `channels.imessage.groups`. get them with `imsg chats --limit 20 --json` on the mac. [4] [5] an empty or missing `groups` map or a `"*"` entry lets every chat through that filter. add trusted senders to `groupAllowFrom` too. private pairing doesn't count. [5] [8]

### why does my agent miss photos and voice memos?

incoming attachments are off by default. [32] openclaw can drop a photo-only message without a log entry. set `channels.imessage.includeAttachments: true` to pass files to the agent. over ssh, set `remoteHost` to the messages mac so openclaw can copy them. [15] [1]

### can another sender's questions end up in my conversation?

yes. direct messages share the agent's main session by default. before approving someone else, set `session.dmScope` to `"per-channel-peer"` to give each sender a separate conversation on each channel. [5] [16]

### what happens to texts sent while the gateway is down?

openclaw automatically picks up recent messages after a restart. [17] on the messages mac it looks back about 2 hours, up to the latest 500 database rows. over ssh the window is about 15 minutes. [33]

## sources

1. [openclaw imessage setup, permissions and ssh](https://docs.openclaw.ai/channels/imessage/setup), checked 29 december 2026
2. [openclaw basic mode and the cost of turning off sip](https://docs.openclaw.ai/channels/imessage/private-api), checked 29 december 2026
3. [openclaw threaded replies, tapbacks and message edits](https://docs.openclaw.ai/channels/imessage/rich-messages), checked 29 december 2026
4. [openclaw migration from bluebubbles](https://docs.openclaw.ai/channels/imessage-from-bluebubbles), checked 29 december 2026
5. [openclaw imessage sender rules and group chat ids](https://docs.openclaw.ai/channels/imessage/access-control), checked 29 december 2026
6. [openclaw on separate messages accounts and remote macs](https://docs.openclaw.ai/channels/imessage/deployment), checked 29 december 2026
7. [openclaw fixes for imessage read and send failures](https://docs.openclaw.ai/channels/troubleshooting), checked 29 december 2026
8. [openclaw direct message access and pairing codes](https://docs.openclaw.ai/channels/pairing), checked 29 december 2026
9. [openclaw pairing commands and administrator permissions](https://docs.openclaw.ai/cli/pairing), checked 29 december 2026
10. [openclaw dashboard chat and model setup](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
11. [openclaw plugin activation and reloads](https://docs.openclaw.ai/plugins/manage-plugins), checked 29 december 2026
12. [openclaw configuration file and edits](https://docs.openclaw.ai/gateway/configuration), checked 29 december 2026
13. [openclaw automatic reloads and invalid settings](https://docs.openclaw.ai/gateway/configuration/hot-reload), checked 29 december 2026
14. [openclaw defaults for commands on the gateway](https://docs.openclaw.ai/tools/exec), checked 29 december 2026
15. [openclaw imessage attachments and addresses](https://docs.openclaw.ai/channels/imessage/media), checked 29 december 2026
16. [openclaw conversation history and sender isolation](https://docs.openclaw.ai/concepts/session), checked 29 december 2026
17. [openclaw recovery of missed imessages](https://docs.openclaw.ai/channels/imessage/messaging), checked 29 december 2026
18. [openclaw on the macos gateway service search path](https://docs.openclaw.ai/install/nix), checked 29 december 2026
19. [openclaw: bluebubbles removal](https://docs.openclaw.ai/announcements/bluebubbles-imessage.md), checked 28 december 2026
20. [openclaw: imessage permissions](https://docs.openclaw.ai/channels/imessage/setup.md), checked 29 december 2026
21. [openclaw: imessage basic mode](https://docs.openclaw.ai/channels/imessage/private-api.md), checked 29 december 2026
22. [openclaw: hosting faq](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting.md), checked 28 december 2026
23. [openclaw: dedicated imessage account](https://docs.openclaw.ai/channels/imessage/deployment.md), checked 29 december 2026
24. [openclaw: cli reference](https://docs.openclaw.ai/cli/models.md), checked 28 december 2026
25. [openclaw: plugins](https://docs.openclaw.ai/tools/plugin.md), checked 28 december 2026
26. [openclaw: imsg command path](https://docs.openclaw.ai/channels/imessage-from-bluebubbles.md), checked 29 december 2026
27. [openclaw: imessage direct message policy](https://docs.openclaw.ai/channels/imessage/access-control.md), checked 29 december 2026
28. [openclaw: cli reference](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
29. [openclaw: pairing code expiry](https://docs.openclaw.ai/channels/pairing.md), checked 29 december 2026
30. [openclaw docs: security audit](https://docs.openclaw.ai/gateway/security/running-the-audit), checked 28 december 2026
31. [openclaw: imessage probe and send failures](https://docs.openclaw.ai/channels/troubleshooting.md), checked 29 december 2026
32. [openclaw: incoming imessage attachments](https://docs.openclaw.ai/channels/imessage/media.md), checked 29 december 2026
33. [openclaw: imessage recovery after a restart](https://docs.openclaw.ai/channels/imessage/messaging.md), checked 29 december 2026

## read next

- [**is openclaw worth running yourself?** your morning brief needs an awake computer.](https://dusk.bot/guides/openclaw-review)
- [**how do i use codex in openclaw?** same model, different bill.](https://dusk.bot/guides/openclaw-codex)
- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**how do i run openclaw with docker compose?** the agent sandbox has its own switch.](https://dusk.bot/guides/openclaw-docker)
- [**how do i use gemini in openclaw?** ultra can cover chat while search bills a key.](https://dusk.bot/guides/openclaw-gemini)
- [**how do i set up openclaw on my iphone?** your phone still needs a running gateway.](https://dusk.bot/guides/openclaw-ios)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
