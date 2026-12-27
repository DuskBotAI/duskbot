---
title: "AI agent for ecommerce: order facts and faster replies"
description: "Use Shopify records and email to prepare customer replies, review abandoned checkouts and improve product copy. Keep refunds and publishing with you."
url: https://dusk.bot/for/ecommerce
---

# an ai agent for the shop work between orders

**answer "where's my order?" with the right order open.** a store bot reads shopify records and customer email, then prepares replies from the details it finds.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/for/ecommerce#how-made)

it can also review abandoned checkouts and suggest product copy. shopify needs your own composio project key and sign-in configuration; managed sign-in isn't available. start with store access read only.

## where the store bot helps during the week

| when | what a bot does |
| --- | --- |
| monday morning | **see the abandoned checkouts.** review last week's results and missing details without sending recovery messages. |
| first inbox check | **open the order behind the question.** use the order number in the customer email to find it. |
| before a product launch | **write from the actual specifications.** keep missing dimensions and materials as questions. |
| late afternoon | **finish the replies that need you.** read open customer threads and choose which drafts to send. |
| end of week | **notice the repeated questions.** choose which product descriptions need clearer answers. |

![A dusk bot chat where a bot called Echo sums up five new emails, says two need a reply, and lists all five in a table by priority, sender and subject.](https://dusk.bot/art/shots/inbox.webp?v=036f12df)

a bot's morning inbox summary, in the app. the shop and its orders are demo data.

## the routines

### weekly abandoned-checkout review

```
every monday at 9, read last week's abandoned shopify checkouts available to this connection. list returned references, dates and item details here. group repeated items without guessing why people left. flag missing fields and incomplete results separately from no abandoned checkouts. never contact customers, send recovery messages, create discounts or change the store.
```

**read only is enough.** use the abandoned-checkout listing action. [shopify setup](https://dusk.bot/integrations/shopify) covers its extra connection requirements.

### customer replies grounded in the order

```
each weekday at 11, read new customer questions in store gmail. use an email's order number to find that exact shopify order. draft a reply here from its details and the store-policy file in our project folder. ask about uncertain matches. never promise delivery dates, refunds or replacements without confirmation.
```

**both apps can stay read only.** drafts return here. saving drafts in [gmail](https://dusk.bot/integrations/gmail) needs separate drafting access.

### product copy from the current specifications

```
every thursday at 3, read the product-review list and specification files in our store project folder. find the listed shopify products and compare their descriptions with those files. suggest clearer copy here and list unanswered buyer questions. skip products with no new review notes. never invent materials, performance claims or reviews. never publish or change listings.
```

**keep a small, current review list.** use the folder as the recurring input, so each run checks products that need attention.

see also: [shopify low-stock alert](https://dusk.bot/routines/shopify-low-stock-alert), [email triage](https://dusk.bot/use-cases/email-triage)

## shopify has an extra setup step

**get shopify connected before promising yourself a monday report.** it needs your own composio project key and sign-in configuration. follow the [shopify setup](https://dusk.bot/integrations/shopify).

while that's being set up, attach product notes and try a copy draft. you can see whether the writing helps before connecting the store.

## give the customer an answer you can stand behind

**a wrong delivery promise buys you another angry email tomorrow.** ask the bot for the order's current status and any missing details. keep arrival dates as questions until someone can confirm them.

put your refund and replacement policy in a readable file. requests outside it come back to you. the bot does the lookup and prepares the reply; you decide what to promise.

## keep refunds and publishing with you

**keep the busywork moving while store changes stay with you.** read-only shopify access covers these jobs and blocks store edits. if a later job needs writes, include "ask me before you change anything". app edits don't all ask automatically.

running a shop is work use and needs a license. cloud pro includes one for one person. [3] see [pricing](https://dusk.bot/pricing). your ai provider bills usage separately.

## before sending a customer reply

- the order number matches the email
- the reply follows the current written store policy
- delivery, refund and replacement promises have confirmation
- private details belong to this customer

## mistakes people make

**matching customers by similar names**

use the exact order number from the email. ask when the match is uncertain.

**turning an order status into a delivery guarantee**

quote what the record says. leave arrival promises for someone who can confirm them.

**reviewing the same products forever**

maintain a current review list and skip products without new notes.

## questions

### does this work for a non-technical store owner?

**the jobs use ordinary messages; shopify setup takes more work.** it requires your own composio project and sign-in configuration. use attached notes and email first if that is not ready.

### can it reply to customers without touching orders?

**it can prepare replies while store access stays read only.** keep drafts in dusk chat and copy them yourself. saving gmail drafts needs the specific drafting actions.

### will it automatically issue refunds?

**these routines do not.** they report questions for your decision. keep shopify read only to prevent store changes.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
4. [composio: shopify catalog and sign-in](https://docs.composio.dev/toolkits/shopify), checked 12 november 2026
5. [composio: gmail actions](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai agent for listing drafts and showing prep** property facts first, polished copy second.](https://dusk.bot/for/real-estate-agents)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)
- [**an ai assistant for the admin around your business** customer admin, ready for your decision.](https://dusk.bot/for/small-business-owners)
- [**what’s in my daily brief from gmail and google calendar?** what needs a reply before your first meeting.](https://dusk.bot/use-cases/daily-briefing)
- [**an invoice follow-up bot that leaves reminders for review** the invoice, the evidence, the reminder.](https://dusk.bot/use-cases/invoice-follow-up)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
