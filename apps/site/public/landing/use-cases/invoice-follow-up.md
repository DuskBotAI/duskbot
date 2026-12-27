---
title: "AI invoice follow-up: draft reminders, check the evidence"
description: "Copy an invoice follow-up routine using Gmail or Stripe evidence. Get reminder drafts, disputed items and gaps, without automatic sends or payments."
url: https://dusk.bot/use-cases/invoice-follow-up
---

# an invoice follow-up bot that leaves reminders for review

**spend monday chasing the right invoices instead of assembling the evidence.** let the bot read gmail threads or stripe invoices and draft reminders in chat.

by [the dusk bot team](https://dusk.bot/about) · checked 12 november 2026 · [how we made this](https://dusk.bot/use-cases/invoice-follow-up#how-made)

amounts, recipients and payment details sit beside each draft. keep the apps read only. before sending, look at live payment status: money can arrive outside the records the bot can see.

## the routine

**get the reminder beside the reason to send it.** use gmail for conversations, stripe for invoices held there, or both. keep access read only and reminder text in chat.

paste this into a chat with your bot

```
every monday at 9:45, review invoice evidence in my named work gmail, stripe account or both. put the review here only.

for each apparently overdue invoice, show its reference, customer, amount, currency, due date and evidence source. include the latest available payment information. read recent replies for payments, disputes or changed due dates. put unclear cases under "resolve before chasing". silence in email does not prove nonpayment.

draft a short reminder only where unpaid status is clear and no dispute remains open. leave recipient details for me to verify. never send, save gmail drafts, edit invoices or move money. never charge, refund or transfer. do not add fees or payment links.
```

**when**

mondays at 9:45, using the accounts you named

**needs**

gmail, stripe or both, read only; all review text and reminder drafts stay in chat

what comes back looks like this (an example, not a real inbox)

```
fictional invoice review

ready for review: hannah at briarwake, invoice ac-104, £480, due 5 november. stripe shows unpaid. no later payment reply found.

draft: hi hannah, a quick question about invoice ac-104 for £480, due 5 november. could you let me know its payment status? thanks.

resolve before chasing: felix at tarnbasket says payment was made. the mail does not confirm receipt. hold the reminder until someone looks at the payment record.

verify the recipient and live payment status before sending.
```

## choose the record you trust

**put the invoice and the latest customer reply together.** gmail can fetch invoice threads and attachments; stripe can list invoices. [4] [5] name the invoice source and say where other payments live.

with gmail alone, this is a correspondence review. a client can pay by bank transfer without replying, and neither source shows every payment your business receives.

read the [gmail](https://dusk.bot/integrations/gmail) and [stripe](https://dusk.bot/integrations/stripe) guides to choose where the review starts.

## keep drafts in chat and the apps read only

**read the reminder beside the amount and evidence.** chat drafts let both apps stay read only. verify the recipient and live payment record before copying the words into email.

read only also blocks invoice edits and money movement. [3] emails, charges and refunds follow sending controls; some stripe payment steps use different controls. this routine needs none of those actions.

## hold conflicts instead of guessing

**catch the disputed total before it becomes an awkward email.** put conflicting evidence together: partial payments, changed due dates and missing records belong in the review. newer-looking does not always mean right.

leave disputes, late fees and accounting decisions to someone who knows the account. use the [receipts sweep](https://dusk.bot/routines/weekly-receipts-sweep) for expenses.

local runs need dusk open and the machine awake. if monday's review is missing, look at automations for its run history.

## the guard rails

- **keep both apps read only.** reminder wording stays in chat; saving a gmail draft would need write access.
- **leave payment actions out.** sending controls hold emails, charges and refunds, but some stripe payment steps use different controls.
- **look at live payment status before sending.** a client can pay or reply after the review.
- **hold uncertainty.** disputed totals, missing currencies and unclear recipients need a person.
- **no invoice changes.** keep late fees and payment links outside the reminder routine.

## try it in 2 minutes

1. connect the invoice source with read only access
2. ask for one overdue candidate, its evidence and latest payment information
3. open the live payment record yourself
4. request reminder text in chat only

the most expensive reminder is the one you send to someone who paid this morning.

## what it could save you

roughly 10 minutes per weekly review under these assumptions, not a measured result

```
10 invoices x 3 minutes checking and drafting by hand = 30 minutes
10 invoices x 2 minutes reviewing evidence and drafts = 20 minutes
30 - 20 = 10 minutes saved
```

a rough estimate. it assumes:

- your manual check and wording take three minutes per invoice
- you still spend two minutes checking every bot result
- disputes, setup and missing payment records take extra time

## what it looks like

an invented example, with made-up names.

before

```
hannah's £480 invoice ac-104 was due 5 november.
no reply appears in the original invoice thread.
open the payment record before deciding to chase.
```

after the bot

```
review for briarwake
- stripe shows unpaid
- no later payment reply found in the returned mail
- reminder wording stays in chat
- verify live status and recipient before sending
```

an illustration with made-up names and numbers.

## mistakes people make

**chasing because the client never replied**

look at the payment record. a quiet email thread says nothing about money received.

**saving drafts by granting broad mail access**

keep reminder text in chat so mail can stay read only.

**sending yesterday's reminder without opening the payment record**

look for new payments, disputes and changed dates first.

## quick checklist

- the invoice reference, amount and currency match
- the due date is still current
- no payment or dispute has arrived since the review
- the recipient belongs to this account

## questions

### can ai bookkeeping chase unpaid invoices for me?

**it can collect evidence and draft the words.** you decide whether to chase. unpaid status and customer context can be incomplete.

### do i need stripe if my invoices are in email?

**gmail alone can review the correspondence.** use the live payment record to confirm whether money arrived outside that mail.

### can it take payment or refund a customer?

**read only blocks money movement.** emails, charges and refunds use sending controls, but some stripe payment steps differ. keep this routine limited to reading and chat drafts. [3] [5]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: a bot’s computer](https://dusk.bot/docs/computer)
4. [composio: gmail actions](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026
5. [composio: stripe actions](https://docs.composio.dev/toolkits/stripe), checked 12 november 2026

## read next

- [**a gmail assistant that sorts, drafts and briefs you** what a bot can really do in your inbox.](https://dusk.bot/integrations/gmail)
- [**a stripe bot that reads billing before money moves** billing context before a money decision.](https://dusk.bot/integrations/stripe)
- [**open the stripe invoice behind a billing question** the individual bill behind the question.](https://dusk.bot/integrations/stripe/retrieve-invoice)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**an ai agent for listing drafts and showing prep** property facts first, polished copy second.](https://dusk.bot/for/real-estate-agents)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
