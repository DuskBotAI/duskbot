---
title: "GitHub Copilot pricing and when Pro+ is worth it"
description: "GitHub Copilot Pro costs $10 a month, Pro+ $39 and Max $100. Compare the cost of extra credits with an upgrade and see how to cap team spending."
url: https://dusk.bot/ai-plans/github-copilot
---

# how much does github copilot cost?

github copilot costs $0 a month on free, $10 on pro, $39 on pro+ and $100 on max. teams pay $19 per seat each month for business or $39 for enterprise. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/ai-plans/github-copilot#how-made) · [日本語](https://dusk.bot/ja/github-copilot-ryokin)

pro includes 1,500 ai credits worth $15 for chat and agents. on paid plans, code completions have no cap and use no credits. [2]

## when should i upgrade from copilot free to pro?

| plan | a month | usage | last read |
| --- | --- | --- | --- |
| free [1] [2] | free | 2,000 completions a month, limited chat and agent use | 30 dec 2026 |
| pro [1] [2] | $10 | 1,500 ai credits a month | 30 dec 2026 |
| pro+ [1] [2] | $39 | 7,000 ai credits a month | 30 dec 2026 |
| max [1] [2] | $100 | 20,000 ai credits a month | 30 dec 2026 |
| business [1] | $19 | 1,900 ai credits per seat, pooled | 30 dec 2026 |
| enterprise [1] | $39 | 3,900 ai credits per seat, pooled | 30 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**switch to pro if you regularly need more than 2,000 code completions a month.** for occasional help in the terminal, try free first. every plan includes the copilot cli. [1]

on free, copilot can review code you select in vs code. on pro, it can review an entire pull request on github. [1] [2]

## is copilot pro+ cheaper than buying extra credits?

| plan | a month | credits a month | credits for each dollar |
| --- | --- | --- | --- |
| pro [1] [2] | $10 | 1,500 | 150 |
| pro+ [1] [2] | $39 | 7,000 | 179 |
| max [1] [2] | $100 | 20,000 | 200 |
| business [1] | $19 | 1,900 | 100 |
| enterprise [1] | $39 | 3,900 | 100 |

**for the same work, pro+ costs less if you'd spend more than $29 a month on extra credits with pro.** [2]

say you use all 1,500 credits on pro by midmonth. you set a spending budget and use another 1,500 credits before the reset. even at that pace, pro costs less. [2]

```
monthly bill
pro subscription          $10
extra credits            +$15
total on pro              $25

same work on pro+         $39
```

already on pro+? max costs $61 more per month. compare that with what you spend on extra credits. [1]

