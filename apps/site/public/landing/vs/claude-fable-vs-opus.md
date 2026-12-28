---
title: "Claude Fable vs Opus: when is Fable worth twice the price?"
description: "Start with Opus for coding. See when to switch to Fable, what the same job costs on Fable 5.2 and Opus 5.6, and how Fable 5 compares with Opus 5."
url: https://dusk.bot/vs/claude-fable-vs-opus
---

# claude fable vs opus: when is fable worth twice the price?

start with claude opus for coding and everyday analysis. choose claude fable for deep research or a bug opus can't untangle even at higher effort. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/claude-fable-vs-opus#how-made)

on the api, fable 5.2 costs twice as much as opus 5.6 for the same uncached input and output. [2] the tokens in anthropic's sample coding job would cost $1 on fable and $0.50 on opus. [2]

## the short version

### pick claude fable 5.2 if

- two reports disagree on how many customers left. you need a spreadsheet that accounts for the difference. [1]
- even at `xhigh` or `max` effort, opus keeps proposing a fix that breaks another part of the app. [1]

### pick claude opus 5.6 if

- you know what the code should do. the work is changing every place that uses it. [4]
- you need to update the same report each week and the rules for counting customers are clear. [1]

## how do claude fable and opus compare?

|  | Claude Fable | Claude Opus |
| --- | --- | --- |
| current model [3] [4] | **fable 5.2**, released november 9, 2026 | **opus 5.6**, released december 21, 2026 |
| when to choose it [1] | research with conflicting evidence, or a problem opus still misses at higher effort | first choice for coding and analysis, even for jobs that take hours |
| what can go wrong [5] [6] | can stop with a list of unfinished work, especially at low or medium effort | can spend extra tokens reading more documents than the job needs |
| api input per million tokens, uncached [3] [4] | $8 | $4 |
| api output per million tokens [3] [4] | $40 | $20 |
| sample job, 50,000 uncached tokens in and 15,000 out [2] | **$1.00** | **$0.50** |
| cache reads per million tokens [3] [4] | $0.20 | $0.20 |
| default effort [7] [8] | high on the api, medium in claude code | medium on both |
| context window [3] [4] | 1 million tokens | 1 million tokens |
| maximum output per reply [3] [4] | 128,000 tokens | 128,000 tokens |
| original models [9] [10] | **fable 5** for complex analysis and images | **opus 5** for coding and everyday work |
| original models, api rates per million tokens [2] | $10 in, $50 out | $5 in, $25 out |
| original models, cache reads per million tokens [13] [14] | $1 | $0.50 |

## what is claude fable for?

anthropic built fable 5.2 for "demanding reasoning and long-horizon agentic work". [3] that might mean tracing a discrepancy back through months of records and correcting every chart it affects. a job can take hours and still suit opus 5.6. [4]

say your shop prints duplicate shipping labels. one label per order sounds like a fix. then someone buys a desk and a chair that ship in separate boxes. the chair has no label.

give opus a more precise rule. a repeat request for the same parcel should print nothing extra. a second parcel on the same order needs its own label.

if opus still gets that wrong at higher effort, give fable the order history and printer logs. [1] ask what distinguishes a retry from a new parcel. if the records only show the order number, neither model has enough information.

## how much more does fable 5.2 cost than opus 5.6?

fable adds 50 cents to the token bill in our shipping example. [2] we borrowed the token counts from anthropic's example of an hour of coding on opus 5.6. [2] for the comparison, assume fable uses exactly as many tokens.

both sums use standard api prices without caching or a batch discount. [2]

```
opus 5.6
input   50,000 × $4 / 1,000,000 = $0.20
output  15,000 × $20 / 1,000,000 = $0.30
total   $0.20 + $0.30 = $0.50

fable 5.2
input   50,000 × $8 / 1,000,000 = $0.40
output  15,000 × $40 / 1,000,000 = $0.60
total   $0.40 + $0.60 = $1.00

extra   $1.00 - $0.50 = $0.50
```

one fable attempt would cost as much as two full opus attempts at that size. if a short follow-up gets opus to the right fix, opus still costs less.

anthropic's sample bill also includes a charge for running the agent. [2] the sums above cover tokens alone. count the time charge separately if you [budget for a managed agent](https://dusk.bot/guides/how-much-does-an-ai-agent-cost).

## what about opus 5 vs fable 5?

