---
title: "OpenClaw vs NemoClaw | What does NVIDIA add?"
description: "NemoClaw runs OpenClaw inside NVIDIA's OpenShell sandbox. See which files and sites it can reach, when you need a GPU and why the alpha label matters."
url: https://dusk.bot/vs/openclaw-vs-nemoclaw
---

# openclaw vs nemoclaw

use openclaw alone for a personal assistant you can message on telegram or whatsapp. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/openclaw-vs-nemoclaw#how-made)

add nvidia's nemoclaw if you want to run openclaw itself in a sandbox that limits which files and sites it can reach. [2] [3] openclaw already lets you isolate commands while the assistant runs outside the sandbox. [4] nvidia's new setup, nemoclaw agent configs, is still in alpha. [7]

## the short version

### pick openclaw if

- you want to keep your assistant on a small virtual server. [5]
- you want to keep your chat connections and plugins where they are while you isolate commands. [4]

### pick nemoclaw if

- you want to limit which sites the whole assistant can reach and what it can do there. [3] [8]
- you want to review the model choice and access rules in one file before you change a running setup. [2]

## what changes when you add nemoclaw?

|  | OpenClaw alone | OpenClaw with NemoClaw Agent Configs |
| --- | --- | --- |
| what you get [1] [2] | an open source personal assistant you reach through chat apps | the same assistant inside openshell, nvidia's sandbox |
| what the sandbox covers [3] [4] [9] | sandboxing is off by default. with the openshell plugin, commands can run inside while the agent stays outside | the openclaw agent and the programs it starts |
| internet access [8] [10] | openclaw's optional docker sandbox gives commands no network access by default | the isolated setting allows the model and services you specify. other sites need permission |
| protecting api keys [3] [11] | you can turn on a proxy to hide a key from commands on your machine | openshell adds the key only when a request goes to the registered service |
| operating systems [1] [6] | macos, linux and windows | docker on linux or an apple silicon mac. for the full setup on windows, nvidia points to ubuntu under wsl2 |
| server size [5] [12] | openclaw needs at least 1 virtual cpu and 1 gb of ram on a virtual server. allow 2 gb or more for regular use | nvidia's agent configs guide lists what each machine needs without giving a single ram minimum |
| do you need a gpu? [5] [12] | no local gpu for a hosted model | no local gpu for a hosted model. if nemoclaw manages ollama for you, the model server needs an nvidia gpu |
| updates [7] [13] | stable releases and an extended stable option with manual updates | alpha. a new release can require a fresh setup |