see also: [devin pricing](https://dusk.bot/ai-plans/devin)

## how many of my copilot credits can github change?

**github can change the flex allowance.** on copilot max, that's half of your 20,000 monthly credits. the base stays fixed. [2]

once you use up the base, [github applies flex credits automatically](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing#how-do-ai-credits-work) at no extra charge.

| plan | base credits | flex credits |
| --- | --- | --- |
| pro | 1,000 | 500 |
| pro+ | 3,900 | 3,100 |
| max | 10,000 | 10,000 |

including flex, pro+ gives you about a fifth more credits per dollar than pro. max gives you a third more than pro. [1] if you rely on max for weekly code reviews, plan around its 10,000 base credits.

## what uses github ai credits?

| the rule | in their words | last read |
| --- | --- | --- |
| uses credits [2] | "Agent mode, code review, Copilot in the cloud, Copilot CLI, and Copilot app consume GitHub AI Credits." | 30 dec 2026 |
| completions on the $0 plan, a month [1] | 2,000 | 30 dec 2026 |
| other agents, from pro [2] | "Access to 3rd party agents (Claude Code and Codex)" | 30 dec 2026 |
| the flex part [2] | "Flex allotments may change over time." | 30 dec 2026 |

**asking copilot chat why a line of code fails uses credits.** accepting a suggested fix as you type costs none. a quick question can use a fraction of a credit. an agent tracing the bug across several files can spend more, depending on the model. [2]

on an individual plan, open [github billing](https://github.com/settings/billing) and select **AI usage**. the [breakdown by model](https://docs.github.com/en/copilot/how-tos/manage-and-track-spending/monitor-ai-usage) shows where your credits went. look under additional usage for spending beyond your plan.

see also: [claude code student discount](https://dusk.bot/guides/claude-code-student-discount), [free ai for coding](https://dusk.bot/guides/best-free-ai-for-coding), [github status](https://dusk.bot/status/github)

## what happens when i run out of copilot credits?

**on pro, pro+ and max, code completions and next edit suggestions keep working.** to keep using chat and agents, set a budget for extra usage. [2]

if you [upgrade midmonth](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing#what-happens-if-i-exceed-my-included-ai-credits) from pro or pro+, github charges the difference. credits you already used count toward the new allowance.

[credits reset](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing#how-do-ai-credits-work) at the start of each calendar month in utc. a midmonth renewal won't refill them. unused credits expire.

[older annual pro and pro+ plans](https://docs.github.com/en/copilot/reference/copilot-billing/request-based-billing-legacy/what-changed-with-billing) still count premium requests instead of credits. when one ends, you drop to copilot free.

if you regularly run out in the first week, consider [claude code on claude pro](https://dusk.bot/ai-plans/claude-code-vs-github-copilot) or [codex on chatgpt plus](https://dusk.bot/ai-plans/codex). both have weekly resets and shorter session limits. chatgpt is rolling out a shared allowance for chat and codex. [3] [4]

see also: [codex vs copilot](https://dusk.bot/vs/codex-vs-copilot)

## how do i avoid extra charges on copilot business or enterprise?

**ask an admin to turn off AI credits paid usage in AI Controls.** [github allows extra spending by default](https://docs.github.com/en/copilot/concepts/billing-and-usage/organizations-and-enterprises/billing) once your team uses up its credits.

choose business if you want to manage seats and share credits across a team. each seat adds 1,900 credits a month to the pool. a developer fixing a release bug can use a teammate's unused share. [1]

copilot enterprise requires github enterprise cloud. each seat adds 3,900 credits to the pool and gets priority access to new models. [1]

eligible enterprises can choose copilot access instead. it includes no credits, so github bills credit use from the start. the seat is $0 with a github enterprise cloud license, or $10 per user a month without one. [1]

## questions

### who can use github copilot for free?

you can use copilot free if you don't get copilot through an organization. it includes 2,000 code completions a month and limited chat and agent use. verified students can get the separate copilot student plan at no charge. verified teachers and maintainers of popular open source projects may qualify for pro at no charge. [1]

### what is a github ai credit worth?

github bills extra usage at 100 ai credits per dollar. copilot pro includes 1,500 credits worth $15. the number of messages you get depends on the model and the task. [2]

### does copilot pro include claude models?

yes. copilot pro includes claude haiku and sonnet. to select claude opus on an individual plan, choose pro+ or max. [1] [2]

### does using github copilot in dusk bot cost extra?

we make dusk bot, a desktop app for running ai bots. it is free for personal use on your computer. work requires a license. [5] you sign in to github's copilot cli yourself. each [routine](https://dusk.bot/docs/routines) that uses it spends your copilot credits. [6] [2] try a weekly issue summary before scheduling it every morning.

## sources

1. [github docs: plans for copilot](https://docs.github.com/en/copilot/get-started/plans), checked 30 december 2026
2. [github copilot plans](https://github.com/features/copilot/plans), checked 30 december 2026
3. [claude pricing](https://claude.com/pricing), checked 30 december 2026
4. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 30 december 2026
5. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
6. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)

## read next

- [**how much does cursor cost now?** what you give up when you leave cursor pro.](https://dusk.bot/ai-plans/cursor)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**is github copilot the same as microsoft copilot?** one name. separate accounts and bills.](https://dusk.bot/vs/github-copilot-vs-microsoft-copilot)
- [**how much does google antigravity cost?** what happens when your quota runs out.](https://dusk.bot/ai-plans/antigravity)
- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
