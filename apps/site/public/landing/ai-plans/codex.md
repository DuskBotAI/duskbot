---
title: "Codex pricing (December 2026): plans, credits and API cost"
description: "ChatGPT Plus includes the Codex CLI for $20 a month. Find out when Codex uses credits and what five nightly runs cost with an API key."
url: https://dusk.bot/ai-plans/codex
---

# how much does codex cost?

codex has no separate subscription. in the us, chatgpt plus includes the codex cli and editor extension for $20 a month. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-plans/codex#how-made) · [Português](https://dusk.bot/pt-br/codex-preco) · [日本語](https://dusk.bot/ja/codex-ryokin)

free ($0) and go ($8 a month) offer a limited desktop trial. [2] for longer sessions, pro starts at $100 a month. [3] sign in with chatgpt to use your plan. if you use an api key, openai charges separately for each token. [1]

## is codex free or do i need chatgpt plus?

| plan | a month | coding tool | usage | last read |
| --- | --- | --- | --- | --- |
| free [7] | free | codex, in the desktop app only, limited | "unlimited text chats", limited uploads, images and research | 28 dec 2026 |
| go [2] [7] | $8 | codex, "limited trial access" | more messages with tools, uploads and images than free | 28 dec 2026 |
| plus [1] [4] [7] | $20 | codex: web, cli, ide and ios | a 5-hour limit and a weekly limit, shared with codex | 28 dec 2026 |
| pro 100 [3] [7] | $100 | codex | weekly allowance only, "lowest of the three tiers" | 28 dec 2026 |
| pro 200 [3] [7] | $200 | codex, ultrafast on one model | weekly allowance only, "more than pro 100" | 28 dec 2026 |
| pro 500 [3] [7] | $500 | codex, ultrafast on more models | weekly allowance only, "highest of the three tiers" | 28 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**you can try codex on chatgpt free as desktop access rolls out.** both free and go run gpt-6 luna at standard speed. neither plan covers the cli. [1]

for a few coding sessions a week in your terminal or editor, start with plus and gpt-6.2 sol. plus also covers automatic github code reviews and the slack integration. [1]

