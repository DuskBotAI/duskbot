---
title: "OpenClaw tutorial: your first reply on desktop and Telegram"
description: "Get OpenClaw running, limit its tools and try a book swap note in Telegram. Find the exact step to revisit if a reply goes missing."
url: https://dusk.bot/guides/openclaw-tutorial
---

# how do i get started with openclaw?

to start using openclaw, run the installer for your computer, choose **Quick start** and connect a chat model. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-tutorial#how-made)

get a reply in the dashboard before adding telegram so you know the model works. [4] for your first task, limit the agent’s tools and paste a note to summarize. you can spot a wrong answer without asking it to open your files. [8] [25]

## how do i know each step worked?

**try one change at a time.** these steps use the terminal installer and a fresh setup. skip the telegram steps if you only want chat on your computer. [1] [4]

| what to test | where to run it | what to type | what to look for |
| --- | --- | --- | --- |
| gateway [1] | second terminal | `openclaw gateway status` | a listener on port `18789` by default |
| first reply [1] [27] | browser dashboard | `what’s the plural of library?` | the word `libraries` once you finish naming the agent |
| settings [7] | second terminal | `openclaw config validate` | no errors after you limit the tools |
| permissions [19] | second terminal | `openclaw security audit` | warnings to read before connecting a chat app. the audit alone changes nothing |
| telegram [11] [16] | second terminal | `openclaw channels status --probe` | a working connection to the new bot |
| tool access [8] [10] | private chat with your bot | `/tools verbose` | check for any tool besides `session_status` |
| scheduled work [20] [29] | second terminal | `openclaw cron list --all` | a fresh install has **Proactive check** turned off |

