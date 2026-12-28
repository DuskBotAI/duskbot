---
title: "AI invoice follow-up with Stripe and Gmail"
description: "Match Stripe invoices to Gmail replies and draft a polite reminder. Copy the prompt and see which email to hold when a client reports a £480 transfer."
url: https://dusk.bot/use-cases/invoice-follow-up
---

# how can i use ai to follow up on overdue invoices?

ask ai to match stripe invoices to gmail replies by invoice number and draft reminders in chat. a work license for dusk bot costs $12 a month. [6]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/use-cases/invoice-follow-up#how-made)

keep both connections read only. before emailing a client, confirm the agreed due date has passed and they still owe the money. if two invoices are for £480, the transfer amount alone won’t tell you which one they paid.

## the routine

**use this routine for invoices you sent.** for bills you receive, [microsoft ai builder can extract the figures](https://dusk.bot/use-cases/invoice-follow-up#how-do-i-use-ai-to-process-invoices-i-receive). [10]

open **Connect apps** in dusk bot, a desktop app for running ai bots. link [stripe](https://dusk.bot/integrations/stripe) and [gmail](https://dusk.bot/integrations/gmail) through your own composio account. set each connection to read only for this bot. [2]

replace “work” with your account labels. send the message once and review the schedule on the card. [1]

paste this into a chat with your bot

```
every monday at 9:45 am, review invoices we sent. use only the connected stripe and gmail accounts labelled “work”. don’t use a browser or my screen. report in this chat only.

list open stripe invoices that customers pay manually (send_invoice). read every page. find balances due before today. flag missing due dates.

search gmail by customer and invoice number. read the matching conversations in date order, including my replies. skip unsent drafts. match payments by invoice reference. if a payment could match several invoices, hold all their reminders.

show the customer, billing email, invoice number, amount, currency, due date and balance. include the latest stripe payment status and any relevant email with its date.

hold reminders for partial or pending payments, reported transfers, disputes, changed dates or missing details. tell me what to verify. draft a short email only for clearly overdue, unpaid invoices. ask when to expect payment. leave out fees and payment links.

don’t send anything, save gmail drafts, edit invoices, charge, refund or transfer money.
```

**when**

mondays at 9:45 am

**needs**

read-only access to your stripe invoices and work gmail

what comes back looks like this (an example, not a real inbox)

```
monday 9 november · carmen · carmen@example.com

ac-104 · £480 due 5 november
stripe · open, £480 remaining, no payment recorded
gmail · no reply about ac-104

draft for review
subject: invoice ac-104, due 5 november

hi carmen,

could you let me know when to expect payment of £480 for invoice ac-104? i’m happy to resend the invoice if that helps.

thanks,
duncan

ac-105 · £480 due 6 november · hold
stripe · open, £480 remaining
gmail · 9 november, carmen wrote “i sent £480 by bank transfer for ac-105 this morning.”
look for ac-105 on the bank statement before following up.
```

see also: [small business owners](https://dusk.bot/for/small-business-owners), [create a reminder in slack](https://dusk.bot/integrations/slack/create-a-reminder)

## does “open” in stripe mean an invoice is overdue?

**no. an open stripe invoice can still be weeks away from its due date.** stripe marks it open when it’s ready for payment. [7]

for a one-off invoice, look at the invoice list too. a payment in progress can show as **Pending** there while the invoice details still say **Open**. [7]

| what you find | what to do |
| --- | --- |
| payment pending | wait for the result before asking again |
| partial payment | confirm how much remains and when the rest is due |
| an extension agreed by email | wait until the new due date has passed |
| a disputed total | resolve the disputed amount with the client first |

## what if the client says they’ve already paid?

**look for the transfer in the account that should have received it.** in the example, carmen’s email names ac-105. that tells you which invoice to look up. it doesn’t confirm the money arrived.

if carmen had written only “i sent £480”, either invoice could fit. hold both reminders. ask “could you send me the invoice number and the reference you used for the transfer?”

## why did the bot miss an older stripe invoice?

**stripe returns the 10 newest invoices by default.** an older unpaid invoice can be on the next page. [5] [8]

ask the bot to keep going while `has_more` is true. the last invoice id on each page goes in `starting_after` for the next one. [8]

to [retrieve a single invoice](https://dusk.bot/integrations/stripe/retrieve-invoice), use its stripe id, which usually starts with `in_`. [5] use the number printed on the invoice when you write to the client.

## can stripe send payment reminders automatically?

**yes. stripe can send reminders based on the due date.** [9] choose a draft in dusk bot if a client’s reply could change what you send.

for recurring invoices, open **Settings** > **Billing** > **Subscriptions and emails** in stripe. under **Manage invoices sent to customers**, turn on reminders for unpaid recurring invoices. choose a time before, on or after the due date. [9]

for one-off invoices, use **Advanced invoicing features**. [9] look for an existing reminder before sending your own.

## the guard rails

- before copying a draft into email, verify the recipient, currency and live balance. a payment or reply may have arrived since 9:45. leave late fees and accounting decisions to the person who handles the account.
- a new bot starts on **Full access**. with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. [3]
- set **Sending on your behalf** to **Ask every time** to review each send through a connected app. **Allow a daily amount** can let emails go out without asking. these settings don’t stop a bot clicking send on a web page.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

before the first invoice review, select **Ask for approval** and **Ask every time** as shown in this demo.

## questions

### can i use gmail or stripe on its own?

yes. for gmail alone, ask for invoice threads and attachments. [4] compare them with your payment records before asking for a draft. a client can pay by bank transfer without replying.

for stripe alone, ask for a list of overdue balances. [5] read the client’s recent messages yourself in case you agreed to a new date.

### can this routine charge a client or issue a refund?

no. a read-only stripe connection blocks charges, refunds, transfers and invoice edits. [3] [5] dusk bot treats charges and refunds as sends. attaching a payment to an invoice counts as an edit. [5] saving a draft in gmail also needs write access. [4]

### what if monday’s review doesn’t arrive?

open the routine in the bot’s side panel to see recent runs. your computer needs to be awake with dusk bot open. if you return less than 12 hours late, it runs once. dusk bot skips older runs. select **Run now** to start a fresh review. [1]

### how do i use ai to process invoices i receive?

for supplier bills, use microsoft ai builder’s invoice processing model. it can extract the supplier, invoice number, due date and amount due. give it one clear scan per bill, up to 20 mb per file. [10]

compare the amount due with the new charges. the difference could be an earlier unpaid balance. [10] for expense receipts, use the [weekly receipts sweep](https://dusk.bot/use-cases/expense-reports).

## sources

1. [dusk bot routines and missed runs](https://dusk.bot/docs/routines)
2. [dusk bot files and connected apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot permissions and approvals](https://dusk.bot/docs/computer)
4. [composio gmail actions](https://docs.composio.dev/toolkits/gmail), checked 28 december 2026
5. [composio stripe actions](https://docs.composio.dev/toolkits/stripe), checked 28 december 2026
6. [dusk bot work license pricing](https://dusk.bot/pricing)
7. [stripe invoice statuses and pending payments](https://docs.stripe.com/invoicing/overview), checked 28 december 2026
8. [stripe invoice list order and page limits](https://docs.stripe.com/api/invoices/list), checked 28 december 2026
9. [stripe email reminders for recurring and one-off invoices](https://docs.stripe.com/invoicing/send-email), checked 28 december 2026
10. [microsoft ai builder invoice processing model](https://learn.microsoft.com/en-us/ai-builder/prebuilt-invoice-processing), checked 28 december 2026

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**how can real estate agents use ai between showings?** see which buyers still need an answer.](https://dusk.bot/for/real-estate-agents)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**can ai draft gmail replies without sending them?** one draft per unanswered thread.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**how does ai email triage work in gmail and outlook?** who needs a reply and by when.](https://dusk.bot/use-cases/email-triage)
- [**an ai agent for the shop work between orders** order facts ready, customer reply drafted.](https://dusk.bot/for/ecommerce)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
