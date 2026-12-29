---
title: "OpenClaw vs NanoClaw for a self-hosted AI assistant"
description: "Compare OpenClaw and NanoClaw by code size, chat apps, Docker defaults and MIT licence. See which files each assistant can change without asking."
url: https://dusk.bot/vs/openclaw-vs-nanoclaw
---

# openclaw vs nanoclaw

pick openclaw if you want a self-hosted assistant with its own desktop and phone apps. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/openclaw-vs-nanoclaw#how-made)

pick nanoclaw if you want a smaller codebase you can inspect and change yourself. [2] both answer in whatsapp, telegram, slack and discord. [1] [2] nanoclaw gives each active session its own docker container. [2] openclaw runs tools directly on your computer until you turn on sandboxing. [6]

## the short version

### pick openclaw if

- you want to run the assistant on windows without installing linux. [8]
- you want to sandbox group chats while keeping direct access to your computer in your main session. [28]

### pick nanoclaw if

- you want the agent to start with your home folder out of reach. [7]
- you want to use imessage without a mac and are happy with a hosted line. [19]

## how do openclaw and nanoclaw compare?

|  | OpenClaw | NanoClaw |
| --- | --- | --- |
| best fit [1] [2] | a self-hosted assistant with desktop and mobile apps | a smaller self-hosted assistant with a container for each session |
| runtime typescript lines (nanoclaw’s estimates) [3] | 434,453 | about 29,300 |
| direct dependencies in the root `package.json` [25] [26] | 77 | 7 |
| where tools run [6] [7] | on your computer. sandboxing is off by default | in a docker container per active session by default |
| files the agent can change [16] [7] [22] | by default, files your account can write to even outside the workspace | the agent group’s working files and any extra folders you make writable |
| chat apps [4] [5] [2] | telegram is built in. add whatsapp, slack or discord as plugins | choose telegram, whatsapp, slack or discord during setup |
| imessage [18] [19] | the native plugin needs a mac signed in to messages | a signed-in mac or a hosted line from photon |
| what powers the assistant [1] [2] | claude, codex and local models through plugins | claude by default. setup also offers codex, cursor (now grok build) [29] and opencode |
| runs on windows? [8] [9] | yes, a windows hub app, native cli, or wsl2 | yes, through the windows subsystem for linux (wsl2) with docker |
| open source? [10] [11] | yes, mit licence | yes, mit licence |

