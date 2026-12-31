---
title: "Kimi pricing by plan, Kimi Code limits and K3.1 Pro API rates"
description: "Kimi Plus costs $19 a month, Pro $39, Max $99 and Ultra $199. All include Kimi Code. See the yearly saving, China prices and K3.1 Pro API rates."
url: https://dusk.bot/ai-plans/kimi
---

# how much does kimi cost?

outside china, kimi costs $19 a month on plus, $39 on pro, $99 on max and $199 on ultra. [1] all of them include kimi code.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/ai-plans/kimi#how-made)

china has its own prices in yuan, from ¥49 a month for go, which leaves kimi code out. [2] kimi bills api use separately. k3.1 pro costs $2 per million uncached input tokens and $10 per million output tokens. [3]

## which kimi plan should i choose?

| plan | a month | paid yearly | coding tool | last read |
| --- | --- | --- | --- | --- |
| plus [1] | $19 | $180 a year ($15 a month) | kimi code | 31 dec 2026 |
| pro [1] | $39 | $372 a year ($31 a month) | kimi code | 31 dec 2026 |
| max [1] | $99 | $948 a year ($79 a month) | kimi code | 31 dec 2026 |
| ultra [1] | $199 | $1,908 a year ($159 a month) | kimi code | 31 dec 2026 |

these are list prices, as a visitor in the united states sees them. prices in yuan are for china. tax can come on top.

**start with plus. it already has kimi code and agent swarm.** [1]

- **pro** adds goal mode and your own kimi claw. its cloud computer uses credits even on days you leave it idle. [2]
- **max** lets you run more agent tasks at once.
- **ultra** has twice the agent credits of max. consider it if scheduled jobs regularly use up your balance. [1]

