---
title: "Claude API vs subscription cost calculator"
description: "Compare Claude API costs with Claude Pro, ChatGPT Plus ($20) and Claude Max ($100). Try a daily briefing or enter your own token counts."
url: https://dusk.bot/ai-plans/api-or-plan
---

# is the claude api cheaper than a subscription?

for a daily briefing alone, use the claude api. our example costs $3.06 for 30 briefings on sonnet versus $20 a month for claude pro. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-plans/api-or-plan#how-made)

at 9 hours a month in our opus coding example, pro costs less if you stay within its limits. if you only need help coding, use claude code directly.

## how many hours of coding does $20 buy on the claude api?

**in our example, $20 buys 8 full hours on opus or 17 on sonnet.** anthropic charges by the token, a small piece of text. the cost of an hour depends on how much claude reads and writes. [1]

| example job | api cost per run | runs for $20 |
| --- | --- | --- |
| an hour of coding on opus | $2.31 | 8 |
| an hour of coding on sonnet | $1.16 | 17 |
| a morning briefing on sonnet | $0.10 | 196 |

these examples assume claude reads most of the input from cache. the calculator rounds the monthly total only after it adds up the runs.

## how do i estimate my own monthly api bill?

**use the token counts from one typical job.** in claude code, run `/usage` at the end of a session. under **session**, find **usage by model**. on pro, **estimated cost** shows what the session would cost at api rates. it doesn't mean you owe that amount. [3]

1. enter the total tokens read, including cache reads. give the share read from cache as a percentage.
2. put the output tokens under **tokens written in one run**.
3. set **runs a month**. for the coding example, enter hours here. switching examples keeps the previous count.

## what would the same job cost on another model?

| model | one run | a month of runs | runs for $20 | runs for $100 | price read |
| --- | --- | --- | --- | --- | --- |
| claude fable 5.2 [1] | $0.38 | $11.52 | 52 | 260 | 28 dec 2026 |
| claude opus 5.6 [1] | $0.20 | $6.12 | 98 | 490 | 28 dec 2026 |
| claude sonnet 5.6 [1] | $0.10 | $3.06 | 196 | 980 | 28 dec 2026 |
| claude haiku 5.5 [1] | $0.03 (long prompt rate) | $0.86 | 701 | 3,508 | 28 dec 2026 |
| gpt-6.3 astra [14] | $0.41 | $12.24 | 49 | 245 | 28 dec 2026 |
| gpt-6.2 sol [14] | $0.10 | $3.06 | 196 | 980 | 28 dec 2026 |
| gpt-6 luna [14] | under a cent | $0.17 | 3,508 | 17,543 | 28 dec 2026 |
| gemini carbon [15] | $0.20 | $6.12 | 98 | 490 | 28 dec 2026 |
| gemini helium [15] | $0.08 | $2.29 | 261 | 1,307 | 28 dec 2026 |
| grok 4.7 [16] | $0.14 | $4.14 | 144 | 724 | 28 dec 2026 |
| kimi k3.1 pro [17] | $0.11 | $3.42 | 175 | 877 | 28 dec 2026 |
| deepseek flash, off-peak [18] | under a cent | $0.20 | 3,003 | 15,015 | 28 dec 2026 |
| deepseek v4 pro, off-peak [18] | $0.03 | $0.85 | 704 | 3,523 | 28 dec 2026 |
| gpt 5.5 | $0.30 | $9 | 66 | 333 | 23 sep 2026 |
| gpt 5.4 mini | $0.04 | $1.35 | 444 | 2,222 | 23 sep 2026 |
| claude haiku 4.5 | $0.06 | $1.71 | 350 | 1,754 | 23 sep 2026 |
| gemini 2.5 pro | $0.08 | $2.48 | 242 | 1,212 | 23 sep 2026 |
| gemini 3.8 flash | $0.04 | $1.28 | 467 | 2,339 | 23 sep 2026 |
| grok 4.5 | $0.11 | $3.42 | 175 | 877 | 23 sep 2026 |
| minimax m3 | $0.02 | $0.59 | 1,010 | 5,050 | 23 sep 2026 |

shown for a morning briefing, 30 times a month: 150,000 tokens in, 80% of them from cache, 3,000 out, longest prompt 150,000.

**what the sums assume**

- one chat question: 3,000 tokens in, 600 out. longest prompt 3,000
- one morning briefing: 150,000 tokens in, 80% of them read from cache, 3,000 out. longest prompt 150,000
- one hour of a coding agent: 3,000,000 tokens in, 92% of them read from cache, 40,000 out. longest prompt 90,000
- some models charge more for the whole request when one prompt is long: claude haiku 5.5 past 100,000 tokens; grok 4.7 past 200,000 tokens; gpt-6.3 astra, gpt-6.2 sol, gpt-6 luna past 272,000 tokens. the sums use that rate where a job's longest prompt passes the line
- cache writes, web search and other tool fees are left out, so a real bill is a little higher
- these jobs are examples we chose, not measurements. yours will differ