see also: [codex vs cursor](https://dusk.bot/ai-plans/codex-vs-cursor)

## how many codex messages does plus include?

**there's no fixed message count.** on chatgpt plus, openai is rolling out a 5-hour limit and a weekly limit, shared with codex. [4] in the shorter window, openai estimates 17 to 180 local messages on gpt-6.2 sol. [1]

| model | estimated local messages on plus |
| --- | --- |
| gpt-6.2 sol | 17 to 180 |
| gpt-6.3 astra | 18 to 150 |
| gpt-6 luna | 350 to 3,000 |

expect fewer messages when codex traces a bug across a project. small edits can put you near the high end. cloud tasks draw on the same allowance and can use more per request. [1]

before upgrading for more messages, type `/model` in the codex cli and try luna. at the low end of both ranges, openai estimates about 19.4 times as many messages on luna as on astra. [1]

see also: [install codex cli](https://dusk.bot/guides/install-codex-cli)

## codex cost calculator: api vs chatgpt plus and pro

| model | one hour by api | your month by api | next to a plan |
| --- | --- | --- | --- |
| gpt-6.3 astra [5] | $4.62 | $92.48 | more than plus, less than pro 100 |
| gpt-6.2 sol [5] | $1.16 | $23.12 | more than plus, less than pro 100 |
| gpt-6 luna [5] | $0.07 | $1.43 | less than plus |

shown for 20 hours a month.

**one large request can cost more than several small ones with the same total input.**

the example counts tokens by the hour. openai applies higher rates when a single request exceeds 272,000 input tokens, including cached ones. [5]

we chose the starting figures and left out cache writes and tool fees. plus or pro only beats a higher api bill if the work fits your limits. [4] [3]

## how much does codex cost with an api key?

| model | one chat question, by api | one morning briefing, by api | one hour of a coding agent, by api | briefings for $20 | coding hours for $20 |
| --- | --- | --- | --- | --- | --- |
| gpt-6.3 astra [5] | $0.05 | $0.41 | $4.62 | 49 | 4 |
| gpt-6.2 sol [5] | $0.01 | $0.10 | $1.16 | 196 | 17 |
| gpt-6 luna [5] | under a cent | under a cent | $0.07 | 3,508 | 279 |

**what the sums assume**

- one chat question: 3,000 tokens in, 600 out. longest prompt 3,000
- one morning briefing: 150,000 tokens in, 80% of them read from cache, 3,000 out. longest prompt 150,000
- one hour of a coding agent: 3,000,000 tokens in, 92% of them read from cache, 40,000 out. longest prompt 90,000
- some models charge more for the whole request when one prompt is long: claude haiku 5.5 past 100,000 tokens; grok 4.7 past 200,000 tokens; gpt-6.3 astra, gpt-6.2 sol, gpt-6 luna past 272,000 tokens. the sums use that rate where a job's longest prompt passes the line
- cache writes, web search and other tool fees are left out, so a real bill is a little higher
- these jobs are examples we chose, not measurements. yours will differ

**one hour on gpt-6.2 sol costs about $1.16 in our example.** we assume codex reads most of its input from cache. a million input tokens on sol cost $0.10 from cache or $2 uncached. [5]

suppose you use plus at your desk and an api key on a build server. for one week, codex investigates failing tests each night from monday to friday. each run matches our example coding hour. we round only the monthly total.

```
monthly total before tool fees
plus alone                   $20
plus and five runs on luna   $20.36
plus and five runs on sol    $25.78
plus and five runs on astra  $43.12
```

at api rates, $20 buys 17 full hours like that on sol. openai doesn't promise a set number of hours on plus. [1]

## how many credits does a codex task use?

**openai estimates 2 to 15 credits for a typical task on gpt-6.2 sol.** the price you pay per credit depends on your plan and any discounts. [1]

on plus and pro, eligible requests can automatically use credits you already have once you reach a limit. you can buy more without changing plans. [1]

on plus, fast mode doubles credit use for the same tokens on gpt-6.2 sol and gpt-6.3 astra. [1] higher reasoning can use more of your included allowance. [6]

see also: [genspark pricing](https://dusk.bot/ai-plans/genspark)

## when is chatgpt pro worth it for codex?

**consider pro 100 if plus regularly stops you mid-afternoon with plenty left for the week.** at $100 a month, pro 100 drops the shorter limit. the weekly limit still applies. [3]

type `/status` during a codex cli session to see what's left. [1] in chatgpt, open **settings** and select **usage** to see [when each limit resets](https://dusk.bot/ai-plans/chatgpt-limits). [4]

if you run out for the week on thursday, the shorter reset won't refill your allowance. [4] for the upgrade to pay for itself, pro 100 needs to replace more than $80 a month in extra credits. [3] [7]

see also: [codex usage reset](https://dusk.bot/guides/codex-usage-reset)

## does codex cost extra on my phone?

**no. chatgpt plus includes codex on ios and the web.** [1]

we make dusk bot, a desktop app for running ai bots. it runs openai's codex cli on your computer. sign in with chatgpt and [pair your phone](https://dusk.bot/docs/phone) to text the bot. those requests use your chatgpt allowance. [8] [1]

personal use is free on your computer. work requires a license. [9] leave the app open and your computer awake. if you want to leave it off, [dusk cloud plus](https://dusk.bot/pricing) can host the bot for a separate monthly fee. [10]

see also: [codex mobile](https://dusk.bot/guides/codex-mobile)

## questions

### can i use the codex cli without chatgpt plus?

yes. an api key works in the cli and ide extension. it's a good choice for a shared build server. you pay by the token and lose cloud features such as automatic github reviews and slack. [1]

### do i need a separate codex seat for chatgpt business?

no. a standard chatgpt business seat includes codex for $25 per person a month, or $20 a month if you pay annually. [11] chatgpt enterprise also includes codex. [2]

### do codex and chatgpt share one limit?

yes on pro and in eligible self-serve business workspaces. openai is rolling out shared usage on plus. where it applies, generating an image in chatgpt leaves less for codex. text replies on instant don't count. [6]

### can openai support reset my codex limit?

no. openai support can't reset codex or chatgpt usage limits. [3] if you don't want to spend credits, wait for the limit you reached to reset. [1]

## sources

1. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 28 december 2026
2. [codex pricing](https://chatgpt.com/codex/pricing/), checked 28 december 2026
3. [openai help: about chatgpt pro tiers](https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers), checked 28 december 2026
4. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 28 december 2026
5. [openai api pricing](https://developers.openai.com/api/docs/pricing.md), checked 28 december 2026
6. [openai help: choosing a model](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt), checked 28 december 2026
7. [chatgpt pricing](https://chatgpt.com/pricing/), checked 28 december 2026
8. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
9. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
10. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
11. [openai help: chatgpt business overview](https://help.openai.com/en/articles/8792828-chatgpt-business-overview), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