see also: [kimi vs claude](https://dusk.bot/vs/kimi-vs-claude)

## why does kimi show two monthly prices?

**the lower one is an average for people who pay for a year up front.** plus is $19 for one month, or $180 for the year, which works out at $15 a month. [1]

if you expect to use plus for at least 10 months, the annual plan pays off. for a short project, pay monthly.

| plan | 12 monthly payments | annual payment | you save |
| --- | --- | --- | --- |
| plus | $228 | $180 | $48 (21%) |
| pro | $468 | $372 | $96 (21%) |
| max | $1,188 | $948 | $240 (20%) |
| ultra | $2,388 | $1,908 | $480 (20%) |

## what does kimi cost in china?

| plan | a month | paid yearly | coding tool | last read |
| --- | --- | --- | --- | --- |
| go (china) [2] | ¥49 (read 30 dec 2026) | ¥468 a year (¥39 a month) (read 30 dec 2026) | no kimi code | 30 dec 2026 |
| plus (china) [2] | ¥99 (read 30 dec 2026) | ¥948 a year (¥79 a month) (read 30 dec 2026) | kimi code (read 30 dec 2026) | 30 dec 2026 |
| pro (china) [2] | ¥199 (read 30 dec 2026) | ¥1,908 a year (¥159 a month) (read 30 dec 2026) | kimi code (read 30 dec 2026) | 30 dec 2026 |
| max (china) [2] | ¥699 (read 30 dec 2026) | ¥6,708 a year (¥559 a month) (read 30 dec 2026) | kimi code (read 30 dec 2026) | 30 dec 2026 |
| ultra (china) [2] | ¥1,399 (read 30 dec 2026) | ¥13,428 a year (¥1,119 a month) (read 30 dec 2026) | kimi code (read 30 dec 2026) | 30 dec 2026 |

**go, at ¥49 a month, is sold in china only.** it covers documents, presentations and deep research. for kimi code you need plus, which costs ¥50 more a month. [2]

## why did kimi code stop when i still have credits?

| the rule | in their words | last read |
| --- | --- | --- |
| one pool for everything [2] | "Membership features share a monthly credit pool, metered by actual usage." | 30 dec 2026 |
| kimi code [2] | "Kimi Code has a rolling 5-hour usage limit and no weekly limit." | 30 dec 2026 |
| unused credits [2] | "Both monthly and annual subscriptions refresh credits monthly, with no rollover." | 30 dec 2026 |

**kimi code can hit its rolling limit while you still have monthly credits.** the kimi code console shows when you can try again. [2]

say you spend your last monthly credits on deep research on monday. even if the code limit resets overnight, you'll need more credits for tuesday's code review.

to see what used your credits, click your avatar on the web and open **settings > subscription**. you'll find recent activity and the time of your next credit refresh. [2]

## how do kimi api rates compare per million tokens?

| model | input | cached input | output | last read |
| --- | --- | --- | --- | --- |
| kimi k3.1 pro [3] | $2 | $0.20 | $10 | 31 dec 2026 |
| claude sonnet 5.6 [6] | $2 | $0.10 | $10 | 30 dec 2026 |
| gpt-6.2 sol [7] | $2 | $0.10 | $10 | 31 dec 2026 |
| deepseek flash, off-peak [8] | $0.15 | $0.003 | $0.60 | 31 dec 2026 |
| grok 4.7 [9] | $2 | $0.50 | $6 | 31 dec 2026 |

**kimi k3.1 pro, claude sonnet 5.6 and gpt-6.2 sol charge the same for uncached input and output.** kimi charges twice as much for cached input.

if your app asks several questions about a long contract, put the contract first and each new question last. when kimi finds the unchanged text in its cache, you pay $0.20 per million tokens for that part. [3]

here's the cost of reading ten million tokens from cache. cache writes and replies are separate. [3]

```
kimi k3.1 pro      $2
claude sonnet 5.6  $1
gpt-6.2 sol        $1
```

use the [api cost calculator](https://dusk.bot/ai-plans/api-or-plan) to try your own mix of input, cache hits and output.

see also: [openrouter pricing](https://dusk.bot/ai-plans/openrouter)

## does a kimi membership cover api calls?

**no. kimi bills api calls by the token.** you can use the api without buying a membership. [3]

we make dusk bot, a desktop app for running ai bots. it can't use your kimi membership. open **settings > api keys** and add a key from an openai-compatible provider that offers kimi. [4]

dusk bot is free for personal use on your computer. your provider bills you for the tokens. [5]

## questions

### how much is kimi in us dollars?

kimi's international plans start at $19 a month and go up to $199. [1] go isn't on that list. sign in to [kimi](https://www.kimi.ai/membership/pricing) to see the plans open to your account.

### does kimi go include kimi code?

no. kimi code comes with plus, pro, max and ultra. go is a plan for china only. [2]

### how do i stop kimi from spending my extra usage balance?

on the web, open **settings > subscription management** and turn off [extra usage](https://www.kimi.ai/help/membership/membership-extra-usage). your balance stays in your account. if you leave extra usage on, hitting a rate limit can cost you money even with monthly credits left.

### can i keep my kimi moderato or allegretto plan?

yes. kimi still lets you renew these older plans. your benefits and auto-renewal settings stay the same. [2]

## sources

1. [kimi help: international pricing](https://www.kimi.ai/help/membership/membership-pricing), checked 31 december 2026
2. [kimi help: membership pricing](https://www.kimi.com/en/help/membership/membership-pricing), checked 30 december 2026
3. [kimi api pricing](https://platform.kimi.ai/docs/pricing/chat-k3), checked 31 december 2026
4. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
5. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
6. [claude api pricing](https://platform.claude.com/docs/en/about-claude/pricing.md), checked 30 december 2026
7. [openai api pricing](https://developers.openai.com/api/docs/pricing.md), checked 31 december 2026
8. [deepseek api: models and pricing](https://api-docs.deepseek.com/quick_start/pricing), checked 31 december 2026
9. [xai api pricing](https://docs.x.ai/developers/pricing), checked 31 december 2026

## read next

- [**how much does the deepseek api cost?** sunday evening can cost double in new york.](https://dusk.bot/ai-plans/deepseek)
- [**what's the best ai subscription if you only buy one?** one plan can cover more than one job.](https://dusk.bot/ai-plans/best-ai-subscription)
- [**claude api pricing by model** the same invoices for 50 cents or $5.](https://dusk.bot/guides/claude-api-pricing)
- [**claude plan vs api: compare the bill you will pay** compare usage before comparing prices.](https://dusk.bot/guides/claude-subscription-vs-api)
- [**how much does an ai agent cost?** what you pay to build it and run it.](https://dusk.bot/guides/how-much-does-an-ai-agent-cost)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