see also: [openclaw safety](https://dusk.bot/guides/is-openclaw-safe)

## how do i install openclaw on my computer?

**use a computer you control and a browser profile only you use.** setup gives that browser lasting administrator access to openclaw. [5] the gateway is the program on your computer that connects your chat apps to the agent. [21]

both installers below run downloaded code immediately. compare the whole command with openclaw’s install instructions first. verify the address starts with `https://openclaw.ai/` and run only the command for your system. [2] [3]

**macos, linux or wsl2.** linux armv7 is unsupported. on a mac, you can also [use the mac app](https://dusk.bot/guides/openclaw-macos-app). [3] [31]

```
curl -fsSL https://openclaw.ai/install.sh | bash
```

**native windows.** open powershell 5 or later. [3] [31]

```
iwr -useb https://openclaw.ai/install.ps1 | iex
```

the installer adds node.js if needed and starts guided setup. [2] as of 30 december 2026, the minimum is 24.16.0 on 24.x or 26.1.0. for security fixes, use 24.24.0 or later on 24.x, or 26.15.1 or later. [32] [3]

## which setup options should i choose?

**choose a chat model you already have access to and keep the gateway in your terminal.** use a provider sign-in or an api key for this walkthrough. [1] skip connections that launch a separate command-line assistant. those programs can have their own permissions. [24]

on a fresh install, openclaw can run shell commands on your computer without asking. those commands can change or delete files. sandboxing starts off. [33] [6]

1. read the security notice. choose **Quick start**, which uses full access, then **One agent**, the default. [34] [4]
2. pick a detected connection or choose **More…** to find your provider. openclaw requests a real reply. if verification fails, fix the reported error and retry. **Skip for now** leaves chat and the gateway off. [4]
3. at **Keep OpenClaw running in the background?** choose **No** for this first session. the default, **Yes**, installs a service. **No** keeps the gateway in this terminal. [34]

leave that terminal open. use a second one for the other terminal commands. the dashboard should open in your browser. if you need to reopen the dashboard, run `openclaw dashboard` from that second terminal. [1] [35]

ask the library question from the table. your first message can start a conversation about the agent’s name and style. finish that first so openclaw can save the identity and remove `BOOTSTRAP.md`. ask the question again if you still need an answer. [27]

if you see **Skip for now** and choose it, return to setup with `openclaw onboard`. on a configured installation, select the existing model to verify it again. [4]

**which window stays open?**

1. **first terminal** the gateway runs here. leave this window open.
2. **second terminal** ask the gateway for its status before changing settings.
3. **dashboard** ask the library question here. the reply tests the model.

this example uses the foreground gateway. press ctrl+c in the first terminal to stop it. [1] [4]

## how do i turn off shell and file tools?

**limit openclaw to `session_status` for this exercise.** the tool can show usage and change the model for this chat. [9] openclaw can still reply to a message when you block the separate `message` tool. [36]

wait until the agent has finished saving its name. without file tools, it can’t update `IDENTITY.md` and `SOUL.md` or delete `BOOTSTRAP.md`. setup can come back. [37] [25]

run `openclaw config file` to find the active settings file. save a private copy. in a text editor, merge these settings into the top level. if `tools` exists, add `allow` inside it. keep the rest of the file. [7] [8]

```
{
  "tools": {
    "allow": ["session_status"]
  }
}
```

an empty `tools.allow` removes the filter. leave `session_status` in the list. if you already use `alsoAllow` in that object, choose one approach. openclaw rejects a file with both. [38] [25]

save the file, then run these commands separately. neither applies repairs. [7] [19]

```
openclaw config validate
openclaw security audit
```

the running gateway usually picks up a valid edit automatically. if validation fails, the previous settings can still be active. fix any errors before continuing. [7]

in the dashboard chat, send `/tools verbose` on its own. read the list before pasting anything private. if you see `exec`, `write` or another tool you didn’t expect, stop and revisit the active file. a valid file can still give the agent more access than you intended. [8] [10]

later, for messaging without `exec`, switch `tools.profile` to `"messaging"` and remove `tools.allow` in the same edit. [25] add extra tools by name in `tools.alsoAllow`. [39]

## how do i let only my telegram account in?

**confirm your own telegram account during setup and keep the bot out of groups.** [11]

in telegram, verify the handle is exactly `@BotFather` before sending `/newbot` in that chat. follow the prompts and save the token. [40] treat it like a password. telegram uses it to identify the bot. [28]

in your second terminal, run the command below. paste the token when setup asks for it. [40]

```
openclaw channels add --channel telegram
```

open the link or scan the qr code, tap **Start** in telegram and confirm your account back in setup. on a new bot without prior permissions, this sets `dmPolicy` to `allowlist` for your account alone. [40] an empty `allowFrom` in that mode blocks every private message. [41]

run `openclaw channels status --probe` to test the connection. [11] your confirmed account can also use the bot in groups you allow. [11] [12] if the gateway has a public https address, send `/controlui` in a private chat with the bot and tap **Open Control UI**. [11] [42]

**got a pairing code instead?** if you skipped confirmation, private messages use pairing by default. message your new bot privately. in the dashboard, open **Settings → Channels → DM access requests**. match the sender to `Your Telegram user id` in the pairing reply. choose **Approve** only for yourself. [12] [13]

look for **DM access approved**. pending requests get no further replies and codes expire after an hour. once approved, send your question again. [13] the [telegram setup guide](https://dusk.bot/guides/openclaw-telegram) covers group access for later.

see also: [openclaw on whatsapp](https://dusk.bot/guides/openclaw-whatsapp)

## what should i ask openclaw to do first?

**ask the bot to separate what changed from what someone still needs to do.** start with a made-up note. the invitation in this example still has the old address, and nobody took the job of fixing it.

send `/tools verbose` by itself in your private telegram chat. the list can change between channels. if a tool you blocked in the dashboard appears here, stop and review the settings first. [43] [10]

paste the whole example as one message. your chat history stays on the gateway computer. telegram and a hosted model provider both see the text you send. [14]

```
summarize this for someone who missed the book swap meeting.
give the current venue, the next task and who agreed to do it.
write unassigned if nobody took the task.
for each answer, point to the line that supports it.

1. the invitation still says café.
2. sam booked the library instead. that’s where we’ll meet.
3. we need to correct the invitation before it goes out.
4. nobody volunteered to make that change.
```

look for the library on line 2, an invitation to correct on line 3 and an unassigned task on line 4. if the bot assigns it to sam, ask which line says sam accepted the edit.

**try changing just the last line.** send the whole note again, this time ending with `4. sam agreed to correct the invitation.` the owner should change. the venue and task should stay the same.

**what should change when you edit line four?**

**keep both answers**

- venue: library
- task: correct the invitation

**change the owner**

- original note: unassigned
- revised note: sam

**question the answer**

- it picks the café
- it names sam before anyone volunteers

booking the library and editing the invitation are separate jobs.

## how do i stop a run or find a missing reply?

**send `/stop` alone in the same chat to interrupt the job.** plain `stop` goes to the agent as another message. [15] `/stop` ends the active run and its commands. services started with `background: true` keep running. [43] [10]

if a reply is missing, reopen the conversation and read the history before sending the task twice. if you find the answer there, look at delivery first. [26]

- **both chats are quiet.** run `openclaw gateway status` and look for the gateway listening on the default port `18789`. if you closed the foreground gateway, run `openclaw gateway` and leave it running. [1] [11]
- **the dashboard loads but can’t answer.** run `openclaw models status` to inspect the default model and sign-in. use `openclaw onboard` to repair the connection. [44] [4]
- **only telegram is quiet.** run `openclaw channels status --probe` again for a live connection test. [45] if you see `getMe returned 401`, repeat channel setup with the current botfather token. if connected, use the account you confirmed. [17] [11]

## how do i stop openclaw and come back tomorrow?

**press Ctrl+C in the first terminal to stop the foreground gateway.** your settings stay in place. tomorrow, run `openclaw gateway` and leave that terminal open. [4] [11]

if you want the gateway to keep running after you close the terminal, stop the foreground copy first. the first command below installs a background service. the next two start it and show whether it’s ready. [1]

```
openclaw gateway install
openclaw gateway start
openclaw gateway status --deep
```

leave [plugins](https://dusk.bot/guides/openclaw-plugins) and group chats for later. plugins run code on your gateway. with the default group policy and no groups configured, openclaw blocks all telegram groups. [46] [12]

leave [Proactive check](https://dusk.bot/guides/openclaw-heartbeat) off while you learn the controls. `openclaw cron list --all` includes disabled jobs. `openclaw cron` is another name for `openclaw automations`. [20] [29]

once enabled, that job normally runs every 30 minutes, or hourly with anthropic oauth or token sign-in. it waits for an idle agent and skips a run if its checklist is empty. [20] [30]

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

1. [openclaw getting started and first dashboard reply](https://docs.openclaw.ai/start/getting-started), checked 30 december 2026
2. [openclaw installation commands and requirements](https://docs.openclaw.ai/install), checked 30 december 2026
3. [openclaw installer scripts and supported systems](https://docs.openclaw.ai/install/installer), checked 30 december 2026
4. [openclaw quick start, model verification and background service](https://docs.openclaw.ai/start/onboarding), checked 30 december 2026
5. [openclaw guided setup and browser administrator access](https://docs.openclaw.ai/cli/onboard), checked 30 december 2026
6. [openclaw shell commands and default execution permissions](https://docs.openclaw.ai/tools/exec), checked 30 december 2026
7. [openclaw settings file, editing and validation](https://docs.openclaw.ai/gateway/configuration), checked 30 december 2026
8. [openclaw tool access rules and allowlists](https://docs.openclaw.ai/gateway/sandbox-vs-tool-policy-vs-elevated), checked 30 december 2026
9. [openclaw session status tool and model changes](https://docs.openclaw.ai/concepts/session-tool), checked 30 december 2026
10. [openclaw chat commands, available tools and stopping work](https://docs.openclaw.ai/tools/slash-commands), checked 30 december 2026
11. [openclaw telegram setup and account confirmation](https://docs.openclaw.ai/channels/telegram/setup), checked 30 december 2026
12. [openclaw telegram private messages and group access](https://docs.openclaw.ai/channels/telegram/access-control), checked 30 december 2026
13. [openclaw pairing requests, approval and expiry](https://docs.openclaw.ai/channels/pairing), checked 30 december 2026
14. [openclaw local storage and messages sent to providers](https://docs.openclaw.ai/help/faq/where-things-live-on-disk), checked 30 december 2026
15. [openclaw on canceling a running task](https://docs.openclaw.ai/help/faq/chat-commands-and-stopping), checked 30 december 2026
16. [openclaw channel setup, live connection tests and removal](https://docs.openclaw.ai/cli/channels), checked 30 december 2026
17. [openclaw telegram replies and rejected tokens](https://docs.openclaw.ai/channels/telegram/messaging), checked 30 december 2026
18. [openclaw api charges and estimated costs in chat](https://docs.openclaw.ai/reference/api-usage-costs), checked 30 december 2026
19. [openclaw security audit and read-only checks](https://docs.openclaw.ai/cli/security), checked 30 december 2026
20. [openclaw scheduled checks on a new installation](https://docs.openclaw.ai/gateway/heartbeat), checked 30 december 2026
21. [openclaw gateway and reports to the foundation](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 30 december 2026
22. [openclaw telemetry defaults and controls](https://docs.openclaw.ai/gateway/telemetry), checked 30 december 2026
23. [openclaw on running the gateway on a laptop](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 30 december 2026
24. [openclaw and the permissions of local command-line assistants](https://docs.openclaw.ai/gateway/cli-backends), checked 30 december 2026
25. [openclaw tool profiles and configuration rules](https://docs.openclaw.ai/gateway/config-tools/tool-policy), checked 30 december 2026
26. [openclaw on finding a missing reply](https://docs.openclaw.ai/concepts/messages), checked 30 december 2026
27. [openclaw first conversation and agent identity](https://docs.openclaw.ai/start/bootstrapping), checked 30 december 2026
28. [telegram on creating and protecting your bot token](https://core.telegram.org/bots/tutorial), checked 30 december 2026
29. [openclaw schedule commands and the cron alias](https://docs.openclaw.ai/cli/cron), checked 30 december 2026
30. [openclaw on the interval for proactive checks](https://docs.openclaw.ai/start/openclaw), checked 30 december 2026
31. [openclaw: install](https://docs.openclaw.ai/install.md), checked 28 december 2026
32. [openclaw: node.js](https://docs.openclaw.ai/install/node.md), checked 28 december 2026
33. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
34. [openclaw: quick start access](https://docs.openclaw.ai/start/onboarding.md), checked 29 december 2026
35. [openclaw: cli reference](https://docs.openclaw.ai/cli/dashboard.md), checked 28 december 2026
36. [openclaw: automatic chat replies](https://docs.openclaw.ai/gateway/config-channels/mention-gating-and-history.md), checked 29 december 2026
37. [openclaw: first-run identity setup](https://docs.openclaw.ai/start/bootstrapping.md), checked 29 december 2026
38. [openclaw: tool allowlist rules](https://docs.openclaw.ai/gateway/sandbox-vs-tool-policy-vs-elevated.md), checked 29 december 2026
39. [openclaw: tool profiles and extra tools](https://docs.openclaw.ai/gateway/config-tools/tool-policy.md), checked 29 december 2026
40. [openclaw: telegram setup](https://docs.openclaw.ai/channels/telegram/setup.md), checked 28 december 2026
41. [openclaw: empty telegram sender list](https://docs.openclaw.ai/channels/telegram/access-control.md), checked 29 december 2026
42. [openclaw: telegram control ui mini app](https://docs.openclaw.ai/channels/telegram/mini-app.md), checked 29 december 2026
43. [openclaw: available tools in chat](https://docs.openclaw.ai/tools/slash-commands.md), checked 28 december 2026
44. [openclaw: cli reference](https://docs.openclaw.ai/cli/models.md), checked 28 december 2026
45. [openclaw: live channel connection check](https://docs.openclaw.ai/cli/channels.md), checked 29 december 2026
46. [openclaw: plugins](https://docs.openclaw.ai/tools/plugin.md), checked 28 december 2026

## read next

- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**openclaw architecture explained through one telegram message** follow a telegram message there and back.](https://dusk.bot/guides/openclaw-architecture)
- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**why does openclaw say “pairing required”?** read the words after 1008.](https://dusk.bot/guides/openclaw-pairing-required)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
