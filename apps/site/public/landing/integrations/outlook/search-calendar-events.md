---
title: "Search Outlook calendar events with AI by topic"
description: "Find Outlook calendar events by topic with a bot. Learn the primary-calendar boundary and why personal accounts need a dated search window."
url: https://dusk.bot/integrations/outlook/search-calendar-events
---

# find the outlook appointment you can only partly remember

**you remember the venue, not which saturday you booked it.** a bot searches your outlook primary calendar and returns matching appointments.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/outlook/search-calendar-events#how-made)

work and school accounts use microsoft search. personal accounts need start and end dates when that search is unavailable. give a short topic or attendee clue and get the dates back in chat.

## search calendar events, in plain words

**one distinctive word can get you back to the appointment.** try a topic, venue or person. the bot returns matches from your primary calendar without changing them. shared and secondary calendars need a different action.

for personal accounts without microsoft search, give both ends of a date window. every word must match somewhere in the event’s title, preview, location or people. one or two words usually beat a long description.

found the right one? [decline calendar event](https://dusk.bot/integrations/outlook/decline-calendar-event) can turn it down using the event the search returned.

see also: [create event in google calendar](https://dusk.bot/integrations/google-calendar/create-event), [delete event in google calendar](https://dusk.bot/integrations/google-calendar/delete-event)

## a routine to copy

paste this into a chat with your bot

```
each saturday at 09:10, search my personal outlook primary calendar for "pottery" in the next thirty days.

- finish scanning the entire date window
- list matching titles, dates and locations here
- say if the scan remains unfinished

never edit, decline or respond to an event.
```

**when**

saturdays at 09:10

**needs**

outlook connected with read only; access to the personal account’s primary calendar

what comes back looks like this (an example)

```
pottery appointments in the next thirty days
wheel workshop: saturday, 10:00, ashby kiln
pottery glaze consultation: following wednesday, 16:00
searched the whole thirty-day window on the primary calendar.
```

## good jobs for it

- **recover a workshop date.** search by the workshop name you remember.
- **find a venue.** give the place and dates for a personal-calendar scan.
- **locate a customer meeting.** use an attendee clue before considering changes.
- **compare similar appointments.** ask for candidates rather than a guessed winner.
- **search before booking.** look for the title first, so [create calendar event](https://dusk.bot/integrations/outlook/create-calendar-event) never adds a second copy.

## before it runs

dusk bot counts **Search calendar events** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Outlook asks for to run it: `Calendars.Read`, `Calendars.ReadWrite`.

## how to start

1. **keep searches read only.** connect outlook for this bot.
2. **choose the account.** the appointment needs to be in its primary calendar.
3. **give the dates.** try a focused topic and confirm a familiar result.
4. **review the scan note.** then schedule it and edit the weekend time if needed.

## limits worth knowing

- **personal scans need both dates.** work and school microsoft search ignores those scan-window settings.
- **finish the personal-account date window.** an empty batch can have matching appointments after it.
- **extra words can hide the meeting.** every term must match in a personal-account scan.
- **use another route for shared and secondary calendars.** this action reaches the primary calendar only.

## more a bot can do in Outlook

- [decline a calendar invitation](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [create to do task](https://dusk.bot/integrations/outlook/create-to-do-task)
- [download an attachment](https://dusk.bot/integrations/outlook/download-outlook-attachment)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)
- [move message to folder](https://dusk.bot/integrations/outlook/move-message-to-folder)
- [query emails in a folder](https://dusk.bot/integrations/outlook/query-emails)
- [send email](https://dusk.bot/integrations/outlook/send-email)

[everything a bot can do in Outlook](https://dusk.bot/integrations/outlook)

## what it looks like

before

```
you remember a "kilnworth" tasting sometime in march.
it sits on a personal outlook account, so the search needs dates.
```

after the bot

```
window: 1 to 31 march
keyword: kilnworth
match: kilnworth tasting, 14 march, with its venue
no events changed.
```

an illustration with made-up names and numbers.

## mistakes people make

**adding every detail you remember**

start with one distinctive word. personal scans require every word to match.

**calling the first empty batch "nothing"**

finish the date window before drawing that conclusion.

**expecting a full page of matches on a personal account**

each batch scans a set of events, so it can return few hits. keep going to the end of the window.

## questions

### does it work with a personal microsoft account?

**yes, with dates when microsoft search is unavailable.** give start and end times and a short search phrase.

### why did an empty search find something later?

**the first batch may have had no matches.** ask the bot to finish scanning the whole date window.

### can it search all my shared calendars?

**this action reaches only your primary calendar.** use a separate approach for shared calendars.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Outlook toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)
- [**meeting prep briefs for outside calls, every weekday at 8** the last conversation, before the next one.](https://dusk.bot/routines/meeting-prep-brief)
- [**a sunday evening preview of next week's calendar** clashes and crunch days, flagged every sunday.](https://dusk.bot/routines/weekly-calendar-preview)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**ai email triage: let a bot sort your inbox and draft the replies** the routine, the guard rails, the limits.](https://dusk.bot/use-cases/email-triage)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
