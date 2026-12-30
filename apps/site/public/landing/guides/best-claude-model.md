---
title: "Best Claude model for Free, Pro and Max"
description: "Pick a Claude model for email, coding, long documents or research. Compare speed, API prices, effort settings and when Fable costs extra."
url: https://dusk.bot/guides/best-claude-model
---

# which claude model should i use?

on free, stick with **sonnet 5.6**, the default. [5] on pro and max, our pick is **opus 5.6**. [7] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/best-claude-model#how-made)

how soon you hit your limit depends partly on the model you choose. [1] fable uses paid credits from the first request on pro. [3] max includes it for up to half your weekly allowance. [3] save fable for problems opus can’t solve. [7]

## how do the four claude models compare?

as of 29 december 2026, haiku is the fastest and costs the least per token. [7] the prices below are per million tokens on the api. [1] input is what you send and output is what claude writes. speed is anthropic’s rating. the length of your prompt and reply, along with effort, affects the wait. [6]

| model | pick it for | individual plans | speed | api context | api input / output |
| --- | --- | --- | --- | --- | --- |
| sonnet 5.6 [1] | everyday writing, data analysis and small code fixes [7] | free, pro, max and ultra [1] | fast [6] | 1m tokens [6] | $2 / $10 [5] |
| opus 5.6 [1] | large code changes, complex systems and dense reports [7] [5] | pro, max and ultra [1] | moderate [6] | 1m tokens [6] | $4 / $20 [5] |
| haiku 5.5 [1] | sorting messages and extracting fields in bulk [6] | free, pro, max and ultra [1] | fastest [6] | 1m tokens [6] | from $0.10 / $0.50 [1] |
| fable 5.2 [1] [3] | difficult research that needs a finished report or spreadsheet [7] | pro with paid credits. [3] max and ultra include up to 50% of weekly usage [3] | moderate [6] | 1m tokens [6] | $8 / $40 [6] |

