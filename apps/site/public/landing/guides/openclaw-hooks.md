---
title: "How to set up OpenClaw hooks and limit who can trigger them"
description: "Set up an OpenClaw hook, decide which webhook routes an app can call and see how an email sender can start a run without your token."
url: https://dusk.bot/guides/openclaw-hooks
---

# what are openclaw hooks and who can trigger them?

openclaw hooks run code when a chat resets or a message arrives. [1] [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-hooks#how-made)

choose an internal hook for those events, a webhook for requests from another app, or a mail trigger for new email. [2] [3] a webhook caller needs network access and the hook token. [6] a sender who reaches your watched gmail inbox can start a run without knowing the token. [3]

## which openclaw hook do i need?

| what you want | what to use | who can trigger it |
| --- | --- | --- |
| record a chat reset [5] [8] | the `command-logger` internal hook | a person or app with permission to reset the session |
| react to incoming chat messages [1] [5] | an internal hook for `message:received` | a sender whose message openclaw accepts. the hook can read the message but can't block it |
| post an alert in the main chat [2] [6] | the `/hooks/wake` webhook | anyone who can reach this route with the hook token. openclaw treats the alert as a system event |
| give an agent a task from another app [6] [7] | the `/hooks/agent` webhook | anyone with the hook token and access to this route. you choose which agents they can use |
| summarise new mail in gmail [3] [7] | the gmail trigger via google pub/sub | anyone whose email reaches the watched inbox. the mail watcher provides the token |
| watch a mailbox without a public url [4] | the imap mail trigger | a sender who matches `allowedSenders` and passes authentication. an empty list disables that account |

see also: [openclaw heartbeat](https://dusk.bot/guides/openclaw-heartbeat)

## how do i set up my first internal hook?

start with the built-in `command-logger`. it records chat resets without calling a model or opening a webhook. [1]

use the same computer and profile as the gateway, the openclaw service that connects your chats. [1] [12] you can list a server's hooks from your laptop. enabling one changes only the computer you're on. [16]

the commands below are from the docs, read 28 december 2026. [1]

```
openclaw hooks list
openclaw hooks info command-logger
```

inspect the file path and code first. a hook in `~/.openclaw/hooks/` can replace a built-in hook of the same name. [11] internal hooks run without a sandbox. they share the gateway's access to files, network and environment variables. [1]

- keep the log private. it records sender and session ids across agents, even with `--agent`. [8] [16]
- if openclaw loads all eligible hooks, naming one can exclude others. list the ones you need in `hooks.internal.entries` first. [11]

```
openclaw hooks enable command-logger
```

this turns on `hooks.internal.enabled` and takes effect immediately by default. [16] if you turned reloading off, [restart the gateway](https://dusk.bot/guides/restart-openclaw) first. send this in a chat you can safely start over. [1]

```
/new
```

the logger stays quiet in chat. read the default log on the gateway computer. [8] [1]

```
tail -n 5 ~/.openclaw/logs/commands.log
```

look for `"action":"new"`, a fresh timestamp and your chat's `sessionKey` together. that line tells you the hook ran. `ready` only means the hook can load. [1]

the log keeps growing. stop recording here if you only wanted to try the hook. [8] [1]

```
openclaw hooks disable command-logger
```

## can anyone with my openclaw webhook url call it?

no. openclaw requires a token that works across all enabled webhook routes. [6] [7]

say a monitoring app uses `/hooks/wake` to post alerts. if it can reach `/hooks/agent` too, the same token lets it start an agent run. [2] [7]

for a local app, keep `gateway.bind` on `loopback`. regular hosts default to loopback. containers default to listening on all interfaces. [9]

for a remote app, use a trusted https proxy that forwards only the required path. forwarding the whole gateway port exposes the dashboard too. [2] [9]

## how do i set up an openclaw webhook?

turn on `hooks.enabled` for incoming http requests. webhooks default to off, independently of internal hooks. [1] [2]

edit the gateway's config, usually `~/.openclaw/openclaw.json` on the host. [10]

- give `hooks.token` a long random secret of its own. never reuse your [gateway token](https://dusk.bot/guides/openclaw-gateway-token) here. [6]
- list only the agents your webhooks need in `hooks.allowedAgentIds`. omitting this gateway-wide list allows all agents. `[]` allows none. [6]
- leave `hooks.allowRequestSessionKey` at `false` so callers can't choose a session. set `hooks.enabled` to `true` last. [2] [6]

validate the settings on the gateway computer. fix any errors before restarting. [2] [10]

```
openclaw config validate
```

restart the service and watch the log. for a foreground gateway, restart it in its terminal and skip the first line. [2]

```
openclaw gateway restart
openclaw logs --follow
```

send a `POST` with `Content-Type: application/json` and your hook secret in `Authorization: Bearer <token>`. openclaw rejects tokens in the url. [2]

- use `/hooks/wake` for a short notice you write yourself. the `text` field goes into the main conversation as a system event. never put raw email there. [2]
- send tasks to `/hooks/agent` with `message` and the permitted `agentId`. each request starts a fresh conversation by default. the agent keeps its tools. [2] [6]

on `/hooks/agent` the `deliver: false` setting silences success notices. to stop the agent sending messages itself, remove its messaging tools too. [2]

## can a stranger start an openclaw run by emailing me?

yes, if the message reaches the gmail inbox you watch. even a private bot can read [instructions hidden in email](https://dusk.bot/guides/is-openclaw-safe). [3] [13]

google's pub/sub service alerts `gog`, the mail watcher, using `hooks.gmail.pushToken`. the watcher forwards mail to openclaw with `hooks.token`. neither secret proves who wrote the email. [3]

by default, mail goes to your usual agent with all its tools. for [email triage](https://dusk.bot/use-cases/email-triage), use a separate sandboxed reader agent with minimal tools. deny access to files, shell and browser. [3]

- under `hooks.mappings`, set `match.path` to `gmail` and `agentId` to the reader's id. list only that id in `hooks.allowedAgentIds`, plus any your other webhooks need. [3] [6]
- check the spelling of `agentId`. an unknown id falls back to your default agent. [6]
- copy `forEach` and `messageTemplate` from openclaw's reader example. a mapping with an empty message can't start a run. [3] [6]
- agents can message each other by default. set `tools.agentToAgent.enabled` to `false` if you don't need that. [3]
- give the rule a fixed `sessionKey` to keep `hooks.allowRequestSessionKey` off. openclaw processes emails with that key one at a time. [6]

you need google's `gcloud` command line tool, `gog` signed in to gmail, http hooks and an https address google can reach. the reader needs a working sandbox. [3]

the wizard makes the watcher's address public through tailscale funnel by default. keep the gateway local. [3] [7] set up the reader and session rules first, since the wizard won't. replace the sample address with yours. [3]

```
openclaw webhooks gmail setup --account reader@example.com
```

send mail from another account. the watcher skips sent mail. confirm the restricted reader handled the message. if the transcript shows any attempt to follow links or run commands, review the reader's permissions. [3]

## can i watch email without a public webhook?

yes. openclaw's imap plugin reads the mailbox directly, even with webhooks off. webhook restrictions don't apply. choose your restricted reader in the imap account settings. [4]

list trusted addresses in `allowedSenders`. openclaw checks `From` and verifies the sender's domain with dmarc by default. display names and `Reply-To` don't count. [4]

test with fresh mail. the plugin skips messages already in the inbox when monitoring starts. [4]

see also: [openclaw plugins](https://dusk.bot/guides/openclaw-plugins)

## questions

### why did my openclaw webhook return 200 without a reply?

by default, http `200` from `/hooks/agent` means openclaw accepted the task. [2] find its `runId` in the completion log. `status=ok` with `deliveryError` means the agent finished but delivery failed. direct delivery needs both `channel` and `to`. [2]

### where do i put a custom openclaw hook?

give the hook a folder under `<workspace>/hooks/` with `HOOK.md` and either `handler.js` or `handler.ts` inside. list events in `HOOK.md` and enable the hook by name. restart the gateway after code edits. [14] [11]

### why does my openclaw webhook say unauthorized?

http `401` means a missing or incorrect hook token. [6] compare the sender's secret with `hooks.token` and confirm your proxy forwards the authorization header. a token in the url gives you `400`. [2] [6]

### can an internal hook block a tool call?

no. an internal hook can't cancel a tool call by returning a value. an openclaw plugin can use `before_tool_call` to block the call or ask for approval. [14] [15]

## sources

1. [openclaw internal hooks](https://docs.openclaw.ai/automation/hooks.md), checked 28 december 2026
2. [openclaw inbound webhooks and response codes](https://docs.openclaw.ai/automation/cron-jobs/webhooks.md), checked 28 december 2026
3. [openclaw gmail triggers and restricted reader setup](https://docs.openclaw.ai/automation/cron-jobs/gmail.md), checked 28 december 2026
4. [openclaw imap triggers and sender verification](https://docs.openclaw.ai/automation/imap.md), checked 28 december 2026
5. [openclaw hook events and command permissions](https://docs.openclaw.ai/automation/hooks/event-types.md), checked 28 december 2026
6. [openclaw webhook tokens, agents and sessions](https://docs.openclaw.ai/gateway/config-hooks.md), checked 28 december 2026
7. [openclaw gmail setup and token access](https://docs.openclaw.ai/cli/webhooks.md), checked 28 december 2026
8. [openclaw built-in hooks and command logs](https://docs.openclaw.ai/automation/hooks/bundled-hooks.md), checked 28 december 2026
9. [openclaw gateway network access](https://docs.openclaw.ai/gateway/security/network-exposure.md), checked 28 december 2026
10. [openclaw gateway configuration files](https://docs.openclaw.ai/gateway/configuration.md), checked 28 december 2026
11. [how openclaw selects internal hooks](https://docs.openclaw.ai/automation/hooks/configuration.md), checked 28 december 2026
12. [how the openclaw gateway connects chats](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
13. [openclaw on instructions hidden in email](https://docs.openclaw.ai/gateway/security/prompt-injection.md), checked 28 december 2026
14. [how to write an openclaw hook](https://docs.openclaw.ai/automation/hooks/writing-hooks.md), checked 28 december 2026
15. [openclaw plugin hooks for tool calls](https://docs.openclaw.ai/plugins/hooks/tool-policy.md), checked 28 december 2026
16. [openclaw: hooks cli](https://docs.openclaw.ai/cli/hooks.md), checked 28 december 2026

## read next

- [**openclaw vs n8n for automation** a fixed path or a judgement call.](https://dusk.bot/vs/openclaw-vs-n8n)
- [**how do i set up the openclaw browser relay?** see which tabs your agent can use.](https://dusk.bot/guides/openclaw-browser-relay)
- [**how do i connect gmail to openclaw?** let the reader read. you press send.](https://dusk.bot/guides/openclaw-gmail)
- [**what is openclaw mission control?** the built-in dashboard is the control ui.](https://dusk.bot/guides/openclaw-mission-control)
- [**how much does n8n cost?** a whole workflow counts as one execution.](https://dusk.bot/ai-plans/n8n)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
