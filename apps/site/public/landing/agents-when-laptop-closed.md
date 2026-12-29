---
title: "Which AI agents keep running when I close my laptop?"
description: "22 AI agent setups compared: which keep running with the laptop closed, on which plan, at what price a month. Checked 28 December 2026, with a CSV."
url: https://dusk.bot/agents-when-laptop-closed
---

# which ai agents keep running when i close my laptop?

chatgpt scheduled tasks ($0 on free) and claude cowork ($20 a month on pro) can run with your laptop asleep. [11] [9]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/agents-when-laptop-closed#how-made)

dusk bot runs on your own server or on dusk cloud plus ($20 a month), but stops on a sleeping laptop. [2] [1] the catch is where the files live. even a cloud agent can miss a report if only your laptop can fetch it. [13]

## which ai agents run with the laptop closed, and what do they cost?

the cheapest plan that keeps running, in us dollars, billed monthly unless the row says otherwise. each price was read on the maker's own page on 28 december 2026. we make dusk bot. [download the comparison as a csv](https://dusk.bot/data/ai-agents-laptop-closed.csv)

| product | laptop closed | a month | cheapest plan, and its catch | whose ai |
| --- | --- | --- | --- | --- |
| chatgpt scheduled tasks [11] | yes | $0 | **free.** 3 active tasks, each at most once a day | included |
| gemini schedules [12] | yes | $0 | **personal google account.** up to 10 active; still rolling out to personal accounts | included |
| muse [19] [20] | yes | $0 | **free.** up to a usage limit; paid plans from $20; not in every country yet | included |
| openbot cloud [39] | yes | $0 | **free.** the first 500 runs are free; team is from $5 a user | your own |
| openclaw on hostinger [25] | yes | $4.99 | **managed openclaw, vm 1.** $119.76 up front for 24 months, then $9.99 a month | yours or their credits |
| mausbot cloud [40] | yes | $15 | **starter.** 100 computer-hours a month | your own |
| poke [41] | yes | $19 | **pro.** background automations start on pro; there is a free plan without them | included |
| dusk cloud [2] [3] | yes | $20 | **plus.** sleeps when idle and wakes for work; personal use | your own, or the free models it comes with |
| claude cowork [13] [10] | yes | $20 | **claude pro.** a task that needs your own files or browser still needs the desktop app open | included |
| claude duet [14] [10] | yes | $20 | **claude pro.** not on plans billed in the uk, switzerland or the eea | included |
| claude code scheduled tasks [21] [10] | yes | $20 | **claude pro.** research preview; works on code repositories | included |
| dots [17] [18] | yes | $20 | **chatgpt plus.** still rolling out to plus, with a daily limit | included |
| hermes agent, hosted [26] | yes | $20 | **nous portal plus.** one cloud agent | included |
| rakazo, hosted [42] | yes | $20 | **standard.** $16 a month if you pay yearly | included, or your own |
| grok bot [8] [15] | yes | $30 | **x subscription premium.** shares one weekly usage pool with grok | included |
| turnstone cloud [43] | yes | $49 | **cloud standard.** 2 cpus, 8 gb of memory | your own |
| lindy [44] | yes | $49.99 | **team.** 5,000 credits a month; free credits last 7 days | included |
| dusk bot, on your own server [4] | yes | the server | **free app, your server.** you pay the server; the app is free for personal use | your own |
| openclaw, on your own server [24] | yes | the server | **free, your server.** free and open source; you pay the server and the ai | your own |
| dusk bot, on your laptop [1] | no | $0 | **free.** nothing runs while it sleeps; a routine missed by under 12 hours runs once when you're back | your own, or the free models it comes with |
| turnstone, on your laptop [43] | no | $0 | **free.** works while the computer is on | your own |
| mausbot, on your laptop [40] | no | $0 | **free.** runs while the computer is on | your own |

