---
title: "Self-hosted AI agents compared by cost, RAM and privacy"
description: "Compare five self-hosted AI agents, from WhatsApp on a Raspberry Pi to offline file search. See what a $12 server runs and when you need more RAM."
url: https://dusk.bot/guides/self-hosted-ai-agent
---

# which self-hosted ai agent should i run?

a self-hosted ai agent runs on your computer or a server you control.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/self-hosted-ai-agent#how-made)

choose openclaw for whatsapp, localai for offline file searches or dusk bot for separate bots you can text. [1] [19] we make dusk bot, a desktop app that costs $0 for personal use and $12 monthly for work. [15] [37] if you connect a cloud model, its provider can still see the text your agent sends it. [32]

## which self-hosted ai agents are open source?

**openclaw and hermes agent use the mit license. [1] [3]** so does localai. [14] n8n uses a fair-code license. [6] [17] dusk bot is source-available under polyform noncommercial. [9] prices below cover the software as of 30 december 2026. allow for hardware and model use.

| software | choose it for | where it runs | license fee |
| --- | --- | --- | --- |
| openclaw [1] [2] | an assistant in whatsapp, telegram, discord, slack or imessage | mac, windows, linux or docker. imessage needs a mac signed in to messages. [31] | $0 |
| hermes agent [3] [4] | an agent that writes and reuses skills. chat in the desktop app, terminal, telegram, discord or slack | mac, windows or linux | $0 |
| localai [14] [19] | searching your documents offline in a browser | mac, linux or docker, with or without a graphics card. windows is experimental [16] | $0 |
| n8n [17] [29] | building a repeatable workflow in a visual editor | docker [7] | community edition costs $0 for personal or internal business use [6] |
| dusk bot [8] [18] | texting bots with separate memories from a phone. each can use a private desktop on your server. [37] [23] | your computer or a server with ubuntu 22.04 or 24.04 and at least 2 gb of ram | $0 for personal use. work requires a $12 monthly license [9] [15] |

