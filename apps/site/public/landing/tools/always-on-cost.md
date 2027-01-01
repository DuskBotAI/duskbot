---
title: "AI agent cost calculator | Hosting and Python sandboxes"
description: "Compare laptop, server and cloud costs, including upkeep. See worked estimates for 1,000 Python jobs and 200 concurrent browser sessions."
url: https://dusk.bot/tools/always-on-cost
---

# how much does it cost to host an ai agent and run its jobs?

i'd pick modal starter for 1,000 two-minute python jobs a month, assuming one cpu core and 2 gib of memory.

by [the dusk bot team](https://dusk.bot/about) · edited 1 jan 2027 · sources read 1 jan 2027 · [how we made this](https://dusk.bot/tools/always-on-cost#how-made)

as of 1 january 2027, that's about $6.33 in compute, or $0 if your $30 monthly credit is still available. [4] e2b hobby costs less before credits at $4.44, but its $100 credit comes only once. [5] model calls cost extra. use the calculator for hosting and the examples below for sandbox and browser bills.

## how it works out the numbers

**the calculator prices the computer that stays available between jobs.** a spare computer drawing 20 watts costs about $2.92 a month in electricity at $0.20 per kwh.

```
20 watts / 1,000 = 0.02 kilowatts
0.02 kw x 24 hours x 30.4 days = 14.592 kwh
14.592 kwh x $0.20 per kwh = about $2.92
```

**your time can change which row wins.** the calculator adds upkeep to the electricity bill or the server rent. take a $5 server that needs half an hour of your time each month.

```
0.5 hours x $40 an hour = $20 of upkeep
$5 rent + $20 of upkeep = $25 a month
```

leave your hourly rate at zero to see what you'll spend in cash. put it back to see what you give up in time.

hardware purchases, internet service and any ai charges sit outside these totals.

## what's the cheapest hosted sandbox for 1,000 two-minute python jobs?

**modal starter's compute credit renews every month. e2b hobby's credit comes once.** both can cover these jobs while you have enough credit left. [4] [5]

as of 1 january 2027, here's the comparison for 120 billable seconds per job. modal counts a physical core as two virtual cpus. both examples use 2 gib of memory. [4] [5]

```
1,000 jobs x 120 seconds = 120,000 seconds
120,000 seconds = 33 hours 20 minutes

modal starter, 1 core and 2 gib
cpu     120,000 x $0.00003942 = about $4.73
memory  120,000 x 2 x $0.00000667 = about $1.60
total   $4.73 + $1.60 = $6.33

e2b hobby, 2 vcpus and 2 gib
cpu     120,000 x $0.000028 = $3.36
memory  120,000 x $0.000009 = $1.08
total   $3.36 + $1.08 = $4.44
```

| hosted sandbox | compute credit | jobs at once | cost after credits run out |
| --- | --- | --- | --- |
| modal starter [4] [6] | $30 each month | 250 | $6.33 |
| e2b hobby [5] | $100 once | 10 | $4.44 |

**if you've spent both credits, e2b costs less for this example.** modal bills whichever is higher for each resource, what you request or what you use. lighter jobs can change the comparison. [4]

stop the sandbox when python finishes. if you leave it open while the agent thinks, the reserved resources still cost money. [4]

## how much do 200 concurrent browser sessions cost a month?

**budget $924.10 on cloudflare browser run if 200 chromium browsers each run an hour a day for 30 days.** this example assumes they overlap every day and you have no other usage.

as of 1 january 2027, workers paid starts at $5 a month. browser sessions include 10 browser hours and 10 concurrent browsers. cloudflare averages your daily peaks to calculate the concurrency charge. [7] [8]

```
200 browsers x 1 hour x 30 days = 6,000 browser hours
(6,000 - 10) x $0.09 = $539.10 for time
(200 - 10) x $2 = $380 for concurrency
$5 + $539.10 + $380 = $924.10 a month
```

if 200 is a peak you hit once, use the actual hours each browser stayed open and the average of your daily peaks. a disconnected browser can still be running. [7] [9]

workers paid allows 200 concurrent browsers by default, with three new browsers per second. stagger the starts. [9]

## which lightweight browser would cut that bill most?

**for short jobs that can start fresh, i'd try cloudflare kitesurf first.** as of 1 january 2027, its beta charges $0 for browser time, subject to account limits. each run gets an isolated environment. confirm capacity for your peak before counting on that price. [10]

skip kitesurf for long sessions that need to stay signed in, video or pixel-perfect screenshots. [10]

**if your chromium jobs can share a browser, try a tab per job.** cloudflare suggests opening multiple tabs in one browser to reduce concurrency. for separate cookies and caches, it recommends incognito browser contexts. [9]

here's what the same hour a day would cost if 200 tasks fit in 20 browser sessions, with ten tabs open in each. [7] [8] [9]

```
200 tabs / 10 tabs per browser = 20 browsers
20 browsers x 1 hour x 30 days = 600 browser hours
(600 - 10) x $0.09 = $53.10 for time
(20 - 10) x $2 = $20 for concurrency
$5 + $53.10 + $20 = $78.10 a month
```

ten tabs is an example. try your heaviest pages together before choosing a number. if you need 200 separate browser sessions, use the $924.10 estimate.

## when is it worth paying for an agent to run with my laptop closed?

**stay on your laptop if the morning brief can wait until you open it.** if you need it at 7 while your laptop sleeps, compare the cost of keeping another computer available.

we make dusk bot. it's free for personal use on your computer or [your own server](https://dusk.bot/docs/your-own-server). you pay the server rent and look after the machine. it needs ubuntu 22.04 or 24.04 and at least 2 gb of memory. [3]

as of 28 december 2026, these are the [dusk cloud prices](https://dusk.bot/pricing). [1] [2]

| plan | monthly | yearly | computer |
| --- | --- | --- | --- |
| plus | $20 | $200 | 2 vcpu, 4 gb ram, 20 gb disk |
| pro | $50 | $500 | 4 vcpu, 8 gb ram, 60 gb disk |

on both plans, we look after the computer and back it up daily. it sleeps when idle and wakes in seconds. pro adds priority wake and a work license for one person. a work license on its own costs $12 a month. [1] [2]

if all you need is somewhere to run short python jobs, skip dusk bot. a hosted sandbox fits that job. for a morning brief or an overnight task, see [which agents keep working with your laptop closed](https://dusk.bot/agents-when-laptop-closed).

see also: [ai agent sandbox](https://dusk.bot/glossary/ai-agent-sandbox), [always-on ai agent](https://dusk.bot/glossary/always-on-ai-agent)

## mistakes people make

**using the watts printed on the power adapter**

measure what the computer draws at the wall while it waits for work. use a plug-in power meter if you have one.

**timing only the python script**

record when the sandbox starts and when it stops. include time spent installing packages and any retries.

**counting browser tabs as separate browsers**

count the browser sessions you open. cloudflare suggests using several tabs in one browser when tasks can share it. [9]

an extra minute of sandbox time on every job adds 16 hours and 40 minutes to a month of 1,000 jobs.

## questions

### does the sandbox price include the ai model?

no. the estimates cover cpu and memory. modal's monthly compute credit doesn't cover its model api calls. [4] add your model charges separately.

### can a hosted python sandbox reach the internet?

yes. modal and e2b allow outbound internet access by default. for an offline job, create the sandbox with `block_network=True` on modal or `allow_internet_access=False` on e2b. [11] [12]

### where do the calculator's starting numbers come from?

they're examples. use your electricity bill for the price per kwh, a plug-in meter for idle watts and your hosting invoice for server rent.

### does the calculator send my numbers anywhere?

no. it runs in your browser and sends nothing.

## sources

1. [dusk bot pricing](https://dusk.bot/pricing)
2. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
3. [dusk bot docs: your own server](https://dusk.bot/docs/your-own-server)
4. [modal sandbox rates and monthly compute credits](https://modal.com/pricing), checked 1 january 2027
5. [e2b sandbox pricing and hobby credits](https://e2b.dev/pricing), checked 1 january 2027
6. [modal sandbox concurrency and creation limits](https://modal.com/docs/guide/sandbox-scale), checked 1 january 2027
7. [cloudflare browser run pricing and daily peaks](https://developers.cloudflare.com/browser-run/pricing/), checked 1 january 2027
8. [cloudflare workers paid pricing](https://developers.cloudflare.com/workers/platform/pricing/), checked 1 january 2027
9. [cloudflare browser run limits and session cleanup](https://developers.cloudflare.com/browser-run/limits/), checked 1 january 2027
10. [cloudflare kitesurf beta and browser limitations](https://developers.cloudflare.com/browser-run/kitesurf/), checked 1 january 2027
11. [modal sandbox network access](https://modal.com/docs/guide/sandbox-networking), checked 1 january 2027
12. [e2b sandbox internet access](https://docs.e2b.dev/network/internet-access), checked 1 january 2027

## read next

- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**what is a browser agent?** look at the filters behind the answer.](https://dusk.bot/glossary/browser-agent)
- [**how much does an ai agent cost?** what you pay to build it and run it.](https://dusk.bot/guides/how-much-does-an-ai-agent-cost)
- [**do you need a mac mini for openclaw?** a sleeping mac can miss a job.](https://dusk.bot/guides/openclaw-mac-mini)
- [**which self-hosted ai agent should i run?** can a $12 server run the model too?](https://dusk.bot/guides/self-hosted-ai-agent)
- [**what are ai employees and how much do they cost?** five jobs and the bill for a team of three.](https://dusk.bot/ai-employees)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
