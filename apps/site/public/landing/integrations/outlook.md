---
title: "Outlook AI assistant for meeting mail and follow-ups"
description: "Use dusk bot with Outlook to prepare meeting context, find promised replies and review folders. See the actual actions and where approvals apply."
url: https://dusk.bot/integrations/outlook
---

# an outlook bot for the mail around your meetings

**walk into the renewal call knowing what you already promised.**

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/outlook#how-made)

an outlook bot reads the calendar, finds related mail and hands you the last agreement, open questions and replies you owe. connect the mailbox and choose its ai. start read only for briefings. saved drafts need write access; an email waits for your yes unless you set a daily amount.

## what a bot can do in Outlook

**get the email behind the calendar title.** a meeting name rarely tells you the last agreement or the reply you owe. these actions put the appointment and its mail together, then let you draft or file when the job needs it.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search Outlook messages | read | find the mail about the customer or topic on your calendar |
| Get email message | read | read a matched email before using it in a briefing |
| List events | read | see which appointments need background today |
| List mail folders | read | identify the folder you actually use for active projects |
| List mail folder messages | read | review messages in a named project folder |
| Create a draft reply | send: emails wait for your yes, the rest can go out alone | save a reply to an existing message for you to inspect (it counts as a send) |
| Move message to folder | change | file a specific message into the folder you named |
| Send draft | send: emails wait for your yes, the rest can go out alone | send a reviewed draft through the bot's sending controls |

composio, the connection service behind dusk bot's apps, lists **333 Outlook actions** (version 20261104_00, read 12 november 2026 [5]). dusk bot treats 139 as reads, 29 as sends and 165 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like add mail attachment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

## more things a bot can do in Outlook

- [create calendar event](https://dusk.bot/integrations/outlook/create-calendar-event)
- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [create to do task](https://dusk.bot/integrations/outlook/create-to-do-task)
- [decline a calendar invitation](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [download an attachment](https://dusk.bot/integrations/outlook/download-outlook-attachment)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)
- [list tasks from a to do list](https://dusk.bot/integrations/outlook/list-tasks-from-a-to-do-list)
- [move message to folder](https://dusk.bot/integrations/outlook/move-message-to-folder)
- [query emails in a folder](https://dusk.bot/integrations/outlook/query-emails)
- [reply to email](https://dusk.bot/integrations/outlook/reply-to-email)
- [search calendar events](https://dusk.bot/integrations/outlook/search-calendar-events)
- [send email](https://dusk.bot/integrations/outlook/send-email)

## connect Outlook

1. open **Connected apps** in the sidebar.
2. pick Outlook and sign in on Outlook's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Outlook.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**tell the bot whether you mean work or personal mail.**

choose outlook in **connected apps**, sign in through microsoft and enable it for your bot. label accounts clearly when you connect more than one.

start with reading access for briefings that need no saved drafts.

see also: [excel](https://dusk.bot/integrations/excel)

## routines to copy

**pick one gap in your day.** these routines read current outlook mail and events. start with background notes before allowing saved replies or folder changes.

### meeting background

```
every weekday at 8:30, read today's outlook events. for meetings about hushfen, find related mail. show the last agreed point, open questions and relevant message subjects here. say when the mail cannot answer something. never move events or write to anyone.
```

weekdays at 08:30 · short background notes for today's hushfen meetings

### promises i made

```
every wednesday at 4, search this week's outlook replies for promises i made to send something later. read surrounding messages before deciding a follow-up is missing. quote each possible open promise here and mark uncertainty. never send reminders or edit mail.
```

wednesdays at 16:00 · possible open commitments, with the promise beside each

### project folder review

```
every other friday at 10, read my outlook folder hushfen renewal. find messages that still need a reply. draft answers only where the mail supports them. ask before creating each draft reply and leave it unsent. list missing decisions here. never invent prices or move messages.
```

alternate fridays at 10:00 · unsent reply drafts after approval, plus missing decisions

## what it asks you first

**keep the reply ready while you decide what to say.** a new email draft stays a draft. **create draft reply** counts as a send in dusk because its name includes reply. it follows sending controls even though it saves a draft.

- an email shows you the text before it goes
- a daily amount can allow sends without individual approval

a new bot starts on **Full access**. an email still waits there for you to read it, but other sends can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

folder moves and calendar changes skip sending approval. keep a background reader read only. for supervised writes, say "ask me before you change anything".

## what it cannot do

- **save outlook drafts while read only.** it can read and report in chat. a saved draft needs write access.
- **read a mailbox you have not connected.** signing in elsewhere does not connect it to dusk. connect each account you want it to use.
- **prepare an early brief on a sleeping computer.** local routines need dusk open and the computer awake. cloud can run the job before you wake.

## read the evidence before drafting the answer

**bring the missing price decision into the meeting.** if the mail only asks "can you confirm the price?", put that question in the brief. draft an answer once someone decides.

use the [meeting prep brief](https://dusk.bot/routines/meeting-prep-brief) to turn open questions into an agenda you can use.

## keep the mailbox job small

**start with one project, not your whole working life.** outlook and [gmail](https://dusk.bot/integrations/gmail) use different actions, folders and controls. do not assume every instruction maps across unchanged.

use a short date window or named folder first. if deciding which messages need you is the main pain, try [email triage](https://dusk.bot/use-cases/email-triage).

see also: [weekly receipts sweep](https://dusk.bot/routines/weekly-receipts-sweep)

## what it looks like

an invented example, with made-up names.

before

```
sophie has a renewal meeting at 10.
the latest email asks for a price confirmation.
no message in the returned mail confirms the price.
```

after the bot

```
meeting note for sophie
- renewal discussion is open
- price still needs your decision
- put price confirmation on the agenda before drafting a reply
```

an illustration with made-up names and numbers.

## mistakes people make

**answering a question with a guessed price**

require a supporting message or leave the price open.

**assuming every saved draft uses the same controls**

outlook draft replies count as sends in dusk. set sending to ask every time.

## questions

### can an outlook ai assistant read my calendar as well as email?

**yes, if you allow both actions.** outlook offers calendar listing and message search. name the account and project so the bot finds relevant mail.

### will it reply to customers while i am away?

**choose ask every time for sending.** leave drafts unsent and grant no daily sending amount. the full-access setting needs its own sending rule too.

### how do i use the assistant from my phone?

**pair your phone to the bot's host.** your computer must stay on with dusk running. pairing to dusk cloud works with your computer off.

## sources

1. [dusk bot docs: connected accounts](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending permission](https://dusk.bot/docs/computer)
4. [dusk bot docs: phone pairing](https://dusk.bot/docs/phone)
5. [composio, Outlook toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**draft gmail replies with ai, then send them yourself** replies in your drafts, sent by you.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**a sunday evening preview of next week's calendar** clashes and crunch days, flagged every sunday.](https://dusk.bot/routines/weekly-calendar-preview)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**turn a calendly booking into an opening question** start where the booking form left off.](https://dusk.bot/routines/calendly-booking-prep)
- [**turn promises in notion meeting notes into tasks** give each task a line in the minutes.](https://dusk.bot/routines/notion-meeting-notes-to-tasks)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
