---
title: "Cursor usage limits and what to do when you hit one"
description: "Find your Cursor reset date, see which models spend prepaid credit and stop extra charges on the X Subscription or a legacy Pro plan."
url: https://dusk.bot/guides/cursor-usage-limits
---

# hit a cursor usage limit mid-task?

cursor is now grok build. [9] switch to grok or composer if their pool has room. [6] otherwise, wait for the reset or pay for extra usage if available. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/cursor-usage-limits#how-made)

find your balance and reset date under **grok dashboard > usage** on paid x subscription plans (weekly) or **grok dashboard > billing** on legacy plans like pro (monthly). [1]

## which cursor usage limit applies to me?

| what counts | the x subscription (paid) | legacy cursor plans |
| --- | --- | --- |
| grok 4.7, grok 4.6, grok 4.5 and composer 2.5 [1] [3] | one weekly pool shared with eligible activity across grok and grok build | a monthly first-party models pool on every legacy plan |
| models from other companies, like claude and gemini [2] [3] | prepaid credit from the first request on premium, super and ultra. unavailable on plus | a separate monthly other models pool on pro, pro+, ultra and teams. hobby and start don't include it |
| when included usage resets [1] | weekly on the date under **usage** | monthly with your billing cycle. everyone on a legacy team resets together |
| how you pay for extra requests [3] [4] | buy prepaid credit upfront, with optional automatic top-ups | on-demand usage goes on a monthly bill after you use it. unavailable on hobby and start |

