---
title: "Codex vs Cursor pricing and how to use both on one plan"
description: "ChatGPT Plus includes Codex for $20 a month. Cursor's paid plans start at $8 a month. Compare what 20 hours of coding with GPT would cost."
url: https://dusk.bot/ai-plans/codex-vs-cursor
---

# codex vs cursor: do i need to pay for both?

chatgpt plus ($20 a month) covers codex inside the free editor from cursor, which is now grok build. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-plans/codex-vs-cursor#how-made)

on new plans, gpt in cursor's own agent needs premium ($30 a month) or higher and prepaid credit. [3] pick cursor for tab completion as you type. pick codex to hand off a fix and review the changes.

## when would i use cursor instead of codex?

**use cursor for a series of related edits.** say you add a time zone argument to `sendReport`. [cursor tab](https://cursor.com/docs/tab/overview) can suggest changes where you call that function, even in another file. press `Tab` to accept an edit and again to jump to the next one.

if all you know is that monday's report arrived on sunday, start with codex. give it the schedule and the recipient's time zone. ask it to reproduce the bug in a test, then fix it.

cursor's [pull request view](https://cursor.com/changelog/05-07-26) shows your team's comments and changes. chatgpt plus includes codex cloud tasks and automatic reviews on github. [1]

## which plan do i need for codex or cursor?

|  | chatgpt plus [1] [9] [14] | grok plus [5] [15] | grok premium [5] [15] |
| --- | --- | --- | --- |
| a month | $20 | $8 | $30 |
| paid yearly | monthly billing only | $80 a year ($6.67 a month) | $300 a year ($25 a month) |
| usage | a 5-hour limit and a weekly limit, shared with codex | the base weekly pool | 4x plus, per week |
| coding tool | codex: web, cli, ide and ios | grok build | grok build and grok bot |
| last read | 29 dec 2026 | 29 dec 2026 | 29 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**chatgpt plus and cursor's $0 plan are enough to use the codex extension.** cursor limits requests to its own agent on that plan. [4]

[cursor](https://dusk.bot/ai-plans/cursor) now appears as **grok build** on the x subscription. if you already pay for premium on that subscription, you have grok build. [5] for grok or composer, start with grok plus at $8 a month. [3]

grok premium gives you 4 times the weekly allowance of grok plus. grok build shares that allowance with grok chat and, on premium, with xai's agent app grok bot. [5]

see also: [claude code vs cursor](https://dusk.bot/ai-plans/claude-code-vs-cursor), [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)

## is chatgpt plus worth adding if i keep grok premium?

**yes, if you spend more than $20 a month on gpt in cursor and the work fits within chatgpt plus.** count only the credit you spent on gpt. a top-up can also pay for grok after you hit the weekly limit. [6]

say you use gpt-6.2 sol for an hour each weekday for four weeks. these monthly totals include the plans and credit used for those 20 hours. both codex examples assume you stay within plus limits.

```
cursor free  + codex on chatgpt plus   $20
grok premium + codex on chatgpt plus   $50
grok premium + gpt in cursor's agent   $53.12
```

cursor bills by the token. [6] our example hour costs about $1.16 at openai's standard api rates. [7] at that pace, spending on gpt passes the monthly fee for chatgpt plus during hour 18.

each hour assumes 3 million input tokens, 92% from cache, and 40,000 output tokens. we use unrounded rates for the totals. the estimate excludes tool fees and [grok build's charges for cache writes, fast mode and long context](https://docs.grok.com/build/agents-window/models/gpt-6-2-sol).

## how do i use my chatgpt plan in cursor?

**send the request from the codex sidebar.** choosing gpt in cursor's model picker spends prepaid credit from the first request on the x subscription. [3]

1. if you're in the [agents window](https://docs.grok.com/build/agents-window/agent/agents-window), open the command palette and run `Open IDE`.
2. in the editor, open **Extensions** and install [openai's codex extension](https://developers.openai.com/codex/ide/).
3. select the codex icon. if it's missing, run `Codex: Open Codex Sidebar` from the command palette.
4. choose **Sign in with ChatGPT**. an api key puts the work on a separate bill. [1]

openai also lists apps such as [opencode](https://dusk.bot/ai-plans/codex-vs-opencode) that can use your chatgpt plan directly. they draw on your existing allowance. [8]

## why can't i use codex after my session resets?

**your weekly limit can still stop you after the shorter limit resets.** on chatgpt plus, openai is rolling out a 5-hour limit and a weekly limit, shared with codex. open **Settings > Usage** in chatgpt to see when each limit resets. [9] if you reach either one, eligible requests can use credits you already own. [1]

for the shorter window, openai estimates 17 to 180 local codex messages on gpt-6.2 sol. cloud tasks can use more of your allowance per request. [1]

plus also includes voice, image generation and deep research where available. once chatgpt and codex share your allowance, a research report on monday can leave less for friday's code review. text replies on instant don't count. [9]

## can i run tests on my computer from my phone?

**yes. we make dusk bot, a desktop app for running ai bots. in it, give the bot your [project folder](https://dusk.bot/docs/files-and-apps) and [pair your phone](https://dusk.bot/docs/phone).** text the bot to run the failing test and report back. leave dusk bot open and your computer awake.

choose codex and sign in with chatgpt. dusk bot runs openai's command-line app on your computer. [10] the request counts toward your chatgpt allowance. cursor's agent isn't involved.

dusk bot is free for personal use on your computer. work requires a license. [11]

## questions

### do i have to switch from vs code to cursor for codex?

no. [openai's extension](https://developers.openai.com/codex/ide/) works in vs code and in cursor, a vs code fork. [12]

### does the price of cursor include gpt?

new cursor plans don't include gpt. grok plus ($8 a month) doesn't offer gpt in cursor's agent. premium ($30 a month) and higher tiers charge extra for it. [3] if cursor asks for credits and you still have weekly usage left, choose **Grok** or **Composer** in the model picker. [3]

### what if i still have cursor pro?

look under **Other Models** in your editor settings before you switch. [legacy cursor pro](https://docs.grok.com/build/agents-window/account/pricing/legacy-cursor-plans) includes a monthly allowance for gpt. you can keep that plan. switching to the x subscription gives up that allowance. [5]

### do i need chatgpt pro for codex?

no. chatgpt plus includes [codex](https://dusk.bot/ai-plans/codex) in your terminal, editor and the cloud. [1] consider pro if you keep hitting the shorter limit with room left for the week. pro drops that limit and keeps the weekly one. [13]

## sources

1. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 28 december 2026
2. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
3. [the x subscription: usage limits](https://docs.x.ai/x-subscription/usage-limits.md), checked 29 december 2026
4. [cursor pricing (opens grok pricing)](https://cursor.com/pricing), checked 29 december 2026
5. [the x subscription: pricing](https://docs.x.ai/x-subscription/pricing.md), checked 29 december 2026
6. [the x subscription: prepaid balance](https://docs.x.ai/x-subscription/prepaid-balance.md), checked 29 december 2026
7. [openai api pricing](https://developers.openai.com/api/docs/pricing.md), checked 29 december 2026
8. [openai docs: sign in with chatgpt](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 29 december 2026
9. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 29 december 2026
10. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
11. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
12. [claude help: use claude code with your plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 29 december 2026
13. [openai help: about chatgpt pro tiers](https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers), checked 29 december 2026
14. [chatgpt pricing](https://chatgpt.com/pricing/), checked 29 december 2026
15. [grok plans and pricing](https://grok.com/pricing), checked 29 december 2026

## read next

- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**how do i set up perplexity mcp?** bring search into your editor or tools into chat.](https://dusk.bot/guides/perplexity-mcp)
- [**chatgpt work vs codex** fix the file or the code that made it.](https://dusk.bot/vs/chatgpt-work-vs-codex)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**is github copilot the same as microsoft copilot?** one name. separate accounts and bills.](https://dusk.bot/vs/github-copilot-vs-microsoft-copilot)
- [**gpt-5.6 sol vs claude fable 5** one code review, four api bills.](https://dusk.bot/vs/gpt-5-6-sol-vs-fable-5)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
