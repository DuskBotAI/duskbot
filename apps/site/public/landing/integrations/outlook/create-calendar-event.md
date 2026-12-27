---
title: "Create an Outlook calendar event with AI"
description: "Create Outlook calendar events with a bot. Give the subject, start, end and time zone, then review the calendar and attendee list before any change."
url: https://dusk.bot/integrations/outlook/create-calendar-event
---

# put an agreed appointment on your outlook calendar with ai

**put the agreed visit in outlook while the details are still fresh.** give a bot the subject, start, end and time zone. it can add a location, guests or repeating dates.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/outlook/create-calendar-event#how-made)

leave the calendar unnamed and it uses your main one. creation counts as a change, so ask to review the entry first; sending approval won't pause it.

## create calendar event, in plain words

**an agreed time needs an exact entry.** give the title, start, end and time zone. the start must come before the end. name the calendar or it uses your main one.

- add body text, location or categories when useful
- choose busy, free or another availability status
- give repeating dates a clear pattern
- request the online-meeting option and teams for business provider for a teams link

## a routine to copy

paste this into a chat with your bot

```
on the last tuesday of each month at 16:40, look in my outlook calendar named field visits for next month's stockroom inspection. propose it on the first thursday, 15:00 to 15:30, europe/paris, at the east stockroom. skip creation if it already exists. never fall back to my main calendar. show the title, full dates, location and empty guest list here. ask me before creating anything. after approval, create it and return the saved details. never add attendees.
```

**when**

last tuesday of the month at 16:40

**needs**

outlook connected with read and write for calendar listing, event reading and event creation

what comes back looks like this (an example)

```
proposal for field visits
stockroom inspection
3 december 2026, 15:00-15:30, europe/paris
east stockroom. no attendees.
add this to field visits?
```

## good jobs for it

- **keep personal plans in the right place.** name the calendar before creating the appointment.
- **make a site visit easy to find.** include the street address and travel notes.
- **reserve agreed office hours.** give the repeating pattern an end.
- **create the meeting people expect.** request the teams online-meeting option.
- **book the slot the group agreed on.** take one option from [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times) and create it with the same start, end and time zone.
- **avoid a second copy.** have the bot run [search calendar events](https://dusk.bot/integrations/outlook/search-calendar-events) for the title before a monthly routine adds another.

see also: [create event in google calendar](https://dusk.bot/integrations/google-calendar/create-event), [delete event in google calendar](https://dusk.bot/integrations/google-calendar/delete-event)

## before it runs

dusk bot counts **Create Calendar Event** as a change: it alters something in Outlook, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Outlook asks for to run it: `Calendars.ReadWrite`.

## how to start

1. connect outlook with read and write for the calendar actions this bot needs.
2. ask it to list calendars. read the destination, start, end and time zone together.
3. include 'ask me before creating anything', especially for guests or repeating dates.
4. open the approved event in outlook. pause the routine if the inspection plan changes.

## limits worth knowing

- **no calendar name means your main one.** forbid that fallback when it would be wrong.
- **all-day entries need midnight dates in one time zone.** don't mark a timed appointment all day.
- **three o'clock needs a place.** give the time zone and read the local time in the preview.
- **creation doesn't check clashes.** ask for a separate read of existing events first.

## more a bot can do in Outlook

- [list tasks from a to do list](https://dusk.bot/integrations/outlook/list-tasks-from-a-to-do-list)
- [reply to email](https://dusk.bot/integrations/outlook/reply-to-email)
- [decline a calendar invitation](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [create to do task](https://dusk.bot/integrations/outlook/create-to-do-task)
- [search calendar events](https://dusk.bot/integrations/outlook/search-calendar-events)
- [download an attachment](https://dusk.bot/integrations/outlook/download-outlook-attachment)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)

[everything a bot can do in Outlook](https://dusk.bot/integrations/outlook)

## what it looks like

before

```
gideon agrees a tuesday site visit with kestrel joinery by email.
he writes: "14:00, an hour, london time, at the yard."
```

after the bot

```
event: kestrel joinery site visit
tuesday 14:00 to 15:00, europe/london
location: the yard address from his email
shown as busy, on the main calendar, since no other calendar was named.
```

an illustration with made-up names and numbers.

## mistakes people make

**leaving the destination unstated**

name the calendar. otherwise the entry lands on your main one.

**letting a monthly routine add duplicates**

look for an existing inspection before proposing the next one.

## questions

### will it ask me before adding a meeting?

**only if you ask it to.** creation counts as a change. put the checkpoint in the message or routine.

### can it create a teams meeting link?

**yes, with the right options.** ask for an online meeting using the teams for business provider.

### can i choose how the time appears to others?

**yes. name the availability status.** busy, free, tentative and out of office are options. not every calendar entry needs to block time.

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
- [**move an outlook email into the right folder** a known message in a known folder.](https://dusk.bot/integrations/outlook/move-message-to-folder)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
