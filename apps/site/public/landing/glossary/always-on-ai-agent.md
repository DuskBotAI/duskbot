---
title: "Always-on AI agent: what it is and 5 ways to run one"
description: "An always-on AI agent keeps working with your laptop closed because it lives on a computer that stays on. Five ways to run one, with cost and upkeep."
url: https://dusk.bot/glossary/always-on-ai-agent
---

# what is an always-on ai agent, and how do you keep one running?

an always-on ai agent is an ai that does its jobs on schedule whether or not your laptop is open. it isn't a special kind of ai.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/glossary/always-on-ai-agent#how-made)

it's an ordinary agent living on a computer that stays on: a spare machine, a server you rent, or one a company hosts for you. if your agent stops when you close the lid, moving it is the whole fix.

## in one line

an ai agent that runs on a computer that stays on, so its scheduled jobs happen without you.

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

settings, computer: bots can live on this computer, a dusk cloud or a server of your own.

## an example

you want a trend report at 7 every morning.

- **agent on your laptop, lid shut:** nothing happens at 7.
- **agent on a computer that stays on:** the report is waiting when you wake up.

same ai, same instructions. only the computer changed.

## five ways to run one

| where it lives | what you pay | who fixes it | good for |
| --- | --- | --- | --- |
| a spare computer at home | its electricity | you | trying it out, home projects |
| your own server, with dusk bot, openclaw or hermes agent | the server | you | people who already run servers |
| dusk cloud | from $20 a month | dusk | your own bots, with no server to look after |
| grok bot | from $30 a month, ai included | x | cloud bots with no setup |
| scheduled tasks in chatgpt, claude or gemini | your existing plan | them | one report at a time |

prices read on 28 december 2026. [1] [2] on the first three, the ai is a separate cost: a plan you already have, an api key or a free model.

see also: [background agent](https://dusk.bot/glossary/background-agent), [always-on cost calculator](https://dusk.bot/tools/always-on-cost)

## which one can run a job while i sleep?

all five, as long as the computer stays on. the difference is what else you need.

- **a daily or weekly report from the web:** use the scheduler in the ai app you have. chatgpt's free plan allows 3 tasks and gemini allows 10. [3] [4]
- **self-hosted and open source:** openclaw and hermes agent are both mit licensed and can run on a small server. [5] [6] see [self-hosted ai agents](https://dusk.bot/guides/self-hosted-ai-agent).
- **something a team can still reach by phone after one person shuts their laptop:** it has to live on a server or a hosted computer, never on that person's laptop.
- **a coding agent:** [claude code has cloud sessions](https://dusk.bot/run-claude-code-24-7) that keep going with the lid shut.

## what always-on doesn't mean

it doesn't think all day. it waits, does a job, and waits again. you pay for ai use when it works, so ten small routines cost more than one.

it doesn't mean unsupervised either. an agent that needs your yes at 3am will sit there until you wake. for night jobs, ask for reading, research and drafts.

## how dusk bot handles it

on your own computer, routines stop while it sleeps. one missed by less than 12 hours runs once when you're back, and older ones are skipped. [7]

on [dusk cloud](https://dusk.bot/docs/dusk-cloud) or your own server they run on time. the cloud computer sleeps when there's nothing to do and wakes up in seconds for a job or a message. [8] [here are the options side by side](https://dusk.bot/agents-when-laptop-closed).

## sources

1. [dusk bot pricing](https://dusk.bot/pricing)
2. [x subscription prices](https://docs.x.ai/x-subscription/pricing.md), checked 28 december 2026
3. [openai help: scheduled tasks](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 28 december 2026
4. [google help: schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 28 december 2026
5. [openclaw on github](https://github.com/openclaw/openclaw), checked 28 december 2026
6. [hermes agent on github](https://github.com/NousResearch/hermes-agent), checked 28 december 2026
7. [dusk bot docs: routines](https://dusk.bot/docs/routines)
8. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)

## read next

- [**scheduled ai tasks: which app, how many, and what it costs** four schedulers and their real limits.](https://dusk.bot/scheduled-ai-tasks)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what is an ai routine?** give the repeat job a finish line.](https://dusk.bot/glossary/ai-routine)
- [**openclaw hosting or a different cloud bot app?** the host is only part of the bill.](https://dusk.bot/alternatives/openclaw-hosting)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**grok bot routines: how to schedule a task, and what it costs you** one message, every morning, laptop shut.](https://dusk.bot/guides/grok-tasks)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