see also: [background agent](https://dusk.bot/glossary/background-agent), [claude code around the clock](https://dusk.bot/run-claude-code-24-7)

## how do i get a 7 am campaign update with my laptop off?

**schedule the update in the cloud and let the agent read the campaign report there.** suppose your laptop downloads the figures at 6:45 am. if it sleeps through that step, a cloud agent can deliver old numbers right on time.

if your campaign tool saves a fresh export to google drive each morning, connect drive to claude cowork. if you see **chat** and **cowork**, open **scheduled**, select **new task**, then **create with claude**. in the newer layout, ask from any conversation. [9]

```
every weekday at 7 am london time, open the campaign reports folder in google drive.
start with the date and time of the latest export.
if you can't find today's 6:45 am export, tell me and stop.
otherwise, compare yesterday's spend and signups with the day before.
leave the summary here. don't send it to anyone.
```

confirm the time and select **schedule**. [9] leave the laptop shut through the next run. look at the report on your phone before opening the lid. the export time tells you whether the agent got fresh figures.

## which platforms run scheduled tasks with my laptop off?

**chatgpt, gemini, claude, grok bot and dusk cloud all offer cloud schedules.** prices are for monthly billing in us dollars as of 30 december 2026.

| platform | monthly price | what matters for the report |
| --- | --- | --- |
| [chatgpt scheduled tasks](https://dusk.bot/guides/chatgpt-scheduled-tasks) [11] | $0 on free | 3 active tasks, each at most once a day. choose a window like morning. |
| [gemini schedules](https://dusk.bot/guides/gemini-scheduled-actions) [12] | $0 on free. [38] still rolling out to personal accounts | up to 10 active schedules with history on. gemini prepares the report up to an hour early. |
| [claude cowork](https://dusk.bot/guides/claude-scheduled-tasks) [9] [10] | $20 on pro | runs as often as hourly using connected apps. |
| claude duet [14] [10] | $20 on claude pro | routines count toward your plan's usage limits. not on plans billed in the uk, switzerland or the eea. |
| dusk bot on dusk cloud [2] [3] | $20 for plus, $50 for pro | wakes for routines. pro includes a work license for one person. |
| [grok bot](https://dusk.bot/guides/grok-tasks), xai's agent app [8] [15] | $30 on the x subscription's premium plan | includes ai usage and a cloud browser. routines keep running even with every device off. |

if any time in the morning works, start with chatgpt free. gemini works too if your personal account has schedules. [11] [12] claude cowork ($20) and hosted hermes agent ($20) include ai usage. [10] [26] grok bot does too at $30. [15]

**7 am on a schedule doesn’t guarantee a 7 am delivery.** on eligible paid plans, chatgpt can schedule a 7 am task to start up to 5 minutes early or late. delivery can take longer. [11] gemini may miss the 6:45 am export altogether. [12]

grok bot allows scheduled runs 5 minutes apart. if you ask it to watch a web page for changes, the shortest interval is 15 minutes. [16]

## why does a cloud task still need my laptop?

**the task may need a local file or a website you're signed into on your laptop.** claude cowork moves scheduled tasks to the cloud automatically on pro, max and ultra. [9]

**require this computer** appears in cowork for organizations that turn on computer access. picking a local folder turns that setting on. [9] keep the laptop awake and claude desktop open for local files, browser or screen access. [9] [13]

dusk cloud can read a copy of a folder you share. the copy is read-only and updates only while your computer is on. [2] for figures that change overnight, connect the source app through composio. give the bot [read-only access](https://dusk.bot/docs/files-and-apps) there. a token pasted directly into chat doesn’t enforce that setting. [32]

**what can the bot read at 7 am?**

- **a file on your laptop** unavailable while the laptop sleeps.
- **a dusk cloud folder copy** the last copy synced before the laptop went to sleep.
- **a connected drive** today’s file, if the export finished there and the bot has access.

## will dusk bot catch up when i open the lid?

**by default, dusk bot runs a missed routine once if it’s less than 12 hours late.** it skips older runs. the same rule applies if you close the app. [1]

if you miss a 7 am report and reopen dusk bot at 9 am, it runs then. wait until 8 pm and it won’t. if the report can wait until you sit down at 9, you can skip hosting.

for a reminder to leave for the airport, a late start is useless. set that routine to skip missed runs. you can choose how late each routine may start, including never. [35]

open the routine in the bot’s side panel to see recent runs. choose **Run now** to get a missed report. [1] if the hour looks wrong, ask the bot which time zone it used. [34] after three failures in a row, the routine pauses and tells you once. [35]

**when does the same report start?**

**on the laptop**

1. **11 pm** you put the laptop to sleep
2. **7 am** the routine misses its start
3. **9 am** you wake the laptop and the routine starts once

**on dusk cloud**

1. **11 pm** the cloud sleeps while idle
2. **7 am** the routine wakes the cloud and starts
3. **9 am** you open the laptop. no second run.

assume the desktop app stays open and the routine uses the default late start setting. [1] [2]

## why did the report run but the email never arrive?

**the report may be waiting for your approval.** look for a notification with the routine’s name. [1] you can answer on your paired phone. [5]

for sends through composio, a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [6]

the email card misses outlook’s send draft, reply all and forward. the sending rule doesn’t cover pasted app tokens or a click on **Send** in a browser. [review the bot’s access](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) before leaving a mailbox signed in.

## can i keep my laptop running with the lid closed?

**yes, as long as the laptop stays awake and the app stays open.** if you shut the computer down, the job has to run somewhere else.

- **macbook.** to work with the lid shut, connect power, an external display, a keyboard and a mouse. [28]
- **windows.** in **control panel**, open **system and security**. under **power options**, select **choose what the power buttons do**. for **when i close the lid**, set **plugged in** to **do nothing** if available. save changes. [29] [30]

for a single night at your desk, you can also leave the lid open and the laptop plugged in. in dusk bot, open **settings**, then **remote access** and turn on **keep this computer awake**. [5]

## where can i run dusk bot while i'm away?

**use a spare computer at home if you can leave it awake and online with the app open.** we make dusk bot, a source-available desktop app for running ai bots. personal use costs $0 on your own computer or server. a work license costs $12 a month. [31] [3]

| where dusk bot runs | who keeps it running | which screen can the bot use? |
| --- | --- | --- |
| your laptop or spare computer | you handle power, updates and wi-fi. a restart can interrupt a run. | that computer's screen on mac or windows. ubuntu support is in beta on xorg. [6] |
| [your own server](https://dusk.bot/docs/your-own-server) [4] | you handle the operating system, backups and server bill | a private desktop on the server |
| [dusk cloud](https://dusk.bot/pricing) [2] | we manage it and back it up daily | each bot has a desktop you can watch [6] |

to move to dusk cloud, pick a plan. in **settings**, open **dusk cloud** and sign in. setup takes about a minute. move your bots with their chats, memory and routines. switch computers at the top of the sidebar. [2]

plus and pro include a 3-day free trial, once per card. dusk cloud sleeps when idle and wakes in seconds. [3] if you [use your chatgpt or claude plan](https://dusk.bot/use-your-ai-subscription) overnight, those runs use its allowance. for heavier use, consider a larger plan or an api key. [2]

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

in dusk bot, see which computer runs your bots before you close the lid.

## where can i host an ai agent without setting up a server?

**dusk cloud is a computer we host and look after for your dusk bots.** plus costs $20 a month with 2 vcpu, 4 gb of ram and a 20 gb disk. [2] each bot gets [a desktop you can watch](https://dusk.bot/ai-agent-that-controls-your-computer). [6]

for work, pro costs $50 and includes a license for one person. [3] you sign in to your own ai from the app, or start with the free models it comes with. if you'd rather run openclaw or hermes agent, hostinger and nous research host those. [25] [26]

## how much would a server cost for a client campaign?

**a digitalocean server and a dusk bot work license come to $24 a month before ai usage.** [3] [27] digitalocean's $6 basic droplet has only 1 gib of memory. the $12 version meets dusk bot's 2 gb minimum. [27] [4]

```
digitalocean basic droplet, 2 gib     $12
dusk bot work license                +$12
monthly total before ai usage         $24
```

use a fresh ubuntu 22.04 or 24.04 server with root or sudo access, never one holding things you wouldn't hand a bot. paste the line dusk bot gives you and allow about ten minutes. there's no domain to buy or port to open. you supply the ai. [4]

[openclaw and hermes agent](https://dusk.bot/guides/self-hosted-ai-agent) also run on a server. [24] [26] both publish their software under the mit license. [36] [37] on a laptop, both stop when it sleeps. openclaw recommends a virtual private server for jobs that can’t wait. [23]

[compare monthly hosting costs](https://dusk.bot/tools/always-on-cost) with your own server price.

## questions

### does claude code keep running when i close my laptop?

a cloud session does. sign in with a claude.ai account. the cloud command can upload your local repository, so use a project you can share. start a job with `claude --cloud` and your prompt. [7]

for recurring work, use `/schedule` from a local session on a paid plan. [21] remote control from your phone still needs the computer running the session to stay awake. [22]

### can i run openclaw or hermes agent without managing a server?

yes. hostinger charges $119.76 up front for 24 months of managed openclaw. that's $4.99 a month, renewing at $9.99 a month. [25] for hermes agent, nous portal plus includes cloud hosting and ai usage for $20 a month. [26]

### can i use an ai agent from my phone with my laptop off?

yes. openai's dots run in the cloud on chatgpt plus ($20 a month), with a daily limit. plus access is rolling out to adults in supported regions. if your dot needs your local browser, keep the chatgpt desktop app open. [17] [18]

meta's muse also runs in the cloud, with a usage limit on its $0 plan. it isn't in every country yet. [19] [20]

pair your phone with dusk cloud to reach dusk bot while your laptop is off. if you pair it with a home computer instead, leave that computer awake with dusk bot open. [5]

### what happens to my bots if i cancel dusk cloud?

bots on your own computer keep working. we keep the cloud computer for 30 days after the plan ends and email you a week before we delete it. move the bots back or export a full backup first. [2] [33]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
3. [dusk bot pricing](https://dusk.bot/pricing)
4. [dusk bot docs: your own server](https://dusk.bot/docs/your-own-server)
5. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
6. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
7. [claude code docs: cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 30 december 2026
8. [grok bot faq](https://docs.x.ai/grok-bot/faq.md), checked 30 december 2026
9. [claude help: scheduling recurring tasks in cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 30 december 2026
10. [claude plans and pricing](https://claude.com/pricing), checked 30 december 2026
11. [openai help: scheduled tasks in chatgpt](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 30 december 2026
12. [google help: schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 30 december 2026
13. [claude help: when cowork needs the desktop app](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 30 december 2026
14. [claude help: getting started with claude duet](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet), checked 30 december 2026
15. [x subscription plans and pricing](https://docs.x.ai/x-subscription/pricing.md), checked 30 december 2026
16. [grok bot routine triggers and limits](https://docs.grok.com/grok-bot/routine-triggers.md), checked 30 december 2026
17. [openai help: getting started with your dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot), checked 30 december 2026
18. [openai help: chatgpt plus pricing](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 30 december 2026
19. [meta: introducing muse](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/), checked 30 december 2026
20. [meta help: muse plans and limits](https://www.meta.com/help/subscriptions/1021145227643680/), checked 30 december 2026
21. [claude code docs: cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 30 december 2026
22. [claude code docs: remote control](https://code.claude.com/docs/en/remote-control), checked 30 december 2026
23. [openclaw docs: laptop or server](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 30 december 2026
24. [openclaw docs: self-hosting and licensing](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 30 december 2026
25. [hostinger: managed openclaw pricing](https://www.hostinger.com/managed-openclaw), checked 30 december 2026
26. [nous research: hermes agent and nous portal pricing](https://hermesagent.com/), checked 30 december 2026
27. [digitalocean: basic droplet pricing](https://www.digitalocean.com/pricing/droplets), checked 30 december 2026
28. [apple support: using an external display with the lid closed](https://support.apple.com/en-us/102501), checked 30 december 2026
29. [microsoft support: windows power options](https://support.microsoft.com/en-us/windows/experience/power-battery/shut-down-sleep-or-hibernate-your-pc), checked 30 december 2026
30. [microsoft learn: lid switch actions](https://learn.microsoft.com/en-us/windows-hardware/customize/power-settings/power-button-and-lid-settings-lid-switch-close-action), checked 30 december 2026
31. [dusk bot license](https://dusk.bot/license)
32. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
33. [dusk bot docs: backups and data](https://dusk.bot/docs/privacy-and-data)
34. [dusk bot docs: troubleshooting](https://dusk.bot/docs/troubleshooting)
35. [dusk bot release notes on late starts and paused routines](https://dusk.bot/changelog)
36. [openclaw license](https://raw.githubusercontent.com/openclaw/openclaw/main/LICENSE), checked 30 december 2026
37. [hermes agent license](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/LICENSE), checked 30 december 2026
38. [google ai plans](https://gemini.google/subscriptions/), checked 29 december 2026
39. [openbot pricing](https://open.bot/pricing), checked 28 december 2026
40. [mausbot pricing](https://mausbot.com/pricing), checked 28 december 2026
41. [poke pricing](https://poke.com/pricing), checked 28 december 2026
42. [rakazo pricing](https://rakazo.com/pricing), checked 28 december 2026
43. [turnstone pricing](https://turnstone.bot/pricing), checked 28 december 2026
44. [lindy pricing](https://www.lindy.ai/pricing), checked 28 december 2026

## read next

- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**what is an always-on ai agent?** will the report be ready by 7 am?](https://dusk.bot/glossary/always-on-ai-agent)
- [**how do i use codex mobile on iphone or android?** choose where the code runs before you leave.](https://dusk.bot/guides/codex-mobile)
- [**which ai agent can i text by sms?** plain sms, even on a flip phone.](https://dusk.bot/guides/ai-agent-you-can-text)
- [**what's the best ai for real estate agents?** see who sends the first text.](https://dusk.bot/guides/ai-for-real-estate-agents)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
