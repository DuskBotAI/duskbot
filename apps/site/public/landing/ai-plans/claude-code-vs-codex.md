---
title: "Claude Code vs Codex: which is worth $20 a month?"
description: "Claude Pro and ChatGPT Plus each cost $20 a month. Compare coding limits, annual costs and what you pay for the same hour of work with an API key."
url: https://dusk.bot/ai-plans/claude-code-vs-codex
---

# claude code vs codex: which should i pay for?

$20 a month buys claude pro with claude code or chatgpt plus with codex. [1] [2] for coding alone, pick claude code if you'll use it all year.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-plans/claude-code-vs-codex#how-made)

paying $200 up front saves $40. [1] pick codex for automatic github reviews. [2] text replies on chatgpt instant also leave your codex allowance intact. [3]

## what's the difference between claude code and codex?

|  | claude code | codex |
| --- | --- | --- |
| models | own only, claude models | openai models by default, others through custom providers |
| where you use it | terminal, vs code, jetbrains, desktop app, browser, phone app | terminal, editor extension, chatgpt desktop app, web, phone app |
| where it runs | your machine, or anthropic's cloud | your machine, or openai's cloud |
| what it does without asking | auto mode, a model reviews actions; manual mode asks first | auto preset, edits and runs inside the folder, asks beyond it |
| sandbox | yes for shell commands, off until you turn it on | yes, on by default, with network access off |
| scheduled runs | yes, in anthropic's cloud, in the desktop app or in a session | yes, scheduled tasks that run in the background |
| from your phone | yes, remote control from the claude phone app or a browser | yes, from the chatgpt phone app |
| open source | no, all rights reserved | yes, the cli, apache 2.0 licence |
| a limit to know | no shell sandbox on native windows, only in wsl2 | cloud tasks do not let you change the default model |

**where this was read**