between the original models, opus 5 is the better buy for coding. anthropic put opus 5 close to fable 5 at half the price. [10] fable 5 stood out for jobs like reading precise values off a chart or changing code across a large project. [9]

one place the old comparison still matters is a recurring job that reads the same files. a cache read on fable 5 costs twice as much as on opus 5. [2] on fable 5.2 and opus 5.6, that price gap disappears. [2]

`claude-fable-5` and `claude-opus-5` still point to the original models. [13] [14] both are legacy, so they won't get updates. anthropic still lists both as active and hasn't set a retirement date for either. [11]

see also: [claude sonnet vs opus](https://dusk.bot/vs/claude-sonnet-vs-opus), [claude vs claude code](https://dusk.bot/vs/claude-vs-claude-code)

## which should i use in claude code?

start with opus 5.6 for a code change, even a large one. [1] if opus keeps opening files after it has enough evidence, narrow the search. [6] for the label bug, point it to the print queue and the code that retries failed requests.

before you switch to fable, look at the effort setting. claude code defaults to medium for both models unless you or your organization choose another level. [8] the api defaults to high for fable. [7] if fable stops with a list of tasks left to do, raising effort to high can help. [5]

check your [claude code plan](https://dusk.bot/ai-plans/claude-code), too. on pro and standard team seats, fable always runs on paid usage credits, even when you have included usage left. [12] max, ultra and premium team seats include fable for up to half the weekly limit. [12] the model picker shows a notice when fable needs credits. [8]

## how we checked

we read anthropic's model guides, release notes and prices on 28 december 2026. the shipping example illustrates the rates. actual token counts depend in part on how much effort each model spends thinking and calling tools. [7]

## questions

### does fable always cost twice as much as opus?

no. fable 5.2 and opus 5.6 both charge $0.20 per million tokens read from cache. [2] storing the text in the first place costs extra. [2] enter [your own token counts](https://dusk.bot/ai-plans/api-or-plan) and change the share of cached input to see how much you save.

### does fable give me more room for a large codebase?

no. fable 5.2 and opus 5.6 each fit 1 million tokens in context. [3] [4] neither charges a higher rate as the window fills. [2]

### can fable pick up where opus left off?

partly. on the api, fable 5.2 can read the conversation you send along. the api drops opus 5.6's internal reasoning when you switch to fable, though it can carry fable's reasoning over to opus. [5] ask opus for a short note on what it ruled out before you switch.

## sources

1. [anthropic on choosing between opus and fable](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model), checked 28 december 2026
2. [claude api pricing and the worked coding example](https://platform.claude.com/docs/en/about-claude/pricing), checked 28 december 2026
3. [anthropic on claude fable 5.2](https://platform.claude.com/docs/en/models/fable-5-2/overview), checked 28 december 2026
4. [anthropic on claude opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/overview), checked 28 december 2026
5. [what changed in fable 5.2, including unfinished work and model switches](https://platform.claude.com/docs/en/models/fable-5-2/whats-new-fable-5-2), checked 28 december 2026
6. [what changed in opus 5.6, including research habits](https://platform.claude.com/docs/en/models/opus-5-6/whats-new-opus-5-6), checked 28 december 2026
7. [anthropic's recommended effort levels on the api](https://platform.claude.com/docs/en/build-with-claude/effort), checked 28 december 2026
8. [claude code model choices, effort and usage credits](https://code.claude.com/docs/en/model-config), checked 28 december 2026
9. [anthropic's fable 5 announcement](https://www.anthropic.com/news/claude-fable-5-mythos-5), checked 28 december 2026
10. [anthropic's opus 5 announcement](https://www.anthropic.com/news/claude-opus-5), checked 28 december 2026
11. [anthropic's list of active and retiring models](https://platform.claude.com/docs/en/about-claude/model-deprecations), checked 28 december 2026
12. [claude help on which plans include fable](https://support.claude.com/en/articles/15424964-claude-fable-models-on-your-plan), checked 28 december 2026
13. [claude docs: claude fable 5](https://platform.claude.com/docs/en/models/fable-5/overview), checked 28 december 2026
14. [claude docs: claude opus 5](https://platform.claude.com/docs/en/models/opus-5/overview), checked 28 december 2026

## read next

- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**claude vs gemini** both can read a photo. one can make it.](https://dusk.bot/vs/claude-vs-gemini)
- [**grok vs claude** one coding hour, two api bills.](https://dusk.bot/vs/grok-vs-claude)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
