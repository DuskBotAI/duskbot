---
title: "Which AI agents keep working when your laptop is closed?"
description: "22 AI agent setups compared: which keep working with the laptop closed, on which plan, at what price a month. Checked 28 December 2026, with a CSV."
url: https://dusk.bot/agents-when-laptop-closed
---

# which ai agents keep working when your laptop is closed?

grok bot ($30 a month), claude cowork and claude duet ($20), openai's dots ($20), muse and chatgpt scheduled tasks (free, with limits) keep working with your laptop closed, because they run in the maker's cloud.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/agents-when-laptop-closed#how-made)

openclaw, hermes agent and dusk bot stop when the laptop sleeps, unless you put them on a server or pay for a hosted computer. dusk cloud is $20 a month.

## what runs with the laptop closed, and what it costs

cheapest plan that keeps working, billed monthly unless the row says otherwise, in us dollars. sorted by price. each price was read on the maker's own page on 28 december 2026. we make dusk bot. [download the table as a csv](https://dusk.bot/data/ai-agents-laptop-closed.csv).

| product | laptop closed | a month | cheapest plan, and its catch | whose ai |
| --- | --- | --- | --- | --- |
| chatgpt scheduled tasks [9] | yes | $0 | **free.** 3 active tasks, each at most once a day | included |
| gemini schedules [10] | yes | $0 | **personal google account.** up to 10 active; still rolling out to personal accounts | included |
| muse [11] [12] | yes | $0 | **free.** up to a usage limit; paid plans from $20; not in every country yet | included |
| openbot cloud [13] | yes | $0 | **free.** the first 500 runs are free; team is from $5 a user | your own |
| openclaw on hostinger [14] | yes | $4.99 | **managed openclaw, vm 1.** $119.76 up front for 24 months, then $9.99 a month | yours or their credits |
| mausbot cloud [15] | yes | $15 | **starter.** 100 computer-hours a month | your own |
| poke [16] | yes | $19 | **pro.** background automations start on pro; there is a free plan without them | included |
| dusk cloud [2] [3] | yes | $20 | **plus.** sleeps when idle and wakes for work; personal use | your own, or the free models it comes with |
| claude cowork [17] [18] | yes | $20 | **claude pro.** a task that needs your own files or browser still needs the desktop app open | included |
| claude duet [19] [18] | yes | $20 | **claude pro.** not on plans billed in the uk, switzerland or the eea | included |
| claude code scheduled tasks [20] [18] | yes | $20 | **claude pro.** research preview; works on code repositories | included |
| dots [21] [22] | yes | $20 | **chatgpt plus.** still rolling out to plus, with a daily limit | included |
| hermes agent, hosted [23] | yes | $20 | **nous portal plus.** one cloud agent | included |
| rakazo, hosted [24] | yes | $20 | **standard.** $16 a month if you pay yearly | included, or your own |
| grok bot [8] [25] | yes | $30 | **x subscription premium.** shares one weekly usage pool with grok | included |
| turnstone cloud [26] | yes | $49 | **cloud standard.** 2 cpus, 8 gb of memory | your own |
| lindy [27] | yes | $49.99 | **team.** 5,000 credits a month; free credits last 7 days | included |
| dusk bot, on your own server [4] | yes | the server | **free app, your server.** you pay the server; the app is free for personal use | your own |
| openclaw, on your own server [28] | yes | the server | **free, your server.** free and open source; you pay the server and the ai | your own |
| dusk bot, on your laptop [1] | no | $0 | **free.** nothing runs while it sleeps; a routine missed by under 12 hours runs once when you're back | your own, or the free models it comes with |
| turnstone, on your laptop [26] | no | $0 | **free.** works while the computer is on | your own |
| mausbot, on your laptop [15] | no | $0 | **free.** runs while the computer is on | your own |

