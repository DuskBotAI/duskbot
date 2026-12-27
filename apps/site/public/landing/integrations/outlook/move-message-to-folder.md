---
title: "Move Outlook messages to a chosen folder with AI"
description: "File completed Outlook emails where you will find them later. A bot finds the message and folder, previews the move and reports the result."
url: https://dusk.bot/integrations/outlook/move-message-to-folder
---

# move an outlook email into the right folder

**get completed claims out of your inbox and into the folder you'll search later.**

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/outlook/move-message-to-folder#how-made)

a bot finds the outlook message and destination, then moves it within the same mailbox. ask for a subject-and-folder preview before it moves anything. this is a write, so the sending setting won't pause it for review. you get a result for each move.

## where it helps

- **close out a warranty claim.** file the completed message under its existing project folder.
- **clear a handled confirmation.** move it once its event details are in your plan.
- **repair a filing mistake.** return one email to the folder it belongs in.
- **keep supplier mail together.** move the chosen thread's individual messages into the same mailbox folder.
- **send a stray newsletter to deleted items.** that folder works by name, so no folder lookup is needed.

## the short version

**find both ends before moving anything.** the bot looks up the exact email and destination folder. tell it to stop rather than choose a similar folder name. this stays within one mailbox; it won't transfer mail to a colleague.

if a move fails, have the bot find the message again before retrying. small batches make the result easier to inspect and avoid piling moves on at once.

the move needs the email's full id, which comes from [query emails](https://dusk.bot/integrations/outlook/query-emails). a shortened id fails. inbox, deleted items, drafts and sent items work by name; your own folders need their full id.

see also: [email triage](https://dusk.bot/use-cases/email-triage), [reply to email in outlook](https://dusk.bot/integrations/outlook/reply-to-email)

## step by step

1. **choose the mailbox.** allow outlook read and write for this filing bot.
2. **find the destination first.** ask it to list folders and show the one you mean.
3. **put review in the job.** read one subject and destination together before allowing a move.
4. **inspect the result.** open the destination after the first move. pause the routine if the filing rule becomes unclear.

## send this to your bot

paste this into a chat with your bot

```
every friday at 11:55, read messages in my outlook folder warranties / ready to file for oakmarsh warranties. use that folder as the input, not previous chat messages.

find the existing warranties / completed folder. show each selected subject and destination here, then ask me before moving anything. move only the messages i confirm and report each result. never create folders, delete mail or guess a message. if nothing is ready, say so briefly.
```

**when**

fridays at 11:55

**needs**

outlook read and write; existing ready-to-file and completed folders in the chosen mailbox

what comes back looks like this (an example)

```
oakmarsh warranties
message: replacement hinge confirmation
from: warranties / ready to file
to: warranties / completed

message and destination found. ready for your decision.
```

## what can go wrong

- **don't retry a stale lookup.** if the move fails, find the email again before one more attempt.
- **large batches need patience.** move a few at a time so you can track what happened.

## permissions and asking first

dusk bot counts **Move message to folder** as a change: it alters something in Outlook, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Outlook asks for to run it: `Mail.ReadWrite`.

## more a bot can do in Outlook

- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [create to do task](https://dusk.bot/integrations/outlook/create-to-do-task)
- [decline a calendar invitation](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [download an attachment](https://dusk.bot/integrations/outlook/download-outlook-attachment)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)
- [query emails in a folder](https://dusk.bot/integrations/outlook/query-emails)
- [search calendar events](https://dusk.bot/integrations/outlook/search-calendar-events)
- [send email](https://dusk.bot/integrations/outlook/send-email)

[everything a bot can do in Outlook](https://dusk.bot/integrations/outlook)

## what it looks like

before

```
a finished warranty claim from juniper tools sits in the inbox.
two folders look close: "warranty" and "warranty 2025".
```

after the bot

```
the bot stops and asks which one you mean.
you pick "warranty". the email moves there.
its id stays the same, so later lookups still find it.
```

an illustration with made-up names and numbers.

## mistakes people make

**assuming ask every time covers filing**

that setting covers sends. put "ask me before moving anything" in the filing request.

**retrying without finding the email again**

look it up afresh after a failure. open the destination before repeating a move.

## questions

### can it make a new folder if it's missing?

**not with this action.** it moves mail into an existing folder. create the destination in outlook first.

### will this move mail into a colleague's mailbox?

**no, it stays in one mailbox.** the source message and destination folder belong to the same user.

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
- [**put an agreed appointment on your outlook calendar with ai** an agreed time, on the intended calendar.](https://dusk.bot/integrations/outlook/create-calendar-event)
- [**review one microsoft to do list with your ai bot** one task list, read without changes.](https://dusk.bot/integrations/outlook/list-tasks-from-a-to-do-list)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
