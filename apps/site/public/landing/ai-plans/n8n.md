---
title: "n8n pricing for Cloud and self-hosted plans"
description: "n8n Cloud Starter includes 2,500 runs for €24 a month or €20 a month billed yearly. See how the same form can fit Starter or need Pro."
url: https://dusk.bot/ai-plans/n8n
---

# how much does n8n cost?

n8n cloud starter costs €24 a month for 2,500 workflow runs. pro starts at €60 a month for 10,000 runs. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-plans/n8n#how-made)

with yearly billing, starter works out to €20 a month and pro to €50. a four-step workflow uses one execution per run. community edition costs €0, and you pay for hosting. [2]

## is it worth paying for n8n yearly?

| plan | paid yearly | usage | last read |
| --- | --- | --- | --- |
| community (self-hosted) [2] | - | no limit from n8n; you pay for the server | 28 dec 2026 |
| starter [1] [2] | €240 a year (€20 a month) | 2,500 workflow runs a month, any number of steps | 28 dec 2026 |
| pro [1] [2] | €600 a year (€50 a month) | 10,000 workflow runs a month | 28 dec 2026 |
| business (self-hosted) [1] [2] | €8,000 a year (€666.67 a month) | 40,000 workflow runs a month | 28 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**a year of n8n starter or pro costs the same as 10 monthly payments.** pay monthly if you'll finish sooner. over a full year, you save €48 on starter or €120 on pro. n8n rounds that saving to 17%. [2]

see also: [openclaw vs n8n](https://dusk.bot/vs/openclaw-vs-n8n)

## how many n8n executions do i need?

**count how often each workflow starts, even if it finds nothing new.** suppose your form gets 20 leads a day. a webhook starts the workflow each time someone submits the form. a workflow set to run every 15 minutes also runs overnight. [2]

| when n8n runs | runs in a week | runs in 30 days | cloud plan |
| --- | --- | --- | --- |
| on each submission | 140 | 600 | starter |
| every 30 minutes | 336 | 1,440 | starter |
| every 15 minutes | 672 | 2,880 | pro |

the 15-minute schedule alone exceeds starter's 2,500 monthly runs. if this is your only workflow, running it every half hour saves €30 a month on annual billing. if your form supports webhooks, you can stay on starter without the wait.

## how does n8n pricing compare with zapier?

**n8n counts each workflow run. zapier counts each successful app action.** take the same form and have each submission start a workflow. it creates a contact, adds a spreadsheet row, alerts the sales team and emails the lead. the form trigger itself uses no zapier tasks. [3]

```
20 leads a day for 30 days
n8n      20 × 30     =   600 runs
zapier   20 × 30 × 4 = 2,400 tasks
```

that fits n8n starter at €20 a month billed yearly. it exceeds the 2,000 tasks included in [zapier team's starting tier](https://dusk.bot/ai-plans/zapier). [3]

if you only need the spreadsheet row, zapier uses 600 tasks. that fits professional, which starts at $19.99 a month billed yearly for 750 tasks. [3]

## what does n8n cost per 1,000 executions?

**at full use, n8n pro costs €5 per thousand executions on annual billing.** these averages use n8n's advertised monthly rates, including the rounded €667 for business. they aren't overage fees. [2]

| plan | runs a month | cost per 1,000 runs |
| --- | --- | --- |
| starter | 2,500 | €8 |
| pro | 10,000 | €5 |
| business | 40,000 | €16.68 |

business costs more per run than pro, even before hosting. consider it if you need single sign-on, separate test and production environments, or version control with git. [2]

see also: [hermes agent pricing](https://dusk.bot/ai-plans/hermes-agent)

## does n8n charge per user or per step?

| the rule | in their words | last read |
| --- | --- | --- |
| users and workflows [2] | "All plans include unlimited users and workflows and every integration." | 28 dec 2026 |
| what a run is [2] | "monthly workflow executions, regardless of complexity." | 28 dec 2026 |

**no. adding a teammate or a step won't use another execution.** to see how many runs you've used, look for production executions in n8n insights. the number of runs saved in your history can be lower because n8n removes older records. [2]

## how much does it cost to self-host n8n?

**n8n community edition has no license fee.** you pay for the server and handle updates and backups. if upkeep takes an hour a month, add the value of that hour to your hosting bill. compare that total with starter's €20 a month on annual billing, provided your runs fit.

**n8n business also requires your own server.** the license costs €800 a month or €8,000 a year. [1] if you need n8n to host the business features, ask for an enterprise quote. [2]

## when would i use a bot instead of n8n?

**use a bot to pick out leads that need a reply.** keep n8n for the steps that must happen the same way every time, like recording each lead.

we make dusk bot, a desktop app for running ai bots. [4] you can set up a [routine](https://dusk.bot/docs/routines) by texting a bot “every morning, read yesterday's inquiries and flag requests for a quote.”

work requires a license. personal use is free on your computer or your own server. on a laptop, routines pause while it sleeps. [5] [6] compare [n8n alternatives](https://dusk.bot/alternatives/n8n).

## questions

### is n8n free?

yes, if you host n8n community edition yourself. n8n cloud has a free trial with no credit card required. starter and pro are paid plans. [2]

### does n8n count each row in a spreadsheet as an execution?

no. if one workflow run processes the whole sheet, n8n counts one execution. if each new row starts a separate run, each row uses an execution. [2]

### does buying n8n business cancel my cloud subscription?

no. n8n leaves your existing subscription active. cancel it separately to avoid paying for both. if you pay yearly, contact n8n sales before switching. [2]

### what happens if i exceed my n8n business allowance?

your workflows keep running, but n8n may charge for extra executions. if you use the same business license key on several servers, their usage counts toward one allowance. [2]

## sources

1. [n8n pricing](https://n8n.io/pricing/), checked 28 december 2026
2. [n8n pricing](https://n8n.io/pricing/), checked 28 december 2026
3. [zapier pricing](https://zapier.com/pricing), checked 28 december 2026
4. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
5. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
6. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)

## read next

- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**what are the best ai agents for business?** what will 25 people cost each month?](https://dusk.bot/guides/ai-agents-for-business)
- [**which ai assistant is best for you?** what each does for $0 and where it stops.](https://dusk.bot/guides/best-ai-assistant)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
