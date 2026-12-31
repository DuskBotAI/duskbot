---
title: "Is Claude Max worth it? What to check in Claude Code"
description: "In our coding example, $100 buys 43 full hours of Opus at API rates. Claude Pro plus 20 extra hours costs $66.24. See which figure to use."
url: https://dusk.bot/ai-plans/is-claude-max-worth-it
---

# is claude max worth $100 a month?

claude max is worth the extra $80 a month if it saves you that much in usage credits or lost work. claude pro already includes claude code for $20 a month.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/ai-plans/is-claude-max-worth-it#how-made)

max costs $100 a month for 5 times pro's allowance per session and per week. [1] if you finish a normal week on pro, keep it.

## how do i see what i paid after pro ran out?

**run `/usage` in claude code and look for the usage credits row.** it shows this month's spending if you've turned on credits and set a cap. the **estimated cost** under **session** prices your tokens at api rates, even if pro covered the whole session. [2]

without a cap, `/usage` hides your spending. you can still see it in claude under **settings**, then **usage**. choose **adjust limit** there to set a cap. [2] [3]

if you wait for resets, count only the time you lose. a limit that clears while you're at lunch costs you nothing.

## what if i hit pro's limit every workday?

**in our example, pro plus an extra hour of opus each workday costs $66.24 for the month.** we assume 20 workdays. once pro runs out, you can keep going with usage credits at standard api rates. our example hour costs about $2.31. [3] [4]

the $80 you'd spend to upgrade would cover 34 full hours in usage credits at that rate. if you need more, try max for a month and see if its limits cover your busiest week.

## how many hours of claude code would $100 buy at api rates?

| model | one chat question, by api | one morning briefing, by api | one hour of a coding agent, by api | briefings for $100 | coding hours for $100 |
| --- | --- | --- | --- | --- | --- |
| claude fable 5.2 [4] | $0.05 | $0.38 | $4.07 | 260 | 24 |
| claude opus 5.6 [4] | $0.02 | $0.20 | $2.31 | 490 | 43 |
| claude sonnet 5.6 [4] | $0.01 | $0.10 | $1.16 | 980 | 86 |

**what the sums assume**

- one chat question: 3,000 tokens in, 600 out. longest prompt 3,000
- one morning briefing: 150,000 tokens in, 80% of them read from cache, 3,000 out. longest prompt 150,000
- one hour of a coding agent: 3,000,000 tokens in, 92% of them read from cache, 40,000 out. longest prompt 90,000
- some models charge more for the whole request when one prompt is long: claude haiku 5.5 past 100,000 tokens; grok 4.7 past 200,000 tokens; gpt-6.3 astra, gpt-6.2 sol, gpt-6 luna past 272,000 tokens. the sums use that rate where a job's longest prompt passes the line
- cache writes, web search and other tool fees are left out, so a real bill is a little higher
- these jobs are examples we chose, not measurements. yours will differ

these are list prices, as a visitor in the united states sees them. tax can come on top.

**about 43 hours with opus in our example.** use that figure if you pay by the token for all your coding. anthropic doesn't promise a fixed number of coding hours on max. [4] [5]

for routine edits, use `/model` to switch to sonnet. its input, cached input and output rates are half those of opus. [4] when you move to an unrelated task, use `/clear` so claude stops rereading the old conversation. [2]

## would i save money switching from api billing to max?

**yes, if max covers work that costs you more than $100 a month on the api.** anthropic puts the average cost of claude code at about $13 per developer per active day at large companies. [2] at that rate, the api bill reaches $100 in 7 to 8 active days.

```
api cost per active day    $13
20 active days             $260
claude max for the month   $100
difference                 $160
```

anthropic's own monthly average is $150 to $250 per developer, so 20 full days is a heavy month. [2] use your own api bill for this comparison. leave out any charges you'd still pay on max.

see also: [claude pro vs max](https://dusk.bot/ai-plans/claude-pro-vs-max)

## why am i still paying extra on claude max?

**max's $100 monthly api credit can't pay for chats, interactive claude code sessions or usage credits.** it's for building apps with the claude api. [6] [1]

if you see separate api charges, look for `ANTHROPIC_API_KEY` in your terminal environment. when it's set, claude code uses the key instead of your subscription. [6]

## when is claude ultra worth it over max?

|  | max [1] | ultra [1] |
| --- | --- | --- |
| a month | $100 | $200 |
| usage | 5x pro, per 5 hours and per week | 10x pro per week, no 5-hour limit on verified accounts |
| api credit a month | $100 | $200 |
| last read | 31 dec 2026 | 31 dec 2026 |

**consider ultra if long jobs keep hitting max's session limit while you still have weekly usage left.** ultra removes the session limit for verified accounts. it doubles both the monthly price and the weekly allowance. [1]

look at the reset times in **settings** under **usage**. if you use up your [weekly allowance](https://dusk.bot/ai-plans/claude-limits) on wednesday and it resets on friday, starting a new session on thursday won't help. [5]

## do overnight jobs use my claude max allowance?

**yes, if the job runs through claude code on your plan.** a nightly test run can leave less for chat and coding the next morning. both draw on the same weekly allowance. [6]

we make dusk bot, a desktop app for running ai bots. suppose a bot uses your claude code sign-in to summarise pull requests each morning. [7] pause that [routine](https://dusk.bot/docs/routines) for a week and see if you still run out.

local routines need dusk bot open and your computer awake. [dusk cloud plus](https://dusk.bot/pricing) costs extra and runs the routine while your computer sleeps. [8]

see also: [claude pricing](https://dusk.bot/ai-plans/claude)

## questions

### is claude max worth it just for chat?

stay on pro if you rarely run out. pro includes opus, sonnet and haiku. you can use fable on pro with usage credits. on max, anthropic says “Fable included, up to half your weekly limit”. [1]

### can i buy claude max for one month?

yes. anthropic bills claude max monthly and offers no annual plan. [9]

### will claude code finish a task if i hit my max limit?

claude code may finish the step in progress when you reach a session limit. that work still counts toward your weekly limit. the allowance won't cover a new prompt. anthropic is rolling this out gradually. [6]

### should i buy claude max for my team?

choose claude team if you need central billing and admin controls. plans start at 2 seats. a premium seat costs $100 a month when you pay annually. [10] [1]

## sources

1. [claude pricing](https://claude.com/pricing), checked 31 december 2026
2. [claude code docs: manage costs](https://code.claude.com/docs/en/costs), checked 31 december 2026
3. [claude help: usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 31 december 2026
4. [claude api pricing](https://platform.claude.com/docs/en/about-claude/pricing.md), checked 30 december 2026
5. [claude help: how usage and length limits work](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 31 december 2026
6. [claude help: use claude code with your plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 31 december 2026
7. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
8. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
9. [claude help: what is the max plan](https://support.claude.com/en/articles/11049741-what-is-the-max-plan), checked 31 december 2026
10. [claude help: what is the team plan](https://support.claude.com/en/articles/9266767-what-is-the-team-plan), checked 31 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**how do i cancel my claude subscription and keep my chats?** stop the renewal. keep your chats.](https://dusk.bot/guides/cancel-claude-subscription)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)
- [**how can i cut my claude code token cost?** a short prompt can carry a long log.](https://dusk.bot/guides/reduce-claude-code-token-usage)
- [**is claude code free?** the download is free. model access costs money.](https://dusk.bot/guides/use-claude-code-free)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
