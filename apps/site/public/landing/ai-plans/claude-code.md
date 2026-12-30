---
title: "Claude Code pricing (December 2026): plans and API calculator"
description: "Claude Pro includes Claude Code for $20 a month. Compare Max and Ultra limits, see what two sessions cost and find out when an API key adds charges."
url: https://dusk.bot/ai-plans/claude-code
---

# how much does claude code cost?

claude pro includes claude code for $20 a month or $200 up front for a year. max costs $100 a month and ultra costs $200 a month. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/ai-plans/claude-code#how-made) · [Deutsch](https://dusk.bot/de/claude-code-kosten) · [Português](https://dusk.bot/pt-br/claude-code-preco) · [日本語](https://dusk.bot/ja/claude-code-ryokin)

sign in with your claude account to use your plan's allowance. if you use an api key, anthropic bills by the token even when you have usage left. [2]

## which plans include claude code?

| plan | a month | usage | seats | last read |
| --- | --- | --- | --- | --- |
| pro [1] | $20 | the base amount (1x), per 5 hours and per week | one person | 30 dec 2026 |
| max [1] | $100 | 5x pro, per 5 hours and per week | one person | 30 dec 2026 |
| ultra [1] | $200 | 10x pro per week, no 5-hour limit on verified accounts | one person | 30 dec 2026 |
| team, standard seat [1] [3] [13] | $25 | 1.25x pro per session | 2 to 150 | 30 dec 2026 |
| team, premium seat [1] [3] [13] | $125 | 6.25x pro per session | 2 to 150 | 30 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**every paid claude plan gives you access to claude code.** the free plan doesn't. [1] if you already have a standard team seat, you don't need premium to use claude code. [3]

