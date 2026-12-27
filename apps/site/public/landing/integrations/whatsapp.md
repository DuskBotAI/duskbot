---
title: "WhatsApp Business AI assistant for replies and reminders"
description: "Get WhatsApp Business templates and customer reply drafts ready with a dusk bot. Review message status and business details from the connected account."
url: https://dusk.bot/integrations/whatsapp
---

# a whatsapp business bot for replies and reminders

**get customer replies ready before the support handover.** a dusk bot can inspect available whatsapp business history, read template status and prepare replies here.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/whatsapp#how-made)

start read only while you review the results. [3] this uses whatsapp business, so personal chats stay outside it. to text your own bots from a phone, use dusk's separate phone connection.

## what a bot can do in WhatsApp

**find the business number and template behind the next reply.** start with the connected account's profile and phone numbers, then name the conversation or template to review. the connection reaches business records; personal inboxes stay outside it.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get business profile | read | review the customer-facing business information |
| Get phone numbers | read | confirm which business numbers belong to the account |
| Get WhatsApp Message History | read | inspect business message history available to the connection |
| Get message templates | read | list existing templates before proposing new wording |
| Get template status | read | find out whether the reminder template has the status you need |
| Get media info | read | get the media details for a business attachment you name |
| Send message | send: emails wait for your yes, the rest can go out alone | send an agreed customer message with the bot's sending approval |
| Send template message | send: emails wait for your yes, the rest can go out alone | send an existing template message after reviewing the recipient and content |

composio, the connection service behind dusk bot's apps, lists **127 WhatsApp actions** (version 20261105_00, read 12 november 2026 [5]). dusk bot treats 51 as reads, 15 as sends and 61 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like send message.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [small business owners](https://dusk.bot/for/small-business-owners)

## connect WhatsApp

1. open **Connected apps** in the sidebar.
2. pick WhatsApp and sign in on WhatsApp's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your WhatsApp.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**start with the number customers actually contact.** connect a whatsapp business account, then ask the bot for its account and business phone number. keep permission read only for the routines below.

choose which bot may use the connection in **connected apps**. a personal whatsapp account cannot substitute for the business account.

## routines to copy

**get the reminders, handover and contact details ready in this chat.** give each job a business account and a clear question. keep these routines read only while you judge the results.

### review reminder templates

```
every weekday at 8, read the connected whatsapp business templates used for appointment reminders. list any whose returned status differs from the status we need. quote that status. if all are ready, say so. never edit templates or send reminders.
```

weekdays at 8:00 · template readiness in this chat

### prepare the support handover

```
every day at 4, read available whatsapp business history for the customer conversations named in the support handover file in your project folder. summarise unresolved questions and propose replies here. say when history is missing. never send or invent order details.
```

daily at 16:00 · a handover note and proposed replies

### compare business contact details

```
each monday at 9, retrieve the connected whatsapp business profile and phone numbers. compare them with the approved contact details in your memory notes. show differences here without editing the profile. if the approved note is missing, ask me to provide it.
```

mondays at 9:00 · differences between the profile and approved contact details

## what it asks you first

**read the customer reply before it leaves the business number.** messages and template sends count as sends.

a new bot starts on **Full access**, where messages and template sends can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

creating a template counts as a send. editing one and changing the profile follow app-write rules instead. stay read only, or put 'ask me before you change anything' in the job. [1] [3]

## what it cannot do

- **use whatsapp business for this connection.** it cannot read family groups or an ordinary personal whatsapp inbox.
- **show the gaps when history is missing.** the bot should say what it could not read and leave the rest open.
- **keep reply preparation read only.** it can write text here while whatsapp stays untouched; read only blocks customer sends.
- **give scheduled work an awake host.** local runs need dusk open and the computer awake. dusk cloud keeps the routine running.

## texting your bots is a separate connection

**text your own bots through dusk phone pairing.** on iphone, pair the app from the app store to get reply notifications. on android, download the .apk from [the download page](https://dusk.bot/download). it's not on google play yet, and it notifies you the same way. [4]

if a customer answer needs [hubspot](https://dusk.bot/integrations/hubspot) records or a [shopify](https://dusk.bot/integrations/shopify) order, connect that app separately.

use the order record for shipment status. the message history alone can't tell you the parcel shipped.

## give the reply a source it can point to

**give the customer a date someone can stand behind.** name the conversations in the support handover file, then let the bot find the matching business history.

keep exceptions, such as a refund outside policy, with a person. have the draft name the information it still needs.

if the lookup fails, report the missing history. a familiar customer name is no substitute for the order details.

see also: [intercom](https://dusk.bot/integrations/intercom)

## before enabling customer replies

- the account and phone number belong to the right business
- the customer conversation history is available
- the reply uses confirmed order or account facts
- sending is on ask every time

## mistakes people make

**connecting a personal account for business-api work**

use a supported whatsapp business account.

**using old chat text as the weekly contact reference**

save the approved contact details in the bot’s memory notes.

## questions

### can chatgpt read my personal whatsapp messages through this?

**no, the connection supports whatsapp business only.** changing the ai does not add personal account access.

### can i text my bots from my phone?

**yes, use dusk phone pairing.** scan the code to pair the iphone or android app. pairing to your computer needs that computer on with dusk running.

### will it automatically answer customers?

**these routines leave the proposed answers here for you.** read only blocks sends to customers. if you enable sending later, use the controls above. [3]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: approval and sending](https://dusk.bot/docs/computer)
4. [dusk bot docs: phone](https://dusk.bot/docs/phone)
5. [composio, WhatsApp toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/whatsapp), checked 12 november 2026

## read next

- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [**draft gmail replies with ai, then send them yourself** replies in your drafts, sent by you.](https://dusk.bot/integrations/gmail/create-email-draft)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