see also: [opus 5 vs opus 4.8](https://dusk.bot/vs/claude-opus-5-vs-opus-4-8)

## can i switch claude models in the middle of a chat?

**yes. click the model name beside the send button and pick another model.** it takes over on the next reply. [2]

on your phone, tap the message box first if the model name is hidden. tap the name to see your choices. [2]

choose **more models** in the model menu. [2] depending on your account, you can still select older versions such as fable 5.1, opus 5.5 and sonnet 5.5. [2]

on pro, fable 5.1 also uses paid credits from the first request. [3] its api rates are $10 per million input tokens and $50 per million output tokens, both higher than fable 5.2’s. [6]

## which model should i use for email and bulk work?

**use sonnet to write a reply and haiku to sort a backlog.** [7] [6]

before pasting a private thread, remove anything you can’t share with anthropic. its pricing table lists model training as opt-out on free, pro, max and ultra. [1]

for a thread where the delivery date keeps changing, give sonnet a rule for what counts as agreed.

```
draft a reply to the latest email. keep confirmed dates separate from proposed dates. below the draft, quote the line that confirms each commitment. leave anything still open as a question.
```

for bulk sorting, try haiku on messages you’ve already labelled. include one that mentions both a late delivery and a refund. if you want a single label, tell it which takes priority before judging the result.

watch the size of each request when you use the [claude api](https://dusk.bot/guides/claude-api-pricing). haiku costs $0.10 input and $0.50 output per million tokens for prompts up to 100k tokens, rising to $0.50 input and $2.50 output above 100k. [1]

see also: [hermes models](https://dusk.bot/guides/best-model-for-hermes-agent)

## do i need opus for a long document?

**we’d start with sonnet for a plain summary, even on pro or max.** on pro and above, choose opus when you need to reconcile a dense chart with a footnote buried in an appendix. [1] [5]

the context window tells you how much material claude can consider together. on the api, all four models have room for 1 million tokens, roughly 555,000 words. [6] in chat, anthropic advertises **up to** 1 million tokens, depending on the model. [1]

say a report shows more returns but a lower return rate. both can be right if orders grew faster. ask for the figures behind each claim before trusting the summary.

```
find every place this report discusses [claim]. give the page, the exact wording or chart label, the period and the unit for each. flag changes in what’s being counted. if two figures disagree, explain what would settle the difference.
```

if the answer skips a source, ask for the relevant passage first. if claude found both passages and still missed the difference, try higher effort.

## should i use sonnet or opus for coding?

**pick sonnet for a bug you can narrow down to one function.** [7]

on pro and above, pick **opus** for a change that reaches across the app. [1] [7]

say a calendar invite lands a day early. if a failing test points to the date formatter, give sonnet the test and the function.

if the date looks right in the app but wrong in the email, ask opus to trace it from storage to the outgoing invite. ask where the date first changes before requesting a fix.

for a closer look at which coding jobs warrant the switch, see [sonnet vs opus](https://dusk.bot/vs/claude-sonnet-vs-opus).

## what does the effort setting do?

**effort controls how much thinking claude puts into a reply.** higher effort gives it more room to work through a problem, takes longer and uses more tokens. you’ll reach your usage limits sooner. [2]

click the model name beside the send button, then **effort**. start with the level marked **default** for that model. [2]

- **low or medium** for routine writing and questions when you want your allowance to last. [2]
- **high** when you want a balance between speed and thoroughness. [2]
- **extra high** on opus 4.7 and newer models for a difficult coding task that needs several steps. [2]
- **max** for the hardest problems where getting the answer right matters more than the wait. [2]

you can raise effort for the difficult part of a conversation and lower it again for the write-up. the change applies to the next reply. [2]

## when is fable worth using for hard analysis?

**try fable when opus still falls short at extra high or max effort.** [7]

on pro, that first attempt costs usage credits even if you have plenty of regular usage left. [3] anthropic bills usage credits at standard api rates. [1] for fable 5.2, that’s $8 per million input tokens and $40 per million output tokens. [6] on pro, you’ll need to turn on usage credits before fable can run. [1] [3]

anthropic says fable requires limited data retention for safety. its model guide doesn’t say what it keeps or for how long. [8]

one reason to switch is a research job where claude has to follow conflicting sources through to a finished spreadsheet or report. [7] give it the specific discrepancy opus couldn’t resolve. keep the original sources alongside the earlier answer so fable can examine the evidence itself.

if opus already produced a report you can verify, save the credits. see [fable vs opus](https://dusk.bot/vs/claude-fable-vs-opus) for the closer comparison.

## how much faster will a bigger model use up my plan?

**anthropic gives no fixed number of sonnet messages you give up for an opus reply.** the model, conversation length, difficulty and features you use all affect how soon you reach your limit. [1] higher effort also gets you to your limit sooner. [2]

the api prices in the table won’t tell you how many [messages you get on pro](https://dusk.bot/guides/how-many-tokens-claude-pro). open **settings** → **usage** to see how your usage changes as you work. [1] your chats and claude code sessions draw from the same allowance. [1]

until 4 pm pacific time on 3 january 2027, eligible pro, max and ultra accounts created before 10 am pacific time on 21 december 2026 get twice their usual limits. [9]

on max and ultra, fable uses up your weekly limit faster than the other three models. [3] its 50% allowance comes out of your existing week. [3]

if you’ve already spent more than half your weekly allowance on other models, fable can use only what’s left. when you reach the fable limit, switch models to use any remaining plan allowance or pay with usage credits to continue on fable. [3]

## questions

### why can’t i turn off thinking in claude?

thinking stays on in claude chat with sonnet 5.6, opus 5.6, haiku 5.5 and fable 5.2. [2] the thinking switch disappears for these models. choose a lower effort level if you want a quicker reply. [2]

### can claude choose the best model for me automatically?

as of 29 december 2026, **auto** is an enterprise beta in unified claude. it isn’t available on free, pro, max, ultra or team. [4] it reads the opening request to choose between opus, sonnet and haiku, then sets an effort level for that conversation. [4]

anthropic keeps each router classification request and its answer for at least 28 days, even if you delete the chat. [4]

an enterprise admin has to turn it on in **organization settings** → **models**. [4] organisations with zero data retention, a hipaa-ready configuration or customer-managed encryption keys can’t use it. [4]

### why can’t i see fable on my work account?

on team and enterprise, an owner can control which fable models appear. [3] team standard seats need paid usage credits. team premium seats include fable for up to half the weekly allowance. [3]

on legacy seat-based enterprise plans, standard seats can use fable only if the organisation has enabled usage credits. [3] premium seats include fable for up to half the weekly allowance. [3] usage-based enterprise plans charge standard api rates. [3]

## sources

1. [anthropic on claude plans, usage limits and api prices](https://claude.com/pricing), checked 29 december 2026
2. [anthropic help on changing models, effort and thinking](https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings), checked 29 december 2026
3. [anthropic help on fable access, credits and weekly limits](https://support.claude.com/en/articles/15424964-claude-fable-models-on-your-plan), checked 29 december 2026
4. [anthropic help on automatic model selection in unified claude](https://support.claude.com/en/articles/18415222-model-router-in-unified-claude-beta), checked 29 december 2026
5. [anthropic on opus 5.6, sonnet 5.6 and holiday usage limits](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6), checked 29 december 2026
6. [anthropic’s model overview and haiku’s uses for classification and extraction](https://platform.claude.com/docs/en/about-claude/models/overview), checked 29 december 2026
7. [anthropic on choosing a model for writing, coding and analysis](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model), checked 29 december 2026
8. [anthropic on model families and fable’s data retention requirement](https://claude.com/resources/articles/claude-models-explained-choosing-the-best-model-for-your-use-case), checked 29 december 2026
9. [claude help: holiday 2026 promotion](https://support.claude.com/en/articles/19096155-holiday-2026-usage-promotion), checked 29 december 2026

## read next

- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**how much do claude team and enterprise cost?** what a seat buys and when usage costs extra.](https://dusk.bot/ai-plans/claude-team-and-enterprise)
- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**how much does claude cowork cost?** pro includes cowork for $20 a month.](https://dusk.bot/guides/claude-cowork-pricing)
- [**is there a claude discount or promo code?** annual pro pays off in month eleven.](https://dusk.bot/guides/claude-discount)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
