---
title: "How to triage a Zendesk support inbox with AI"
description: "Copy a read-only prompt for Zendesk shift handoffs. See who needs a reply first, what you promised and how to spot a gap in the ticket history."
url: https://dusk.bot/use-cases/customer-support-inbox
---

# how can ai triage a customer support inbox in zendesk?

ai can read zendesk tickets and list who’s waiting for a reply, earliest deadline first. a dusk bot work license costs $12 a month for one person. [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/use-cases/customer-support-inbox#how-made)

give the bot read-only access and ask for a 3:45 pm handoff in chat. a tracking number you promised by 4 pm comes before a new question about opening hours.

## the routine

**start with the zendesk view your team uses at shift change.** if it only shows tickets updated today, you can miss a callback you promised yesterday.

1. choose **Connect apps** in dusk bot, a desktop app for running ai bots. link [zendesk](https://dusk.bot/integrations/zendesk) through your own composio account. give the bot read-only access. [2]
2. ask the bot to find your view by name with **Search Views**. [1] replace `358214` below with the view id.
3. set the time and time zone in the message. after you send it, look for the next run on the schedule card. [3]

paste this into a chat with your bot

```
every weekday at 3:45 pm london time, use only the zendesk connection. read every page of view 358214. read each ticket’s comments in order. separate private notes from public replies.

start with promises we made to customers, earliest deadline first. remove a promise only if a later reply shows we followed through. say who promised what. quote the deadline, including the time zone if given.

then list customers who answered our last question and still need help. if comments are missing, unreadable or cut short, put the ticket under “open the ticket”. do the same if the owner is unclear. include the ticket number on every entry.

write the handoff here. report how many tickets you read and flag any pages you missed. leave out attachments and customer contact details. don’t reply or change tickets.
```

**when**

weekdays at 3:45 pm london time, before shift change

**needs**

the handoff view id and read-only access to zendesk tickets and comments

what comes back looks like this (an example, not a real inbox)

```
3:45 pm · 3 tickets read · all pages of the view covered

due first
#681 · bridget promised a tracking number for the replacement “by 4 pm london time”. the number is in a private note.

reply next
#694 · the customer sent the photo we asked for. review it before replying.

open the ticket
#703 · the latest comment has no readable text.
```

see also: [intercom](https://dusk.bot/integrations/intercom), [ai agents for ecommerce](https://dusk.bot/guides/ai-agents-for-ecommerce), [ai customer service agents](https://dusk.bot/guides/ai-customer-service-agent)

![A dusk bot chat where a bot called Echo sums up five new emails, says two need a reply, and lists all five in a table by priority, sender and subject.](https://dusk.bot/art/shots/inbox.webp?v=036f12df)

a support summary in dusk bot chat. the demo shows a shop’s email inbox. the handoff above uses zendesk tickets.

## which tickets still need a reply?

**keep a ticket on the list until the customer gets what you promised.** on #681, the customer already sent a photo of the broken clasp. it’s the team’s turn to send the tracking number.

| latest update on #681 | what the next shift should do |
| --- | --- |
| the customer says thanks for arranging a replacement | keep the 4 pm deadline. they still need the number |
| a private note includes the number | verify it and send it. the customer can’t see private notes. [6] |
| a public reply includes the number | take that promise off the list |

try **Run now** in the bot’s side panel. [3] pick a ticket with a deadline you know. compare the handoff with the last public reply.

## can the handoff miss a reply on a long ticket?

**yes. zendesk returns up to 100 comments per page, oldest first by default.** [6] if an agent sent the number in comment 101, a handoff based on the first 100 could lead to a duplicate reply.

composio’s **List Tickets From View** returns up to 100 tickets per page. [1] even if the bot read every ticket, it may have missed a comment. if **Get Ticket Comments** omits the text, open the original ticket. [1]

## how do i get an alert when a ticket turns urgent?

**use a zendesk trigger for urgent alerts.** a ticket that turns urgent at 3:46 pm can miss the 3:45 pm handoff.

for an email alert on an existing ticket, choose **Priority changed to urgent**. **Priority is urgent** can send another email on every update while the ticket stays urgent. [7]

## the guard rails

- open the live ticket before you reply. someone may have answered since the handoff. the shift lead decides who takes unassigned tickets.
- a new bot starts on **Full access**. with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. [4]
- set **Sending on your behalf** to **Ask every time** to review each send through a connected app. [4] this setting doesn’t cover clicks on a web page. keep the zendesk connection read-only for this job.

## questions

### can ai draft customer support replies without posting them?

yes. keep the zendesk connection read-only. for a draft in dusk bot chat, add “suggest a reply using only the public conversation. keep it here. ask me before promising a refund or a delivery date.”

### will the handoff run if my laptop is asleep?

no. on a laptop, dusk bot needs the computer awake and the app open. if you return less than 12 hours late, the routine runs once. dusk bot skips older runs. [3] dusk cloud wakes up for the handoff even when your laptop is off. [3]

### how much does dusk bot cost for two shift leads?

a dusk bot team license costs $30 a month and includes two seats. [5] your ai provider bills you separately for any paid usage. [8]

## sources

1. [composio: zendesk actions](https://docs.composio.dev/toolkits/zendesk), checked 28 december 2026
2. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [dusk bot docs: a bot’s computer](https://dusk.bot/docs/computer)
5. [dusk bot work and team licenses](https://dusk.bot/pricing)
6. [zendesk ticket comments, visibility and page limits](https://developer.zendesk.com/api-reference/ticketing/tickets/ticket_comments/), checked 28 december 2026
7. [zendesk email alerts when priority changes to urgent](https://support.zendesk.com/hc/en-us/articles/4408889145882-Workflow-recipe-Notifying-External-Email-Addresses), checked 28 december 2026
8. [dusk bot accounts and billing](https://dusk.bot/docs/account-and-billing)

## read next

- [**how does ai email triage work in gmail and outlook?** who needs a reply and by when.](https://dusk.bot/use-cases/email-triage)
- [**a canva bot for finding assets and preparing exports** find the design. check the export.](https://dusk.bot/integrations/canva)
- [**a figma bot that gathers the handoff details** comments and components, ready for review.](https://dusk.bot/integrations/figma)
- [**a hubspot assistant for the customer handover** know the account before the kickoff call.](https://dusk.bot/integrations/hubspot)
- [**how to connect zendesk mcp for read-only ticket lookup** one ticket lookup, no write access.](https://dusk.bot/mcp/zendesk)
- [**an ai agent for the shop work between orders** order facts ready, customer reply drafted.](https://dusk.bot/for/ecommerce)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