see also: [openclaw vs nanoclaw](https://dusk.bot/vs/openclaw-vs-nanoclaw), [openclaw vs hermes agent](https://dusk.bot/vs/openclaw-vs-hermes-agent)

## can a self-hosted ai agent work completely offline?

**yes, if the model, tools and files the job needs are all on your computer.** openclaw can send file contents, images and command output to a cloud model. [32] files you put on a rented server live on the host’s hardware.

try a file search in localai. write the test note after you disconnect, so the agent can’t have seen it online.

1. start localai on your computer and open `http://localhost:8080` in your browser. by default localai listens on all network interfaces without a login. keep other devices off that network or set up authentication first. [16] in **Models**, choose **Explore** and install `gemma-4-e2b-it-qat-q4_0` or another model that can use tools. try a message in **Chats**. [16]
2. in **Files**, choose **New folder**. [30] open **Agents**, then **New agent**. name it, select your local model and tell it to find renewal dates in notes. [19]
3. under **Abilities**, choose **Look only**. change **All my files** to **Only these folders**. give the new folder **Can read** access. skip external connections and choose **Create agent**. [19]
4. disconnect from the internet. write a note called `membership.txt` with a made-up renewal date. drop it into the new folder in **Files**. [30]
5. choose **Chat** beside the agent. ask “when does my membership renew? give me the date and the filename.” [19]

the right date and filename show that this search works offline. if the agent replies without opening the note, try a larger model that can use tools. [16] sending the answer by email or whatsapp still needs a connection.

## how much ram do i need to run openclaw?

**openclaw recommends at least 2 gb on a raspberry pi with a cloud model.** on a 2 gb pi 4, add swap space. [13] on a virtual private server (vps), openclaw recommends 1 to 2 virtual cpus and at least 2 gb of ram. [31] the regular installer skips the source build, which needs more than 4 gb. [2]

for local chat, [openclaw’s managed llama.cpp setup](https://dusk.bot/guides/openclaw-system-requirements) starts at 8 gib as of 30 december 2026. [10] the machine running the openclaw gateway needs that memory. opening the dashboard on a more powerful laptop won’t help. [10]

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

**start with the computer you already own if it can stay awake for the job.** a spare machine costs no extra rent. you still pay for electricity. compare that with [renting a server](https://dusk.bot/alternatives/openclaw-hosting) before you buy hardware.

suppose you need a bot to sort client notes. a basic digitalocean droplet with 1 virtual cpu and 2 gib of ram costs $12 monthly as of 30 december 2026. [20] that meets dusk bot’s server minimum. [8] claude code needs at least 4 gb, so budget for the $24 droplet if you use it. [38] [20]

here’s the monthly bill before ai usage or backups. a work license for one person adds $12. [15]

```
personal, 2 gib      $12 rent +  $0 license = $12
client work, 2 gib   $12 rent + $12 license = $24
with claude code     $24 rent + $12 license = $36
```

on your own server you supply the ai. you can [use an existing plan](https://dusk.bot/use-your-ai-subscription) where your provider allows it, or add an api key. your provider bills you directly. [36] [21]

**when does renting enough ram for a local model save money?** take openclaw’s smallest managed llama.cpp recommendation, which needs 8 gib. [10] digitalocean charges $48 for that size. [20]

```
8 gib server   $48/month
2 gib server   $12/month
extra rent     $48 - $12 = $36/month
```

you’d have to avoid more than $36 in monthly model charges to come out ahead on rent. leave out any subscription you’d keep either way. try the model on a similar cpu first. even the first reply can take minutes. [10]

## will my scheduled tasks run with my laptop closed?

**yes, if the agent runs elsewhere and can reach its model, tools and files.** moving openclaw to a server still leaves a gap if the model runs on a [sleeping laptop](https://dusk.bot/agents-when-laptop-closed). [31] [10]

suppose you want a 6 am list of memberships due for renewal. put a sample note with a made-up renewal date on the server. schedule the agent to return the filename and date in your chat. close the laptop for the run.

- **no run recorded?** look at the job’s time zone and whether the scheduler stayed up.
- **no date?** ask which file the agent opened. a path to a laptop folder won’t find the copy on the server.
- **right date in the log but no message?** inspect the destination in the openclaw schedule. [24]

list the jobs, including disabled ones, then replace `<job-id>` with the report’s id to see recent runs. [34]

```
openclaw cron list --all
openclaw cron runs <job-id>
```

hermes agent, localai and n8n also support schedules. [3] [19] if an n8n job runs at the wrong hour in docker, look at `GENERIC_TIMEZONE`. [7]

on a laptop, dusk bot stops when the app closes or the computer sleeps. by default it catches up once if less than 12 hours have passed. [25] reopen at 5 pm and the 6 am report runs. reopen at 7 pm and it skips that run.

**can the renewal list run without the laptop?**

1. **the renewal note** save a copy on the server before you close the lid.
2. **the scheduled job** use a model the server can reach on its own.
3. **the result** look for the filename and date on your phone.

on dusk cloud, a shared folder is a read-only copy. it updates only while your computer is on. [39]

## how do i install openclaw on a spare computer?

**download the [openclaw installer](https://openclaw.ai/install.sh) and read the script first.** use a fresh machine without personal files or saved logins. [31] a new openclaw setup runs commands on its host with sandboxing off. [11] on mac, linux or windows with wsl2, open a terminal in an empty folder. [2]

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

**dusk bot runs on an ubuntu 22.04 or 24.04 server with at least 2 gb of memory.** start with a fresh server and root or sudo access. paste the line the app gives you and allow about ten minutes. you need no domain or new public port. [8]

the app and server connect through a relay at `link.dusk.bot` using a key only they hold. [8] your chats, files and memory live on the server. if you choose a cloud model, your prompts go directly to your ai provider. [35]

a bot can use a private desktop on that server. [23] sign in there to the sites it needs. a login saved in the browser on your laptop won’t help a bot using a different desktop.

for sends through composio, a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [23]

choose **Ask for approval** to review commands and file changes too. [23] the sending rule misses clicks in a browser and calls through pasted app tokens. in outlook, the email card misses send draft, reply all and forward.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

the bot now asks before running commands or changing files. the second setting asks before sends through composio.

## do i need my own server for a daily summary?

**no. [chatgpt free](https://dusk.bot/guides/chatgpt-scheduled-tasks) can run a task once a day in a flexible window such as morning.** [26] [gemini](https://dusk.bot/guides/gemini-scheduled-actions) supports up to 10 active schedules on eligible accounts with **History** on. [27]

for a managed computer, [dusk cloud](https://dusk.bot/pricing) plus costs $20 monthly for personal use. each bot gets its own desktop and the computer wakes for routines. [15] [39] [grok bot](https://dusk.bot/guides/grok-bot-pricing) starts at $30 monthly on the x subscription’s premium plan. it draws on the plan’s weekly ai allowance. [28] prices as of 30 december 2026.

## questions

### what happened to localagi?

the maintainers archived localagi on 26 december 2026. they recommend localai, which now includes its agent features. [5] [14]

localagi used the mit license and ran in docker with or without a graphics card. it supported schedules and chat through the web, telegram, discord and slack. [5]

### can i use my chatgpt subscription with a self-hosted agent?

yes. as of 30 december 2026, openai lists openclaw and hermes agent for eligible go, plus, pro and business subscribers. both draw on the same allowance you use for codex and eligible chatgpt tasks. [12]

in chatgpt, open **Settings**, then **Usage**. under **App limits**, set a weekly cap for the app and choose **Save**. the cap doesn’t reserve any usage for the app. [12] [claude and other subscriptions](https://dusk.bot/guides/apps-that-use-your-ai-subscription) have different rules. read your provider’s current terms before scheduling work.

### is a self-hosted ai agent safer than a cloud agent?

not automatically. even a local model can follow instructions hidden in a web page. openclaw leaves sandboxing off by default, so commands can run directly on your computer. [11]

limit access to the files the job needs. try restoring a backup on a spare machine. n8n recommends self-hosting for experienced administrators because mistakes can cost you data. [7]

### do my files stay on my computer if i self-host an ai agent?

a local file can stay on disk while excerpts go to the cloud. the model provider sees the text in each request. in openclaw, that can include file contents and command output. [32]

in dusk bot, chats, files and memory live on the machine running your bots. [35] to run the model there too, start ollama or lm studio and choose **Use a local model**. [36]

## sources

1. [openclaw on github: license and channels](https://github.com/openclaw/openclaw), checked 30 december 2026
2. [openclaw docs: install](https://docs.openclaw.ai/install), checked 30 december 2026
3. [hermes agent on github: license](https://github.com/NousResearch/hermes-agent), checked 30 december 2026
4. [hermes agent docs](https://hermesagent.com/docs/), checked 30 december 2026
5. [localagi on github](https://github.com/mudler/LocalAGI), checked 30 december 2026
6. [n8n license](https://github.com/n8n-io/n8n/blob/master/LICENSE.md), checked 30 december 2026
7. [n8n docs: self-hosting with docker](https://docs.n8n.io/hosting/installation/docker), checked 30 december 2026
8. [dusk bot docs: your own server](https://dusk.bot/docs/your-own-server)
9. [dusk bot license](https://dusk.bot/license)
10. [openclaw docs: local model recommendations](https://docs.openclaw.ai/plugins/llama-cpp), checked 30 december 2026
11. [openclaw docs: prompt injection and model choice](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 30 december 2026
12. [openai: apps that can use a chatgpt plan](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 30 december 2026
13. [openclaw on raspberry pi](https://docs.openclaw.ai/install/raspberry-pi), checked 30 december 2026
14. [localai on github](https://github.com/mudler/LocalAI), checked 30 december 2026
15. [dusk bot pricing](https://dusk.bot/pricing)
16. [localai quickstart](https://localai.io/docs/start/quickstart/), checked 30 december 2026
17. [n8n community edition and visual workflows](https://github.com/n8n-io/n8n), checked 30 december 2026
18. [dusk bot docs on bots and memory](https://dusk.bot/docs/bots)
19. [localai’s first agent and folder permissions](https://localai.io/docs/start/first-agent/index.html), checked 30 december 2026
20. [digitalocean basic droplet prices](https://www.digitalocean.com/pricing/droplets), checked 30 december 2026
21. [dusk bot docs on ai usage and billing](https://dusk.bot/docs/account-and-billing)
22. [openclaw gateway security and access](https://docs.openclaw.ai/gateway/security), checked 30 december 2026
23. [dusk bot docs on approval levels](https://dusk.bot/docs/computer)
24. [openclaw schedules and run history](https://docs.openclaw.ai/automation/cron-jobs), checked 30 december 2026
25. [dusk bot routines and missed runs](https://dusk.bot/docs/routines)
26. [openai on scheduled tasks in chatgpt](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 30 december 2026
27. [google on schedules in gemini](https://support.google.com/gemini/answer/16316416?hl=en), checked 30 december 2026
28. [x subscription plans and grok bot usage](https://docs.x.ai/x-subscription/pricing.md), checked 30 december 2026
29. [n8n editions and pricing](https://n8n.io/pricing/), checked 30 december 2026
30. [localai files and folders](https://localai.io/docs/features/files/), checked 30 december 2026
31. [openclaw on hosting and the mac requirement for imessage](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 30 december 2026
32. [openclaw on what the model sees](https://docs.openclaw.ai/concepts/context), checked 30 december 2026
33. [openclaw on checking the default model and fallbacks](https://docs.openclaw.ai/cli/models), checked 30 december 2026
34. [openclaw commands for schedules and run history](https://docs.openclaw.ai/cli/cron), checked 30 december 2026
35. [dusk bot docs on where files and chats live](https://dusk.bot/docs/privacy-and-data)
36. [dusk bot docs on choosing a local model](https://dusk.bot/docs/getting-started)
37. [dusk bot docs on using your phone](https://dusk.bot/docs/phone)
38. [claude code system requirements](https://code.claude.com/docs/en/setup), checked 30 december 2026
39. [dusk cloud desktops, routines and shared folders](https://dusk.bot/docs/dusk-cloud)

## read next

- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**what is the best open source ai assistant?** read the licence before the feature list.](https://dusk.bot/guides/open-source-ai-assistant)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**what does it really cost to keep an ai agent running?** laptop, spare computer, server or cloud.](https://dusk.bot/tools/always-on-cost)
- [**what's the best private ai assistant?** who sees your words before you get a reply.](https://dusk.bot/guides/best-private-ai)
- [**which telegram ai bot should i use?** who reads the message and who pays for the ai.](https://dusk.bot/guides/telegram-ai-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
