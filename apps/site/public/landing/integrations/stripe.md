---
title: "Stripe AI assistant for invoices, refunds and billing checks"
description: "Find overdue Stripe invoices, match refunds to charges and read subscription dates. A read-only bot brings the billing evidence to your chat."
url: https://dusk.bot/integrations/stripe
---

# a stripe bot that reads billing before money moves

**find the overdue invoice before the billing question becomes an awkward call.** dusk brings stripe invoices, subscriptions and refund records into chat.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/stripe#how-made)

ask for amounts, currencies and dates with read-only access. you get the evidence without giving the bot a way to move money. add refund access later only with a sending rule and a review of each amount.

## what a bot can do in Stripe

**get the billing answer without moving a cent.** the first seven actions read records. create refund is the action to add only when you want money returned.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List Invoices | read | review invoices in the period you are closing |
| Search invoices | read | find invoices for a particular billing question |
| Retrieve customer | read | confirm which customer a record belongs to |
| List subscriptions | read | inspect subscription records before explaining billing status |
| List Refunds | read | match this week's refunds to the charges they came from |
| Retrieve Charge Details | read | read the charge behind a refund request |
| List Payouts | read | review payout records separately from invoice totals |
| Create Refund | send: emails wait for your yes, the rest can go out alone | make a specific refund only after you choose **Allow** |

composio, the connection service behind dusk bot's apps, lists **435 Stripe actions** (version 20261101_00, read 12 november 2026 [4]). dusk bot treats 206 as reads, 64 as sends and 165 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create refund.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [stripe](https://dusk.bot/mcp/stripe), [is stripe down right now?](https://dusk.bot/status/stripe)

## more things a bot can do in Stripe

- [read an invoice](https://dusk.bot/integrations/stripe/retrieve-invoice)

## connect Stripe

1. open **Connected apps** in the sidebar.
2. pick Stripe and sign in on Stripe's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Stripe.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**start with a billing reader.** connect stripe under **connected apps** and give the bot read-only access. stripe handles sign-in.

for refunds later, allow only the required reads and create refund. use **ask every time** with no daily allowance. [2]

## routines to copy

**keep money movement out of scheduled reports.** these jobs read different billing records and bring back evidence. you decide what needs action.

### overdue invoice review

```
every monday at 8, read stripe invoices still open after their due date. list customer, invoice reference, amount, currency and due date here. group by currency. send no invoices, contact nobody and change no records. if there are none, say so briefly.
```

mondays at 08:00 · an overdue invoice list, grouped by currency, for your review

### refund reconciliation

```
every friday at 3, read stripe refunds created this week and their related charges. show each refund reference, amount, currency and charge reference here. flag anything you cannot match. don't create another refund or move money.
```

fridays at 15:00 · a refund-to-charge table with unmatched records called out

### subscription questions

```
on the first weekday of each month at 10, read the customer list in your memory notes. inspect their stripe subscription records and report status and billing dates here. flag missing context and stop if the list is missing. don't cancel, update or charge anything.
```

first weekday of the month at 10:00 · a customer billing brief with dates and unanswered questions

see also: [cancel chatgpt](https://dusk.bot/guides/cancel-chatgpt-subscription)

## what it asks you first

**keep the refund decision beside the customer, charge, currency and amount.** refunds, charges, transfers and invoice payments count as sends. with **ask every time**, they wait for **allow**.

these actions are ordinary writes and can act without that prompt:

- confirm payment intent
- capture payment intent
- create credit note
- create subscription
- cancel subscription
- finalize an invoice
- void an invoice

keep billing readers read only. a separate refund bot needs only create refund and the required reads.

a new bot starts on **Full access**. payments and charges still wait for your tap there, but a refund can go out without asking, inside the 25 sends a day it's allowed. set **Sending on your behalf** to **Ask every time**. [2]

## what it cannot do

- **refund or edit billing with read-only access.** dusk blocks those calls before they reach stripe.
- **complete your accounts from invoice totals.** group currencies separately and follow up unexplained differences.
- **run a local report while the computer sleeps.** use dusk cloud or another awake machine when it must arrive early.

## keep collection separate from review

**bring the overdue list to the person who knows the customer.** the bot can find references and amounts. you may know why a payment is late.

the [invoice follow-up routine](https://dusk.bot/use-cases/invoice-follow-up) covers drafting the next message. decide who needs a reminder after reading the records.

## choose where billing summaries land

**start with a report here.** if you later want a [google sheets summary](https://dusk.bot/integrations/google-sheets), connect it separately and name the destination range. reporting doesn't require subscription edits.

for a [founder brief](https://dusk.bot/for/founders), ask which billing questions need your decision. don't turn incomplete records into a revenue forecast.

## quick checklist

- the billing bot has only read access
- amounts stay beside their currencies
- each refund points to its charge
- unmatched records stay visible for review

## mistakes people make

**assuming all billing changes wait for allow**

some stripe actions are writes. read-only access is the clearer boundary for a reporting bot.

**adding invoice totals across currencies**

group currencies separately. keep each amount tied to its source record.

**turning an overdue list into automatic reminders**

review context first. reporting and contacting customers are different jobs.

## questions

### can a stripe ai agent issue refunds automatically?

**read-only access blocks refunds.** for a refund bot, choose **ask every time** and review each amount before **allow**. use the sending rule above for full-access bots too. [2]

### can it check billing without access to move money?

**yes, keep stripe read only.** ask for invoice, subscription or refund reports here. that permission blocks money-changing actions.

### is this financial advice or a record review?

**it is a record review.** the routines identify questions. they don't decide tax treatment, complete your accounts or tell you who deserves a refund.

## sources

1. [dusk bot docs: connected apps and sends](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: allow and deny](https://dusk.bot/docs/computer)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [composio, Stripe toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/stripe), checked 12 november 2026

## read next

- [**how do i cancel my claude subscription and keep my chats?** stop the renewal. keep your chats.](https://dusk.bot/guides/cancel-claude-subscription)
- [**how do i cancel my grok subscription?** your receipt tells you where to cancel.](https://dusk.bot/guides/cancel-grok-subscription)
- [**how do i cancel my perplexity subscription?** find the button that stops renewal.](https://dusk.bot/guides/cancel-perplexity-subscription)
- [**how do i cancel my copilot subscription?** find the charge before you cancel office.](https://dusk.bot/guides/cancel-copilot-subscription)
- [**how to cancel your cursor subscription** stop the renewal and trace the last charge.](https://dusk.bot/guides/cancel-cursor-subscription)
- [**can i get a chatgpt free trial in 2026?** look for the first paid renewal.](https://dusk.bot/guides/chatgpt-free-trial)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
