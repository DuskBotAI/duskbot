---
title: "Claude Sonnet vs Opus for coding, with costs and plan limits"
description: "Choose by what a wrong answer would cost. Compare one coding hour on Sonnet, Opus and Haiku and see how fast each uses up your Claude plan."
url: https://dusk.bot/vs/claude-sonnet-vs-opus
---

# claude sonnet vs opus

pick claude sonnet when a mistake is easy to spot and cheap to fix. pick claude opus when a wrong answer could slip through review and cost you a customer.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/claude-sonnet-vs-opus#how-made)

for repetitive jobs you can verify automatically, haiku is the fastest of the three. [1] [5] sonnet costs half as much as opus for the same input and output on the api. [2]

## the short version

### pick claude sonnet if

- you can show it a failing test and say exactly what should pass. [1]
- you've settled the design and want quick edits while you work. [3]

### pick claude opus if

- you need to trace what else might break before you change how a system works. [1]
- you'll leave claude coding for hours and a bad assumption could waste the whole run. [12]

## how do sonnet, opus and haiku compare?

|  | Sonnet 5.6 | Opus 5.6 | Haiku 5.5 |
| --- | --- | --- | --- |
| our pick when [1] [3] | you can reproduce a bug and verify the fix | a design mistake could force a rewrite | you need to extract a field from many files |
| example coding hour on the api (50,000 uncached tokens in, 15,000 out) [2] | $0.25 | $0.50 | $0.0125 |
| plan usage per turn in claude code [3] | more than haiku, less than opus | can use several times as much as sonnet | least of the three |
| where it falls short [4] [5] | at low effort it does less to verify its work | slower to reply than sonnet or haiku | at low effort it can skip a search or quit early on a long task |
| base api price per million input tokens [13] [12] [14] | $2 | $4 | $0.10 |
| base api price per million output tokens [13] [12] [14] | $10 | $20 | $0.50 |
| long prompts, per million tokens [2] | same price across the whole 1 million token window | same price across the whole 1 million token window | over 100,000 tokens: $0.50 input and $2.50 output |

