---
title: "AI invoice follow-up: draft reminders, check the evidence"
description: "Copy an invoice follow-up routine using Gmail or Stripe evidence. Get reminder drafts, disputed items and gaps, without automatic sends or payments."
url: https://dusk.bot/use-cases/invoice-follow-up
---

# an invoice follow-up bot that leaves reminders for review

**spend monday chasing the right invoices instead of assembling the evidence.** let the bot read gmail threads or stripe invoices and draft reminders in chat.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/use-cases/invoice-follow-up#how-made)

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

see also: [read an invoice in stripe](https://dusk.bot/integrations/stripe/retrieve-invoice)

## choose the record you trust

**put the invoice and the latest customer reply together.** gmail can fetch invoice threads and attachments; stripe can list invoices. [4] [5] name the invoice source and say where other payments live.

with gmail alone, this is a correspondence review. a client can pay by bank transfer without replying, and neither source shows every payment your business receives.

read the [gmail](https://dusk.bot/integrations/gmail) and [stripe](https://dusk.bot/integrations/stripe) guides to choose where the review starts.

see also: [small business owners](https://dusk.bot/for/small-business-owners)

## keep drafts in chat and the apps read only

**read the reminder beside the amount and evidence.** chat drafts let both apps stay read only. verify the recipient and live payment record before copying the words into email.

read only also blocks invoice edits and money movement. [3] emails, charges and refunds follow sending controls; some stripe payment steps use different controls. this routine needs none of those actions.

## hold conflicts instead of guessing

**catch the disputed total before it becomes an awkward email.** put conflicting evidence together: partial payments, changed due dates and missing records belong in the review. newer-looking does not always mean right.

leave disputes, late fees and accounting decisions to someone who knows the account. use the [receipts sweep](https://dusk.bot/routines/weekly-receipts-sweep) for expenses.

local runs need dusk open and the machine awake. if monday's review is missing, open the routine in the bot's side panel for its recent runs.

## the guard rails

- **keep both apps read only.** reminder wording stays in chat; saving a gmail draft would need write access.
- **leave payment actions out.** sending controls hold emails, charges and refunds, but some stripe payment steps use different controls.
- **look at live payment status before sending.** a client can pay or reply after the review.
- **hold uncertainty.** disputed totals, missing currencies and unclear recipients need a person.
- **no invoice changes.** keep late fees and payment links outside the reminder routine.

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

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai agent for listing drafts and showing prep** property facts first, polished copy second.](https://dusk.bot/for/real-estate-agents)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**draft gmail replies with ai, then send them yourself** replies in your drafts, sent by you.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**revise a gmail draft without starting over** shorter draft, same files attached.](https://dusk.bot/integrations/gmail/update-draft)
- [**which of yesterday's failed stripe payments still need attention?** a failed attempt can end in a paid order.](https://dusk.bot/routines/stripe-failed-payments-check)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