on [claude enterprise](https://dusk.bot/ai-plans/claude-team-and-enterprise), the seat fee covers access only. anthropic bills usage separately at api rates. [4]

see also: [claude code on ubuntu](https://dusk.bot/guides/install-claude-code-ubuntu), [lovable vs claude code](https://dusk.bot/vs/lovable-vs-claude-code)

## claude code cost calculator: api or subscription?

| model | one hour by api | your month by api | next to a plan |
| --- | --- | --- | --- |
| claude fable 5.2 [5] | $4.07 | $81.44 | more than pro, less than max |
| claude opus 5.6 [5] | $2.31 | $46.24 | more than pro, less than max |
| claude sonnet 5.6 [5] | $1.16 | $23.12 | more than pro, less than max |
| claude haiku 5.5 [5] | $0.07 | $1.43 | less than pro |

shown for 20 hours a month.

**a cheaper plan saves you money only if your busiest week fits.**

we chose the token counts as an example. try lowering the share read from cache. even with the same hours, you’ll see the api bill rise. [5]

we leave out cache writes and tool fees. the pro price excludes fable, which uses paid credits. on max and ultra, fable can use up to half your weekly allowance. [1]

haiku 5.5 costs 5 times as much for any request over 100,000 tokens. the table uses the lower rate. [5]

## how long can i use claude code on pro?

**claude pro has no fixed number of coding hours.** the model and the size of your files matter. [1] chat and claude code share the same allowance. spend the morning in chat tracing a bug and you'll have less left to fix it in claude code. [6]

open **settings** in claude and select **usage** to see [both reset times](https://dusk.bot/ai-plans/claude-limits). your first message starts the session clock. your weekly allowance resets at a fixed time, even if you start a new session. [6]

for a few evenings a week, try pro. if you keep running out mid-task, max gives you 5 times pro's allowance per session and per week. for long jobs, ultra removes the session limit on verified accounts. the weekly limit still applies. [2] [1]

## why does claude code show a cost if i pay for pro?

**on pro, max and ultra, `/usage` shows what your session would cost at api rates.** you can see an **estimated cost** even when your plan covers every token. [7]

if an extra charge appears on your bill, check two places.

- **your terminal.** claude code uses `ANTHROPIC_API_KEY` if you have it set. to use your plan, unset that variable before starting claude code. if you signed in through claude console, type `/login` and choose your subscription. [2]
- **usage credits.** on pro, fable uses paid credits from the first prompt. [1] type `/usage-credits` in claude code to open **settings > usage**. without a cap, `/usage` omits your monthly spending, but **settings** still shows it. [7] choose **adjust limit** to set a monthly cap. [8]

to stay within your plan, turn credits off and decline any offer to switch to api billing. [2]

## how much does an hour of claude code cost on the api?

| model | one chat question, by api | one morning briefing, by api | one hour of a coding agent, by api | briefings for $20 | coding hours for $20 |
| --- | --- | --- | --- | --- | --- |
| claude fable 5.2 [5] | $0.05 | $0.38 | $4.07 | 52 | 4 |
| claude opus 5.6 [5] | $0.02 | $0.20 | $2.31 | 98 | 8 |
| claude sonnet 5.6 [5] | $0.01 | $0.10 | $1.16 | 196 | 17 |
| claude haiku 5.5 [5] | under a cent | $0.03 (long prompt rate) | $0.07 | 701 | 279 |

**what the sums assume**

- one chat question: 3,000 tokens in, 600 out. longest prompt 3,000
- one morning briefing: 150,000 tokens in, 80% of them read from cache, 3,000 out. longest prompt 150,000
- one hour of a coding agent: 3,000,000 tokens in, 92% of them read from cache, 40,000 out. longest prompt 90,000
- some models charge more for the whole request when one prompt is long: claude haiku 5.5 past 100,000 tokens; grok 4.7 past 200,000 tokens; gpt-6.3 astra, gpt-6.2 sol, gpt-6 luna past 272,000 tokens. the sums use that rate where a job's longest prompt passes the line
- cache writes, web search and other tool fees are left out, so a real bill is a little higher
- these jobs are examples we chose, not measurements. yours will differ

**our example hour costs $2.31 on opus or $1.16 on sonnet.** anthropic prices the tokens claude reads and writes separately. the bill also depends on how much input comes from cache. [5]

in this example, the monthly price of pro ($20) buys 8 full hours on opus or 17 on sonnet. if you code occasionally, [estimate your monthly api bill](https://dusk.bot/ai-plans/api-or-plan) first. choose pro if it covers the same work for less.

see also: [cline vs claude code](https://dusk.bot/vs/cline-vs-claude-code), [replit vs claude code](https://dusk.bot/vs/replit-vs-claude-code), [devin vs claude code](https://dusk.bot/vs/devin-vs-claude-code), [kiro vs claude code](https://dusk.bot/vs/kiro-vs-claude-code)

## does it cost extra to run two sessions at once?

**no, as long as your plan covers both sessions.** once you hit a limit with usage credits on, you pay api rates for each session's tokens. [7] [8]

suppose you've used up pro for the week. one opus session fixes a failing test while another updates the readme. each runs for an hour with the same token counts as our example.

```
monthly pro                 $20
pro plus one session        $22.31
pro plus both, same hour    $24.62
```

these totals leave out cache writes and tool fees. [switching from monthly pro to max](https://dusk.bot/ai-plans/claude-pro-vs-max) saves money if the extra allowance replaces more than $80 in usage credits each month.

## how much does claude code cost per developer?

**anthropic reports $150 to $250 a month per developer at large companies.** the average is about $13 per active day. nine in ten developers stay below $30 per active day. [7]

if you use claude code only on release days, budget by active day. compare the result with max only if its limits cover the work.

```
average per active day      $13
six active days like that   $78
max, one developer          $100
low end of monthly range    $150
```

for continuous integration jobs and shared build servers, use an api key to track those costs separately. [7]

## do scheduled jobs use my claude code allowance?

**yes, if you run them on your claude plan.** for a nightly review of pull requests, try the `/schedule` command in claude code. cloud tasks run even with your laptop closed. [9] [2]

we make dusk bot, a desktop app for running ai bots. a bot that runs anthropic's claude code app under your sign-in uses the same allowance. to keep that allowance for coding, use a local model for routine issue summaries. [10] [6]

dusk bot is free for personal use on your computer. work requires a license. [11] local [routines](https://dusk.bot/docs/routines) need the app open and your computer awake. [dusk cloud plus](https://dusk.bot/pricing) costs extra and runs them while your computer sleeps. [12]

## questions

### is claude code free?

no. the first plan with claude code is claude pro at $20 a month. [1] you can also skip the subscription and pay by the token with an api key. [7]

### can i use my max or ultra api credits in claude code?

no. max includes $100 a month in api credits and ultra includes $200. [1] those credits are for building with the claude api. they can't pay for claude code, the claude apps or extra usage credits. [2]

### does claude code in vs code cost extra?

no. sign in to the vs code extension with the same claude account you use in the terminal. both draw on the same plan limits. [2]

## sources

1. [claude pricing](https://claude.com/pricing), checked 30 december 2026
2. [claude help: use claude code with your plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 30 december 2026
3. [claude code](https://claude.com/product/claude-code), checked 30 december 2026
4. [claude help: what is the enterprise plan](https://support.claude.com/en/articles/9797531-what-is-the-enterprise-plan), checked 30 december 2026
5. [claude api pricing](https://platform.claude.com/docs/en/about-claude/pricing.md), checked 30 december 2026
6. [claude help: how usage and length limits work](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 30 december 2026
7. [claude code docs: manage costs](https://code.claude.com/docs/en/costs), checked 30 december 2026
8. [claude help: usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 30 december 2026
9. [claude code docs: overview](https://code.claude.com/docs/en/overview), checked 30 december 2026
10. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
11. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
12. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
13. [claude help: what is the team plan](https://support.claude.com/en/articles/9266767-what-is-the-team-plan), checked 30 december 2026

## read next

- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**how can i cut my claude code token cost?** a short prompt can carry a long log.](https://dusk.bot/guides/reduce-claude-code-token-usage)
- [**is claude max worth $100 a month?** daily coding can still fit on pro.](https://dusk.bot/ai-plans/is-claude-max-worth-it)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
