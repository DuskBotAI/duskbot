---
title: "Grok 5 release date: what's confirmed and what isn't"
description: "Grok 5 has no confirmed release date. See which model Musk meant by “after Christmas” and how to find the latest Grok in chat and the API."
url: https://dusk.bot/guides/grok-5-release-date
---

# when is grok 5 coming out?

as of 29 december 2026, grok 5 has no release date. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/grok-5-release-date#how-made)

elon musk's latest hint came on 10 november, when he said it should beat claude opus 5.5, “maybe” in 2 or 3 months. [7] that points to january or february 2027. he missed an earlier target of early 2026. [6] on 24 december he promised a beta of grok 4.8 “shortly after christmas”. [4] grok 4.7 was still the newest model in spacexsi's docs when we checked early on 29 december. [5]

## which grok dates led to a public release?

the dates below are when someone spoke or published an update. if you're building an app, look for an api release. if you use grok in your browser, look for a chat mode.

| date | what was said | by whom | what happened |
| --- | --- | --- | --- |
| nov 2025 [6] [2] | grok 5 in early 2026 | musk at baron capital | the target passed without a launch |
| 6 jan 2026 [3] | grok 5 in training | xai | no release date in the announcement |
| 4 aug 2026 [15] [13] | grok 5 “should be out before the end of this year” | musk on spacex's earnings call | no public release or exact date as of 29 december [1] [2] |
| 14 sep 2026 [11] [2] | 4.7, 4.8 and 4.9 before 5 | musk on x | 4.7 reached the api that month |
| 3 oct 2026 [1] | grok 4.7 on the web | spacexsi | available in expert mode |
| 10 nov 2026 [7] [12] | grok 5 “maybe” passes opus 5.5 in 2 or 3 months | musk on x | the window runs from 10 january to 10 february 2027 |
| 15 nov 2026 [6] | 4.8 in grok bot | user reports summarized by grokshelf | musk described several beta versions on 19 nov |
| 24 dec 2026 [4] [8] | 4.8 beta after christmas | musk on x | 4.8 preview scores followed on 27 dec |

