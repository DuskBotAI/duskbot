---
title: "GPT-5.6 Sol vs Claude Fable 5 and what they cost now"
description: "See where GPT-5.6 Sol and Claude Fable 5 still run, what replaced them, and how their API prices compare with GPT-6.3 Astra and Claude Fable 5.2."
url: https://dusk.bot/vs/gpt-5-6-sol-vs-fable-5
---

# gpt-5.6 sol vs claude fable 5

gpt-5.6 sol and claude fable 5 have replacements, but both models still run via api. [4] [2] pick sol for lower rates or fable for long jobs in claude code. [22] [6]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/gpt-5-6-sol-vs-fable-5#how-made)

codex switches affected sol chats to gpt-6.2 sol. [1] anthropic recommends fable 5.2. [2] fable 5.2 and openai's flagship gpt-6.3 astra start at $8 per million input tokens and $40 per million output tokens. [3] [8]

## the short version

### pick gpt-5.6 sol if

- you send small patches for review. up to 272,000 input tokens per request, sol charges half what fable 5 does for uncached input. [22] [2]
- you want to turn reasoning off for routine work. sol accepts `none` for reasoning effort. fable 5 always uses adaptive thinking. [17] [2]

### pick claude fable 5 if

- you already pay for claude max or ultra and have fable usage left. you can spend it on the original fable 5 in claude code. [5]
- your app uses fable 5 to force a specific tool call. you'll need to change that before moving to fable 5.2. [7]

## how much do the old and new models cost?

of these four models, gpt-5.6 sol has the lowest base rates. [22] [19] claude fable 5.2 has the lowest input and output rates above 272,000 input tokens. [22] [19] prices are standard api rates in us dollars per million text tokens.

|  | GPT-5.6 Sol | Claude Fable 5 | GPT-6.3 Astra | Claude Fable 5.2 |
| --- | --- | --- | --- | --- |
| status today [1] [2] [3] | codex switches affected chats to gpt-6.2 sol | still active. anthropic recommends fable 5.2 | openai's current flagship | the current fable model |
| input per million (up to 272,000 input tokens) [22] [2] [8] | $5 | $10 | $8 | $8 |
| output per million (up to 272,000 input tokens) [22] [2] [8] | $30 | $50 | $40 | $40 |
| long requests, per million [22] [19] | over 272,000 input tokens: $10 input and $45 output | same price across the whole 1 million token window | over 272,000 input tokens: $16 input and $60 output | same price across the whole 1 million token window |
| cache reads per million (up to 272,000 input tokens) [22] [2] [8] | $0.50 | $1 | $0.40 | $0.20 |
| when to pick it [17] [6] [18] [19] | short code reviews with reasoning off | long coding jobs on an existing claude plan | work that needs audio input | large code reviews without a higher rate for long prompts |
| where you can use it [2] [4] [5] [8] | openai api. chatgpt and codex for accounts that kept access, including daybreak blue | claude apps, claude code, claude api, amazon bedrock, google cloud, microsoft foundry. the apps require a paid plan | openai api, codex and eligible chatgpt accounts on plus, pro, business, enterprise or edu | claude apps, claude code, claude api, amazon bedrock, google cloud, microsoft foundry. the apps require a paid plan |
| model id on the maker's api [17] [2] [18] [8] | gpt-5.6-sol | claude-fable-5 | gpt-6.3-astra | claude-fable-5-2 |
| api context window [17] [2] [18] [8] | 1.05 million tokens | 1 million tokens | 1.05 million tokens | 1 million tokens |
| maximum output per reply [17] [2] [18] [8] | 128,000 tokens | 128,000 tokens | 128,000 tokens | 128,000 tokens |

