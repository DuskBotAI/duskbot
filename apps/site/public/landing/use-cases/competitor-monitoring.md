---
title: "How to monitor competitors with AI and avoid false alerts"
description: "Copy a weekly prompt for pricing pages and changelogs. See why Lindy’s starting price rose while the cost of 5,000 credits stayed the same."
url: https://dusk.bot/use-cases/competitor-monitoring
---

# how do i monitor competitors with ai?

ask ai to compare each competitor’s pricing page and changelog with dated copies. dusk bot can do this weekly on your computer with a $12 monthly work license. [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/use-cases/competitor-monitoring#how-made)

for a price or plan change, ask for the old and new wording, both dates and a link. list new releases separately. flag any page that failed to load.

## the routine

**start with two links per competitor.** save the public pricing and changelog links in `competitors.txt` with one address per line. if you know how much a customer uses each month, add that beside the price link. give the bot the folder that holds the file. [2]

send the message below in dusk bot, a desktop app for running ai bots. review the schedule card. open the routine in the bot’s side panel and choose **Run now**. [1] compare the first notes with the pages before you confirm them in chat.

paste this into a chat with your bot

```
every monday at 4 pm, use your own browser to visit the public links in competitors.txt in our project folder. never sign in, sign up, submit forms, buy anything or contact a competitor.

on the first visit to each page, save the link, date and exact wording in a note. save each plan’s price, currency, region and billing period where shown. note whether it’s per seat or per team. ask me to confirm the notes.

on later visits, compare each page with its last confirmed note. match the plan and billing terms. if i listed monthly usage, work out the bill for that usage on both dates.

report changes to prices, limits or availability in this chat. quote both versions with dates and a link. include links to new changelog entries. if a release note says who gets the change, quote that line. keep your conclusions separate.

ignore navigation, footers and date-only edits. save each successful visit as a new dated note. stay quiet on unchanged pages.

if a page won’t load or you can’t match the offer, report “read incomplete” with the link and reason. keep the last good note. don’t assume a missing plan has ended.
```

**when**

mondays at 4 pm

**needs**

the bot’s own browser and a project folder for links and notes. no connected app. [3]

what comes back looks like this (an example, not a real inbox)

```
orinth desk · team plan · monthly billing
orinthdesk.example/pricing
21 dec 2026 · “team plan includes 3 workspaces”
28 dec 2026 · “team plan includes 5 workspaces”

orinthdesk.example/changelog
28 dec 2026 · “new team accounts now include 5 workspaces”

the increase applies to new accounts. neither page says what existing customers get.

read incomplete · orinthdesk.example/studio/changelog
the page wouldn’t load. kept the 21 dec note.
```

see also: [price monitoring](https://dusk.bot/use-cases/price-monitoring)

## how do i tell if a competitor’s price increase matters?

**compare the bill for the same usage on both dates.** lindy raised its starting price and included more credits per active user. [6]

| lindy, per active user | 12 nov 2026 | 28 dec 2026 |
| --- | --- | --- |
| starting price per month | $29.99 | $49.99 |
| credits included | 3,000 | 5,000 |
| each extra 1,000 credits | $10 | $10 |

say you need 5,000 credits for one month. the november offer would have left you 2,000 credits short. the december offer covered all 5,000.

```
12 nov   $29.99 + 2 × $10 = $49.99
28 dec   $49.99 + $0      = $49.99
```

at 3,000 credits, you’d pay more. at 5,000, your bill would stay the same.

## how do i avoid false price alerts?

**match the billing period before you compare prices.** a lower monthly figure can mean the site switched to annual billing. look for “billed annually” beside the price, then switch back to the terms you saved.

- match the plan, region and currency. look for “per seat” beside the amount before treating it as the price for a team.
- keep first-month discounts separate from renewal prices.
- if a plan name disappears, record that. don’t substitute the next cheapest plan.

## why didn’t i get a report on monday?

**a quiet chat can mean the pages matched or the routine never ran.** open the routine in the bot’s side panel to see recent runs. [1] look for “read incomplete” in chat if a site blocked the visit.

on your computer, routines run while dusk bot is open and the computer is awake. dusk bot catches up once if you return less than 12 hours late. [1]

reopen at 9 pm on monday and the 4 pm routine runs. come back at 8 am tuesday and dusk bot skips it. choose **Run now** if you still need the report.

![Dusk bot’s Routines panel beside a chat with Echo, showing an inbox sweep and a routine for new support email.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

the routines panel sits beside the bot’s chat. the demo shows an inbox sweep and a routine for support email.

## the guard rails

- use the bot’s own browser and keep it signed out. a bot can click send on a website without asking you. [3]
- verify the wording before quoting it on a sales call or in a [newsletter](https://dusk.bot/use-cases/newsletter). the date you first saw a change may differ from the day it took effect.
- once you confirm a change, ask the bot to compare against the new note next week. otherwise you’ll get the same alert again. keep the original for reference.

see also: [x (twitter)](https://dusk.bot/integrations/twitter)

## questions

### can i monitor competitors with chatgpt?

yes. start with chatgpt free if a daily update at a flexible time is enough. as of 28 december 2026, you can have 3 active tasks. each can run at most once a day. [7]

### will a weekly routine catch every price change?

no. a discount that starts on tuesday and ends on friday never appears in a monday comparison. public pages also miss private discounts and offers made on sales calls. use your quote or contract for a negotiated price.

### can the routine run with my laptop closed?

yes. run the bot on your own server or [dusk cloud](https://dusk.bot/docs/dusk-cloud). dusk cloud wakes up for the scheduled run, though the site can still block the visit. [4] dusk cloud pro includes a work license for one person at $50 a month. your ai provider bills you separately. [5]

### how do i compare several competitors at once?

put each company’s links in the same file and ask for one section per company. use [web scraping](https://dusk.bot/use-cases/web-scraping) for a table of the same fields across sites. for a broader question, such as which plans suit a small team, try [market research](https://dusk.bot/use-cases/market-research).

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: a bot’s computer](https://dusk.bot/docs/computer)
4. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
5. [dusk bot plans, work licenses and billing](https://dusk.bot/docs/account-and-billing)
6. [lindy’s prices and credits on 12 november and 28 december 2026](https://www.lindy.ai/pricing), checked 28 december 2026
7. [openai on scheduled tasks and plan limits in chatgpt](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 28 december 2026

## read next

- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**claude api pricing by model** the same invoices for 50 cents or $5.](https://dusk.bot/guides/claude-api-pricing)
- [**how much does claude cowork cost?** pro includes cowork for $20 a month.](https://dusk.bot/guides/claude-cowork-pricing)
- [**claude plan vs api: compare the bill you will pay** compare usage before comparing prices.](https://dusk.bot/guides/claude-subscription-vs-api)
- [**how much does grok bot cost?** $30 a month, or $300 for the year.](https://dusk.bot/guides/grok-bot-pricing)
- [**how much does an ai agent cost?** what you pay to build it and run it.](https://dusk.bot/guides/how-much-does-an-ai-agent-cost)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
