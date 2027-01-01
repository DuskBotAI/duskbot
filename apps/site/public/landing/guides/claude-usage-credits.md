---
title: "Claude usage credits: costs, spending caps and refunds"
description: "See what one long Claude reply costs, how to cap extra spending or turn it off, and which credits you can use in Claude Code."
url: https://dusk.bot/guides/claude-usage-credits
---

# how do claude usage credits work?

claude usage credits pay for extra requests at standard api rates on top of your subscription. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-usage-credits#how-made)

once you hit a limit, claude automatically spends available credits if you’ve enabled them. [1] set a monthly cap and leave auto-reload off. [1] to stop paid usage, switch off **usage credits** in **settings** → **usage**. [1]

## which claude credits can i spend on another chat?

**usage credits cover extra chat, and a bundle gives you a discount on those credits.** [4] even a full balance of monthly api credits won’t pay for another message after you hit your limit. [5] here’s how the balances work as of 29 december 2026.

| credit | who gets it | where it works | when it expires | refundable? |
| --- | --- | --- | --- | --- |
| usage credits [1] [3] [7] | pro, max and ultra subscribers. [1] owners manage credits on team and seat-based enterprise. | claude chats, cowork and claude code [1] | personal purchases from 7 december 2026 generally last 12 months. [1] earlier purchases generally don’t expire. [1] | generally no. used credits are never refunded. [1] |
| usage bundles [1] [3] [4] [7] | pro, max, ultra and team. [4] | one balance across claude apps, code, cowork and third-party products using your claude account. [4] | personal purchases follow the dates above, with country exceptions. [1] team bundles last 12 months. | generally no. [4] used credits are never refunded. [1] |
| monthly api credits [5] [12] | max gets a $100 monthly credit and ultra a $200 monthly credit. [5] team pools a monthly credit of up to $500. [5] after seven days on the plan, max and ultra subscribers or team owners claim the credits by linking a claude console organization. [5] | apps and agents on the claude platform. excludes interactive claude code and extra chat usage. [5] | end of the billing cycle. unused credit doesn’t carry over. [5] | no, even if you get a plan refund. [12] |
| guest pass reward [6] [7] | whoever sent the pass, if its offer includes a reward and the guest becomes a paying subscriber. [6] the guest’s trial renews at the regular price unless they cancel. [6] extra passes from the december 2026 holiday offer pay eligible max and ultra subscribers $10, which lasts one year. [16] | anywhere your usage credits work, on the sender’s account. [6] | 90 days after issue unless the offer says otherwise. [6] forfeited if you cancel or move to the free plan. [6] | not refundable and no cash value, except where the law requires a refund or in cases of fraud. [7] |

## how do i turn off claude usage credits?

**open settings → usage and switch off usage credits.** [1] turning off auto-reload alone still lets claude spend the balance you already have. [1]

if you’re looking at a limit warning, do this before sending another message. the warning can stay on screen until your first paid request goes through. then it changes to “now using credits”. [1]

