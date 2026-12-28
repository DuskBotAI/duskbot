---
title: "How much does an AI agent cost? Plans and custom builds"
description: "Compare $0 and $20 monthly plans with the cost of a custom AI agent. See what you’d pay for setup, ongoing support and API usage."
url: https://dusk.bot/guides/how-much-does-an-ai-agent-cost
---

# how much does an ai agent cost?

**you can run a personal ai agent for $0 on your computer with dusk bot’s included models.** [7] [13] claude pro includes cowork for $20 a month. [8] [16]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/guides/how-much-does-an-ai-agent-cost#how-made)

agentmelt charges $2,000 to build an agent for one business workflow. [14] ra digital house’s setup and first year of managed service start at $37,500. [15]

## what does a $20 ai agent plan include?

**claude pro and nous portal plus both cover hosting and ai usage for $20 a month.** [8] [3] if you already have claude pro, try cowork for scheduled reports. it can run while your laptop sleeps. keep claude desktop open and connected if it needs local files or your browser. [16]

| product | monthly price | what the price covers |
| --- | --- | --- |
| openclaw | $0 | the app runs on your computer. add any model fees or server rental. [2] |
| dusk bot | $0 for personal use on your computer | dusk cloud plus adds hosting for $20. both come with free models. [1] [7] |
| [poke](https://dusk.bot/alternatives/poke) | pro $19 | background tasks and ai usage. ultra costs $199 and lets you pay as you go beyond your credits. [5] |
| claude pro | $20 | cowork and scheduled tasks within your plan limits [8] |
| hermes agent | nous portal plus $20 | paid portal plans include a cloud agent and model usage. the software alone is free. [3] |
| [manus](https://dusk.bot/alternatives/manus) | pro $20 | 4,000 credits. max costs $200 for 40,000 credits. on max you can pay as you go after that. [4] |
| n8n cloud starter | €20, billed annually | 2,500 workflow runs a month. you can host the community edition yourself without a software fee. [6] |

prices as of 28 december 2026, except for manus (12 november 2026).

see also: [ai agents for business](https://dusk.bot/guides/ai-agents-for-business)

## how much does it cost to have a custom ai agent built?

**agentmelt charges $2,000 for one workflow, such as turning sales figures into a monthly report.** the price includes up to three integrations and 30 days of fixes. optional maintenance costs $99 to $250 a month. [14]

agentmelt quotes $3,500 to $5,000 for several connected workflows with approvals and a dashboard. [14]

ra digital house’s setup starts at $7,500 and includes staff training. the $1,500 you pay to audit one workflow counts toward that price. [15]

the run plan adds $2,500 a month for monitoring and repairs. the three-month minimum starts when your first agent goes live. at ra digital house’s starting prices on 28 december 2026, that brings the minimum bill to $15,000. [15]

```
audit and remaining setup
$1,500 + $6,000 = $7,500

setup and 3 months of support
$7,500 + 3 × $2,500 = $15,000

setup and 12 months of support
$7,500 + 12 × $2,500 = $37,500
```

you still pay for your other software. [15] before you sign, ask who fixes the report if your sales software changes its export format.

## how do i know if a monthly plan is enough?

**an agent looking for orders every 15 minutes, day and night, would exceed n8n cloud starter’s 2,500 monthly runs.** n8n counts a whole workflow as one run, however many steps it has. [6]

```
every 15 minutes for 30 days
4 × 24 × 30 = 2,880 runs

every 20 minutes for 30 days
3 × 24 × 30 = 2,160 runs
2,500 - 2,160 = 340 runs left
```

if an order can wait five more minutes, that job fits on starter.

on manus pro, 4,000 credits won’t tell you how many reports you can finish. [4] try a report and record the credits you spend, including retries. three attempts still produce only one finished report.

## how much does it cost to run an agent through an api?

**for 2 million input tokens and 500,000 output tokens, claude sonnet 5.5 costs $9.** [11] grok 4.7 costs $7 to $14 for the same counts, depending on prompt length. [12] [17]

tokens are the small pieces of text the model reads and writes. these are the standard rates per million tokens on 28 december 2026, without caching. [11] [17]

| model | input | output |
| --- | --- | --- |
| claude sonnet 5.5 | $2 | $10 |
| grok 4.7, prompt under 200,000 tokens | $2 | $6 |
| grok 4.7, prompt of 200,000 tokens or more | $4 | $12 |

here’s how the example month works out for text alone, before credits or tax.

```
claude sonnet 5.5
2 × $2 = $4 for input
0.5 × $10 = $5 for output
$4 + $5 = $9

grok 4.7, prompts under 200,000 tokens
2 × $2 + 0.5 × $6 = $7

grok 4.7, prompts of 200,000 tokens each
2 × $4 + 0.5 × $12 = $14
```

when a grok 4.7 prompt reaches 200,000 tokens, the rates double for every token in that request. [17] a month of short requests can pass that total without triggering the higher rate.

## does my ai subscription cover the agent’s usage?

**chatgpt plus costs $20 a month and doesn’t cover openai api calls.** you can let a participating app use your plus allowance. signing in and agreeing to share that allowance are separate steps. [9]

| subscription | per month | what’s included as of 28 december 2026 |
| --- | --- | --- |
| claude pro | $20 | cowork uses your plan allowance. [8] |
| claude max | $100 | includes $100 in monthly api credits [8] |
| claude ultra | $200 | includes $200 in monthly api credits [8] |
| x subscription plus | $8 | excludes grok bot, xai’s agent app [19] |
| x subscription premium | $30 | grok bot draws on your weekly allowance. [19] |
| x subscription super | $100 | grok bot with a higher weekly allowance. [19] |
| x subscription ultra | $200 | the largest weekly allowance for grok bot. [19] |

claude prices exclude tax. subtract only the credits anthropic applies to [your api bill](https://dusk.bot/guides/claude-subscription-vs-api). [8]

the x subscription replaced standalone supergrok for new customers on 12 october 2026. existing supergrok subscribers can keep their plan. [10]

before you connect a paid account, look up your local price and your provider’s current terms for automation.

see also: [claude api pricing](https://dusk.bot/guides/claude-api-pricing), [zapier pricing](https://dusk.bot/ai-plans/zapier)

## when is it worth paying for hosting?

**skip paid hosting if your morning brief can wait until you open your laptop.** we make dusk bot, a desktop app for running ai bots. on your computer, routines pause while the machine sleeps or the app is closed. [18]

say your brief is due at 7 am. open the app at 9 am and the routine runs once. open it at 8 pm and you’ve missed it. dusk bot skips runs that are at least 12 hours late. [18]

if you need the brief at 7 am with your laptop closed, [compare hosting costs](https://dusk.bot/tools/always-on-cost). dusk cloud wakes for scheduled work. on your own server, dusk charges no hosting fee. you pay for the server, maintain it and bring your own ai. [1] [7]

here’s an example for personal use with dusk cloud plus and claude pro, before tax or extra usage. [1] [8]

```
dusk cloud plus   $20
claude pro      + $20
monthly total   = $40
```

if you already pay for claude pro, only the $20 hosting charge is new. heavy use can still exhaust your ai plan. you may need a larger plan or an api key. [1]

![The Computer panel in dusk bot marks This computer as current and offers Add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

in dusk bot’s computer settings, the tick beside **This computer** means the bots run locally.

## how much does dusk bot cost for work?

**to use dusk bot for work, you need a license at $12 a month for one person.** dusk bot is source-available. personal use on your computer includes every feature at no cost. [7] [13]

| plan | price | what it covers |
| --- | --- | --- |
| dusk cloud plus | $20 a month or $200 a year | hosting for personal use |
| dusk cloud pro | $50 a month or $500 a year | a larger machine for heavy workloads and a work license for one person |
| team license | $30 a month | two seats, no hosting |
| team with a dedicated machine | $119 a month or $1,190 a year | two seats and the machine |

the $119 team price includes the $30 license. each extra seat costs $20 a month, up to 50 people. [1] your ai provider bills you separately for paid model usage. [13]

## questions

### can i run an ai agent for free without a credit card?

yes. for personal use on your computer, dusk bot comes with free models and needs no account or card. [7] [13] openclaw and hermes agent also have free software. a paid model or rented server adds to the cost. [2] [3]

### does dusk cloud plus include a paid ai subscription?

no. dusk cloud plus costs $20 a month for hosting and comes with free models. [1] [7] if you choose a paid plan such as claude pro, your provider bills you separately. [13]

### why did my api bill cost more than the app?

the app fee can stay fixed while your agent reads and writes more text. on 28 december 2026, claude sonnet 5.5’s standard rate for output was five times its input rate. [11] look at both token counts and any credits your provider applied.

### how do i work out the cost per task?

add the app fee, hosting and ai charges for the month. count each expense once, including the cost of retries. divide by the number of usable results. to compare two plans, use the same job and currency. record how long you spend fixing each result.

## sources

1. [dusk cloud plans and hosting](https://dusk.bot/docs/dusk-cloud)
2. [openclaw software and provider fees](https://openclaw.ai/), checked 28 december 2026
3. [hermes agent and nous portal plans](https://hermes-agent.nousresearch.com/), checked 28 december 2026
4. [manus plans and monthly credits](https://manus.im/pricing), checked 12 november 2026
5. [poke plans and extra usage](https://poke.com/pricing), checked 28 december 2026
6. [n8n prices and how workflow runs count](https://n8n.io/pricing/), checked 28 december 2026
7. [dusk bot licensing and included models](https://dusk.bot/docs/faq)
8. [anthropic’s claude subscriptions and api credits](https://claude.com/pricing), checked 28 december 2026
9. [openai on chatgpt plus and separate api billing](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 28 december 2026
10. [xai’s announcement of the x subscription](https://x.ai/news/x-subscription), checked 28 december 2026
11. [anthropic’s api rates by model](https://platform.claude.com/docs/en/about-claude/pricing), checked 28 december 2026
12. [xai’s model prices](https://docs.x.ai/developers/models), checked 28 december 2026
13. [dusk bot licenses and ai billing](https://dusk.bot/docs/account-and-billing)
14. [agentmelt’s custom builds and optional maintenance](https://agentmelt.com/solutions/custom-ai-agents/), checked 28 december 2026
15. [ra digital house’s audit, setup and monthly fees](https://radigitalhouse.com/pricing.html), checked 28 december 2026
16. [anthropic on where claude cowork runs](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 28 december 2026
17. [grok 4.7 rates by prompt length](https://docs.grok.com/developers/models/grok-4.7.md), checked 28 december 2026
18. [how dusk bot handles missed routines](https://dusk.bot/docs/routines)
19. [xai’s plans that include grok bot](https://docs.x.ai/x-subscription/pricing.md), checked 28 december 2026

## read next

- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**how much does the deepseek api cost?** sunday evening can cost double in new york.](https://dusk.bot/ai-plans/deepseek)
- [**how much does hermes agent cost per month?** what the server price leaves out.](https://dusk.bot/ai-plans/hermes-agent)
- [**how much does kimi cost?** even on a yearly plan, credits reset monthly.](https://dusk.bot/ai-plans/kimi)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
