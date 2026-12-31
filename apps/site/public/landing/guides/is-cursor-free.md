---
title: "Is Cursor free? Usage limits, models and trial details"
description: "See what Cursor's free plan includes, where to find your next reset, which models cost extra and what you can do when you hit the limit."
url: https://dusk.bot/guides/is-cursor-free
---

# is cursor free, and when does it run out?

yes. cursor, now grok build, has a free plan at $0 a month. [9] [10] you get limited use of agent, chat and tab autocomplete. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/is-cursor-free#how-made)

grok build doesn't publish a fixed number of free requests or tab completions. [1] on the x subscription, open **grok dashboard > usage** for your next reset date. [2] on legacy hobby, open **billing**. [2]

## what works on cursor free and what needs a paid plan?

| feature | free | what a paid plan changes |
| --- | --- | --- |
| agent and chat [1] [4] | limited usage | plus adds a weekly allowance shared with grok |
| included models [3] [4] | grok 4.7, grok 4.6, grok 4.5 and composer 2.5 | plus has the same models. premium adds a choice of speed and effort |
| tab autocomplete [1] [5] | yes, with limited usage | tab still uses built-in models even if you pay for a separate api key |
| claude, gemini and gpt [3] [4] | unavailable | premium or higher, with prepaid credit charged from the first request |
| cloud agents [1] [4] | unavailable | the x subscription's premium plan or higher. plus leaves them out |
| your own api key [4] [5] | free isn't listed as supporting personal keys | premium or higher for individual accounts. your provider bills you for chat requests |

## does cursor free expire after a trial?

**free is a plan with no listed expiry date.** [1]

as of 29 december 2026, grok build lists no standard free trial of a paid plan or trial length. [1] [8] new customers choose a plan under the x subscription, which includes free. [1]

open **grok dashboard > billing** and look at **current plan**. [1] if it says free, there's no trial deadline to count down to. [1]

still seeing **hobby**? that's the older free plan. [1] it gives you the same grok build features as free. [1] you can keep it without switching subscriptions. [1]