see also: [claude usage limits](https://dusk.bot/ai-plans/claude-limits)

## what to do when cursor hits a usage limit

**you can get a buy-credits message with weekly usage left on the x subscription.** [6]

1. **switch models.** open the picker at the top of chat and choose grok 4.7 or composer 2.5. [5] `Cmd+/` or `Ctrl+/` cycles through models in chat or the agent panel. [5]
2. **wait if that pool is empty.** grok and composer draw from the same included allowance. [1] jot down the last change and the failing test so you know where to pick up after the reset.
3. **decide whether to pay for extra usage.** on the x subscription, a top-up charges you immediately. [4] a blank monthly limit means there's no cap. [10] legacy pro, pro+ and ultra bill on-demand usage monthly after you use it. [3] hobby and start have no on-demand usage, so ai features pause until the reset. [3]
4. **set a cap before you resume.** on the x subscription, open **billing & invoices > additional usage credits**. [8] set or check **monthly additional usage limit** before choosing **buy credits**. [8] teams need a billing admin. [8] on legacy pro, pro+ or ultra, enable on-demand usage under **billing** and set a monthly spend limit. [3]

see also: [codex usage](https://dusk.bot/guides/codex-usage)

## where is the cursor usage dashboard?

**on the x subscription, look for cursor in the usage breakdown even if you worked in the grok build terminal.** [11]

open `grok.com/dashboard/usage` to see how much of your weekly pool you've used, the next reset date and your prepaid credit. [1] your editor settings also show the remaining usage and reset date. [2]

two details can make a fresh reset look wrong. after your first activity following a weekly reset, the meter shows at least 1%. [6] the countdown to the next reset rounds up to whole days, so **it resets in 1 day** can mean less than 24 hours remain. [6]

on a legacy plan, open `grok.com/dashboard/billing` for the remaining allowance and reset date. [1] **included usage** is covered by your subscription and **on-demand usage** costs extra. [4] legacy usage resets monthly with your billing cycle. [1]

## why am i spending credit with weekly usage left?

**on the x subscription's premium, super and ultra plans, claude and gemini spend credit from the first request.** [2] the weekly reset won't refill that credit balance. [1]

open **billing & invoices > additional usage credits** to see where the credit went. [4] the usage dashboard also shows costs for individual requests. [1]

if you remember picking grok or auto, look at two things.

- **auto mode.** cost mode bills as a first-party request regardless of which model handles it. [1] on teams and enterprise with grok build router on, **balance** and **intelligence** can send requests to third-party models at their list prices. [1]
- **subagents.** these agents handle parts of a larger task. [5] a subagent can use a third-party model while the picker shows auto, grok or composer. [1] grok build bills those requests at the list price of the third-party model the subagent uses. [1]

on teams and enterprise, eligible third-party requests also cost $0.25 extra per million tokens, the units used to price model input and output. [12] individual plans don't pay this rate, and cost mode requests are exempt. [2]

## how to stop automatic charges on the x subscription

**turning off auto top-up leaves credit you already bought available to spend.** [4]

open **billing & invoices > additional usage credits**. [8] on a team, only admins who manage billing can see that page. [8]

- **stop automatic purchases.** auto top-up charges your saved payment method whenever the balance falls below your chosen threshold. [7] open **set auto top-up** and turn it off. [8]
- **limit paid usage.** leaving the monthly limit blank means there's no cap. [10] choose **edit** next to **monthly additional usage limit**, enter an amount and save it. [8]

buying more prepaid credit doesn't raise your monthly spending cap. [7] if you've reached the cap, paid usage pauses until next month or until you raise it, even with credit left. [4]

## how to avoid an extra bill on legacy cursor pro

**raising your spend limit mid-cycle can put earlier usage back on your bill.** [4]

requests can briefly run past a spending limit before enforcement catches up. [4] on legacy plans, grok temporarily credits that excess. [4] leave the limit unchanged or turn off on-demand usage to keep the credit. [4]

on legacy pro, pro+ and ultra, on-demand usage starts off. [3] if you've enabled it, open **billing** and turn it off in your spending settings to stop at your included allowance. [4]

legacy teams standard and premium have on-demand usage on by default. [4] an admin can disable it or set a team-wide limit in the team dashboard. [3]

switching from pro to the x subscription is permanent and gives up your included third-party allowance. [3] any unbilled on-demand usage goes on one final invoice, and the switch waits until you pay it. [3] compare the [cursor plans](https://dusk.bot/ai-plans/cursor) first.

## why did my cursor usage go so fast?

**look at what ran outside the editor before blaming the last prompt.**

on the x subscription, eligible activity in grok chat, voice, imagine and grok bot draws from the same weekly pool as grok build. [2] different activities draw different amounts from it. [11]

on premium, super and ultra, [cloud agents](https://dusk.bot/guides/cursor-cloud-agents) use the same allowance as the editor at the selected model's rate. [13] [2] include those runs when you look back over a busy day.

model choice affects how quickly both kinds of plan use up their allowance. [1] once you're paying for additional usage, grok 4.7 in fast mode costs more than standard speed for the same amount of input and output. [2] try standard speed for the next routine fix.

## how many prompts do i have left?

**grok publishes no fixed prompt count for a week on the x subscription or a month on cursor pro.** [2] [3]

the x subscription's premium plan includes 4 times the weekly usage of plus. [14] grok doesn't give a token total or dollar value for that base weekly pool. [2] it doesn't give a fixed dollar amount for either legacy pro pool in its plan breakdown either. [3]

for a rough estimate, read the percentage used before and after a typical fix. say it went from 70% to 76%, with no other grok activity during the fix.

```
76% - 70% = 6 percentage points per fix
100% - 76% = 24 percentage points left
24 / 6 = 4 more fixes at the same rate
```

use that estimate for similar work on the same model. take another reading when you change models or start a bigger job.

## questions

### does starting a new cursor chat switch me back to an included model?

no. your model selection carries over to new conversations until you change it. [5] open the picker at the top of chat to see which model is active and change it. [5]

### does unused cursor usage roll over?

unused included usage doesn't roll over on either kind of plan. [1] prepaid credit on the x subscription survives the weekly reset and stays available until you spend it or it expires. [1]

### can someone else on my team use up my weekly allowance?

no. on a self-serve team under the x subscription, each paid seat has its own weekly pool for eligible first-party usage. [6] teammates can still use up the shared prepaid credit you'd fall back on through third-party requests or usage beyond their weekly pools. [6] enterprise limits depend on the contract and admin settings. [6]

### what happens when cursor pro runs out of other models usage?

legacy pro has a separate allowance for grok and composer. [3] switch to one of those models if that allowance has room. continuing with a third-party model after its pool runs out costs extra through on-demand usage, which starts off on pro. [3]

## sources

1. [grok build usage and limits](https://docs.grok.com/build/agents-window/help/models-and-usage/usage-limits), checked 29 december 2026
2. [grok build models and pricing](https://docs.grok.com/build/agents-window/models-and-pricing), checked 29 december 2026
3. [legacy grok build plans](https://docs.grok.com/build/agents-window/account/pricing/legacy-cursor-plans), checked 29 december 2026
4. [grok build usage charges](https://docs.grok.com/build/agents-window/help/account-and-billing/overages), checked 29 december 2026
5. [grok build available models](https://docs.grok.com/build/agents-window/help/models-and-usage/available-models), checked 29 december 2026
6. [x subscription usage limits](https://docs.grok.com/x-subscription/usage-limits), checked 29 december 2026
7. [x subscription extra usage credits and top-ups](https://docs.grok.com/x-subscription/extra-usage), checked 29 december 2026
8. [managing the x subscription](https://docs.grok.com/x-subscription/manage), checked 29 december 2026
9. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
10. [the x subscription: prepaid balance](https://docs.x.ai/x-subscription/prepaid-balance.md), checked 31 december 2026
11. [the x subscription: usage limits](https://docs.x.ai/x-subscription/usage-limits.md), checked 31 december 2026
12. [the x subscription: grok build token rate](https://docs.x.ai/x-subscription/cursor-token-rate), checked 31 december 2026
13. [grok build cloud agent plans and handoff](https://docs.grok.com/build/agents-window/help/ai-features/cloud-agents), checked 29 december 2026
14. [the x subscription: pricing](https://docs.x.ai/x-subscription/pricing.md), checked 31 december 2026

## read next

- [**is cursor free, and when does it run out?** the free plan stays. the allowance runs out.](https://dusk.bot/guides/is-cursor-free)
- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**is cursor now grok build?** same editor. the plan switch is optional.](https://dusk.bot/vs/cursor-vs-grok-build)
- [**cursor vs windsurf, now grok build vs devin desktop** what your editor subscription covers.](https://dusk.bot/vs/cursor-vs-windsurf)
- [**grok build cli vs claude code** which edits you can undo and who pays.](https://dusk.bot/vs/grok-build-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
