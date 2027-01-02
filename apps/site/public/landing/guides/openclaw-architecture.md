---
title: "OpenClaw architecture from Telegram to the model and back"
description: "Follow a Telegram message through the OpenClaw gateway, agent, tools and model. See where OpenClaw saves each part and how to find a missing reply."
url: https://dusk.bot/guides/openclaw-architecture
---

# openclaw architecture explained through one telegram message

openclaw is an ai assistant built around a gateway, a program you keep running on your computer or server. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-architecture#how-made)

the gateway routes your telegram message to an agent that calls a model, then delivers the answer to the same chat. [2] [3] if the model needs information from a file, the agent can read it with a tool. the model gets the relevant text and writes the reply. [9]

## how does openclaw work when i send a telegram message?

openclaw can use the same conversation history across chat apps and still send the reply back to telegram. [2]

say you ask your telegram bot, “which gate should the movers use?” the answer is in a note you saved last week.

| part of openclaw | what happens to your message | what can go wrong |
| --- | --- | --- |
| telegram channel [4] [5] | asks telegram for new messages and picks up the question | repeated `409` errors on `getUpdates` mean another program is polling with the same bot token |
| gateway [5] [6] | saves the incoming message in `~/.openclaw/state/openclaw.sqlite` by default, then confirms receipt to telegram | if the gateway stops, its channels stop processing messages. queued updates survive a restart |
| sender access [7] [19] | looks for a pairing approval in the gateway database | with pairing on, a stranger gets a code. the question goes no further without approval |
| routing [2] [20] | picks the agent and its conversation. an ordinary direct message goes to the `agent:main:main` session by default | a rule naming an unknown agent fails with `AGENT_SELECTION_REQUIRED` |
| session queue [8] | allows one active turn per conversation | your question may wait behind earlier work, even while telegram shows a typing indicator |
| agent runtime [9] [30] | sends the question, recent history, instructions and available tools to the model | if the runtime fails to start, the model never gets the question |
| model [3] [11] | asks the agent to search for the moving instructions | if the provider goes down, openclaw can try a backup model. the turn fails if none can answer |
| memory tools [12] [13] | `memory_search` finds last week's note in the workspace's `memory/` folder. `memory_get` reads the relevant lines | if the lookup fails, the agent can still reply without finding the directions |
| model and transcript [22] [10] | the agent sends the lines back to the model, which identifies the side gate on mill lane. openclaw saves the exchange in the agent's `openclaw-agent.sqlite` database by default | a full disk can prevent openclaw from saving the answer |
| telegram delivery [4] [15] | the gateway sends the directions back to your original telegram chat | if telegram limits sends, the answer can sit in the delivery queue even after the model finishes |
| optional node [16] [17] | a paired device can supply a photo or location. the agent can read the note without one | a disconnected phone can't take a photo for openclaw. text chat still works |