see also: [cancel cursor subscription](https://dusk.bot/guides/cancel-cursor-subscription)

## how much free usage do i have left?

**use the balance on your account to judge how much work you can finish.**

on the x subscription, **grok dashboard > usage** shows how much you've used, your next reset and any prepaid credit. [2] your editor settings show the same remaining usage. [2]

grok build describes a weekly reset for the x subscription. [2] it publishes a weekly allowance for paid plans, with no separate timetable or request count for free. [1] [4]

on legacy hobby, open **grok dashboard > billing** instead. legacy usage resets monthly with the billing cycle. [2]

your choice of model affects how quickly you spend the allowance. [2] for a useful estimate, note your balance before asking agent to fix a failing test. compare it again after the fix.

## what happens when i hit the cursor free limit?

**you'll see a notification in the editor.** [2] grok build doesn't publish the exact wording of that notice. [2]

- **to keep spending at zero**, wait for the reset date under **usage**. [2] you can also take the next question to another coding assistant.
- **if you're considering an upgrade**, compare the [cursor plans and their allowances](https://dusk.bot/ai-plans/cursor). upgrades take effect immediately. [1]
- **if you already have a paid plan**, going beyond the weekly allowance can spend prepaid credit at the selected model's rate. [4] review **billing > additional usage credits** before turning on automatic refills. [4]

## why did tab stop suggesting code?

**if the gray suggestions disappear, check your remaining usage first.**

free includes limited tab completions. [1] open **grok dashboard > usage** on the x subscription or **grok dashboard > billing** on legacy hobby. [2]

tab suggests code as you type, using your recent edits and the surrounding code. [7] if you have usage left, click the **tab** indicator in the bottom-right corner of the editor. [7]

look for a snooze, a global setting that turns suggestions off, or a rule for the file type you're editing. [7] if suggestions work in a javascript file but disappear in markdown, start with the file type setting.

open **grok build settings > tab** for the full controls. [7] when a suggestion appears, press `Tab` to accept it or `Esc` to dismiss it. [7] to accept one word at a time, use `Cmd+Arrow Right` or `Ctrl+Arrow Right`. [7]

## can i use my own api key on cursor free?

**free isn't listed as supporting personal api keys, and plus excludes them.** [4] [5]

grok build lists the x subscription's premium plan and above for individual accounts, along with legacy pro, pro+ and ultra. [5]

your provider bills you directly for requests made with your key. [5] on eligible individual plans, those requests leave your included usage and prepaid credit untouched. [5]

there's a privacy trade-off. grok build sends the key to its servers over an encrypted connection with each request and discards it afterward. [5] your provider's privacy policy applies. grok build's zero data retention policy doesn't cover these requests. [5]

on an eligible plan, open **grok build settings > models**, choose your provider, paste the key and click **save**. [5] supported options include claude, gemini and standard openai chat models without reasoning. [5]

personal keys work with chat models only. tab keeps using grok build's built-in models. [5]

see also: [cursor mcp](https://dusk.bot/guides/cursor-mcp)

## does cursor train on my code on the free plan?

**turn on privacy mode before asking about private code.**

grok build gives a default setting for teams but doesn't publish a training default for individual free accounts. [6] look at the switch on yours.

1. open grok build settings with `Cmd+Shift+J` or `Ctrl+Shift+J`. [6]
2. choose **general** in the sidebar and turn on **privacy mode**. [6]

with privacy mode on, neither grok build nor its model providers use your code for training. [6]

ai features still send your prompts and relevant code to model providers. [6] the privacy overview gives no storage country for free accounts. [6] if your code has to stay on your machine, leave those features off.

## can i switch to codex inside cursor for free?

**chatgpt free includes limited codex access in the desktop app only.** [11] that allowance doesn't cover the codex editor extension. [11]

if you're halfway through a fix, keep cursor open and take the question to the [codex desktop app](https://dusk.bot/guides/is-codex-free). give it the error, the change you already made and the result you expected. ask for a small fix you can review back in cursor.

if staying inside the editor matters, chatgpt plus includes codex in supported code editors. [12] for another option, see [can you use claude code for free?](https://dusk.bot/guides/use-claude-code-free)

## questions

### which models can i use on cursor free?

the free plan includes grok 4.7, grok 4.6, grok 4.5 and composer 2.5. [3] open the model picker at the top of chat to see your selection. press `Cmd+/` or `Ctrl+/` to cycle through models. [3]

### does unused cursor free usage roll over?

no. unused included usage doesn't carry into the next period on the x subscription or legacy plans. [2] look under **usage** for your next reset on the x subscription, or **billing** on legacy hobby. [2]

### will upgrading to plus let me use claude in cursor?

no. plus includes grok and composer only. [3] the x subscription's premium plan and above offer claude at the provider's api price, paid from prepaid credit starting with your first request. [4]

### can i run cursor cloud agents on the free tier?

no. free and plus both exclude cloud agents. [13] for a new individual subscription, [cloud agents](https://dusk.bot/guides/cursor-cloud-agents) start with the x subscription's premium plan. [1] they draw from the same weekly allowance as agent in the editor. [4]

## sources

1. [grok build pricing and free plan features](https://docs.grok.com/build/agents-window/help/account-and-billing/pricing), checked 29 december 2026
2. [grok build usage limits and reset dates](https://docs.grok.com/build/agents-window/help/models-and-usage/usage-limits), checked 29 december 2026
3. [grok build available models by plan](https://docs.grok.com/build/agents-window/help/models-and-usage/available-models), checked 29 december 2026
4. [grok build model pricing and additional usage](https://docs.grok.com/build/agents-window/models-and-pricing), checked 29 december 2026
5. [grok build personal api keys and billing](https://docs.grok.com/build/agents-window/help/models-and-usage/api-keys), checked 29 december 2026
6. [grok build privacy mode and data handling](https://docs.grok.com/build/agents-window/help/security-and-privacy/privacy), checked 29 december 2026
7. [grok build tab completion and controls](https://docs.grok.com/build/agents-window/help/ai-features/tab), checked 29 december 2026
8. [the x subscription pricing and existing plans](https://docs.grok.com/x-subscription/pricing), checked 29 december 2026
9. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
10. [the x subscription: pricing](https://docs.x.ai/x-subscription/pricing.md), checked 31 december 2026
11. [chatgpt pricing](https://chatgpt.com/pricing/), checked 31 december 2026
12. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 31 december 2026
13. [grok build docs: cloud agents](https://docs.grok.com/build/agents-window/help/ai-features/cloud-agents), checked 28 december 2026

## read next

- [**hit a cursor usage limit mid-task?** find the limit before you buy more credit.](https://dusk.bot/guides/cursor-usage-limits)
- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**is cursor now grok build?** same editor. the plan switch is optional.](https://dusk.bot/vs/cursor-vs-grok-build)
- [**cursor vs windsurf, now grok build vs devin desktop** what your editor subscription covers.](https://dusk.bot/vs/cursor-vs-windsurf)
- [**grok build cli vs claude code** which edits you can undo and who pays.](https://dusk.bot/vs/grok-build-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
