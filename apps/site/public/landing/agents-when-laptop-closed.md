---
title: "Where do AI agents run when your laptop is closed?"
description: "An AI agent on your laptop stops when the lid closes. The four places it can live instead, what each costs, who looks after it, and which one fits you."
url: https://dusk.bot/agents-when-laptop-closed
---

# where do ai agents run when your laptop is closed?

on your laptop, they don't. close the lid and the agent stops: the 7am report doesn't come and your phone can't reach it.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/agents-when-laptop-closed#how-made)

to keep it working, it has to live on a computer that stays on. you have three choices: a spare machine at home, a server you rent and look after, or a hosted computer like dusk cloud that someone else keeps running.

## the four options side by side

these are dusk bot's own prices. a spare machine and a rented server cost whatever you or your host charge, and the ai is separate in every column.

|  | your laptop | a spare computer at home | a server you rent | dusk cloud |
| --- | --- | --- | --- | --- |
| works with the lid shut [1] [2] | no | yes, while it stays on and online | yes | yes |
| dusk bot's charge [2] [3] | free for personal use | free for personal use | free; you pay the server | $20 a month (plus) or $50 (pro) |
| who keeps it running [2] [4] | you | you: power, updates, wi-fi | you: the bill, backups, the operating system | we do, with daily backups |
| setting it up [2] [4] | install the app | install the app, set it never to sleep | ubuntu, one pasted line, about ten minutes | check out, sign in, about a minute |
| your phone reaches it [5] | only while the laptop is awake | while that computer is on | yes | yes, with your computer off |
| a screen for the bot to click on [6] | your own screen, if you allow it | that computer's own screen | a private desktop on the server | its own desktop, which you can watch |

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

settings, computer: bots can live on this computer, a dusk cloud or a server of your own.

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

want open source instead? openclaw and hermes agent run the same way. compare the self-hosted ones.

## dusk cloud

a computer we host and look after, with daily backups. pick a plan, sign in under **settings**, **dusk cloud**, and bring your bots over with their chats, memory and routines. [2] plus and pro start with a 3-day free trial. [3]

it doesn't come with a bigger ai plan. a bot that works all night uses your claude or chatgpt allowance all night. for heavy use, a bigger plan or an api key works better. [2]

## if it's not dusk bot you're running

the same question decides it: which computer is doing the work?

- **claude code** has cloud sessions and cloud scheduled tasks that ignore your laptop. remote control doesn't; it needs the computer on. [7]
- **chatgpt, claude and gemini schedules** run on their servers already.
- **grok bot** runs in the cloud and keeps going with every device off. [8]
- **openclaw or hermes on your laptop** stops with the laptop. put it on a server.

see also: [claude code from your phone](https://dusk.bot/claude-code-from-your-phone), [claude code around the clock](https://dusk.bot/run-claude-code-24-7)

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

## read next

- [**what does it really cost to keep an ai agent running?** laptop, spare computer, server or cloud.](https://dusk.bot/tools/always-on-cost)
- [**scheduled ai tasks: which app, how many, and what it costs** four schedulers and their real limits.](https://dusk.bot/scheduled-ai-tasks)
- [**what is an always-on ai agent, and how do you keep one running?** five ways to keep one running.](https://dusk.bot/glossary/always-on-ai-agent)
- [**what is a background agent?** know what you will come back to.](https://dusk.bot/glossary/background-agent)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**grok bot routines: how to schedule a task, and what it costs you** one message, every morning, laptop shut.](https://dusk.bot/guides/grok-tasks)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
