---
title: "Self-hosted AI agents compared by cost, RAM and privacy"
description: "Compare five self-hosted AI agents. See what a $12 server can run, how much RAM a local model needs and how to test a document search offline."
url: https://dusk.bot/guides/self-hosted-ai-agent
---

# which self-hosted ai agent should i run?

a self-hosted ai agent runs on your computer or a server you control. a cloud model still sees what the agent reads. [32]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/self-hosted-ai-agent#how-made)

dusk bot, which we make, runs several bots with separate memories. [18] personal use costs $0 and work use $12 a month. [15] for whatsapp, openclaw runs on a 2 gb raspberry pi with a cloud model. [1] [13] local models need a faster computer with 8 gib or more. [10] [13] to search files offline, use localai with a local model. [14] [19]

## which self-hosted ai agents are open source?

**openclaw, hermes agent and localai use the open-source mit license.** n8n uses a fair-code license. [6] dusk bot is source-available under polyform noncommercial. [9]

| software | choose it for | where it runs | license fee |
| --- | --- | --- | --- |
| openclaw [1] [2] | an assistant in whatsapp, telegram, discord, slack or imessage | mac, windows, linux or docker. imessage needs a mac signed in to messages. [31] | $0 |
| hermes agent [3] [4] | an agent that writes and reuses skills. chat in the desktop app, terminal, telegram, discord or slack | mac, windows, linux or docker | $0 |
| localai [14] [19] | searching your documents offline in a browser | mac, linux or docker, with or without a graphics card. windows is experimental [16] | $0 |
| n8n [17] [29] | building a repeatable workflow in a visual editor | docker [7] | community edition costs $0 for personal or internal business use [6] |
| dusk bot [8] [18] | giving each bot a different job and texting it from your desktop or phone [37] | your computer or a server with ubuntu 22.04 or 24.04 and at least 2 gb of ram | $0 for personal use. work requires a $12 monthly license [9] [15] |