- on the makers' own pages, last read 28 dec 2026
- claude code: [llm gateway](https://code.claude.com/docs/en/llm-gateway), [overview](https://code.claude.com/docs/en/overview), [cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), [permission modes](https://code.claude.com/docs/en/permission-modes), [sandboxing](https://code.claude.com/docs/en/sandboxing), [scheduled tasks](https://code.claude.com/docs/en/routines), [remote control](https://code.claude.com/docs/en/remote-control), [licence](https://raw.githubusercontent.com/anthropics/claude-code/main/LICENSE.md)
- codex: [advanced configuration](https://learn.chatgpt.com/docs/config-file/config-advanced), [codex cloud](https://learn.chatgpt.com/docs/cloud), [codex on mobile](https://learn.chatgpt.com/docs/mobile), [approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), [scheduled tasks](https://learn.chatgpt.com/docs/automations), [licence](https://raw.githubusercontent.com/openai/codex/main/LICENSE), [workspace model availability](https://learn.chatgpt.com/docs/enterprise/workspace-model-availability)

**pick codex if you want a sandbox in powershell on windows.**

codex runs natively with its sandbox on and network access off by default. claude code runs on windows too. to sandbox its shell commands, run it in wsl2 and turn the sandbox on.

## does chat count against my coding limit?

**claude chat and claude code share an allowance.** if you spend the morning drafting a design document in claude, you'll have less left to build the feature that afternoon. [4]

on chatgpt plus, you can ask instant to explain a failing test without using your codex allowance. if chatgpt switches to higher reasoning, that part counts. so do voice and image generation. [3]

see also: [claude code alternatives](https://dusk.bot/alternatives/claude-code), [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)

## how many messages do i get with claude code or codex?

|  | claude pro [1] | chatgpt plus [2] [3] [12] | claude max [1] | chatgpt pro 100 [7] [12] |
| --- | --- | --- | --- | --- |
| a month | $20 | $20 | $100 | $100 |
| usage | the base amount (1x), per 5 hours and per week | a 5-hour limit and a weekly limit, shared with codex | 5x pro, per 5 hours and per week | weekly allowance only, "lowest of the three tiers" |
| coding tool | claude code | codex: web, cli, ide and ios | claude code | codex |
| api credit a month | none | none | $100 | $100 |
| last read | 28 dec 2026 | 28 dec 2026 | 28 dec 2026 | 28 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**openai estimates 17 to 180 local codex messages on gpt-6.2 sol.** that range covers the shorter usage window on chatgpt plus. cloud tasks draw on that allowance and can use more per request. [2] anthropic gives no comparable message count for claude code on pro. [5]

on chatgpt plus, openai is rolling out a 5-hour limit and a weekly limit, shared with codex. you need room in both. if a feature still shows a separate reset time, follow that notice. [3]

see also: [gpt-5.6 sol vs fable 5](https://dusk.bot/vs/gpt-5-6-sol-vs-fable-5)

## should i upgrade or pay for both?

**if you regularly run out and can switch tools, try both before upgrading.** first, see which limit stopped you. type `/usage` in [claude code](https://dusk.bot/ai-plans/claude-code) or `/status` in the [codex cli](https://dusk.bot/ai-plans/codex). [6] [2]

```
a month
claude pro and chatgpt plus  $40
claude max                   $100
chatgpt pro 100              $100
```

- **you run out before lunch with plenty left for the week.** chatgpt pro 100 removes the session limit. [7] at $100 a month, claude max keeps both limits. each rises to 5 times the allowance on claude pro. [1]
- **you've used up the week by thursday.** a fresh session won't refill a weekly allowance. open **settings** and select **usage** in claude or chatgpt to find your weekly reset time. [4] [3]

see also: [claude code vs gemini cli](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli), [claude vs chatgpt](https://dusk.bot/vs/claude-vs-chatgpt)

## which costs less if i code all year?

**claude pro's annual discount covers two months of chatgpt plus.** openai bills plus monthly only. [1] [3]

say you use claude code year-round and want codex to review pull requests in your two busiest months.

```
claude pro, paid yearly       $200
plus for two months           $40
total for the year            $240

plus alone for 12 months      $240
```

## how can i tell which agent writes better code?

**give both agents the same failing test from your project.** if your company only allows one provider, use that one.

1. start from separate copies of the same commit. note how much usage you have left on each plan.
2. give each agent the same bug report and test command. let it finish without hints.
3. run the original test and the rest of the suite. reject any fix that weakens the test.
4. compare how much of each plan the task used. if both patches pass, choose the one that took less of your time to review and fix.

## what does an hour of coding cost with an api key?

| model | input | cached input | output | last read |
| --- | --- | --- | --- | --- |
| claude opus 5.6 [8] | $4 | $0.20 | $20 | 28 dec 2026 |
| gpt-6.3 astra [9] | $8 | $0.40 | $40 | 28 dec 2026 |
| claude sonnet 5.6 [8] | $2 | $0.10 | $10 | 28 dec 2026 |
| gpt-6.2 sol [9] | $2 | $0.10 | $10 | 28 dec 2026 |
| claude haiku 5.5 [8] | $0.10 | $0.01 | $0.50 | 28 dec 2026 |
| gpt-6 luna [9] | $0.10 | $0.01 | $0.50 | 28 dec 2026 |

**our example hour costs $1.16 on either sonnet 5.6 or gpt-6.2 sol.** the table shows standard prices per million tokens. sonnet and sol match in all three columns. gpt-6.3 astra charges twice the opus 5.6 rate in each. [8] [9]

the [calculation](https://dusk.bot/ai-plans/api-or-plan) assumes 3 million input tokens, 92% from cache, and 40,000 output tokens. the longest prompt is 90,000 tokens. we excluded cache writes and tool fees.

one large request can break the tie. above 272,000 input tokens, including cached ones, sol charges higher rates on the entire request. sonnet keeps its standard rates. [9] [8]

## can i use claude code and codex in one app?

**yes. we make dusk bot, a desktop app that runs the official claude code and codex command-line apps.** you sign in to each yourself. [10] if one service goes down or you reach its limit, [switch the bot to the other](https://dusk.bot/docs/bots). the bot keeps its chats, files and memory.

each provider's terms apply. you can't transfer unused allowance between plans. dusk bot is free for personal use on your computer. work requires a license. [11]

## questions

### can i try codex or claude code without paying?

chatgpt free ($0) includes limited access to codex on desktop. chatgpt go ($8 a month) offers a limited trial. [12] [13] claude free doesn't include claude code. [1]

### why do i see an api cost when i pay for a plan?

claude code's `/usage` shows an estimate even on a subscription. [6] if `ANTHROPIC_API_KEY` is set, claude code uses it and you pay api rates. unset it before starting claude code to use your plan. [5] openai bills api key sessions separately too. sign in to codex with chatgpt to use plus. [2]

### can i spend claude max api credits on more claude code time?

no. the $100 in monthly api credits on max can't pay for extra claude code usage. [5] if you enable usage credits to keep coding past your limit, anthropic charges separately at api rates. [14]

### can i use both in the same repository?

yes. commit the fix from claude code, then ask `@Codex` to review the pull request on github. include the original bug report. only reviews on github count as code review usage. a local review uses your general codex allowance. [2]

## sources

1. [claude pricing](https://claude.com/pricing), checked 28 december 2026
2. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 28 december 2026
3. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 28 december 2026
4. [claude help: how usage and length limits work](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 28 december 2026
5. [claude help: use claude code with your plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 28 december 2026
6. [claude code docs: manage costs](https://code.claude.com/docs/en/costs), checked 28 december 2026
7. [openai help: about chatgpt pro tiers](https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers), checked 28 december 2026
8. [claude api pricing](https://platform.claude.com/docs/en/about-claude/pricing.md), checked 28 december 2026
9. [openai api pricing](https://developers.openai.com/api/docs/pricing.md), checked 28 december 2026
10. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
11. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
12. [chatgpt pricing](https://chatgpt.com/pricing/), checked 28 december 2026
13. [codex pricing](https://chatgpt.com/codex/pricing/), checked 28 december 2026
14. [claude help: usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 28 december 2026

## read next

- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)
- [**should i use codex or opencode with chatgpt plus?** switching tools won't reset your limit.](https://dusk.bot/ai-plans/codex-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
