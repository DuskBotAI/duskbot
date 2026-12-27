---
title: "Query Outlook emails with AI inside a chosen folder"
description: "Get unread Outlook mail with attachments from one folder. See every matching result in received-time order, even when Microsoft drops the requested sort."
url: https://dusk.bot/integrations/outlook/query-emails
---

# pull the outlook mail that meets a precise condition

**get the unread attachment queue without moving a single email.** a bot queries an outlook folder for unread mail, attachments, a sender or other properties.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/outlook/query-emails#how-made)

ask for the details and order your report needs. dusk classes this query as a change even though it reads mail. allow the query and folder reads with read and write access, keeping mailbox edits disabled.

## what it does

**conditions beat a vague search when you need a repeatable list.** choose one folder and the properties that matter. the bot can return just the details your report needs. built-in folders like inbox work by name; custom folders need a lookup first.

- the default request covers up to 100 messages
- each batch can hold at most 1,000
- large results need more batches
- if microsoft rejects sorting, the bot sorts the returned mail and tells you

a query is usually step one. save a file from a match with [download outlook attachment](https://dusk.bot/integrations/outlook/download-outlook-attachment), or file the matches with [move message to folder](https://dusk.bot/integrations/outlook/move-message-to-folder).

## when you would use it

- **find unread intake mail with attachments.** keep the report inside the named folder.
- **read urgent inbox messages.** leave them where they are.
- **see who sent invoices this month.** ask for senders and subjects from that folder.
- **clear up who owes the shared team a reply.** the connected account must already have access.

## try it

paste this into a chat with your bot

```
every monday and thursday at 14:10, find my custom outlook folder intake. query it for unread messages with attachments. keep fetching until every matching message is included. list sender, subject and received time here, in received-time order. say if you sorted the results yourself. never mark mail read, move messages, open attachments or send replies.
```

**when**

mondays and thursdays at 14:10

**needs**

outlook connected with read and write limited to query emails and folder reads; the account must have access to intake

what comes back looks like this (an example)

```
intake attachment queue
- saskia, amber finch studio: reference photographs, monday 09:12.
- cedric, river desk: purchase request, monday 10:36.
sorted by time received. mail unchanged.
```

see also: [reply to email in outlook](https://dusk.bot/integrations/outlook/reply-to-email)

## set it up

1. connect outlook with read and write. limit the bot to query emails and folder reads.
2. name one folder. let the bot find custom folders first.
3. try a small query. compare the matches with your folder and read their received times.
4. schedule it once the matches look right. open run history in **automations** to find each report.

## how dusk bot handles it

dusk bot counts **Query Emails** as a change: it alters something in Outlook, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Outlook asks for to run it: `Mail.ReadBasic`, `Mail.Read`, `Mail.ReadWrite`, `Mail.Read.Shared`.

## where it stops

- **one query covers one folder.** use separate queries for several locations.
- **big folders come back in batches.** read all results before calling the list complete.
- **ask it to sort the mail it gets.** microsoft can reject the requested order as too costly; the bot should tell you and sort locally.
- **shared mail still needs access.** the bot can't read a mailbox your account cannot open.

see also: [query database with filter in notion](https://dusk.bot/integrations/notion/query-database-with-filter)

## more a bot can do in Outlook

- [search calendar events](https://dusk.bot/integrations/outlook/search-calendar-events)
- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [create to do task](https://dusk.bot/integrations/outlook/create-to-do-task)
- [decline a calendar invitation](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [download an attachment](https://dusk.bot/integrations/outlook/download-outlook-attachment)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)
- [move message to folder](https://dusk.bot/integrations/outlook/move-message-to-folder)
- [send email](https://dusk.bot/integrations/outlook/send-email)

[everything a bot can do in Outlook](https://dusk.bot/integrations/outlook)

## what it looks like

before

```
kemal wants every unread invoice email in his finance folder since the 1st.
the folder holds 240 matches.
```

after the bot

```
first batch: 100 messages, the default
the bot keeps reading until no batch is left
report: 240 senders and subjects, oldest first
nothing moved or marked read.
```

an illustration with made-up names and numbers.

## mistakes people make

**calling the first 100 messages the whole queue**

ask it to keep reading until it has every matching result.

**granting every mailbox action for a report**

allow this query and the folder reads it needs.

## questions

### why does a mail query need a write grant in dusk?

**dusk classifies this action as a change.** it still reads mail. allow the query and folder reads specifically, keeping unrelated mailbox edits out.

### can it query a folder called supplier returns?

**yes. it finds the custom folder first.** built-in names such as inbox work directly.

### will it always return the newest email first?

**no. microsoft can reject the requested order.** the query can continue without sorting. ask the bot to say so and sort the returned results itself.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Outlook toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**meeting prep briefs for outside calls, every weekday at 8** the last conversation, before the next one.](https://dusk.bot/routines/meeting-prep-brief)
- [**a sunday evening preview of next week's calendar** clashes and crunch days, flagged every sunday.](https://dusk.bot/routines/weekly-calendar-preview)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**ai email triage: let a bot sort your inbox and draft the replies** the routine, the guard rails, the limits.](https://dusk.bot/use-cases/email-triage)
- [**put an agreed appointment on your outlook calendar with ai** an agreed time, on the intended calendar.](https://dusk.bot/integrations/outlook/create-calendar-event)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