see also: [openclaw openrouter](https://dusk.bot/guides/openclaw-openrouter), [ai agent architecture](https://dusk.bot/guides/ai-agent-architecture)

## how can i tell where a telegram reply got stuck?

start in the openclaw web app. by default, **home** shows your direct messages to the selected agent. [18]

- **you see the answer.** reopen the telegram chat in case you missed the notification. [14] on a delivery receipt, `sourceReplyDelivered: true` confirms the reply reached the chat. [3]
- **you see only your question.** look for tool results before you try again. the work may have finished before the reply failed. [10] resending the same text starts a new request. [14]
- **you see neither.** start with [telegram access and pairing](https://dusk.bot/guides/openclaw-telegram), then look at which agent owns the chat. [20] under telegram's direct message allowlist policy, an empty `allowFrom` blocks everyone. [19]

to reach the gateway directly, send this command by itself in telegram from an authorized account. from the docs, read 28 december 2026. [4] [27]

```
/status
```

openclaw answers without calling the agent. a status reply confirms the telegram connection works even if the model is down. [27]

## what does the openclaw gateway do?

on a typical openclaw install, one long-running gateway per host connects all chat channels. [32] you can close the web app and still get replies in telegram. [1]

the web app and command line are clients. outside a container, clients connect over websocket, by default at 127.0.0.1:18789. [32] that address accepts direct connections only from the same computer. in a container, the gateway can also listen on the network by default. [23]

telegram needs no public gateway address. by default, openclaw uses long polling. the gateway connects out to telegram and waits for new messages. [5]

[restarting the gateway](https://dusk.bot/guides/restart-openclaw) interrupts active work. when openclaw starts again, the agent tries to continue. an action can happen twice if the gateway stopped before recording that it finished. [6] [5]

## where does openclaw store chats and memory?

by default, openclaw saves both in the `~/.openclaw` folder on the gateway computer. [22]

- **gateway.** `openclaw.json` holds the settings. [22] the shared `state/openclaw.sqlite` database holds pairing approvals and queued telegram messages. [5] [7]
- **chat history.** each agent's `agents/<agentId>/agent/openclaw-agent.sqlite` database holds its transcripts and memory search index. never delete that database to fix search. rebuilding the index can't recover lost chats. [33]
- **workspace.** the default agent reads instructions from `AGENTS.md` in the `~/.openclaw/workspace` folder. [34] openclaw keeps notes as plain markdown files in the agent workspace. [12] use `MEMORY.md` for lasting decisions in the main private session. daily notes go in dated `memory/YYYY-MM-DD.md` files. [34]

openclaw can include a few relevant lines in the prompt without sending the entire file. [9] [12] if the default service for searching by meaning goes offline, keyword search still works. [29]

## who gets my message if i have several agents?

the most specific matching rule, called a binding, picks the agent. a rule for your chat beats one for the telegram account. [20] if no rule matches, the configured system agent takes the message.

with several agents and no fallback owner, nobody gets it at first. telegram messages are kept for a while and can still be delivered after you add a rule. [35]

spelling matters. a binding that names an unknown agent stops with an error. a webhook mapping that names one falls back to your default agent instead, with that agent's tools. [31]

direct messages to the same agent share history by default, even across chat apps. to separate conversations by sender and channel, set `session.dmScope` to the `per-channel-peer` option. [21]

openclaw gives each agent its own files and transcripts. agents can still read each other's sessions by default. [35] for people who need privacy from each other, use separate gateways under different operating system accounts or on separate machines. [28]

## can openclaw read files outside the workspace?

yes. the workspace tells openclaw where to start. without a sandbox, tools can follow an absolute path to other files the account can access. [34]

by default, openclaw can run shell commands on the gateway computer without asking. those commands can change or delete files. deny the `exec` tool if the agent has no reason to run commands. [24]

for [tighter limits on file access](https://dusk.bot/guides/is-openclaw-safe), you can give openclaw's docker sandbox read-only access to your workspace. the container has no network access by default. [25]

## questions

### do i need an openclaw node to use telegram?

no. telegram messages go straight to the gateway. openclaw nodes are paired devices that offer tools to the gateway. [16] on ios and android, camera and screen capture need permission and the node app must be in the foreground. [17]

### does a local openclaw gateway keep telegram messages on my computer?

no. telegram handles the messages. a [hosted model](https://dusk.bot/guides/best-model-for-openclaw) also receives your prompt, which can include excerpts from notes. [22] [9] even with a local model, memory search can use a separate online service. set `memory.search.provider` to `none` for keyword search alone. [29]

### does openclaw send my chats with usage reports?

no. by default, openclaw's update service gets version and system details, an installation count and whether updates worked. each update check is stored with an approximate location, down to the city. feature statistics are optional. none of these include chats or prompts. setting `update.checkOnStart` to `false` stops the gateway's automatic reports and automatic updates. [26]

### does deleting a telegram message erase openclaw's copy?

no. the original text stays in openclaw's transcript. by default, openclaw archives ordinary sessions after 30 days of inactivity. you can still search and restore an archived conversation. [21]

## sources

1. [what openclaw runs on your computer](https://docs.openclaw.ai/help/faq/what-is-openclaw.md), checked 28 december 2026
2. [how openclaw routes messages and replies](https://docs.openclaw.ai/channels/channel-routing.md), checked 28 december 2026
3. [openclaw agent loop and delivery receipts](https://docs.openclaw.ai/concepts/agent-loop.md), checked 28 december 2026
4. [telegram message handling and polling conflicts](https://docs.openclaw.ai/channels/telegram/messaging.md), checked 28 december 2026
5. [telegram long polling and saved updates](https://docs.openclaw.ai/channels/telegram/transports.md), checked 28 december 2026
6. [what openclaw keeps through a restart](https://docs.openclaw.ai/gateway/restart-recovery.md), checked 28 december 2026
7. [sender approval and device pairing](https://docs.openclaw.ai/channels/pairing.md), checked 28 december 2026
8. [how the openclaw queue handles a busy conversation](https://docs.openclaw.ai/concepts/queue.md), checked 28 december 2026
9. [what openclaw sends to the model](https://docs.openclaw.ai/concepts/context.md), checked 28 december 2026
10. [openclaw storage errors and missing replies](https://docs.openclaw.ai/gateway/troubleshooting/agent-replies-and-control-ui.md), checked 28 december 2026
11. [how openclaw handles model failures](https://docs.openclaw.ai/concepts/model-failover.md), checked 28 december 2026
12. [openclaw memory files and lookup tools](https://docs.openclaw.ai/concepts/memory.md), checked 28 december 2026
13. [how openclaw retrieves a saved note](https://docs.openclaw.ai/concepts/memory-architecture.md), checked 28 december 2026
14. [finding a missing answer in openclaw](https://docs.openclaw.ai/concepts/messages.md), checked 28 december 2026
15. [telegram retries and delivery after a restart](https://docs.openclaw.ai/concepts/retry.md), checked 28 december 2026
16. [what openclaw nodes do](https://docs.openclaw.ai/nodes.md), checked 28 december 2026
17. [node permissions and foreground requirements](https://docs.openclaw.ai/nodes/troubleshooting.md), checked 28 december 2026
18. [where the main session appears in the web app](https://docs.openclaw.ai/concepts/main-session.md), checked 28 december 2026
19. [telegram direct message access](https://docs.openclaw.ai/channels/telegram/access-control.md), checked 28 december 2026
20. [openclaw routing rules and agent names](https://docs.openclaw.ai/concepts/agent-bindings.md), checked 28 december 2026
21. [openclaw sessions, privacy and retention](https://docs.openclaw.ai/concepts/session.md), checked 28 december 2026
22. [openclaw files and data sent to providers](https://docs.openclaw.ai/help/faq/where-things-live-on-disk.md), checked 28 december 2026
23. [gateway connections and default network settings](https://docs.openclaw.ai/gateway.md), checked 28 december 2026
24. [openclaw shell commands and approval defaults](https://docs.openclaw.ai/tools/exec.md), checked 28 december 2026
25. [docker sandbox defaults](https://docs.openclaw.ai/gateway/sandboxing/docker-backend.md), checked 28 december 2026
26. [openclaw usage reports and update settings](https://docs.openclaw.ai/gateway/telemetry.md), checked 28 december 2026
27. [openclaw gateway health and chat status](https://docs.openclaw.ai/gateway/health.md), checked 28 december 2026
28. [who can safely share an openclaw gateway](https://docs.openclaw.ai/gateway/security/trust-model.md), checked 28 december 2026
29. [how openclaw chooses a memory search provider](https://docs.openclaw.ai/concepts/memory-search.md), checked 28 december 2026
30. [telegram errors when the agent fails to start](https://docs.openclaw.ai/channels/troubleshooting-teams-slack-telegram.md), checked 28 december 2026
31. [openclaw: hook settings and agent ids](https://docs.openclaw.ai/gateway/config-hooks.md), checked 28 december 2026
32. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
33. [openclaw: builtin memory](https://docs.openclaw.ai/concepts/memory-builtin.md), checked 28 december 2026
34. [openclaw: agent workspace](https://docs.openclaw.ai/concepts/agent-workspace.md), checked 28 december 2026
35. [openclaw: multi-agent routing](https://docs.openclaw.ai/concepts/multi-agent.md), checked 28 december 2026

## read next

- [**can ai agents talk to each other?** the beeps were in the instructions.](https://dusk.bot/guides/ai-agents-talking-to-each-other)
- [**where do i find my openclaw gateway token?** share the chat link. keep the token private.](https://dusk.bot/guides/openclaw-gateway-token)
- [**how do i fix the openclaw gui/501 error on my mac?** find the account that owns the gateway.](https://dusk.bot/guides/openclaw-gui-501-gateway-error)
- [**why does openclaw say “pairing required”?** read the words after 1008.](https://dusk.bot/guides/openclaw-pairing-required)
- [**how do i get started with openclaw?** a note to summarize, no files to open.](https://dusk.bot/guides/openclaw-tutorial)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