these are list prices, as a visitor in the united states sees them. tax can come on top.

**compare the models under “a month of runs”.** “runs for $20” shows how many api runs the monthly fee for chatgpt plus would buy. “runs for $100” uses the price of claude max. neither plan promises that many runs.

a coding agent can send the same files back to claude at each step. on sonnet, a cache read costs 5% of the usual input price. [1] set **percent of those from cache** to zero to see what repeated reading would cost without caching.

see also: [deepseek api pricing](https://dusk.bot/ai-plans/deepseek), [kimi pricing](https://dusk.bot/ai-plans/kimi), [claude fable vs opus](https://dusk.bot/vs/claude-fable-vs-opus)

## what if i already pay for claude pro?

**use the plan first if you have room.** if you'd keep pro for chat, files or voice anyway, a briefing that fits costs you nothing extra. [2]

claude chat and claude code share [session and weekly limits](https://dusk.bot/ai-plans/claude-limits). suppose you hit your weekly limit on wednesday and your week resets on friday. starting a new session on thursday won't help. **settings > usage** shows your reset time. [4]

if you need to finish today, usage credits let you keep working at api rates. choose **adjust limit** under **settings > usage** to cap the extra spend. [5] compare that extra spend with the cost of moving the briefing to the api.

## why did claude code charge me for the api?

**if `ANTHROPIC_API_KEY` is set, claude code uses that key even when you have a subscription.** to use your plan, unset that variable before starting claude code. if you signed in through claude console, run `/login` in claude code and choose your subscription. [6]

to stay within the monthly fee, turn off **usage credits** in **settings > usage**. decline the offer to switch to api billing when you reach a limit. [6]

## can i use a plan for coding and an api key for briefings?

**yes. we make dusk bot, a desktop app where you choose the ai for each bot.** sign in to claude code with your plan for the coding bot. add an anthropic key under **settings > api keys** for the briefing bot. [7]

the briefing then uses your api budget. your requests go straight to your provider, who bills your account. dusk bot adds no fee to ai usage. [8] if your computer runs the briefing, it needs to be awake at the scheduled time.

## questions

### does claude pro include api credits?

no. claude max includes $100 a month in api credits and ultra includes $200. [2] you can claim them after seven days on the plan, and unused credits expire each billing cycle. [9] those credits can't pay for extra time in claude code or the claude apps. [6]

### does chatgpt plus cover openai api calls?

no. openai bills api calls separately from the $20 monthly chatgpt plus fee. [10] eligible chatgpt pro subscribers can activate monthly api credits. [11]

### can i use my claude subscription to run an app for customers?

no. use the claude api for customer requests. anthropic bars developers from routing other people's requests through a personal subscription. check anthropic's current terms before you build. [12]

### why might my api bill differ from the calculator?

the calculator leaves out cache writes, web searches and other tool fees. it uses deepseek's off-peak rates.

claude haiku 5.5, grok and gpt charge more when a single prompt is long, so set **longest single prompt** to match your job. haiku costs 5 times as much past 100,000 tokens. [1]

current prices come from each vendor. older models at the bottom use our own price list and its short prompt rates. the last column dates each rate.

## sources

1. [claude api pricing](https://platform.claude.com/docs/en/about-claude/pricing.md), checked 28 december 2026
2. [claude pricing](https://claude.com/pricing), checked 28 december 2026
3. [claude code docs: manage costs](https://code.claude.com/docs/en/costs), checked 28 december 2026
4. [claude help: how usage and length limits work](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 28 december 2026
5. [claude help: usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 28 december 2026
6. [claude help: use claude code with your plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 28 december 2026
7. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
8. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
9. [claude help: monthly api credits](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans), checked 28 december 2026
10. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 28 december 2026
11. [chatgpt pricing](https://chatgpt.com/pricing/), checked 28 december 2026
12. [claude code docs: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026
13. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 28 december 2026
14. [openai api pricing](https://developers.openai.com/api/docs/pricing.md), checked 28 december 2026
15. [gemini api pricing](https://aistudio.google.com/docs/pricing.md), checked 28 december 2026
16. [xai api pricing](https://docs.x.ai/developers/pricing), checked 28 december 2026
17. [kimi api pricing](https://platform.kimi.ai/docs/pricing/chat-k3), checked 28 december 2026
18. [deepseek api: models and pricing](https://api-docs.deepseek.com/quick_start/pricing), checked 28 december 2026

## read next

- [**claude plan vs api: compare the bill you will pay** compare usage before comparing prices.](https://dusk.bot/guides/claude-subscription-vs-api)
- [**how much does an ai agent cost?** what you pay to build it and run it.](https://dusk.bot/guides/how-much-does-an-ai-agent-cost)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**claude api pricing by model** the same invoices for 50 cents or $5.](https://dusk.bot/guides/claude-api-pricing)
- [**how much does claude cowork cost?** pro includes cowork for $20 a month.](https://dusk.bot/guides/claude-cowork-pricing)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
