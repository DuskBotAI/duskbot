---
title: "OpenRouter pricing, credit fees and free model limits"
description: "OpenRouter Standard adds 5.5% to card top-ups, with a $0.80 minimum fee. See what 10 credits cost and how they change your daily limit on free models."
url: https://dusk.bot/ai-plans/openrouter
---

# how much does openrouter cost?

openrouter charges 5.5% on card top-ups for standard ($0.80 minimum) and 8% for business. [1] [2] neither plan has a monthly fee.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/ai-plans/openrouter#how-made)

paid requests draw on your credits at the model provider's list price. on standard, 10 credits cost $10.80 by card. that purchase raises your daily limit on free models from 50 to 1,000 requests. [2]

## should i choose openrouter free, standard or business?

| plan | a month | usage | last read |
| --- | --- | --- | --- |
| free [2] | free | 50 requests a day on free models | 30 dec 2026 |
| standard [1] [2] | no monthly fee: a cut of each top-up | the model's own price, plus a fee when you buy credit | 30 dec 2026 |
| business [2] | no monthly fee: a cut of each top-up | as standard, with admin controls | 30 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**try free if the model id ends in `:free`.** you can find the id in [openrouter's model list](https://openrouter.ai/models). [1]

choose standard for paid models, spending limits or admin controls. business adds regional routing, so you can direct requests to providers in the eu or the us. [2]

## why was my openrouter standard fee more than 5.5%?

**openrouter adds a minimum fee of $0.80 to each card top-up on standard.** you get the full amount of credit you buy. [1]

| credit added | card fee | fee as a share of credit |
| --- | --- | --- |
| $5 | $0.80 | 16% |
| $15 | $0.83 | 5.5% |
| $20 | $1.10 | 5.5% |
| $100 | $5.50 | 5.5% |

if you buy $5 in credits every friday, you pay the minimum each time. here's what that costs over four weeks.

```
4 top-ups of $5    $3.20 in fees
1 top-up of $20    $1.10 in fees
```

for automatic top-ups, the balance threshold sets when openrouter charges your card. the amount you buy each time determines the fee. [1]

## why did i hit the free model limit so quickly?

**openrouter counts failed attempts toward your daily limit.** [2] say an agent reviews a week's changes one file at a time. if it calls the model for every file, a single review can use up the day's allowance.

free models share a limit of 50 requests a day. once you've bought at least 10 credits in total, you get 1,000 a day. you can leave the credits unspent. [1]

a separate limit applies per minute. a negative balance blocks free models until you add credits. [2] openrouter advises against relying on free models for production. [1]

## what does openrouter charge if i bring my own key?

**your provider bills you directly when you use its api key through openrouter.** standard and business include a monthly allowance with no openrouter fee. openrouter measures that allowance in dollars at list price. a long request can use more of it than a short one. [1]

look for **byok limits** in [openrouter's pricing table](https://openrouter.ai/pricing). once you pass that threshold, openrouter takes 5% of each additional request's list price from your credits. [2]

see also: [kimi pricing](https://dusk.bot/ai-plans/kimi)

## is openrouter cheaper than claude pro?

**openrouter can cost less if you only code occasionally or split your work across models.** if you already pay for claude pro and your coding fits its limits, use claude code on that plan first. [3]

claude pro costs $20 a month. our example coding session costs $1.16 an hour on claude sonnet 5.6. that monthly budget buys 17 full hours at api rates before the openrouter fee. [3] [4]

our [cost calculator](https://dusk.bot/ai-plans/api-or-plan) assumes the model reads most of the input from cache. enter your own token counts to compare. pro doesn't guarantee a fixed number of coding hours. [3]

see also: [claude code router](https://dusk.bot/guides/claude-code-router), [claude code with openrouter](https://dusk.bot/guides/claude-code-openrouter)

## how do i cap what a bot spends on openrouter?

**give the bot its own openrouter api key and set a credit limit on that key.** a scheduled job can spend credits even when you're away. [2]

we make dusk bot, a desktop app for running ai bots. in it, add the key under **settings > api keys**. [5] you can choose a different model for each bot. on your computer, [routines](https://dusk.bot/docs/routines) need the app open and the computer awake.

after a typical week, open [activity](https://openrouter.ai/activity) in openrouter and filter by api key. you can see which models used the credit before you raise the limit. [1]

## questions

### how much does openrouter charge per million tokens?

each model has its own rates. openrouter passes them through without a markup. [1] for example, claude sonnet 5.6 costs $2 per million uncached input tokens and $10 per million output tokens. [4]

### do openrouter credits expire?

yes, they can. openrouter says, “we reserve the right to expire unused credits after one year of purchase.” [1]

### does openrouter charge a minimum fee for crypto?

no. on standard, openrouter charges 5% on crypto purchases with no minimum fee. coinbase has a minimum purchase amount. openrouter doesn't refund crypto payments. [1]

### does openrouter charge for failed requests?

openrouter doesn't charge for model tokens if a request fails. if another provider answers on a retry, you pay for that response. you can still owe for a web search or file processing that already ran. [2]

## sources

1. [openrouter faq](https://openrouter.ai/docs/faq), checked 30 december 2026
2. [openrouter pricing](https://openrouter.ai/pricing), checked 30 december 2026
3. [claude pricing](https://claude.com/pricing), checked 30 december 2026
4. [claude api pricing](https://platform.claude.com/docs/en/about-claude/pricing.md), checked 30 december 2026
5. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)

## read next

- [**how much does the deepseek api cost?** sunday evening can cost double in new york.](https://dusk.bot/ai-plans/deepseek)
- [**what is the best model for openclaw?** compare the cost of the same job on each model.](https://dusk.bot/guides/best-model-for-openclaw)
- [**claude api pricing by model** the same invoices for 50 cents or $5.](https://dusk.bot/guides/claude-api-pricing)
- [**claude plan vs api: compare the bill you will pay** compare usage before comparing prices.](https://dusk.bot/guides/claude-subscription-vs-api)
- [**how much does an ai agent cost?** what you pay to build it and run it.](https://dusk.bot/guides/how-much-does-an-ai-agent-cost)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