see also: [openclaw in docker](https://dusk.bot/guides/openclaw-docker), [openclaw vs dusk bot](https://dusk.bot/vs/openclaw)

## what is nemoclaw?

nemoclaw is nvidia's software for running assistants like openclaw inside openshell, a sandbox. [2] nvidia's build file shows exactly which assistant you get. it copies the app from openclaw's own container into the one nemoclaw runs. [14]

openclaw reads your messages and calls the model. in nemoclaw agent configs, you choose the model and set access rules in the same file. openshell enforces those rules while openclaw works. [15]

you can also use openshell without nemoclaw. openclaw's openshell plugin sends commands to a sandbox. the gateway, which connects your chat apps, keeps running the agent and plugins on your machine. [1] [4]

## does nemoclaw make openclaw safer?

nemoclaw can block a request to an unapproved site even if a message tricks openclaw into sending it. [3] with openclaw alone, tools can reach outside the workspace unless sandboxing is on. [24]

nvidia's example lets openclaw search with brave. openshell keeps the key and adds it when openclaw sends a search to brave. [16] the search results can come back even when openclaw can't visit the sites they link to. [8]

brave still sees the search terms. a hosted model still gets the prompts you send it. [3] nemoclaw also sends usage telemetry to nvidia by default, without asking. set `NEMOCLAW_DISABLE_TELEMETRY=1` where you run it to turn that off. [19] if a file must stay private, leave it out of the folders you share and [review openclaw's tool permissions](https://dusk.bot/guides/is-openclaw-safe).

file rules also depend on the machine. if the host lacks landlock, a linux security feature, openshell can't enforce those file restrictions inside the sandbox. [3]

## what hardware does nemoclaw need?

you don't need an nvidia gpu to run nemoclaw with a hosted model. in nvidia's starter setup, docker runs the sandbox on your computer and the provider runs the model. [6] on windows, nvidia sends you to ubuntu under wsl2 but says its recorded wsl2 test does not cover the openclaw release tutorial. [12]

nvidia's 8 gb ram minimum applies to nemoclaw classic, the older version. [17] the agent configs guide lists requirements separately for each machine, since you can run the sandbox and model on different computers. [12]

| nemoclaw classic [17] | minimum | recommended |
| --- | --- | --- |
| virtual cpus | 4 | 4 or more |
| ram | 8 gb | 16 gb |
| free disk space | 20 gb | 40 gb |

[choose your openclaw model](https://dusk.bot/guides/best-model-for-openclaw) before buying a graphics card. a local model needs room in memory for both the model and the conversation. [18]

for agent configs, nvidia lists the geforce rtx 4090 and dgx spark as options for its vllm model server. [18] its standard vllm hardware profiles require linux. the model server must see exactly one gpu, even if the computer has more. [18]

## is nemoclaw ready for production?

i'd wait if you depend on openclaw for daily work. as of 28 december 2026, nvidia calls nemoclaw agent configs an alpha release. [7] the readme for classic, the older version, also calls nemoclaw an alpha project. [23]

a new version can refuse to read the setup saved by an older one. keep the original software bundle so you can still manage that setup. [7]

the risk goes beyond upgrades. changing which files the agent can access can cause nemoclaw to replace the sandbox. you lose any files and chats stored only inside the old sandbox. [19] keep important files on a storage volume you attach to the sandbox. keep a backup too. [22]

if you want someone else to handle updates and recovery, neither self-managed setup fits. compare [managed openclaw hosting](https://dusk.bot/alternatives/openclaw-hosting) instead.

## how we checked

we read openclaw's docs and nvidia's agent configs guide on 28 december 2026. we used the source revision listed for nemoclaw v0.1.2 to see where nvidia gets the openclaw app. [20] [14] the brave search example comes from the same revision. [16]

## questions

### do i have to install openclaw before nemoclaw?

no. choose openclaw during nemoclaw setup and docker downloads a copy of the assistant that nvidia packaged for the sandbox. [6] [14]

### does nemoclaw require a nemotron model?

no. nvidia's guide offers openrouter and servers that accept requests in openai's format. a hosted provider can bill you for those requests. [6]

### does moving from nemoclaw classic to agent configs bring my chats along?

no. nvidia's migration guide lets you carry over some settings. keep classic separate if you still need access to your old conversations. [21]

## sources

1. [openclaw repository and supported chat apps](https://raw.githubusercontent.com/openclaw/openclaw/main/README.md), checked 28 december 2026
2. [nvidia's nemoclaw repository and agent configs](https://github.com/NVIDIA/NemoClaw), checked 28 december 2026
3. [nvidia on what the sandbox protects and where it falls short](https://docs.nvidia.com/nemoclaw/v1/threat-model), checked 28 december 2026
4. [openclaw's openshell plugin and where the gateway runs](https://docs.openclaw.ai/gateway/openshell.md), checked 28 december 2026
5. [openclaw's virtual server requirements and model providers](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting.md), checked 28 december 2026
6. [nvidia's first openclaw setup with docker and a model provider](https://docs.nvidia.com/nemoclaw/v1/get-started), checked 28 december 2026
7. [nvidia on compatibility between alpha releases](https://docs.nvidia.com/nemoclaw/v1/compatibility), checked 28 december 2026
8. [nvidia's rules for files and network access](https://docs.nvidia.com/nemoclaw/v1/sandbox-network), checked 28 december 2026
9. [openclaw sandbox defaults](https://docs.openclaw.ai/gateway/sandboxing.md), checked 28 december 2026
10. [openclaw's docker network defaults](https://docs.openclaw.ai/gateway/sandboxing/docker-backend.md), checked 28 december 2026
11. [openclaw's optional proxy for api keys](https://docs.openclaw.ai/gateway/secrets/secret-store-and-egress.md), checked 28 december 2026
12. [nvidia's agent configs prerequisites by machine and model service](https://docs.nvidia.com/nemoclaw/v1/prerequisites), checked 28 december 2026
13. [openclaw release channels](https://docs.openclaw.ai/install/development-channels.md), checked 28 december 2026
14. [nvidia's build file for the openclaw container](https://github.com/NVIDIA/NemoClaw/blob/a2e1c279ee18dd364b4a387e8a2737eb1950e87b/image/fabric/Dockerfile), checked 28 december 2026
15. [nvidia on the jobs of openclaw, nemoclaw and openshell](https://docs.nvidia.com/nemoclaw/v1/ecosystem), checked 28 december 2026
16. [nvidia's openclaw example with the brave search rule](https://github.com/NVIDIA/NemoClaw/blob/a2e1c279ee18dd364b4a387e8a2737eb1950e87b/examples/features/web-search-openclaw.yaml), checked 28 december 2026
17. [nvidia's hardware table for nemoclaw classic](https://docs.nvidia.com/nemoclaw/v0/user-guide/openclaw/get-started/prerequisites), checked 28 december 2026
18. [nvidia's gpu profiles and memory requirements for managed models](https://docs.nvidia.com/nemoclaw/v1/models), checked 28 december 2026
19. [nvidia on changes that replace a sandbox and erase local files](https://docs.nvidia.com/nemoclaw/v1/security), checked 28 december 2026
20. [nvidia's nemoclaw v0.1.2 release and source revision](https://github.com/NVIDIA/NemoClaw/releases/tag/v0.1.2), checked 28 december 2026
21. [nvidia on moving from classic to agent configs](https://docs.nvidia.com/nemoclaw/v1/migration), checked 28 december 2026
22. [nvidia on separate storage and backups](https://docs.nvidia.com/nemoclaw/v1/out-of-scope), checked 28 december 2026
23. [nvidia's nemoclaw classic readme](https://github.com/NVIDIA/NemoClaw/blob/v0/README.md), checked 28 december 2026
24. [openclaw docs: agent workspace](https://docs.openclaw.ai/concepts/agent-workspace), checked 28 december 2026

## read next

- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**what's the difference between openclaw and claude code?** what your $20 claude plan covers.](https://dusk.bot/vs/openclaw-vs-claude)
- [**openclaw vs gemini spark** a file in drive or a file back home.](https://dusk.bot/vs/openclaw-vs-gemini-spark)
- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)
- [**openclaw vs manus for a week of small jobs** your machine or a cloud computer on credits.](https://dusk.bot/vs/openclaw-vs-manus)
- [**openclaw vs n8n for automation** a fixed path or a judgement call.](https://dusk.bot/vs/openclaw-vs-n8n)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
