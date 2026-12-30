---
title: "ChatGPT Plus limits and how Codex counts toward them"
description: "Find out which ChatGPT Plus limit you hit, what still works on Instant and how many local Codex messages to expect on Astra, Sol and Luna."
url: https://dusk.bot/ai-plans/chatgpt-limits
---

# what are the chatgpt plus limits?

on chatgpt plus ($20 a month), openai is rolling out a 5-hour limit and a weekly limit, shared with codex. you need usage left in both. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/ai-plans/chatgpt-limits#how-made) · [Deutsch](https://dusk.bot/de/chatgpt-kostenlos) · [Português](https://dusk.bot/pt-br/chatgpt-gratis) · [日本語](https://dusk.bot/ja/chatgpt-muryo)

text replies on instant don't count. higher reasoning, voice and image generation do. [1] for the shorter window, openai estimates 17 to 180 local codex messages on gpt-6.2 sol. [2] chatgpt pro has only the weekly limit. [3]

## why am i still at my limit after a reset?

**your weekly allowance resets separately.** in chatgpt, open **Settings**, then **Usage**. look for the limit you've reached and the reset time beside it. [1]

suppose it's wednesday. the shorter limit resets at noon and the weekly limit resets on friday.

- if you still have weekly usage left, you can use codex again at noon.
- if you've used up the week, the noon reset won't help. you can still chat on instant while you wait for friday. [1]

in the codex cli, type `/status` during a session to see what's left. [2]

see also: [codex usage reset](https://dusk.bot/guides/codex-usage-reset), [meta ai vs chatgpt](https://dusk.bot/vs/meta-ai-vs-chatgpt)

## why is send greyed out on instant?

**after you hit a shared limit, picking instant from the model menu may leave Send disabled.** choose **Continue with Instant** in the chat. if that option is missing, start a new chat on instant. [1]

a new chat won't reset your allowance or restart a paused task. openai support can't reset your limits either. [3]

## how many codex messages do i get on chatgpt plus?

**there's no fixed message count.** openai estimates how many local codex messages fit in the shorter window on plus and business standard. [2]

| model | estimated local messages |
| --- | --- |
| gpt-6.3 astra | 18 to 150 |
| gpt-6.2 sol | 17 to 180 |
| gpt-6 luna | 350 to 3,000 |

one message can ask codex to fix a typo or trace a bug across several files. tracing the bug can use far more of your allowance. cloud tasks share that allowance and can use more than local work. [2]

on plus, **Fast** uses your allowance at twice the **Standard** rate on gpt-6.3 astra and gpt-6.2 sol. [2]

see also: [chatgpt work vs codex](https://dusk.bot/vs/chatgpt-work-vs-codex)

## which chatgpt plans have a weekly limit only?

| plan | a month | usage | last read |
| --- | --- | --- | --- |
| free [8] | free | "unlimited text chats", limited uploads, images and research | 30 dec 2026 |
| go [8] [9] | $8 | more messages with tools, uploads and images than free | 30 dec 2026 |
| plus [1] [2] [8] | $20 | a 5-hour limit and a weekly limit, shared with codex | 30 dec 2026 |
| pro 100 [3] [8] | $100 | weekly allowance only, "lowest of the three tiers" | 30 dec 2026 |
| pro 500 [3] [8] | $500 | weekly allowance only, "highest of the three tiers" | 30 dec 2026 |
| business, standard seat [4] [10] | $25 | a 5-hour limit and a weekly limit, like plus (read 29 dec 2026) | 29 dec 2026 |
| business, premium seat [10] | $125 | higher than standard, no 5-hour limit (read 29 dec 2026) | 29 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**chatgpt pro and business premium have only a weekly limit on shared usage.** business standard works like plus. if chatgpt shows a separate notice for a model or feature, use the reset time in that notice. [4]

## what counts toward my chatgpt plus limit?

| the rule | in their words | last read |
| --- | --- | --- |
| doesn't count [1] | "Text chats on Instant are unlimited, subject to abuse safeguards, and don't use your allowance." | 30 dec 2026 |
| counts [1] | "Higher reasoning, advanced models, Voice, and image generation count toward it." | 30 dec 2026 |
| the two clocks [1] | "A five-hour reset doesn't refill your weekly allowance." | 30 dec 2026 |
| on pro [3] | "There's no five-hour limit on that allowance." | 29 dec 2026 |
| the codex numbers [2] | "These estimates are not fixed message limits" | 30 dec 2026 |

**chatgpt can use your allowance even if you start on instant.** ask instant for the wording on a party invitation and the text reply doesn't count. ask it to draw the invitation and the image does. [1]

chatgpt can also switch to higher reasoning on its own. that step counts. a deep research report can use your allowance too. [1]

## can i set a usage limit for a connected app?

**yes, you can cap a participating app's share of your weekly allowance.** signing in with chatgpt and letting an app use your plan are separate choices. if you allow both, the app draws from your existing allowance. [1]

1. in chatgpt, open **Settings**, then **Usage**.
2. under **App limits**, open the percentage menu beside the app.
3. choose a weekly percentage and select **Save**. [5]

the cap doesn't reserve any usage for the app. connected apps can spend your chatgpt credits after you reach your limit only if you've allowed it. [6]

## should i wait, buy credits or upgrade to pro?

**keep plus if you can wait for the reset.** for a one-off deadline, look for credits under **Settings**, then **Usage**. only eligible tasks can use them. [1] [4]

on plus and pro, codex can automatically spend credits you already have once your included usage runs out. openai estimates 2 to 15 credits for a typical gpt-6.2 sol task. [2]

consider [pro 100](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro) if the shorter limit keeps stopping you with weekly usage to spare. pro removes that limit. [3] compare last month's spending on extra credits with the $80 monthly price difference.

## questions

### how many messages can i send a day on chatgpt plus?

chatgpt plus has no fixed daily count for text replies on instant. openai's abuse safeguards still apply. you can keep chatting on instant after you reach a shared limit. [1]

### do chatgpt and codex share limits?

yes on chatgpt pro and on standard and premium seats in eligible self-serve business workspaces. openai is rolling out shared usage to plus accounts. [4]

### does codex use my chatgpt plus allowance if i use an api key?

no. openai bills codex sessions that use an api key separately at api rates. signing in to codex with chatgpt uses your plan instead. [2]

### does dusk bot get its own codex allowance?

no. we make dusk bot, a desktop app for running ai bots. when a bot runs openai's codex cli with your chatgpt sign-in, it uses your plan. [7] [2] a nightly routine can leave less for the morning. try a lighter model for that job or [switch the bot to another ai](https://dusk.bot/docs/bots).

## sources

1. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 30 december 2026
2. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 30 december 2026
3. [openai help: about chatgpt pro tiers](https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers), checked 29 december 2026
4. [openai help: choosing a model](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt), checked 29 december 2026
5. [openai docs: sign in with chatgpt](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 30 december 2026
6. [openai help: your chatgpt plan in other apps](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites), checked 30 december 2026
7. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
8. [chatgpt pricing](https://chatgpt.com/pricing/), checked 30 december 2026
9. [codex pricing](https://chatgpt.com/codex/pricing/), checked 30 december 2026
10. [openai help: chatgpt business overview](https://help.openai.com/en/articles/8792828-chatgpt-business-overview), checked 29 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)
- [**does chatgpt have a student discount?** the plus offer closed. codex credits remain.](https://dusk.bot/guides/chatgpt-student-discount)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
