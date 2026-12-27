---
title: "Where do AI agents run when your laptop is closed?"
description: "An AI agent on your laptop stops when the lid closes. The four places it can live instead, what each costs, who looks after it, and which one fits you."
url: https://dusk.bot/agents-when-laptop-closed
---

# where do ai agents run when your laptop is closed?

nowhere. close the lid and an agent on your laptop stops: the 7am brief doesn't come, your phone can't reach it.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · [how we made this](https://dusk.bot/agents-when-laptop-closed#how-made)

to keep it working, it has to live on a computer that stays on. you have three choices: a spare machine at home, a server you rent and babysit, or a hosted computer like dusk cloud that someone else keeps running.

## the four options side by side

**dusk bot's own prices only.** a spare machine and a rented server cost whatever you or your host charge. every option still uses your own ai plan.

|  | your laptop | a spare computer at home | a server you rent | dusk cloud |
| --- | --- | --- | --- | --- |
| works with the lid shut [1] [2] | no | yes, while it stays on and online | yes | yes |
| dusk bot's charge [2] [3] | free for personal use | free for personal use | free; you pay the server | $20 a month (plus) or $50 (pro) |
| who keeps it running [2] [4] | you | you: power, updates, wi-fi | you: updates, backups, the bill | we do, with daily backups |
| setting it up [2] [4] | install the app | install the app, set it never to sleep | ubuntu, one pasted line, about ten minutes | check out, sign in, about a minute |
| your phone reaches it [5] | only while the laptop is awake | while that computer is on | yes | yes, with your computer off |
| a browser for each bot [6] | your own screen, on purpose (mac) | your own screen, on purpose (mac) | a private desktop on the server | a desktop per bot: a good amount awake on plus, more on pro for heavy workloads |

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

settings, computer: bots can live on this computer, a dusk cloud or a server of your own.

## why your laptop can't be the home

**an agent is just a program. programs stop when the computer sleeps.**

in dusk bot you feel it two ways:

- routines don't run while the laptop sleeps or the app is closed. missed by less than 12 hours? it runs once when you're back. longer than that, it's skipped.
- your phone can't reach the bots until the laptop wakes up.

**Settings**, **Remote access**, **Keep this computer awake** helps at your desk. it can't help in a backpack.

see also: [always-on ai agent](https://dusk.bot/glossary/always-on-ai-agent)

## a spare computer at home

**cheap, and it works, until it doesn't.** an old laptop that never sleeps can host your bots for the price of its power.

the catch is you're the ops team. a power cut, a flaky router, an update that reboots it at 3am. if it falls over while you're travelling, nothing runs until someone at home pokes it.

## a server you rent

**great if you like servers. a lost weekend if you don't.** [your own server](https://dusk.bot/docs/your-own-server) is free in dusk bot. you pay the host.

- ubuntu 22.04 or 24.04, 2 gb of memory or more
- paste one line, wait about ten minutes
- no ports, no domain; the app and server talk through a sealed relay

updates, backups and the bill are yours. use a fresh server, never one holding things you wouldn't hand a bot.

## dusk cloud

**a computer we host and look after. your bots just keep going.** it has its own storage no one else can reach, backed up every day.

moving takes a minute: pick a plan, sign in under **settings**, **dusk cloud**, and the welcome brings your bots over with their chats, memory and routines. your ai sign-in stays yours. ai usage never lands on the dusk bill.

one honest warning: a bot working around the clock uses your ai plan around the clock. for heavy use, a bigger plan or an api key works out better.

see also: [claude code around the clock](https://dusk.bot/run-claude-code-24-7)

## which one fits you

**pick by how much you'll miss the work when the lid's shut.**

- **bots only while you're at your desk?** stay on the laptop. it's free.
- **want the brief before you wake, or replies from your phone at night?** that's the moment to move. most people pick dusk cloud because there's nothing to babysit.
- **you already run servers and enjoy it?** your own server costs you only the server.
- **spare computer that never leaves the house?** fine, as long as it stays on.

you can keep more than one and switch from the top of the sidebar. start on the laptop. move the day a missed routine annoys you.

## try it in 2 minutes

1. open **Settings**, **Remote access** and turn on **Keep this computer awake** for tonight
2. set one routine for 7am
3. check in the morning whether it ran (**Automations** shows each run)
4. if it didn't, that's your sign to move it off the laptop

## mistakes people make

**trusting a laptop with a 7am routine**

a closed lid means no brief. move routines that must run on time.

**a cheap server you never update**

budget an hour a month for it, or don't rent one.

**forgetting the ai plan runs all night too**

watch your usage the first week on an always-on computer.

## questions

### can an ai agent run while my mac is asleep?

not on that mac. a sleeping computer runs nothing. keep it awake while plugged in, or move the agent to a computer that stays on.

### do i need to know linux to keep an agent running 24/7?

no. dusk cloud needs no server skills. running [your own server](https://dusk.bot/docs/your-own-server) is the option that needs some.

### what happens to my bots if i stop paying for dusk cloud?

bots on your own computer carry on. the cloud computer is kept for 30 days after the plan ends, then deleted, and we email you a week before. move your bots back or export a backup first.

### is it cheaper to run it on my own server?

dusk bot charges nothing for it, so you pay only your hosting company. it's cheaper if your time looking after a server costs you nothing. the [always-on cost calculator](https://dusk.bot/tools/always-on-cost) puts the numbers side by side.

## sources

1. [dusk bot docs: routines, your computer has to be on](https://dusk.bot/docs/routines)
2. [dusk bot docs: dusk cloud, where bots can live](https://dusk.bot/docs/dusk-cloud)
3. [dusk bot pricing](https://dusk.bot/pricing)
4. [dusk bot docs: your own server](https://dusk.bot/docs/your-own-server)
5. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
6. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)

## read next

- [**claude code from your phone: three ways in** your phone reaches the work.](https://dusk.bot/claude-code-from-your-phone)
- [**scheduled ai tasks: what runs, where and when** a small job, done again tomorrow.](https://dusk.bot/scheduled-ai-tasks)
- [**what is a background agent?** know what you will come back to.](https://dusk.bot/glossary/background-agent)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**grok tasks: how to schedule a daily grok bot routine** get the brief with your laptop shut.](https://dusk.bot/guides/grok-tasks)
- [**ai assistants you text: choose the channel and the computer** pick the channel, then the computer.](https://dusk.bot/alternatives/ai-assistant-you-text)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