see also: [always-on cost calculator](https://dusk.bot/tools/always-on-cost), [claude code around the clock](https://dusk.bot/run-claude-code-24-7)

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

settings, computer: bots can live on this computer, a dusk cloud or a server of your own.

## where a dusk bot can live

dusk bot is a desktop app for running ai bots. the app is the same in all four places; what changes is who keeps the computer on. [2] [3] [4]

|  | your laptop | a spare computer at home | a server you rent | dusk cloud |
| --- | --- | --- | --- | --- |
| **works with the lid shut** | no | yes, while it stays on and online | yes | yes |
| **dusk bot's charge** | free for personal use | free for personal use | free; you pay the server | $20 a month (plus) or $50 (pro) |
| **who keeps it running** | you | you: power, updates, wi-fi | you: the bill, backups, the operating system | we do, with daily backups |
| **setting it up** | install the app | install the app, set it never to sleep | ubuntu, one pasted line, about ten minutes | check out, sign in, about a minute |
| **your phone reaches it** | only while the laptop is awake | while that computer is on | yes | yes, with your computer off |
| **a screen for the bot to click on** | your own screen, if you allow it | that computer's own screen | a private desktop on the server | its own desktop, which you can watch |

## find out what your agent does now

before moving anything, see whether it's really a problem.

1. set one routine for a time when the lid will be shut, like 7am.
2. in the morning, open it in the bot's side panel and look at its recent runs.
3. ran late, or not at all? your work depends on a machine that sleeps.

in dusk bot, a run missed by less than 12 hours happens once when you're back. older ones are skipped. [1] if late is fine, stop here. you don't need to pay anyone.

## keep the laptop awake for one night

for a one-off long job, plug it in, leave the lid open and turn on **settings**, **remote access**, **keep this computer awake**. [5] it helps at a desk. it does nothing for a laptop in a bag.

## a spare computer at home

an old machine that never sleeps can host your bots for the price of its power. it's the cheapest way to be always on.

you're the one who fixes it, though. a power cut, a flaky router or an update that restarts it at 3am all mean nothing runs until somebody at home pokes it.

## a server you rent

[your own server](https://dusk.bot/docs/your-own-server) costs nothing in dusk bot beyond the server itself. you need ubuntu 22.04 or 24.04, 2 gb of memory or more, and root or sudo. paste one line, wait about ten minutes. no ports to open and no domain. [4]

dusk bot updates itself there. everything around it is yours: the operating system, backups and the bill. use a fresh server, never one holding things you wouldn't hand a bot.

want open source instead? openclaw and hermes agent run the same way. [compare the self-hosted ones](https://dusk.bot/guides/self-hosted-ai-agent).

## dusk cloud

a computer we host and look after, with daily backups. pick a plan, sign in under **settings**, **dusk cloud**, and bring your bots over with their chats, memory and routines. [2] plus and pro start with a 3-day free trial. [3]

it doesn't come with a bigger ai plan. a bot that works all night uses your claude or chatgpt allowance all night. for heavy use, a bigger plan or an api key works better. [2]

## if it's not dusk bot you're running

the same question decides it: which computer is doing the work?

- **claude code** has cloud sessions and cloud scheduled tasks that ignore your laptop. remote control doesn't; it needs the computer on. [7]
- **chatgpt, claude and gemini schedules** run on their servers already.
- **grok bot**, xai's agent app, runs in the cloud and keeps going with every device off. [8]
- **claude cowork** keeps working in the cloud, but a task that needs your own files or browser still wants the desktop app open.
- **openclaw or hermes on your laptop** stops with the laptop. put it on a server, or pay for a hosted one.

## which one fits you

- **bots only while you're at your desk:** the laptop. it's free.
- **a brief before you wake, or answers from your phone at night:** dusk cloud, or grok bot if you want the ai included.
- **you run servers and enjoy it:** your own server.
- **a spare computer that never leaves the house:** use it until it lets you down.

you can keep more than one and switch from the top of the sidebar.

## questions

### can an ai agent run while my mac is asleep?

not on that mac. a sleeping computer runs nothing. keep it awake while it's plugged in, or move the agent to a computer that stays on.

### which ai agents keep working when i close my laptop?

the ones that run in the cloud: grok bot, claude code cloud sessions, scheduled tasks in chatgpt, claude and gemini, and bots on dusk cloud. openclaw, hermes agent and dusk bot also do it on your own server. [2] [7] [8]

### do i need to know linux to keep an agent running all day?

no. a hosted option needs no server skills. running [your own server](https://dusk.bot/docs/your-own-server) needs a little.

### what happens to my bots if i stop paying for dusk cloud?

bots on your own computer carry on. the cloud computer is kept for 30 days after the plan ends, then deleted, and we email you a week before. move your bots back or export a backup first. [2]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
3. [dusk bot pricing](https://dusk.bot/pricing)
4. [dusk bot docs: your own server](https://dusk.bot/docs/your-own-server)
5. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
6. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
7. [claude code docs: cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 28 december 2026
8. [grok bot faq](https://docs.x.ai/grok-bot/faq.md), checked 28 december 2026
9. [openai help: scheduled tasks in chatgpt](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 28 december 2026
10. [google help: schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 28 december 2026
11. [meta: introducing muse](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/), checked 28 december 2026
12. [meta: muse subscriptions](https://www.meta.com/help/subscriptions/1021145227643680/), checked 28 december 2026
13. [openbot pricing](https://open.bot/pricing), checked 28 december 2026
14. [hostinger: managed openclaw](https://www.hostinger.com/managed-openclaw), checked 28 december 2026
15. [mausbot pricing](https://mausbot.com/pricing), checked 28 december 2026
16. [poke pricing](https://poke.com/pricing), checked 28 december 2026
17. [claude help: get started with cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 28 december 2026
18. [claude pricing](https://claude.com/pricing), checked 28 december 2026
19. [claude help: get started with claude duet](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet), checked 28 december 2026
20. [claude code docs: cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
21. [openai help: getting started with your dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot), checked 28 december 2026
22. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 28 december 2026
23. [hermes agent site](https://hermesagent.com/), checked 28 december 2026
24. [rakazo pricing](https://rakazo.com/pricing), checked 28 december 2026
25. [x subscription pricing](https://docs.x.ai/x-subscription/pricing.md), checked 28 december 2026
26. [turnstone pricing](https://turnstone.bot/pricing), checked 28 december 2026
27. [lindy pricing](https://www.lindy.ai/pricing), checked 28 december 2026
28. [openclaw docs: what is openclaw](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026

## read next

- [**how do i use claude code from my phone?** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**scheduled ai tasks: which app, how many, and what it costs** four schedulers and their real limits.](https://dusk.bot/scheduled-ai-tasks)
- [**what is an always-on ai agent, and how do you keep one running?** five ways to keep one running.](https://dusk.bot/glossary/always-on-ai-agent)
- [**what is a background agent?** know what you will come back to.](https://dusk.bot/glossary/background-agent)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**grok bot routines: how to schedule a task, and what it costs you** one message, every morning, laptop shut.](https://dusk.bot/guides/grok-tasks)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