see also: [claude fable vs opus](https://dusk.bot/vs/claude-fable-vs-opus), [claude fable 5: price and limits](https://dusk.bot/models/claude-fable-5)

## is gpt-5.6 sol cheaper than fable 5 for a large codebase?

yes, for the same token counts. above 272,000 input tokens, gpt-5.6 sol and fable 5 charge the same for uncached input. [22] [19] sol's lower output rate makes the difference.

openai counts cached input toward that cutoff. once you cross it, gpt-5.6 sol and gpt-6.3 astra double the input rate for the entire request. the output rate rises by half. [22] neither fable model raises rates for long requests. [19]

our example is one code review with 300,000 input tokens and 2,000 billed output tokens per model. we leave out tool fees, batch discounts and caching. all four models charge more to write to the cache than for uncached input. [22] [19] at these rates, a penny separates the older models. [22] [19]

```
input    300,000 / 1,000,000 = 0.300 million
output     2,000 / 1,000,000 = 0.002 million

gpt-5.6 sol
input    0.300 × $5 × 2     = $3.00
output   0.002 × $30 × 1.5  = $0.09
total    $3.00 + $0.09      = $3.09

claude fable 5
input    0.300 × $10        = $3.00
output   0.002 × $50        = $0.10
total    $3.00 + $0.10      = $3.10

gpt-6.3 astra
input    0.300 × $8 × 2     = $4.80
output   0.002 × $40 × 1.5  = $0.12
total    $4.80 + $0.12      = $4.92

claude fable 5.2
input    0.300 × $8         = $2.40
output   0.002 × $40        = $0.08
total    $2.40 + $0.08      = $2.48
```

if a review only needs the changed files, leave the rest of the repository out. even the reply costs less if that brings the request back under openai's cutoff. [22]

## why did gpt-5.6 sol disappear from codex?

openai removed gpt-5.6 sol from the [codex](https://dusk.bot/ai-plans/codex) picker for most users on 2 december 2026. [1] on 23 december, codex began switching affected threads to gpt-6.2 sol. the switch happens on your next message if your chatgpt account has access. [1] [4]

in chatgpt, an affected chat continues at the same thinking level with the latest model available to you. daybreak blue accounts keep access to gpt-5.6 sol. [4]

the openai api still accepts `gpt-5.6-sol`. the shorter name `gpt-5.6` also points to sol. [17] if your app sends `none` for reasoning effort, the gpt-6.2 sol api will reject the request. [9]

## can i still pick fable 5 in claude code?

yes. claude code supports fable 5 from version 2.1.170 and fable 5.2 from 2.1.321. [5] in current versions, `fable` defaults to fable 5.2. claude apps gateway sessions still use fable 5 for that name. [6]

your [claude plan](https://dusk.bot/ai-plans/claude) sets the same billing rules for both versions. [5]

- on pro, you pay with usage credits from the first request. standard seats on team and seat-based enterprise also need credits. on seat-based enterprise, your organization must enable them. [5]
- max and ultra include fable for up to half your weekly allowance. premium seats on team and seat-based enterprise get the same share. after that, continuing on fable costs usage credits. [5]
- usage-based enterprise pays [standard api rates](https://dusk.bot/guides/claude-api-pricing). team and enterprise owners decide which models you can select. [5]

## which model should i use for coding?

keep gpt-5.6 sol for short reviews if it already catches the bugs you care about. for a change that takes several sittings in claude code, start with fable 5.2. [8] [6]

compare what you spend to get a patch you can merge, including retries. both apis charge for thinking as output, even when the reply looks short. [10] [11] gpt-5.6 sol defaults to medium effort on the api. fable 5 defaults to high. [17] [23]

fable 5.2 returns a 400 error when `tool_choice` forces a call with `any` or `tool`. [7] if you only forced a call to get valid json, anthropic recommends structured output instead. [7]

if you pay by subscription, compare [what claude code and codex include](https://dusk.bot/ai-plans/claude-code-vs-codex) before budgeting by the token.

see also: [gpt-5.6 sol by the numbers](https://dusk.bot/models/gpt-5-6-sol)

## where does my code go if i use the api?

openai stores eligible api content in the region you select for your project. supported regions include the us and europe. [12] openai doesn't train its foundation models on api data by default. openai may use some customers' requests to train systems that detect abuse. [13]

anthropic stores direct claude api data in the us and can process requests elsewhere. [14] anthropic leaves api content out of model training by default. [15] fable 5 and 5.2 require 30 days of retention unless your organization qualifies for an exception. [16]

## how we checked

we read the makers' model cards, pricing tables and retirement notices on 28 december 2026. the example gives each model the same token counts so you can see what the rates alone change. the totals say nothing about which model finds more bugs.

## questions

### is claude fable 5 shutting down in june 2027?

anthropic hasn't scheduled a shutdown. 9 june 2027 is the earliest anthropic could retire fable 5 on platforms it operates. [24] amazon bedrock and google-managed deployments follow their own schedules. [24]

### can gpt-5.6 sol take a million input tokens?

no. gpt-5.6 sol and gpt-6.3 astra each cap input at 922,000 tokens, even though each has a context window of 1.05 million tokens. [17] [18]

### can i send a recording straight to sol or fable 5?

no. gpt-5.6 sol and claude fable 5 accept text and images. [17] [2] for audio, gpt-6.3 astra accepts a recording directly through the responses api. [18]

### can i get sol or fable 5 with a personal subscription in the us?

a paid chatgpt plan alone won't restore gpt-5.6 sol. [4] claude pro offers fable 5 with paid usage credits. [5] claude requires you to be at least 18 and in a supported country. [20] in the us, chatgpt starts at 13 with parental permission for anyone under 18. [21]

## sources

1. [openai's replacement for gpt-5.6 sol in codex](https://learn.chatgpt.com/docs/models), checked 28 december 2026
2. [anthropic's fable 5 reference and recommended upgrade](https://platform.claude.com/docs/en/models/fable-5/overview), checked 28 december 2026
3. [openai's current flagship and api models](https://developers.openai.com/api/docs/models), checked 28 december 2026
4. [openai on model access in chatgpt and codex](https://help.openai.com/en/articles/20001354-gpt-6-and-other-models-in-chatgpt), checked 28 december 2026
5. [anthropic on fable access, usage credits and claude code versions](https://support.claude.com/en/articles/15424964-claude-fable-models-on-your-plan), checked 28 december 2026
6. [how claude code chooses a fable model](https://code.claude.com/docs/en/model-config), checked 28 december 2026
7. [anthropic's guide to moving from fable 5 to fable 5.2](https://platform.claude.com/docs/en/models/fable-5-2/migration-guide), checked 28 december 2026
8. [anthropic's fable 5.2 reference](https://platform.claude.com/docs/en/models/fable-5-2/overview), checked 28 december 2026
9. [openai's gpt-6.2 sol reasoning settings](https://developers.openai.com/api/docs/models/gpt-6.2-sol), checked 28 december 2026
10. [how openai bills reasoning tokens](https://developers.openai.com/api/docs/guides/reasoning), checked 28 december 2026
11. [how anthropic counts thinking tokens](https://platform.claude.com/docs/en/build-with-claude/context-windows), checked 28 december 2026
12. [openai api storage regions](https://developers.openai.com/api/docs/guides/data-residency), checked 28 december 2026
13. [openai on api data and model training](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance), checked 28 december 2026
14. [where anthropic stores and processes api data](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 28 december 2026
15. [anthropic on commercial data and model training](https://privacy.claude.com/en/articles/7996885-how-do-you-use-personal-data-in-model-training), checked 28 december 2026
16. [claude api retention requirements for fable](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention), checked 28 december 2026
17. [openai's gpt-5.6 sol model card](https://developers.openai.com/api/docs/models/gpt-5.6-sol), checked 28 december 2026
18. [openai's gpt-6.3 astra model card](https://developers.openai.com/api/docs/models/gpt-6.3-astra), checked 28 december 2026
19. [anthropic's standard and long request prices](https://platform.claude.com/docs/en/about-claude/pricing), checked 28 december 2026
20. [anthropic's age and location requirements for claude](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 28 december 2026
21. [openai's age and parental permission rules for chatgpt](https://help.openai.com/en/articles/8313401-is-chatgpt-safe-for-all-ages), checked 28 december 2026
22. [openai docs: pricing](https://developers.openai.com/api/docs/pricing), checked 28 december 2026
23. [claude docs: effort](https://platform.claude.com/docs/en/build-with-claude/effort), checked 28 december 2026
24. [claude docs: model deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations), checked 28 december 2026

## read next

- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**claude opus 5 vs opus 4.8** same rates, different ways to spend tokens.](https://dusk.bot/vs/claude-opus-5-vs-opus-4-8)
- [**claude sonnet vs opus** what would a wrong answer cost you?](https://dusk.bot/vs/claude-sonnet-vs-opus)
- [**claude vs claude code** one account, shared limits, different access.](https://dusk.bot/vs/claude-vs-claude-code)
- [**claude vs gemini** both can read a photo. one can make it.](https://dusk.bot/vs/claude-vs-gemini)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
