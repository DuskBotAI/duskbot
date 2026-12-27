---
title: "Stripe failed payments check for the morning billing queue"
description: "Review yesterday’s failed Stripe payment attempts against their current status. See which payment IDs still need attention before contacting a customer."
url: https://dusk.bot/routines/stripe-failed-payments-check
---

# which of yesterday's failed stripe payments still need attention?

**look up the payment again before chasing the customer.** yesterday’s failure can belong to an order that went through on a later attempt.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/routines/stripe-failed-payments-check#how-made)

this morning routine matches stripe failure events to their current payment intents. the list in dusk chat keeps only payments that still need attention and flags any status it couldn’t confirm.

## the message

paste this into a chat with your bot

```
every morning at 9am utc, read payment_intent.payment_failed events from the previous utc calendar day in my live stripe account. fetch every results page. group failed attempts by payment intent id. retrieve each intent again for its current status.

for intents that require a payment method or customer action, put the id, amount, currency and current status here. include the last failure time. omit succeeded and canceled intents. list other statuses separately by their actual name. if a lookup fails, list the id as unknown.

never retry a payment, issue a refund or contact anyone. skip card details and customer emails. stay quiet when all reads succeed and no item remains.
```

**when**

daily at 09:00 utc, covering midnight to midnight the day before

**needs**

read-only stripe access to events and payment intents in the intended live account

see also: [read an invoice in stripe](https://dusk.bot/integrations/stripe/retrieve-invoice)

## what comes back

an example, not a real run

```
billing review for paul lewis · 18 november utc
pi_7142 · 48.00 usd · requires_payment_method · last failure 21:13 utc
other statuses: pi_7151 · processing · leave pending
one later success omitted.
```

## make it yours

- **use your billing day.** if the team closes its books in another time zone, change both midnights and the report label.
- **narrow by currency.** keep the original currency beside every amount. never add pounds and dollars into a single total.
- **keep distinct attempts visible.** ask for the number of failure events beside each intent if repeated retries matter.

see also: [expense reports](https://dusk.bot/use-cases/expense-reports)

## when it goes wrong

- **a payment shows up twice.** compare intent ids first. the same customer can place two separate orders for the same amount.
- **a test decline makes the queue.** confirm which stripe account the bot can read. rerun for the same date using live data.

see also: [shopify low-stock alert](https://dusk.bot/routines/shopify-low-stock-alert)

## what to do with a payment on the list

**open the intent before deciding on follow-up.** the customer might pay after the morning run. the amount beside a failed attempt tells you what someone tried to pay. it does not tell you how much revenue you lost.

if you need to collect money automatically, dusk bot’s read-only morning list is the wrong pick. use your billing process for collections.

## questions

### does a failed attempt mean an invoice is overdue?

**a payment attempt alone can’t answer that.** this routine reads events and payment intents. consult the invoice and its due date before treating a balance as overdue.

### how far back can i run the event search?

**the stripe events read covers the past 30 days.** choose a date inside that window. an older intent’s current status can’t reconstruct each earlier attempt. [1]

## sources

1. [composio: stripe actions](https://docs.composio.dev/toolkits/stripe), checked 12 november 2026
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)

## read next

- [**a stripe bot that reads billing before money moves** billing context before a money decision.](https://dusk.bot/integrations/stripe)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**an invoice follow-up bot that leaves reminders for review** the invoice, the evidence, the reminder.](https://dusk.bot/use-cases/invoice-follow-up)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**which ai agents keep working when your laptop is closed?** what keeps running, on which plan, at what price.](https://dusk.bot/agents-when-laptop-closed)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