see also: [openclaw vs hermes agent](https://dusk.bot/vs/openclaw-vs-hermes-agent), [best free ai agent](https://dusk.bot/guides/best-free-ai-agent)

## can you read nanoclaw in an evening?

i wouldn’t try to read all of nanoclaw in an evening. i’d follow a message through the code to see which files the agent could change.

nanoclaw’s `src/router.ts` picks the agent and conversation for your message. the file worth a closer look is `src/container-runner.ts`. that’s where nanoclaw decides which folders the agent sees. `src/delivery.ts` sends the reply back to your chat app. [12]

nanoclaw keeps its core small by putting chat integrations on a separate branch. setup copies in the ones you choose. [5] openclaw ships with telegram support. [4] you can even set how long openclaw waits between texts before answering a burst of messages. [13]

## is nanoclaw safer than openclaw?

nanoclaw gives an agent less access to your files by default. the container hides your home folder, but the agent can write to its group’s workspace. [7] with nanoclaw’s default claude setup, the agent can edit or delete working files there without asking. [15]

the container can still reach the internet. the setting that blocks direct access is off by default. [7]

openclaw can run commands for a trusted owner without asking first. [30] [14] its tools can reach outside the workspace unless sandboxing is on. [31]

to protect the originals, [sandbox openclaw’s tools](https://dusk.bot/guides/is-openclaw-safe) for all sessions and give the docker container read-only access to the workspace. [28] [23] in nanoclaw, keep extra folders read-only. [22] restarting a container won’t undo a deletion in a shared folder. keep a backup outside the agent’s reach.

## can a work chat see what i told the assistant at home?

yes, if both chats share an agent’s memory. say you connect slack at work and telegram at home to the same nanoclaw agent group. a note saved from telegram can turn up in slack even when the conversations run in separate containers. [17]

for separate files and memory, give work and home their own nanoclaw agent groups. [17] in openclaw, route the chats to different agents and sandbox each agent separately. [16] [28]

## which would i pick for telegram or imessage?

for telegram, either works. [openclaw’s telegram setup](https://dusk.bot/guides/openclaw-telegram) and nanoclaw’s setup both use a bot you create through botfather. [27] [24]

for imessage, openclaw’s native plugin needs a mac signed in to messages, even if openclaw runs on a server. [18] nanoclaw can use your mac too. both local options require full disk access. [18] [19] without a mac, nanoclaw can use a separate imessage line that photon operates for you. [19]

## do my messages stay on my computer?

no. even with a local model, a connected chat app still handles your messages. [1] [2] openclaw and self-hosted nanoclaw store chat history on your machine. [16] [7] if you use a cloud model, the provider gets your prompts too. [1] [2]

openclaw says the project never receives your prompts or uses them for training. [20] nanoclaw says the self-hosted version sends no chat messages to nanoco. [2]

it does send setup diagnostics to posthog unless you set `NANOCLAW_NO_DIAGNOSTICS=1`. the optional nanoclaw account shares more, including your email address. [2] nanoco’s hosted service does store messages. [21] the model provider’s own terms decide whether it can train on what you send.

## how we checked

we read both repositories, licence files and setup guides on 28 december 2026. the package counts cover the `dependencies` list in each project’s top-level `package.json`. [25] [26] they leave out other package lists and the libraries those packages pull in.

nanoclaw publishes both line counts without naming the revisions. [3] treat those figures as estimates of how much code there is to read. they tell you little about memory use or the size of a docker image.

## questions

### does nanoclaw require claude?

no. nanoclaw can use a local model through opencode if the server supports the openai api. [2] openclaw can connect to a [local model server](https://dusk.bot/guides/best-model-for-openclaw) through a custom provider. [32]

### can i sell a modified version of openclaw or nanoclaw?

yes. the mit licence in each repository allows commercial use. keep the copyright and permission notices when you distribute copies or substantial parts of the code. [10] [11]

### which one works when my laptop is off?

either, if you run the assistant on a server that stays on. openclaw’s gateway runs its scheduled jobs. [33] nanoclaw relies on its host process to wake the agent. [12] if you don’t want to look after a machine, skip both self-hosted versions and choose a hosted assistant.

## sources

1. [openclaw repository and readme](https://github.com/openclaw/openclaw), checked 28 december 2026
2. [nanoclaw repository and readme](https://github.com/nanocoai/nanoclaw), checked 28 december 2026
3. [nanoclaw’s comparison of runtime typescript](https://nanoclaw.dev/), checked 28 december 2026
4. [openclaw chat apps and plugins](https://docs.openclaw.ai/channels.md), checked 28 december 2026
5. [nanoclaw chat apps and how setup adds them](https://docs.nanoclaw.dev/channels/overview), checked 28 december 2026
6. [openclaw sandboxing](https://docs.openclaw.ai/gateway/sandboxing.md), checked 28 december 2026
7. [nanoclaw security and shared workspaces](https://docs.nanoclaw.dev/concepts/security), checked 28 december 2026
8. [openclaw on windows](https://docs.openclaw.ai/platforms/windows), checked 28 december 2026
9. [nanoclaw installation requirements](https://docs.nanoclaw.dev/installation), checked 28 december 2026
10. [openclaw licence](https://raw.githubusercontent.com/openclaw/openclaw/main/LICENSE), checked 28 december 2026
11. [nanoclaw licence](https://raw.githubusercontent.com/nanocoai/nanoclaw/main/LICENSE), checked 28 december 2026
12. [nanoclaw repository guide to message routing, containers and delivery](https://github.com/nanocoai/nanoclaw/blob/main/CLAUDE.md), checked 28 december 2026
13. [openclaw message handling and batching](https://docs.openclaw.ai/concepts/messages.md), checked 28 december 2026
14. [openclaw command permissions](https://docs.openclaw.ai/tools/permission-modes.md), checked 28 december 2026
15. [nanoclaw’s tool permissions for claude](https://raw.githubusercontent.com/nanocoai/nanoclaw/main/container/agent-runner/src/providers/claude-config.ts), checked 28 december 2026
16. [openclaw workspaces and routing across agents](https://docs.openclaw.ai/concepts/multi-agent.md), checked 28 december 2026
17. [nanoclaw’s options for sharing memory between chats](https://raw.githubusercontent.com/nanocoai/nanoclaw/main/docs/isolation-model.md), checked 28 december 2026
18. [openclaw’s native imessage plugin](https://docs.openclaw.ai/channels/imessage.md), checked 28 december 2026
19. [nanoclaw’s local and hosted imessage options](https://docs.nanoclaw.dev/channels/imessage), checked 28 december 2026
20. [openclaw privacy policy](https://openclaw.ai/privacy), checked 28 december 2026
21. [nanoco privacy policy for hosted services](https://nanoclaw.dev/privacy), checked 28 december 2026
22. [nanoclaw file access and permissions on extra folders](https://raw.githubusercontent.com/nanocoai/nanoclaw/main/docs/SECURITY.md), checked 28 december 2026
23. [openclaw sandbox workspace access](https://docs.openclaw.ai/gateway/sandboxing/workspace-access.md), checked 28 december 2026
24. [nanoclaw telegram setup](https://docs.nanoclaw.dev/channels/telegram), checked 28 december 2026
25. [openclaw’s top-level package list](https://raw.githubusercontent.com/openclaw/openclaw/main/package.json), checked 28 december 2026
26. [nanoclaw’s top-level package list](https://raw.githubusercontent.com/nanocoai/nanoclaw/main/package.json), checked 28 december 2026
27. [openclaw telegram setup](https://docs.openclaw.ai/channels/telegram/setup.md), checked 28 december 2026
28. [openclaw: sandbox modes](https://docs.openclaw.ai/gateway/sandboxing/modes-scope-and-backend.md), checked 28 december 2026
29. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
30. [openclaw docs: security audit](https://docs.openclaw.ai/gateway/security/running-the-audit), checked 28 december 2026
31. [openclaw docs: agent workspace](https://docs.openclaw.ai/concepts/agent-workspace), checked 28 december 2026
32. [openclaw docs: model providers](https://docs.openclaw.ai/concepts/model-providers), checked 28 december 2026
33. [openclaw docs: automations](https://docs.openclaw.ai/automation/cron-jobs/how-it-works), checked 28 december 2026

## read next

- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)
- [**openclaw vs manus for a week of small jobs** your machine or a cloud computer on credits.](https://dusk.bot/vs/openclaw-vs-manus)
- [**openclaw vs n8n for automation** a fixed path or a judgement call.](https://dusk.bot/vs/openclaw-vs-n8n)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
