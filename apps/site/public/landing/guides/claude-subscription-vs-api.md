---
title: "Claude plan vs API costs: prices and worked examples"
description: "Current Claude Pro, Max and Ultra prices, Sonnet and Opus API rates, and clearly labelled calculations for three invented workloads."
url: https://dusk.bot/guides/claude-subscription-vs-api
---

# claude plan vs api: compare the bill you will pay

**already paying for max? you may already have the api credits you need.** as of 12 november 2026, claude pro is $20/month, max $100 and ultra $200 before tax.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/guides/claude-subscription-vs-api#how-made)

sonnet 5.5 api costs $2 per million input units and $10 per million output units. add your actual usage, subtract applied credits, and compare the bill under the current access terms.

## what the plan and api prices cover

**put the included credits beside the monthly price.** anthropic lists these prices before tax as of 12 november 2026. [1]

| plan | price | what matters here |
| --- | --- | --- |
| pro | $20 billed monthly | annual billing costs $200 up front, shown as $17/month |
| max | $100/month | 5x pro usage; $100 monthly api credits |
| ultra | $200/month | 10x pro weekly usage; $200 monthly api credits |

the $200 plan is now ultra. older comparisons may still call it max. pro, max and ultra include claude code plus the web, desktop and mobile apps. [1] [2]

the api charges for incoming and outgoing text separately. rates per million text units on the same date: [3]

- sonnet 5.5: $2 input, $10 output
- opus 5.5: $4 input, $20 output

output costs more. pricing everything at the input rate makes your estimate look pleasantly wrong.

see also: [claude cowork pricing](https://dusk.bot/guides/claude-cowork-pricing)

## three invented bills, with the sums shown

**see how a $3 api job becomes $36, then $72.** these are invented workloads, not typical usage. the sums cover only the stated input and output, before credits and other charges. [3]

**small sonnet workload.**

```
1 million input units x $2 = $2
0.1 million output units x $10 = $1
$2 + $1 = $3
```

that's below pro's $20 price. pro still has its own usage limits. [1] [3]

**larger sonnet workload.**

```
8 million input units x $2 = $16
2 million output units x $10 = $20
$16 + $20 = $36
```

now raw api use exceeds $20. find out whether the job fits pro's limits before assuming the plan is cheaper. [3]

**the same amounts on opus.**

```
8 million input units x $4 = $32
2 million output units x $20 = $40
$32 + $40 = $72
```

same text counts, different model, twice the subtotal. [3] keep input and output separate, then apply credits and billing terms.

## credits can change what you owe

**your credits can cover the api bill before you pay another dollar.** as of 12 november 2026, max lists $100 monthly api credits; ultra lists $200.

anthropic's support update of 7 october 2026 says max, ultra and team include monthly api credits. signed-in agent sdk and `claude -p` still draw from plan limits. [4]

keep four lines apart:

- the plan payment
- included credits
- raw api usage
- the balance beyond credits

use the credits the provider actually applied. already paying for max? those may cover the job. buying a plan just for this work? count its whole price.

## read the sign-in terms before choosing

**choose a route the provider lets you use before pricing it.** as of 12 november 2026, anthropic describes sign-in to unmodified claude code. it restricts developers handling sign-ins and reserves usage-credit billing for certain third-party tools. [5] [6]

read your provider's current terms. they don't rule on a particular app here. the [sign-in overview](https://dusk.bot/use-your-ai-subscription) explains the routes; the [dated log](https://dusk.bot/guides/apps-that-use-your-ai-subscription) shows which rule came first.

## count hosting only when the job needs it

**add hosting only when your laptop needs to be off.** dusk's ai usage stays on your provider bill. personal use on your own computer is free. cloud plus costs $20/month; pro costs $50/month. that buys the computer; ai usage stays separate. [7]

put the machine in the [always-on calculator](https://dusk.bot/tools/always-on-cost) and other costs in the [agent cost guide](https://dusk.bot/guides/how-much-does-an-ai-agent-cost).

see also: [claude code around the clock](https://dusk.bot/run-claude-code-24-7)

![The Models screen in dusk bot's settings, with ChatGPT, Claude, Grok, Cursor and GitHub Copilot connected, and Gemini, OpenRouter and a local model still to connect.](https://dusk.bot/art/shots/models.webp?v=bb23963d)

settings, models: connect the ai accounts you already have.

## try it in 2 minutes

1. open your provider's usage and billing records
2. note the model, input, output and credits applied
3. compare the full monthly cost with the plan you would actually buy

## mistakes people make

**charging all text at the cheaper input rate**

count output separately. its rate is higher in these examples.

**adding a raw api bill after credits already covered it**

use the balance actually due after applied credits.

**assuming a $20 workload fits the $20 plan**

read the plan limits. dollars do not map to a fixed text allowance.

## questions

### is claude max cheaper than the api?

**sometimes, depending on usage and credits.** as of 12 november 2026, max costs $100/month with $100 monthly api credits. compare your real bill, not an invented text allowance. [1]

### does claude code need api-key billing?

**not always.** as of 12 november 2026, anthropic includes claude code with pro, max and ultra. api-key access is another route. the method and its terms decide billing. [2] [5]

### what should i measure before choosing?

**record input and output separately.** note the model and credits actually applied. for plan sign-in, inspect the provider's usage limits. there is no fixed price for one unit of agent work.

## sources

1. [anthropic: individual plan pricing](https://claude.com/pricing), checked 12 november 2026
2. [anthropic: claude code with paid plans](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-or-max-plan), checked 12 november 2026
3. [anthropic: api pricing](https://platform.claude.com/docs/en/about-claude/pricing), checked 12 november 2026
4. [anthropic: agent sdk and credits](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan), checked 12 november 2026
5. [anthropic: code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 12 november 2026
6. [anthropic: login and usage credits](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 12 november 2026
7. [dusk bot: cloud and ai costs](https://dusk.bot/docs/dusk-cloud)

## read next

- [**ai employees: what can one really do for you?** jobs worth handing over, and the real bill.](https://dusk.bot/ai-employees)
- [**scheduled ai tasks: which app, how many, and what it costs** four schedulers and their real limits.](https://dusk.bot/scheduled-ai-tasks)
- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**openclaw hosting or a different cloud bot app?** the host is only part of the bill.](https://dusk.bot/alternatives/openclaw-hosting)
- [**spot a real price change on a competitor’s pricing page** hold the terms steady before comparing prices.](https://dusk.bot/routines/competitor-pricing-page-check)
- [**hear about the competitor changes worth your monday** old wording, new wording, a source.](https://dusk.bot/use-cases/competitor-monitoring)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
