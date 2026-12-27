---
title: "Run Claude Code 24/7: cloud, server or dusk cloud"
description: "Four ways to keep Claude Code working overnight: Anthropic's cloud sessions, scheduled tasks, your own server, or a hosted bot. Setup, cost and limits."
url: https://dusk.bot/run-claude-code-24-7
---

# how to run claude code 24/7, even with your laptop closed

**claude code stops when your laptop sleeps, unless the session runs somewhere else.**

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/run-claude-code-24-7#how-made)

the simplest place is anthropic's cloud: run `claude --cloud "your task"` and close the lid. it costs nothing on top of a paid claude plan. for a job that repeats, use a cloud scheduled task, at most once an hour. for your own tools or files, run it in tmux on a server. your plan's limits still apply everywhere.

## four ways, side by side

read from anthropic's docs and dusk bot's pricing on 28 december 2026. the first two need a paid claude plan. the others work with a plan or an api key.

|  | laptop can be shut? | good for | what it costs on top |
| --- | --- | --- | --- |
| claude code cloud session [1] | yes | one long task on a github repo | nothing extra |
| cloud scheduled task [2] | yes | something every night, or on a pull request | nothing extra |
| your own server with tmux [3] | yes | your own tools, databases and files | the server |
| dusk bot on dusk cloud [4] | yes | bots with jobs you text from your phone | $20 a month |
| your laptop, kept awake | **no** | one night, plugged in, lid open | nothing |

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

settings, computer: bots can live on this computer, a dusk cloud or a server of your own.

## anthropic's cloud: start here

**one long task**

1. connect github once, either at claude.ai/code or by running `/web-setup` in your terminal. [1]
2. run `claude --cloud "fix the failing tests"` in your terminal, or open the claude app, tap **code**, and pick the repository.
3. describe the task and what finished looks like. close the laptop.

**every night**

1. type `/schedule` in claude code, or go to claude.ai/code/routines.
2. give it the prompt, the repository and the time. once an hour is the most often it runs. [2]

scheduled tasks work on a fresh copy from github. a cloud session does too, or on a copy of your repository that claude code uploads. [1] [2]

see also: [when your laptop is closed](https://dusk.bot/agents-when-laptop-closed), [claude scheduled tasks](https://dusk.bot/guides/claude-scheduled-tasks)

## your own server

for work that needs a private database, a big local dataset or odd tools.

```
ssh you@your-server
tmux new -s claude        # keeps running after you disconnect
cd your-project
claude --remote-control   # reach it from your phone; needs a claude plan, not an api key
```

press ctrl-b, then d to leave it running. `tmux attach -t claude` brings it back. anthropic's docs suggest tmux or screen for exactly this. [3]

use a fresh server with nothing private on it. updates, backups and the bill are yours. [phone setup and fixes are here](https://dusk.bot/claude-code-from-your-phone).

## dusk bot

dusk bot runs anthropic's own claude code app, unmodified, and you sign in to it yourself. on top of that you get named bots with a memory, a schedule and a phone app. [4] [5]

on [dusk cloud](https://dusk.bot/pricing) that happens on a hosted computer for $20 a month. [on your own server](https://dusk.bot/docs/your-own-server) it's free for personal use and takes one pasted line.

pick it for ongoing jobs across your apps: a morning brief, a weekly report, a watch on something. for one coding task on a github repo, a cloud session is simpler and costs nothing extra.

**who pays for what on dusk cloud**

- **your claude plan** does the thinking. anthropic bills it.
- **dusk cloud** is the computer it runs on, from $20 a month.

## write a job that survives the night

```
goal: all tests in /api pass.
do: fix one failing test at a time. commit after each.
don't: change the public api, delete tests, or push to main.
stop when: tests pass, or the same test has failed 3 times.
finish with: a list of what you changed and what you skipped.
```

the **stop when** line matters most. without it, an agent can spend your week's allowance going in circles.

then the approvals. a job that asks permission at 1am waits until morning. allow what it needs in advance, on a branch or a machine where a mistake is cheap, and leave the risky steps for daytime.

## why it stopped overnight

- **the laptop slept.** local sessions pause and pick up when it wakes. [3]
- **you hit a usage limit.** pro, max and team have a limit per five hours and per week. ultra drops the five-hour one on verified accounts. [6]
- **it asked you something.** turn on push notifications, or allow that step.
- **the terminal closed.** no tmux, no session.
- **the server restarted.** nothing starts by itself unless you set that up.

**one long job, with the lid shut**

**a session on your laptop**

1. **11pm** the lid shuts and it pauses
2. **2am** nothing happens
3. **8am** it picks up when the laptop wakes

**a claude code cloud session**

1. **11pm** it runs on anthropic's machines
2. **2am** still going, within your plan's limits
3. **8am** finished, or waiting for your answer

## what anthropic's terms say

two passages matter if you leave it unattended.

its consumer terms bar automated access except through an api key or where anthropic allows it. [7] and its claude code page says plan limits assume ordinary, individual use. that page also allows you to sign in to the unmodified app with your own plan, including on a machine another company hosts for you. [8]

anthropic's own cloud sessions and scheduled tasks are the plainest case for a plan. for heavy unattended work, or anything a team shares, an api key is the route its terms name. read the current pages before you rely on either.

## questions

### can claude code run 24/7?

it can run at any hour in a cloud session, on a schedule or on a server. it can't run without stopping, because every plan has usage limits. [1] [6]

### does claude code keep running when i close my laptop?

not a session on the laptop: it pauses when the lid closes and picks up when it wakes. start it with `claude --cloud` and the task in quotes, or run it inside tmux on a server, and it carries on. [1] [3]

### how much does it cost to run claude code all night?

on a plan, nothing extra until you reach the limit. with an api key you pay by use, so set a spending cap before the first night.

### what's the best server for claude code?

any small linux server will do, since the ai itself runs at anthropic. pay for memory and speed only if your own builds and tests need them.

## sources

1. [claude code docs: cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 28 december 2026
2. [claude code docs: cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
3. [claude code docs: remote control](https://code.claude.com/docs/en/remote-control), checked 28 december 2026
4. [dusk bot pricing](https://dusk.bot/pricing)
5. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
6. [claude pricing](https://claude.com/pricing), checked 28 december 2026
7. [anthropic consumer terms](https://www.anthropic.com/legal/consumer-terms), checked 28 december 2026
8. [claude code docs: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026

## read next

- [**claude plan vs api: compare the bill you will pay** compare usage before comparing prices.](https://dusk.bot/guides/claude-subscription-vs-api)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**openclaw hosting or a different cloud bot app?** the host is only part of the bill.](https://dusk.bot/alternatives/openclaw-hosting)
- [**what is an always-on ai agent, and how do you keep one running?** five ways to keep one running.](https://dusk.bot/glossary/always-on-ai-agent)
- [**what does it really cost to keep an ai agent running?** laptop, spare computer, server or cloud.](https://dusk.bot/tools/always-on-cost)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