see also: [grok vs chatgpt](https://dusk.bot/vs/grok-vs-chatgpt)

## what has spacexsi confirmed about grok 5?

**the word “currently” in the company's announcement refers to 6 january 2026.** [3]

open the [series e announcement](https://x.ai/news/series-e) and find `grok 5 is currently in training`. the company still used the name xai when it published that update. [3] its developer notes now use spacexsi. [2]

the announcement names colossus i and ii in a paragraph about data centers. it doesn't say which one trained grok 5 or how far training had progressed. [3]

you can also find a september date on that same announcement. scroll down to **latest news**. the 21 september headline links to a separate story about grok 4.7. [3]

## what did musk mean by “2 or 3 months”?

**someone asked musk how grok 4.8 compared with claude opus 5.5.** his answer on 10 november covered two versions of grok. [7]

musk said 4.8 fell short of opus 5.5. he used the word “maybe” when discussing how long grok 5 might take to beat it. [7] he gave no date for opening grok 5 to the public. [7] count forward from 10 november and you land between 10 january and 10 february 2027.

there's another problem with working forward from his earlier dates. musk changed which model he wanted to release as grok 4.8. on 24 december he chose the model he'd previously called grok 4.9. [4]

he left open which model would take the 4.9 name. [4] that makes the old gap between 4.8 and 4.9 a poor basis for dating grok 5.

## which december reports are about grok 5?

**the 20-day training estimate and the 56.8 benchmark score concern different models.** [9] [8]

- **reported by tesla north on 25 december.** musk estimated about 20 days to train a model he described as having 3.6 trillion parameters. [9] on 22 december he'd described its job as teaching and grading other models. he didn't call it grok 5. [10]
- **reported by tesla north on 27 december.** the 56.8 score came from musk's chart for grok 4.8. tesla north couldn't find 4.8 on the public artificial analysis leaderboard that morning. [8]
- **reported by wccftech on 28 december.** a tipster on x said grok 4.8 would likely arrive on tuesday 29 december. [14] that tip isn't about grok 5. spacexsi's release notes had no grok 4.8 entry when we checked early that day. [1] [2]
- **rumor about grok 5.** in a post updated on 7 december, geo toolbox describes the 1.5 million token context window as an estimate. [11] the maker's model table has no grok 5 entry to back that number. [5]

if you're planning to send a long document through the api, use the context column for the model you'll call. grok 4.7 has a 500k token window there. [2] once your prompt reaches 200k tokens, the higher rates apply to every token in that request. [5]

## where can i use the newest grok today?

**open [grok.com](https://grok.com), open the model menu in the message box and choose expert.** that's the mode spacexsi names for grok 4.7. [1]

on a mac, `Cmd+/` opens the model picker. [1] you can also press `shift+tab` in the message box to cycle through modes. [1]

if you see **fast**, your plan matters. the 3 october release note says paid subscribers get grok 4.7 in fast mode. it doesn't name the model behind fast for everyone else. [1]

for an api request, copy this field into the request body. [2]

```
"model": "grok-4.7"
```

there's a naming trap here. **grok 4.7 fast** is a separate option in grok build. spacexsi doesn't offer that option through the public api. [2]

it uses the same model at twice the standard token rates, or 1.5 times the long-context rates. [2] spacexsi bills you through your grok build plan. [2]

## how will i know when grok 5 is out?

**look for a release note that names the product you use.** the web app and the api have separate release records. [1] [2]

1. **for chat**, open the [grok changelog](https://grok.com/product/grok/changelog) and select **grok**. early on 29 december, the header said 20 december 2026 and the grok tab itself said 3 october 2026. [1] read the date beside the model announcement.
2. **for your account**, find the mode the announcement names. open the picker and see whether you can select it. the 4.7 announcement shows why a mode name matters even when you're looking for a version number. [1]
3. **for developers**, find `grok 5` in the [api release notes](https://docs.grok.com/developers/release-notes.md). then look under **text api pricing** in the [models list](https://docs.grok.com/developers/models.md). copy the exact model name from there before changing your request. [2] [5]

see also: [grok heavy](https://dusk.bot/guides/grok-heavy)

## why does grok give me an old release date?

**grok 4.7's knowledge cutoff is may 2026.** [5] an api request needs a search tool to bring in later news. enable **web search** when you want current release notes. [5]

try this prompt when a headline gives you a date.

```
find the latest spacexsi release note that names grok 5. link to it and quote the sentence about availability. give separate answers for grok.com and the public api. if you find only a training update, give its publication date and say that it covers training.
```

open the link in the reply. if it leads to the january funding story, the date belongs to that announcement. [3]

## questions

### how many parameters does grok 5 have?

grokshelf attributes the figure of 6 trillion parameters to musk at the november 2025 baron capital conference. [6] spacexsi's model list gives no final parameter count for grok 5. [5]

### which subscription includes grok 5?

spacexsi's changelog names no subscription for grok 5. [1] the api pricing table gives no rate for it either. [5] if that's your reason to upgrade, wait for a plan that names it. you can compare [current grok plans](https://dusk.bot/ai-plans/grok) in the meantime.

### did musk say grok 5 would reach agi?

yes. according to geo toolbox, musk named grok 5 when someone asked on 14 september how close grok 4.8 would get to artificial general intelligence. he gave no definition of agi or benchmark in that reply. [11]

### has spacexsi announced grok 5 heavy?

the grok changelog and developer release notes list no grok 5 heavy edition. [1] [2] supergrok heavy is an existing subscription name. [1]

## sources

1. [spacexsi release notes for grok on the web](https://grok.com/product/grok/changelog), checked 29 december 2026
2. [spacexsi developer release notes](https://docs.grok.com/developers/release-notes.md), checked 29 december 2026
3. [xai series e announcement on 6 january 2026](https://x.ai/news/series-e), checked 29 december 2026
4. [tesla north on musk's christmas eve grok 4.8 announcement](https://teslanorth.com/2026/12/25/musk-grok-4-8-1-8t-looped-beta-after-christmas/), checked 29 december 2026
5. [spacexsi models and text api pricing](https://docs.grok.com/developers/models.md), checked 29 december 2026
6. [grokshelf on musk's earlier targets and reports from grok bot users](https://grokshelf.com/news/grok-4-8-grok-5-release-date), checked 29 december 2026
7. [david hanson on yahoo finance quoting musk's 10 november reply](https://finance.yahoo.com/technology/ai/articles/musk-calls-anthropic-opus-5-175532896.html), checked 29 december 2026
8. [tesla north on musk's grok 4.8 benchmark chart](https://teslanorth.com/2026/12/27/musk-grok-4-8-benchmark-scores-preview/), checked 29 december 2026
9. [tesla north on musk's 20-day training estimate](https://teslanorth.com/2026/12/25/musk-spacex-grok-3-6t-training-20-days/), checked 29 december 2026
10. [tesla north quoting musk on the teacher model](https://teslanorth.com/2026/12/22/musk-grok-1-8t-looped-model-training/), checked 29 december 2026
11. [geo toolbox on the september roadmap and unconfirmed grok 5 specifications](https://geotoolbox.ai/blog/grok-5), checked 29 december 2026
12. [grokmag's tracker of musk's grok 5 targets](https://grokmag.com/grok-5/), checked 29 december 2026
13. [mindstudio on the grok 5 target reported from spacex's earnings call](https://www.mindstudio.ai/blog/grok-5-release-date-specs), checked 29 december 2026
14. [wccftech on a tipster's 29 december date for grok 4.8](https://wccftech.com/elon-musk-spacex-grok-4-8-artificial-analysis-score-60/), checked 29 december 2026
15. [transcript of spacex's earnings call on 4 august 2026](https://www.webull.com/news/15387111038133248), checked 29 december 2026

## read next

- [**how do i delete my grok account?** cancel first, export next, delete last.](https://dusk.bot/guides/delete-grok-account)
- [**how do i schedule a task in grok bot?** estimate weekly usage before you schedule.](https://dusk.bot/guides/grok-tasks)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**run ai agents on the chatgpt or claude plan you already pay for** your bot, an ai you choose.](https://dusk.bot/use-your-ai-subscription)
- [**what are grok's usage limits?** your reset date is in the grok dashboard.](https://dusk.bot/ai-plans/grok-limits)
- [**is supergrok worth it?** your old plan may already cover grok bot.](https://dusk.bot/ai-plans/is-supergrok-worth-it)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