look under **settings** → **usage** for your spending this month and your next reset. buying credits leaves your [usual reset times](https://dusk.bot/ai-plans/claude-limits) unchanged. [1] [2]

one reason the switch might be on when you don’t remember enabling it is a guest pass reward. accepting one gives anthropic permission to turn on usage credits. [6]

on team and seat-based enterprise, turning off usage credits doesn’t stop charges for services such as code review and claude tag. [3] to stop those charges, an owner can open **organization settings** → **usage** and set each service’s spend limit to $0 under **services**. [3]

## how do i turn on extra usage without an open-ended bill?

**set a monthly spending limit and make a one-time purchase.** [1] on pro, max and ultra, paid usage stops when you reach the cap or run out of credits with auto-reload off. [1]

1. open **settings** → **usage**. turn on **usage credits** and add a payment method if asked. [1]
2. select **adjust limit** and enter the most you’re willing to spend on extra usage this month. **set to unlimited** removes that restriction. [1]
3. purchases are generally non-refundable. [1] choose **buy usage credits**, pick an amount and select **continue**. read the expiry date before confirming. [1]
4. leave **auto-reload** off for a one-off job. if you want recurring purchases, enable it on the web and choose the balance below which claude should buy more. [1]

where mobile purchases are available, you can buy credits and set the cap in the app. use the web to manage auto-reload. [1]

on team and seat-based enterprise, an owner manages the budget under **organization settings** → **usage**. the last request can take the organization slightly over its cap because anthropic calculates its cost after it finishes. [3]

see also: [claude tool-use limit](https://dusk.bot/guides/claude-tool-use-limit)

## why is claude spending credits when i still have pro usage left?

**on pro, fable costs usage credits from the first request.** the same rule applies to standard seats on team and seat-based enterprise. [8]

if you still have included usage, choose sonnet in the model picker to keep working on pro without spending credits. [8] [10]

max, ultra and premium seats on team and seat-based enterprise include fable for up to 50% of the weekly allowance. [8] that share comes out of the same weekly allowance as your other models. [8]

once you exhaust the fable share, you can keep using fable on paid credits. [8] on max and ultra, the switch happens automatically if usage credits are on and you have a balance. [1] to stay within your allowance, switch models to use what’s left or turn off usage credits. [8] [1]

## how much does one long claude reply cost?

**in this example, one long fable 5.2 reply on pro costs $0.40 in usage credits before tax.** [8] [9] half the cost comes from what claude reads.

suppose you ask claude to rewrite a report. assume 25,000 input tokens and 5,000 output tokens, with no caching or tool calls. thinking is always on for fable 5.2 and counts toward the 5,000 output tokens. [13] [14]

as of 29 december 2026, these are the standard [claude api prices](https://dusk.bot/guides/claude-api-pricing) per million tokens for fable 5.2. [13]

```
input   25,000 ÷ 1,000,000 × $8 = $0.20
output   5,000 ÷ 1,000,000 × $40 = $0.20
total   $0.20 + $0.20 = $0.40 before tax
```

while the report is in context, claude reads it again as input with each new message in the same chat. [15] that’s why a short follow-up can still cost money. claude counts project documents it reads as part of the input. [1] if the next job has nothing to do with the report, start a fresh chat.

see also: [claude pro tokens](https://dusk.bot/guides/how-many-tokens-claude-pro)

## does claude code use my usage credits?

**yes. a terminal session and your chats share the same plan limits and can spend the same usage credits.** [1] if claude code used up your allowance, your next chat could be the first paid request. [1]

monthly api credits won’t cover an interactive claude code session. [5] for a script you run yourself with the `-p` flag, the sign-in matters. [5]

- signed in with your claude subscription, the script draws from your plan allowance. [5]
- using an api key from the console organization you linked to your plan, the script can spend your monthly api credits. once those run out, the organization’s purchased credits or auto-reload can take over. [5]

runs started by the github action, an editor extension or the desktop app still count as claude code usage, so monthly api credits don’t cover them, even with `-p`. [5]

## should i buy credits, get a bundle or upgrade to max?

**buy capped credits for an occasional deadline. upgrade when the extra work your new plan would cover regularly costs more than the price difference.**

for [pro versus max](https://dusk.bot/ai-plans/claude-pro-vs-max), here’s the gap with monthly billing as of 29 december 2026. [10]

```
max minus pro
$100 - $20 = $80 before tax
```

look at your usage history in **settings** → **usage**. [1] compare the credits you consumed each month with that gap. a large purchase can cover several months, so a single receipt can make upgrading look cheaper than it is.

max includes five times pro’s session and weekly usage. [10] if you upgrade after hitting a limit, the new allowance applies immediately. [2]

if your extra spending stays below the gap, look at **buy usage credits** → **select a bundle size**. discounts vary by account and bundle size. [4] buy only what you expect to use before expiry.

there’s a catch with large purchases. a bundle that takes you past the monthly discount threshold gets no discount at all. the threshold is $2,000 in bundle value for individuals and $3,000 for team. [4]

until 4 pm pacific time on 3 january 2027, eligible paid accounts use their included allowance at half the usual rate. credits still cost the usual amount. [16]

## questions

### what happens to my usage credits if i cancel claude?

your purchased balance stays on your account, but you need an active paid plan to spend it. [1] deleting your account generally forfeits the balance. certain moves to an organization qualify for a refund on unused credits bought directly from anthropic. [12] you forfeit guest pass rewards if you cancel or move to the free plan. [6]

### do claude usage credits expire differently in japan, canada or taiwan?

yes. in japan, personal usage credits bought on or after 10 september 2026 expire after six months. in canada and taiwan, purchased usage credits don’t expire. [7] find the dates for your own purchases in **settings** → **usage**. [1]

### why did i get a second receipt from anthropic?

on the web, each credit purchase gets its own receipt, including a bundle or an automatic reload. open **settings** → **billing**, find the **invoices** section and select **view** beside the charge to see what you paid for. [11]

## sources

1. [anthropic on buying, limiting and disabling personal usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 29 december 2026
2. [anthropic on session limits, weekly limits and reset times](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 29 december 2026
3. [anthropic on team and seat-based enterprise credit controls](https://support.claude.com/en/articles/12005970-manage-usage-credits-for-team-and-seat-based-enterprise-plans), checked 29 december 2026
4. [anthropic on usage bundle discounts and purchase limits](https://support.claude.com/en/articles/14246112-buy-usage-bundles), checked 29 december 2026
5. [anthropic on monthly api credits and which claude code runs qualify](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans), checked 29 december 2026
6. [anthropic guest pass terms on rewards, automatic activation and cancellation](https://www.anthropic.com/legal/guest-pass-terms), checked 29 december 2026
7. [anthropic consumer credit terms on expiry by country, refunds and recurring charges](https://www.anthropic.com/legal/consumer-credit-terms), checked 29 december 2026
8. [anthropic on fable access and weekly allowances by plan](https://support.claude.com/en/articles/15424964-claude-fable-models-on-your-plan), checked 29 december 2026
9. [anthropic api pricing for fable 5.2 input and output tokens](https://platform.claude.com/docs/en/about-claude/pricing), checked 29 december 2026
10. [anthropic on pro and max monthly prices, models and usage allowances](https://claude.com/pricing), checked 29 december 2026
11. [anthropic on finding receipts for credit purchases and auto-reloads](https://support.claude.com/en/articles/16607638-understanding-your-pro-max-or-ultra-plan-invoices), checked 29 december 2026
12. [anthropic on refund exceptions for purchased and monthly api credits](https://support.claude.com/en/articles/12386328-request-a-refund-for-a-paid-claude-plan), checked 29 december 2026
13. [anthropic on fable 5.2 and always-on adaptive thinking](https://platform.claude.com/docs/en/models/fable-5-2/overview), checked 28 december 2026
14. [anthropic on billing thinking tokens as output](https://platform.claude.com/docs/en/build-with-claude/thinking/pricing), checked 29 december 2026
15. [anthropic on earlier chat messages counting as input on each turn](https://platform.claude.com/docs/en/build-with-claude/context-windows), checked 29 december 2026
16. [claude help: holiday usage promotion](https://support.claude.com/en/articles/19096155-holiday-2026-usage-promotion), checked 29 december 2026

## read next

- [**what do you get on the claude free plan?** the clock starts with your first message.](https://dusk.bot/guides/claude-free-plan)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**how much do claude team and enterprise cost?** what a seat buys and when usage costs extra.](https://dusk.bot/ai-plans/claude-team-and-enterprise)
- [**which claude model should i use?** sonnet on free, opus on pro and max.](https://dusk.bot/guides/best-claude-model)
- [**what are the best claude skills to install?** four of these are already in claude.](https://dusk.bot/guides/best-claude-skills)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
