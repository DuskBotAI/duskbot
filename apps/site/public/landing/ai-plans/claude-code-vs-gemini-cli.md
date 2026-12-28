---
title: "Claude Code vs Gemini CLI after the move to Antigravity"
description: "Claude Pro includes Claude Code. Google moved personal accounts to Antigravity CLI. See who can still use Gemini CLI and when an API key costs extra."
url: https://dusk.bot/ai-plans/claude-code-vs-gemini-cli
---

# should i use claude code or gemini cli?

claude pro includes claude code for $20 a month. [1] google moved personal accounts from gemini cli to antigravity cli, which starts at $0. [2] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli#how-made)

for terminal work, use claude code on pro or antigravity on google ai pro ($19.99 a month). [4] keep gemini cli if your company provides gemini code assist standard or enterprise. [2]

## what counts toward my coding limit?

|  | claude pro [1] | gemini free [4] [6] [12] | google ai pro [3] [4] [12] [13] |
| --- | --- | --- | --- |
| a month | $20 | free | $19.99 |
| coding tool | claude code | antigravity, weekly quota | antigravity, refreshed every 5 hours |
| usage | the base amount (1x), per 5 hours and per week | standard limits | 4x the standard limits |
| last read | 28 dec 2026 | 28 dec 2026 | 28 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**claude chat and [claude code](https://dusk.bot/ai-plans/claude-code) share your pro allowance.** if you spend the morning planning a refactor in chat, you may have less left for the code changes. open **settings > usage** in claude to see both reset times. [5]

**[antigravity](https://dusk.bot/ai-plans/antigravity) counts the work each prompt takes.** finding a function can use less quota than updating every call to it. if you use up the week’s allowance on google ai pro by tuesday, the next session refresh won’t help. run `/usage` in antigravity cli to see when you can resume. [6]

see also: [claude vs gemini](https://dusk.bot/vs/claude-vs-gemini)

## who can still use gemini cli?

| the rule | in their words | last read |
| --- | --- | --- |
| who had to move [2] | "Google AI Pro / Ultra (Google One) moved to Antigravity CLI on June 18, 2026" | 28 dec 2026 |
| newer models [2] | "Not optimized for Gemini 4+" | 28 dec 2026 |
| what still works [6] | "Pay per token with $0 seat fees using a Google AI Studio Gemini API key or a Google Cloud project." | 28 dec 2026 |

**gemini cli still works with a paid gemini api key or a gemini code assist standard or enterprise license.** for a work license, set `GOOGLE_CLOUD_PROJECT` to your organization’s project id before running `gemini` in your terminal. [2]

google’s [old quota table](https://geminicli.com/docs/resources/quota-and-pricing/) still lists a daily allowance for individuals. that row no longer applies to [personal google accounts](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/).

## how do i switch from gemini cli to antigravity?

**start antigravity cli with `agy` and choose which settings and extensions to import.** if you skipped the extensions on first launch, run `agy plugin import gemini` to convert them to plugins.

leave `GEMINI.md` where it is. [move project skills](https://antigravity.google/docs/cli/gcli-migration/) from `.gemini/skills/` to `.agents/skills/` so antigravity can find them.

## how much does gemini cli cost with an api key?

| model | one chat question, by api | one morning briefing, by api | one hour of a coding agent, by api | briefings for $20 | coding hours for $20 |
| --- | --- | --- | --- | --- | --- |
| gemini carbon [14] | $0.02 | $0.20 | $2.31 | 98 | 8 |
| gemini helium [14] | under a cent | $0.08 | $0.87 | 261 | 23 |
| claude opus 5.6 [15] | $0.02 | $0.20 | $2.31 | 98 | 8 |
| claude sonnet 5.6 [15] | $0.01 | $0.10 | $1.16 | 196 | 17 |

**what the sums assume**

- one chat question: 3,000 tokens in, 600 out. longest prompt 3,000
- one morning briefing: 150,000 tokens in, 80% of them read from cache, 3,000 out. longest prompt 150,000
- one hour of a coding agent: 3,000,000 tokens in, 92% of them read from cache, 40,000 out. longest prompt 90,000
- some models charge more for the whole request when one prompt is long: claude haiku 5.5 past 100,000 tokens; grok 4.7 past 200,000 tokens; gpt-6.3 astra, gpt-6.2 sol, gpt-6 luna past 272,000 tokens. the sums use that rate where a job's longest prompt passes the line
- cache writes, web search and other tool fees are left out, so a real bill is a little higher
- these jobs are examples we chose, not measurements. yours will differ

**google charges by the token on a paid gemini api key, even if you have google ai pro.** [2] [6] the table shows how many example hours you can buy with a budget of $20. neither plan guarantees that many coding hours.

say you run friday’s code review on a paid key. with the same mix of tokens as our example hour, the review adds to your monthly bill.

```
google ai pro                  $19.99
example hour via gemini helium $0.87
total before tool fees $20.86
```

if you have quota left, sign in to antigravity with google ai pro for that review. the plan covers it. [6]

see also: [antigravity vs claude code](https://dusk.bot/vs/antigravity-vs-claude-code)

## how do i avoid extra charges?

**sign in with your subscription and turn off paid overages.**

- **claude code** uses `ANTHROPIC_API_KEY` if it’s set. unset it before starting claude code. run `/login` to select your subscription. turn off **usage credits** in **settings > usage** and decline offers to use api credits. [7]
- **antigravity cli** can inherit the credit setting from the desktop app. run `/config` and turn off **use ai credits**. when you run out of quota, requests will wait for the reset. [6]

## can i use my plan in a script or a bot?

**you can sign in to the unmodified claude code app with your own plan.** [8] [google’s rules](https://antigravity.google/docs/faq) allow a script or another app to run `agy -p` through the unmodified antigravity cli. google forbids reusing sign-in tokens directly or turning the cli into a model proxy.

we make dusk bot, a desktop app that runs the providers’ own command-line apps on your computer. you sign in with anthropic or google without giving the bot your password. [9] each provider bills you for ai usage. [10] if you reach a limit, [switch the bot’s model](https://dusk.bot/docs/bots) or wait for the reset.

## questions

### is gemini cli still free with a personal google account?

no. google moved individual access to antigravity cli (`agy`). [2] the $0 plan includes gemini helium and hydrogen. [6] claude’s free plan leaves out claude code. [1]

### does the estimated cost in claude code mean i owe money?

no. on claude pro, `/usage` shows what the session would cost at api rates even when your plan covers it. [11]

### does claude code write better code than gemini cli?

we haven’t tested them head to head. google cautions against benchmarking newer models in gemini cli. [2]

for a personal account, compare claude code and antigravity on separate copies of your project. give each the same failing test and ask for a fix that leaves the test untouched. if both pass the full suite, compare what you’d need to change before merging.

## sources

1. [claude pricing](https://claude.com/pricing), checked 28 december 2026
2. [gemini cli readme](https://github.com/google-gemini/gemini-cli), checked 28 december 2026
3. [antigravity pricing](https://antigravity.google/pricing), checked 28 december 2026
4. [google ai plans](https://gemini.google/subscriptions/), checked 28 december 2026
5. [claude help: how usage and length limits work](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 28 december 2026
6. [antigravity docs: plans and ai credits](https://antigravity.google/docs/plans), checked 28 december 2026
7. [claude help: use claude code with your plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 28 december 2026
8. [claude code docs: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026
9. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
10. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
11. [claude code docs: manage costs](https://code.claude.com/docs/en/costs), checked 28 december 2026
12. [gemini help: limits and feature availability](https://support.google.com/gemini/answer/16275805?hl=en), checked 28 december 2026
13. [google one: google ai plans](https://one.google.com/about/google-ai-plans/), checked 28 december 2026
14. [gemini api pricing](https://aistudio.google.com/docs/pricing.md), checked 28 december 2026
15. [claude api pricing](https://platform.claude.com/docs/en/about-claude/pricing.md), checked 28 december 2026

## read next

- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**how much does gemini cost per month?** when to pay for more than plus.](https://dusk.bot/ai-plans/gemini)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**claude fable vs opus: when is fable worth twice the price?** when to spend the extra fifty cents.](https://dusk.bot/vs/claude-fable-vs-opus)
- [**claude opus 5 vs opus 4.8** same rates, different ways to spend tokens.](https://dusk.bot/vs/claude-opus-5-vs-opus-4-8)
- [**claude sonnet vs opus** what would a wrong answer cost you?](https://dusk.bot/vs/claude-sonnet-vs-opus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
