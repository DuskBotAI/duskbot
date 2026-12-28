---
title: "DeepSeek API pricing and peak hours for V4.1 Flash and V4 Pro"
description: "DeepSeek Flash costs $0.15 per million uncached input tokens and $0.60 per million output tokens off-peak. Compare V4 Pro rates and find local peak hours."
url: https://dusk.bot/ai-plans/deepseek
---

# how much does the deepseek api cost?

off-peak, the deepseek api charges $0.15 per million uncached input tokens and $0.60 per million output tokens on v4.1 flash. on v4 pro, those rates are $0.66 and $1.98.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-plans/deepseek#how-made)

peak rates are double for both models. weekends are off-peak in utc. in new york, monday's peak can start on sunday evening. [1]

## what does deepseek charge per million tokens off-peak?

| model | input | cached input | output | last read |
| --- | --- | --- | --- | --- |
| deepseek flash, off-peak [1] | $0.15 | $0.003 | $0.60 | 28 dec 2026 |
| deepseek v4 pro, off-peak [1] | $0.66 | $0.022 | $1.98 | 28 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**off-peak, a million cached input tokens on flash cost $0.003, or 2% of the uncached rate.** [1]

say you send the same report with a new question each day. if deepseek finds the report in its cache, you pay the cached rate for that part. the new question counts as uncached input. the reply counts as output.

## how much more does deepseek cost at peak times?

**deepseek doubles the price of every token at peak times, including cache hits.** [1]

| per million tokens | off-peak | peak |
| --- | --- | --- |
| flash, uncached input | $0.15 | $0.30 |
| flash, cached input | $0.003 | $0.006 |
| flash, output | $0.60 | $1.20 |
| v4 pro, uncached input | $0.66 | $1.32 |
| v4 pro, cached input | $0.022 | $0.044 |
| v4 pro, output | $1.98 | $3.96 |

suppose your flash requests add up to a million uncached input tokens and a million output tokens. the batch costs $0.75 off-peak or $1.50 at peak.

see also: [kimi pricing](https://dusk.bot/ai-plans/kimi)

## when are deepseek peak hours in my time zone?

**"Peak hours are 01:00 - 04:00 and 06:00 - 10:00 UTC, Monday through Friday, excluding Chinese public holidays." [1]**

those seven hours fall during china's working day. in the us, the first window starts the evening before.

| city | first peak | second peak |
| --- | --- | --- |
| new york (winter) | 20:00 to 23:00, sun to thu | 01:00 to 05:00, mon to fri |
| los angeles (winter) | 17:00 to 20:00, sun to thu | 22:00 to 02:00, starts sun to thu |
| london (winter) | 01:00 to 04:00, mon to fri | 06:00 to 10:00, mon to fri |
| delhi | 06:30 to 09:30, mon to fri | 11:30 to 15:30, mon to fri |

a weekday briefing at 7 am runs off-peak in new york. in delhi, 7 am falls in the first peak. move it to 10 am to catch the gap between peaks.

## what does a week of morning briefings cost?

| model | one chat question, by api | one morning briefing, by api | one hour of a coding agent, by api | briefings for $20 | coding hours for $20 |
| --- | --- | --- | --- | --- | --- |
| deepseek flash, off-peak [1] | under a cent | under a cent | $0.07 | 3,003 | 292 |
| deepseek v4 pro, off-peak [1] | under a cent | $0.03 | $0.30 | 704 | 67 |
| claude sonnet 5.6 [5] | $0.01 | $0.10 | $1.16 | 196 | 17 |
| claude opus 5.6 [5] | $0.02 | $0.20 | $2.31 | 98 | 8 |

**what the sums assume**

- one chat question: 3,000 tokens in, 600 out. longest prompt 3,000
- one morning briefing: 150,000 tokens in, 80% of them read from cache, 3,000 out. longest prompt 150,000
- one hour of a coding agent: 3,000,000 tokens in, 92% of them read from cache, 40,000 out. longest prompt 90,000
- some models charge more for the whole request when one prompt is long: claude haiku 5.5 past 100,000 tokens; grok 4.7 past 200,000 tokens; gpt-6.3 astra, gpt-6.2 sol, gpt-6 luna past 272,000 tokens. the sums use that rate where a job's longest prompt passes the line
- cache writes, web search and other tool fees are left out, so a real bill is a little higher
- these jobs are examples we chose, not measurements. yours will differ

**five off-peak briefings cost $0.03 on flash or $0.14 on v4 pro in our example.** we round the total after all five runs.

the estimate assumes deepseek can reuse most of the input. if your bot reads a different report each day, try the [cost calculator](https://dusk.bot/ai-plans/api-or-plan) with the cached share set to zero.

see also: [deepseek vs claude](https://dusk.bot/vs/deepseek-vs-claude)

## should i use deepseek flash or v4 pro?

**choose flash if your bot needs to read screenshots.** v4 pro doesn't accept images. [1] for text, try flash on last week's report. if it misses a deadline or gets a figure wrong, give v4 pro the same task.

for coding, compare the cost of a working fix. our example hour costs $0.07 on flash off-peak and $2.31 on claude opus 5.6. run the same tests on each fix and count any retries.

## how do i schedule a briefing at off-peak rates?

**leave enough time for the briefing to finish before the next peak.** we make dusk bot, a desktop app for running ai bots. in it, add your deepseek key under **settings > api keys**. [2] deepseek supports the openai api format. [1]

include your time zone when you ask for a [weekday briefing](https://dusk.bot/docs/routines). confirm the next run on the schedule card. if your computer sleeps through it, a late run can land in peak hours.

your prompts go straight to deepseek, which bills your account. [3] review deepseek's privacy terms before sending client work.

see also: [deepseek vs chatgpt](https://dusk.bot/vs/deepseek-vs-chatgpt)

## questions

### is deepseek cheaper at night?

that depends on your time zone. in new york in winter, sunday at 9 pm is already monday in utc. deepseek charges peak rates then unless monday is a chinese public holiday. [1]

### do i need a monthly subscription for the deepseek api?

no. deepseek lists no monthly fee or monthly token allowance for the api. it deducts usage from any credit it grants you before using money you added. [1]

### does deepseek charge extra for web search?

deepseek bills each successful request to the standalone search or fetch api. when the model uses its built-in web tools, the results count as input tokens. there's no separate charge for the tool call. [1]

### which model does deepseek-flash use?

deepseek currently routes `deepseek-flash` to `DeepSeek-V4.1-Flash-1214`. the version can change without a change to your code. the older name `deepseek-v4-flash` also uses this model at the flash rate. [1]

## sources

1. [deepseek api: models and pricing](https://api-docs.deepseek.com/quick_start/pricing), checked 28 december 2026
2. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
3. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
4. [claude pricing](https://claude.com/pricing), checked 28 december 2026
5. [claude api pricing](https://platform.claude.com/docs/en/about-claude/pricing.md), checked 28 december 2026

## read next

- [**what's the best ai subscription if you only buy one?** one plan can cover more than one job.](https://dusk.bot/ai-plans/best-ai-subscription)
- [**claude api pricing by model** the same invoices for 50 cents or $5.](https://dusk.bot/guides/claude-api-pricing)
- [**claude plan vs api: compare the bill you will pay** compare usage before comparing prices.](https://dusk.bot/guides/claude-subscription-vs-api)
- [**how much does an ai agent cost?** what you pay to build it and run it.](https://dusk.bot/guides/how-much-does-an-ai-agent-cost)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**what are the best ai agents for business?** what will 25 people cost each month?](https://dusk.bot/guides/ai-agents-for-business)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