see also: [telegram ai bot](https://dusk.bot/guides/telegram-ai-agent), [openclaw vs hermes agent](https://dusk.bot/vs/openclaw-vs-hermes-agent)

## can a self-hosted ai agent work completely offline?

**yes, if the model, tools and files the job needs are all on your computer.** a cloud model still receives the text of a pdf you ask it to summarise. [32] files you put on a rented server live on the host’s hardware.

try a file search in localai. write the test note after you disconnect, so the agent can’t have seen it online.

1. start localai on your computer and open `http://localhost:8080` in your browser. it has no login by default and listens on your whole network, so use one you trust. [16] in **Models**, choose **Explore** and install `gemma-4-e2b-it-qat-q4_0` or another model that can use tools. try a message in **Chats**. [16]
2. in **Files**, choose **New folder**. [30] open **Agents**, then **New agent**. name it, select your local model and tell it to find renewal dates in notes. [19]
3. under **Abilities**, choose **Look only**. change **All my files** to **Only these folders**. give the new folder **Can read** access. skip external connections and choose **Create agent**. [19]
4. disconnect from the internet. write a note called `membership.txt` with a made-up renewal date. drop it into the new folder in **Files**. [30]
5. choose **Chat** beside the agent. ask “when does my membership renew? give me the date and the filename.” [19]

the right date and filename show that this search works offline. if the agent replies without opening the note, try a larger model that can use tools. [16] sending the answer by email or whatsapp still needs a connection.

## how much ram do i need to run openclaw?

**openclaw recommends at least 2 gb on a raspberry pi with a cloud model.** on a 2 gb pi 4, add swap space. [13] use the standard installer on a small virtual private server (vps). building from source takes more than 4 gb. [2]

for local chat, openclaw’s managed llama.cpp setup starts at 8 gib. the machine running the openclaw gateway needs that memory. opening the dashboard on a more powerful laptop won’t help. [10]

| local chat model | minimum ram | approximate download |
| --- | --- | --- |
| qwen3.5 4b | 8 gib | 2.7 gb |
| qwen3.5 9b | 16 gib | 5.7 gb |
| gemma 4 12b | 24 gib with gpu | 7.1 gb |
| qwen3.8 27b | 32 gib with gpu | 16.5 gb |
| muse glimmer 30b | 32 gib with gpu | 16.8 gb |

leave disk space for the software too. the default model for searching memory adds about 0.3 gb to the download. even with enough ram, the first reply on a cpu can take several minutes. [10]

small models are easier to trick. use them for trusted text with tools off. for browsing or reading files from strangers, pick a [stronger model](https://dusk.bot/guides/best-model-for-openclaw) and turn on sandboxing. [11]

## how much does it cost to self-host an ai agent?

**hosting dusk bot for personal use can cost $12 a month before ai charges.** digitalocean’s basic droplet at that price has one virtual cpu and 2 gib of ram. [20] that meets dusk bot’s memory minimum. [8]

the smallest local chat model openclaw recommends needs 8 gib. [10] here’s the difference in rent at digitalocean’s basic rates on 28 december 2026. [20]

```
8 gib server   $48/month
2 gib server   $12/month
extra rent     $48 - $12 = $36/month
```

if switching to a local model would save less than $36 a month, the smaller server is cheaper. leave out any subscription you’d keep either way.

running both the agent and model on your own hardware avoids server rent and cloud model charges. you still pay for electricity.

for dusk bot, add the license to the rent. these totals exclude ai usage. [9] [15]

```
personal   $12 server + $0 license  = $12/month
work       $12 server + $12 license = $24/month
```

on your own server, you provide the ai. your provider bills you directly. set a spending limit if you can. you handle updates, backups and repairs. [8] [21]

## how do i install openclaw on a spare computer?

**download the [openclaw installer](https://openclaw.ai/install.sh) and read the script first.** use a fresh machine without personal files or saved logins. [31] on mac, linux or windows with wsl2, open a terminal in an empty folder. [2]

```
curl -fsSL https://openclaw.ai/install.sh -o install.sh
less install.sh
```

press `q` to leave the viewer. if you’re happy with what the script does, run it from the same folder.

```
bash install.sh
```

1. choose your cloud provider in setup. for a local model, choose **llama.cpp**, then **Managed local server**. confirm the model and download size. [10]
2. run `openclaw gateway status` to see whether the service is running. on the same computer, run `openclaw dashboard` and ask for a summary of a paragraph you know well. [1]
3. on a remote server, keep the dashboard private. use an ssh tunnel or a private network. leave the dashboard port closed to the internet. [13]
4. allow messages only from your account and leave group chats off. run `openclaw security audit` before connecting any apps. give the agent read-only access to the first account it needs. [22]

for hermes agent, use the [hermes installer](https://hermesagent.com/install.sh) address in the download command. read that script before running it too. [4]

## did openclaw switch to my local model?

**run `openclaw models status` to see the default model.** if you chose llama.cpp, look for `llama-cpp/` followed by the model you picked. [33] [10]

openclaw tests a reply and a tool call before it changes your default. if setup fails or you cancel, the download stays on disk. openclaw keeps your previous default, which could be a cloud model. [10]

look at the fallbacks too. openclaw can switch to one if your first choice hits a limit. [31] keep private files out of the agent’s reach until you know which models can read them.

## how do i run dusk bot on my own server?

**dusk bot runs on your own ubuntu 22.04 or 24.04 server with 2 gb of memory or more.** on a fresh server, paste the one line the app gives you and wait about ten minutes. you need root or sudo access, but no domain or open port. [8]

use 4 gb or more if a bot will run on claude code. [38] you bring the ai. the app is free for personal use and source-available under polyform noncommercial, so it is not open source. [9]

the app and server connect through a relay at `link.dusk.bot` using a key only they hold. [8] if you use a cloud model, your prompts go straight to your ai provider. [35]

a new bot starts on **Full access**. without a sending rule, emails through connected apps wait for your yes. messages, comments and posts through those apps can go out without asking, up to 25 a day. [23]

- set **Sending on your behalf** to **Ask every time** to review each send through a connected app.
- choose **Ask for approval** to review commands and file changes too. [23]

a bot can still click **Send** or **Post** on a web page without asking. the sending rule covers connected apps only.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

dusk bot with both settings changed. commands, file changes and sends through connected apps now wait for approval.

## will my scheduled tasks run with my laptop closed?

**yes, if the agent runs elsewhere and can still reach its model and files.** a server can’t use a model on a [sleeping laptop](https://dusk.bot/agents-when-laptop-closed). [31]

openclaw and hermes agent both support schedules. [24] [3] so do localai and n8n. [19] [7] if an n8n schedule fires at the wrong hour in docker, look at `GENERIC_TIMEZONE` in the container settings. [7]

for a 6 am report, ask for a reply even when nothing changes. if it doesn’t arrive, see whether the agent restarted after the last update and whether you have model credit left.

in openclaw, list the jobs and find the report’s id. add `--all` to include disabled jobs. [34]

```
openclaw cron list
```

replace `<job-id>` with that id to see recent runs. [24]

```
openclaw cron runs <job-id>
```

on your computer, dusk bot stops when the app closes or the computer sleeps. it catches up once if you missed a run by less than 12 hours. [25]

reopen the app at 5 pm and the 6 am report runs. reopen at 7 pm and dusk bot skips it.

## do i need my own server for a daily summary?

**no. [chatgpt free](https://dusk.bot/guides/chatgpt-scheduled-tasks) can run a task once a day in a flexible window such as morning.** [26] [gemini](https://dusk.bot/guides/gemini-scheduled-actions) supports up to 10 active schedules on eligible accounts with **History** on. [27]

for a managed computer, [dusk cloud](https://dusk.bot/pricing) plus costs $20 a month for personal use. [15] [grok bot](https://dusk.bot/guides/grok-bot-pricing) starts at $30 a month on the x subscription’s premium plan. it draws on the plan’s weekly ai allowance. [28] prices as of 28 december 2026.

## questions

### what happened to localagi?

the maintainers archived localagi on 26 december 2026. they recommend localai, which now includes its agent features. [5] [14]

localagi used the mit license and ran in docker with or without a graphics card. it supported schedules and chat through the web, telegram, discord and slack. [5]

### can i use my chatgpt subscription with a self-hosted agent?

yes. as of 28 december 2026, openai lists openclaw and hermes agent for eligible go, plus, pro and business subscribers. each app draws on your existing allowance. [12]

in chatgpt, open **Settings**, then **Usage**. under **App limits**, set the app’s share of your weekly allowance and choose **Save**. [12] [claude and other subscriptions](https://dusk.bot/guides/apps-that-use-your-ai-subscription) have different rules. read your provider’s current terms before scheduling work.

### is a self-hosted ai agent safer than a cloud agent?

not automatically. even a local model can follow instructions hidden in a web page. openclaw leaves sandboxing off by default, so commands can run directly on your computer. [11]

limit access to the files the job needs. try restoring a backup on a spare machine. n8n recommends self-hosting for experienced administrators because mistakes can cost you data. [7]

### do my files stay on my computer if i self-host an ai agent?

your original files stay on the machine running the agent. if you use a cloud model, its provider still gets the text the agent reads. in openclaw, that can include file contents and command output. [32]

in dusk bot, chats, files and memory live on the machine running your bots. [35] to run the model there too, start ollama or lm studio and choose **Use a local model**. [36]

## sources

1. [openclaw on github: license and channels](https://github.com/openclaw/openclaw), checked 28 december 2026
2. [openclaw docs: install](https://docs.openclaw.ai/install), checked 28 december 2026
3. [hermes agent on github: license](https://github.com/NousResearch/hermes-agent), checked 28 december 2026
4. [hermes agent docs](https://hermesagent.com/docs/), checked 28 december 2026
5. [localagi on github](https://github.com/mudler/LocalAGI), checked 28 december 2026
6. [n8n license](https://github.com/n8n-io/n8n/blob/master/LICENSE.md), checked 28 december 2026
7. [n8n docs: self-hosting with docker](https://docs.n8n.io/hosting/installation/docker), checked 28 december 2026
8. [dusk bot docs: your own server](https://dusk.bot/docs/your-own-server)
9. [dusk bot license](https://dusk.bot/license)
10. [openclaw docs: local model recommendations](https://docs.openclaw.ai/plugins/llama-cpp), checked 28 december 2026
11. [openclaw docs: prompt injection and model choice](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 28 december 2026
12. [openai: apps that can use a chatgpt plan](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 28 december 2026
13. [openclaw on raspberry pi](https://docs.openclaw.ai/install/raspberry-pi), checked 28 december 2026
14. [localai on github](https://github.com/mudler/LocalAI), checked 28 december 2026
15. [dusk bot pricing](https://dusk.bot/pricing)
16. [localai quickstart](https://localai.io/docs/start/quickstart/), checked 28 december 2026
17. [n8n community edition and visual workflows](https://github.com/n8n-io/n8n), checked 28 december 2026
18. [dusk bot docs on bots and memory](https://dusk.bot/docs/bots)
19. [localai’s first agent and folder permissions](https://localai.io/docs/start/first-agent/index.html), checked 28 december 2026
20. [digitalocean basic droplet prices](https://www.digitalocean.com/pricing/droplets), checked 28 december 2026
21. [dusk bot docs on ai usage and billing](https://dusk.bot/docs/account-and-billing)
22. [openclaw gateway security and access](https://docs.openclaw.ai/gateway/security), checked 28 december 2026
23. [dusk bot docs on approval levels](https://dusk.bot/docs/computer)
24. [openclaw schedules and run history](https://docs.openclaw.ai/automation/cron-jobs), checked 28 december 2026
25. [dusk bot routines and missed runs](https://dusk.bot/docs/routines)
26. [openai on scheduled tasks in chatgpt](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 28 december 2026
27. [google on schedules in gemini](https://support.google.com/gemini/answer/16316416?hl=en), checked 28 december 2026
28. [x subscription plans and grok bot usage](https://docs.x.ai/x-subscription/pricing.md), checked 28 december 2026
29. [n8n editions and pricing](https://n8n.io/pricing/), checked 28 december 2026
30. [localai files and folders](https://localai.io/docs/features/files/), checked 28 december 2026
31. [openclaw on hosting and the mac requirement for imessage](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 28 december 2026
32. [openclaw on what the model sees](https://docs.openclaw.ai/concepts/context), checked 28 december 2026
33. [openclaw on checking the default model and fallbacks](https://docs.openclaw.ai/cli/models), checked 28 december 2026
34. [openclaw commands for schedules and run history](https://docs.openclaw.ai/cli/cron), checked 28 december 2026
35. [dusk bot docs on where files and chats live](https://dusk.bot/docs/privacy-and-data)
36. [dusk bot docs on choosing a local model](https://dusk.bot/docs/getting-started)
37. [dusk bot docs on using your phone](https://dusk.bot/docs/phone)
38. [claude code system requirements](https://code.claude.com/docs/en/setup), checked 29 december 2026

## read next

- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**what is the best open source ai assistant?** read the licence before the feature list.](https://dusk.bot/guides/open-source-ai-assistant)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**how much does it cost to host an ai agent and run its jobs?** what you pay while your agent waits.](https://dusk.bot/tools/always-on-cost)
- [**what's the best private ai assistant?** who sees your words before you get a reply.](https://dusk.bot/guides/best-private-ai)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
