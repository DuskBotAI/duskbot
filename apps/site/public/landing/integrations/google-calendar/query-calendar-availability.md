---
title: "Check Google Calendar availability with AI by date"
description: "Compare busy intervals across Google calendars without fetching meeting titles. Give exact dates and a time zone, and distinguish errors from free time."
url: https://dusk.bot/integrations/google-calendar/query-calendar-availability
---

# ask ai which google calendars are busy at a given time

**find a room without reading everyone's meeting titles.** name the calendars, dates and time zone. the bot returns busy intervals, which you can compare before booking.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/google-calendar/query-calendar-availability#how-made)

use **find free slots** for calculated openings. dusk classes this query as a write. allow this action alone, or use **find free slots** to keep the bot read only.

## what it does

**busy times can answer the question without exposing the meeting.** this reads accessible calendars or groups within an exact window. it returns busy stretches and any access errors. it doesn't name appointments or calculate openings.

name the calendars or let the bot list them first. it needs at least free-busy access to each one. ask it to explain the intervals here; use **find free slots** for calculated openings.

picked a slot? [create event](https://dusk.bot/integrations/google-calendar/create-event) books it. need titles as well? [list events from all calendars](https://dusk.bot/integrations/google-calendar/list-events-from-all-calendars) shows the meetings themselves.

## when you would use it

- **choose between workshop rooms.** compare two calendars without collecting their meeting subjects.
- **find an interview window.** compare the busy periods for the colleagues you name.
- **plan a handover call.** see booked intervals on the shared duty calendar.
- **keep private appointments private.** ask for availability alone when meeting details add nothing.

## try it

paste this into a chat with your bot

```
every monday at 1, read the busy times for studio east and studio west for this friday, 13:00 to 17:00, london time. return each room's busy intervals here.

list access failures separately. never call a calendar free when its lookup failed. don't create, move or cancel events.
```

**when**

mondays at 13:00; covers friday afternoon in london time

**needs**

google calendar read and write for this query only; free-busy access to both room calendars

what comes back looks like this (an example)

```
friday, london time

- studio east: busy 13:00-14:00
- studio west: access error; availability unknown

elodie needs access to studio west before choosing. no titles read and no room booked.
```

## set it up

1. **connect the calendar account.** name both calendars and the time zone you want in the answer.
2. **allow this specific query.** read only blocks it. an exact action list avoids granting event creation or edits.
3. **try a short window.** look for a result or named access error beside each calendar.
4. **schedule the room comparison.** pause it when the rooms or planning window change.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `items` | yes | List of calendars and/or groups to query. |
| `timeMax` | yes | The end of the interval for the query formatted as per RFC3339. |
| `timeMin` | yes | The start of the interval for the query formatted as per RFC3339. |
| `timeZone` | no | Time zone used in the response. |
| `groupExpansionMax` | no | Maximal number of calendar identifiers to be provided for a single group. |
| `calendarExpansionMax` | no | Maximal number of calendars for which FreeBusy information is to be provided. |

from composio's catalog for Google Calendar (action `GOOGLECALENDAR_FREE_BUSY_QUERY`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Query Calendar Availability** as a change: it alters something in Google Calendar, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Calendar asks for to run it: `calendar`, `calendar.readonly`, `calendar.freebusy`, `calendar.events.freebusy`.

## where it stops

- **no time zone means utc.** name yours so afternoon meetings stay in the afternoon.
- **keep the span around 90 days or less.** longer requests can return empty or weaker results.
- **one request covers up to 50 calendars.** an access error leaves that calendar unknown.
- **book separately when you choose.** the query holds no room; someone else can book between the result and your decision.

## more a bot can do in Google Calendar

- [get event instances](https://dusk.bot/integrations/google-calendar/get-event-instances)
- [create a calendar](https://dusk.bot/integrations/google-calendar/create-a-new-calendar)
- [create event](https://dusk.bot/integrations/google-calendar/create-event)
- [delete event](https://dusk.bot/integrations/google-calendar/delete-event)
- [find event](https://dusk.bot/integrations/google-calendar/find-event)
- [list events across calendars](https://dusk.bot/integrations/google-calendar/list-events-from-all-calendars)
- [patch event details](https://dusk.bot/integrations/google-calendar/patch-event)

[everything a bot can do in Google Calendar](https://dusk.bot/integrations/google-calendar)

an access error tells you to fix access. it tells you nothing about whether the room is free.

## try it in 2 minutes

1. name two room calendars
2. pick one date and a two-hour window
3. state the time zone
4. ask for busy times and errors, with no booking

## what it looks like

before

```
room a and room b calendars.
thursday 08:00 to 18:00, berlin time.
```

after the bot

```
room a busy 09:00 to 12:30 and 14:00 to 15:00
room b busy 10:00 to 17:30
no titles returned
no errors, so both answers are complete
```

an illustration with made-up names and numbers.

## before you offer a time

- both calendars returned successful results
- the dates and response time zone match your request
- you understand the busy intervals
- you will still need to book the room

## mistakes people make

**calling an empty result free time**

look for a successful lookup before offering the slot. an access error leaves availability unknown.

**forgetting the time zone**

state it in the request. the response otherwise uses utc.

## questions

### can it tell me why someone is busy?

**no, this returns times alone.** reading titles needs an event-listing action and access to those details.

### why does an availability check need write access in dusk?

**dusk classifies this query as a write.** restrict access to this action. you can leave event creation and editing off.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Calendar toolkit (catalog version 20261103_00)](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026

## read next

- [**a calendar bot that finds you room to think** see the gaps before changing the week.](https://dusk.bot/integrations/google-calendar)
- [**a sunday evening preview of next week's calendar** clashes and crunch days, flagged every sunday.](https://dusk.bot/routines/weekly-calendar-preview)
- [**find the actual dates in a recurring calendar series** the series, expanded into actual dates.](https://dusk.bot/integrations/google-calendar/get-event-instances)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**an ai executive assistant for inbox and calendar work** prepare the day without giving it away.](https://dusk.bot/ai-executive-assistant)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
