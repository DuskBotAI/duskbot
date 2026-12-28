---
title: "Google Antigravity pricing | Free, Pro, Ultra and AI credits"
description: "Google Antigravity starts at $0. Plus keeps the free quota. See what Pro adds for $19.99 a month and how to turn off AI credit overages."
url: https://dusk.bot/ai-plans/antigravity
---

# how much does google antigravity cost?

google antigravity starts at $0 a month. google ai pro raises your weekly coding quota for $19.99 a month. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-plans/antigravity#how-made)

google ai plus costs $4.99 a month but keeps the free tier's quota. [2] google ai ultra has the highest limits at $99.99 or $199.99 a month. [3] [1]

## which google ai plan do i need for antigravity?

| plan | a month | coding tool | last read |
| --- | --- | --- | --- |
| free [2] [3] [4] | free | antigravity, weekly quota | 28 dec 2026 |
| google ai plus [2] [3] [4] | $4.99 | antigravity, weekly quota | 28 dec 2026 |
| google ai pro [1] [3] [4] [9] | $19.99 | antigravity, refreshed every 5 hours | 28 dec 2026 |
| google ai ultra 5x [1] [3] [4] | $99.99 | antigravity, highest quota | 28 dec 2026 |
| google ai ultra 20x [1] [3] [4] | $199.99 | antigravity, highest quota | 28 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**stay on free for occasional fixes.** if you use up your quota on monday, buying plus won't shorten the wait. the extra allowance for [gemini chat](https://dusk.bot/ai-plans/gemini-limits) doesn't carry over to antigravity. [4] [2]

choose paid pro if you keep running out midweek. it also adds gemini neon, gemini carbon and claude. ultra includes the full set of partner models. [1]

see also: [antigravity vs claude code](https://dusk.bot/vs/antigravity-vs-claude-code), [gemini pricing](https://dusk.bot/ai-plans/gemini)

## when does my antigravity quota reset on pro or ultra?

**your quota refreshes every five hours, up to a weekly limit.** [2] if you use up the week's quota by thursday, the next short reset won't help.

open **Settings**, then **Usage** to see the remaining quota and reset time for each group of models. in antigravity cli, run `/usage` before starting a large job. [2]

a `/swarm` worker that hits the limit stays paused even after the reset. message the coordinator to resume it. [2]

## does antigravity charge extra when i run out?

**antigravity waits for the reset unless you turn on credit overages.** on personal accounts, only paid pro and ultra subscribers can buy extra usage. with overages on, antigravity automatically spends ai credits at gemini enterprise rates until your quota returns. [2]

- **desktop or web.** open **Settings**, then **Usage**. under **Model Credits**, turn off **Enable AI credit overages**.
- **antigravity cli.** the cli can inherit the desktop setting. run `/config` and turn off **Use AI Credits**. [2]

if you use credits, open **See Activity** under **Model Credits**. compare last month's spending on antigravity credits with the $80 monthly price gap between pro and ultra 5x. count only the credits you expect ultra's higher quota to replace. [2] [3]

## when is a gemini api key cheaper than pro?

| model | one chat question, by api | one morning briefing, by api | one hour of a coding agent, by api | briefings for $19.99 | coding hours for $19.99 |
| --- | --- | --- | --- | --- | --- |
| gemini carbon [5] | $0.02 | $0.20 | $2.31 | 97 | 8 |
| gemini helium [5] | under a cent | $0.08 | $0.87 | 261 | 23 |

**what the sums assume**

- one chat question: 3,000 tokens in, 600 out. longest prompt 3,000
- one morning briefing: 150,000 tokens in, 80% of them read from cache, 3,000 out. longest prompt 150,000
- one hour of a coding agent: 3,000,000 tokens in, 92% of them read from cache, 40,000 out. longest prompt 90,000
- some models charge more for the whole request when one prompt is long: claude haiku 5.5 past 100,000 tokens; grok 4.7 past 200,000 tokens; gpt-6.3 astra, gpt-6.2 sol, gpt-6 luna past 272,000 tokens. the sums use that rate where a job's longest prompt passes the line
- cache writes, web search and other tool fees are left out, so a real bill is a little higher
- these jobs are examples we chose, not measurements. yours will differ

**in our example, the api bill passes pro's $19.99 monthly price in hour 9 on gemini carbon.** on gemini helium, it crosses that line in hour 24. the estimates use unrounded api rates. pro doesn't guarantee that many coding hours. [5] [2]

a personal gemini api key covers local gemini sessions. you pay per token with no seat fee. google one credits don't cover these charges. track spending in google ai studio. [2]

## does google workspace include antigravity?

**no. a standard workspace seat doesn't include antigravity usage.** your admin can set up pay-as-you-go billing with prepaid credits. [2]

gemini team standard includes usage for $20 per person per month with annual billing. the monthly plan costs $25 per person. [3]

## do i need pro to schedule a coding task?

**no. antigravity includes scheduled tasks and mobile access on the free plan.** for a recurring code review, start there. [1]

we make dusk bot, a desktop app for running ai bots. it can use your gemini sign-in to [summarise github issues](https://dusk.bot/routines/github-issue-triage) each morning. [6] you can read the summary on your phone. on your computer, the [routine](https://dusk.bot/docs/routines) runs only while the app is open and the computer is awake.

check [google's rules for other apps](https://antigravity.google/docs/faq) before using a personal plan. if you use an api key, your ai provider bills you separately. [7]

## questions

### is google antigravity free?

yes. the $0 tier includes gemini helium and gemini hydrogen in the editor and antigravity cli. you can run agents in parallel on the free plan. [2]

### how many prompts do i get in antigravity?

there's no fixed prompt count. asking why a test failed can use less quota than asking an agent to fix it and rerun the suite. parallel agents use quota faster because each makes its own model calls. [2]

### why can't i use claude on my google ai pro trial?

on personal plans, claude sonnet and opus require paid pro or ultra. a standard pro trial can also have less quota and fewer gemini models. trials bundled with eligible premium devices get paid pro's gemini access. [1] [2]

### did antigravity cli replace gemini cli?

yes, for personal accounts. Google AI Pro / Ultra (Google One) moved to Antigravity CLI on June 18, 2026. free individual access moved the same day. [8]

## sources

1. [antigravity pricing](https://antigravity.google/pricing), checked 28 december 2026
2. [antigravity docs: plans and ai credits](https://antigravity.google/docs/plans), checked 28 december 2026
3. [google ai plans](https://gemini.google/subscriptions/), checked 28 december 2026
4. [gemini help: limits and feature availability](https://support.google.com/gemini/answer/16275805?hl=en), checked 28 december 2026
5. [gemini api pricing](https://aistudio.google.com/docs/pricing.md), checked 28 december 2026
6. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
7. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
8. [gemini cli readme](https://github.com/google-gemini/gemini-cli), checked 28 december 2026
9. [google one: google ai plans](https://one.google.com/about/google-ai-plans/), checked 28 december 2026

## read next

- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)
- [**how much does cursor cost now?** what you give up when you leave cursor pro.](https://dusk.bot/ai-plans/cursor)
- [**how much does devin cost?** your team shares the full monthly credit.](https://dusk.bot/ai-plans/devin)
- [**how much does github copilot cost?** when extra credits cost less than pro+.](https://dusk.bot/ai-plans/github-copilot)
- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