see also: [claude fable vs opus](https://dusk.bot/vs/claude-fable-vs-opus), [claude vs claude code](https://dusk.bot/vs/claude-vs-claude-code)

## when is opus worth it for coding?

use opus to look for costly mistakes your usual tests would miss. the easiest line to write can do the most damage.

let sonnet rebuild a whole checkout screen if you can compare it with the design. ask opus to review the one line that retries a payment after a timeout. what stops a second charge if the first payment went through and only the reply got lost?

neither model can sign off on that change for you. a test can pass because it shares the code's bad assumption. write down what must stay true before you ask claude for the fix.

## how much faster does opus use up my claude plan?

anthropic's rough guide for claude code puts opus at several times sonnet's usage per turn. [3] haiku uses the least. there's no fixed percentage per coding hour. longer chats, more tool calls and higher effort can all use up your allowance faster. [6]

on pro and max, chat and claude code share [session and weekly limits](https://dusk.bot/ai-plans/claude-limits). [15] the session resets five hours after your first message. [15] the weekly reset has its own day and time. [15]

to see how long you have left, open usage in claude's settings. [6] note both percentages before and after an hour with one model. keep other sessions idle. do the math for each bar that went up without a reset.

```
points used in an hour = end percentage - start percentage
points left = 100 - end percentage
hours left at this pace = points left ÷ points used in an hour
```

compare each estimate with that bar's reset time. if the session bar will reset before it fills, the weekly limit could still stop you. to compare models, keep the work and effort level similar.

december can give you a misleading estimate. from 21 december 2026 until 4 pm pacific on 3 january 2027, eligible accounts use both allowances at half the usual rate. [7] on pro and max, you qualify if you opened your account before 10 am pacific on 21 december. the offer excludes api calls and usage credits. [7]

## what does an hour of coding cost on the claude api?

sonnet costs 25 cents for the tokens in anthropic's example hour. [2] the api bill depends on how much claude reads and writes.

anthropic's example uses 50,000 input tokens and 15,000 output tokens. [2] our comparison holds those counts steady across models. we use the [standard api rates](https://dusk.bot/guides/claude-api-pricing) without caching or batch discounts.

```
input in millions  = 50,000 ÷ 1,000,000 = 0.05
output in millions = 15,000 ÷ 1,000,000 = 0.015

sonnet input  = 0.05 × $2 = $0.10
sonnet output = 0.015 × $10 = $0.15
sonnet total  = $0.10 + $0.15 = $0.25

opus input  = 0.05 × $4 = $0.20
opus output = 0.015 × $20 = $0.30
opus total  = $0.20 + $0.30 = $0.50

haiku input  = 0.05 × $0.10 = $0.005
haiku output = 0.015 × $0.50 = $0.0075
haiku total  = $0.005 + $0.0075 = $0.0125

sonnet with a full retry = $0.25 + $0.25 = $0.50
```

one full retry at the same size wipes out sonnet's saving over opus. a short correction still leaves you ahead.

haiku's higher rate kicks in when a single request passes 100,000 input tokens. cached tokens count toward that threshold. the higher rate applies to the whole request, including the reply. earlier requests keep their original price. [2]

## can i use opus to plan and sonnet to code?

yes. [claude code](https://dusk.bot/ai-plans/claude-code) can switch for you if you have access to both models. enter this at the claude code prompt, then use plan mode for the design. opus handles the plan and sonnet takes over when you leave plan mode. [8]

from the docs, read 28 december 2026. [3]

```
/model opusplan
```

settle the design before you switch. each model has its own cache. every time you switch, the next request reads the conversation again without the discount for reusing earlier text. [9]

## how we checked

we read anthropic's pricing and usage guides on 28 december 2026. we left the $0.08 managed agent runtime fee out of anthropic's example to compare token costs alone. [2] the plan comparison uses anthropic's guidance per turn. api dollars don't translate into a fixed share of your plan. [3] [10]

## questions

### do i need a different plan for opus and sonnet?

no. anthropic includes both sonnet 5.6 and opus 5.6 on all paid [claude plans](https://dusk.bot/ai-plans/claude). sonnet 5.6 is also the default on the free plan. [11]

### does opus fit more code than sonnet?

no. sonnet 5.6 and opus 5.6 each have an api context window of 1 million tokens. [5] that tells you how much claude can consider at once. it says nothing about how many turns you have left on your plan. [15]

### can i switch to sonnet after i hit my opus limit?

yes, if the warning names opus alone. switching models won't restore a shared session or weekly allowance. [10] if you turn on usage credits and have a balance, further work costs extra at standard api rates until your limit resets. [16]

## sources

1. [anthropic's guide to choosing a model](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model), checked 28 december 2026
2. [claude api prices and anthropic's coding hour](https://platform.claude.com/docs/en/about-claude/pricing), checked 28 december 2026
3. [claude help on model choice and usage per turn](https://support.claude.com/en/articles/14552983-models-usage-and-limits-in-claude-code), checked 28 december 2026
4. [anthropic's effort recommendations for each model](https://platform.claude.com/docs/en/build-with-claude/effort), checked 28 december 2026
5. [claude models, response speed and context windows](https://platform.claude.com/docs/en/models/overview), checked 28 december 2026
6. [claude help on reading your usage bars](https://support.claude.com/en/articles/9797557-usage-limit-best-practices), checked 28 december 2026
7. [claude's 2026 holiday usage offer](https://support.claude.com/en/articles/19096155-holiday-2026-usage-promotion), checked 28 december 2026
8. [claude code model settings and plan mode](https://code.claude.com/docs/en/model-config), checked 28 december 2026
9. [claude code prompt caching when you switch models](https://code.claude.com/docs/en/prompt-caching), checked 28 december 2026
10. [claude code costs and limit messages](https://code.claude.com/docs/en/costs), checked 28 december 2026
11. [anthropic's sonnet 5.6 and opus 5.6 release and availability](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6), checked 28 december 2026
12. [claude docs: claude opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/overview), checked 28 december 2026
13. [claude docs: claude sonnet 5.6](https://platform.claude.com/docs/en/models/sonnet-5-6/overview), checked 28 december 2026
14. [claude docs: claude haiku 5.5](https://platform.claude.com/docs/en/models/haiku-5-5/overview), checked 28 december 2026
15. [claude help: how usage and length limits work](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 28 december 2026
16. [claude help: usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 28 december 2026

## read next

- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**claude vs gemini** both can read a photo. one can make it.](https://dusk.bot/vs/claude-vs-gemini)
- [**grok vs claude** one coding hour, two api bills.](https://dusk.bot/vs/grok-vs-claude)
- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
