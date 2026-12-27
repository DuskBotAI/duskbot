---
title: "Find Google Calendar events with AI by topic or date"
description: "Search Google Calendar by topic, dates or event type with a bot. Get matching appointments without changing them, including repeated occurrences."
url: https://dusk.bot/integrations/google-calendar/find-event
---

# find the calendar event behind a half-remembered name

**the meeting is next week. the title has completely left your head.** give the bot a topic, person or date range and it finds candidates in one google calendar.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/google-calendar/find-event#how-made)

descriptions and attendee details can match too. ask for dates beside the results so you can spot the appointment without opening every day yourself.

## what it does

**a topic and a date window beat scrolling through a busy month.** the search covers titles, descriptions, locations and people. name the calendar as well as the clue. broad words bring back more candidates.

need every training date? ask for each occurrence of repeating meetings within that window. the bot must follow further results even after an empty batch.

found the right one? hand it to [patch event](https://dusk.bot/integrations/google-calendar/patch-event) for a change, or [delete event](https://dusk.bot/integrations/google-calendar/delete-event) to cancel it. for every date of a series, use [get event instances](https://dusk.bot/integrations/google-calendar/get-event-instances).

## when you would use it

- **find a guest’s workshop.** their name may appear only in the description.
- **recover an old discussion.** search last quarter by the office-move venue.
- **plan around an absence.** find out-of-office entries before arranging customer time.
- **list training dates.** request each occurrence of a repeating course.
- **trace what moved.** list events changed since monday after a messy week of rescheduling.

## try it

paste this into a chat with your bot

```
every other wednesday at 2, search my work google calendar for events mentioning sablewing in the next fortnight.

- include individual dates of recurring meetings
- show the calendar, title, date and start time here
- finish reading all result batches

leave unrelated matches as candidates for me to choose. never move appointments or contact attendees.
```

**when**

alternate wednesdays at 14:00

**needs**

google calendar connected with read only for the work calendar

what comes back looks like this (an example)

```
sablewing matches
client workshop: thursday, 14:00, work calendar
site visit: next monday, 11:00, work calendar
no events changed.
```

## set it up

1. **start with read only.** connect google calendar for the search bot.
2. **give it a clue.** name the calendar and what the meeting involved.
3. **try a short window.** include your time zone and compare a result with the appointment in your calendar.
4. **keep the useful search running.** inspect its next runs and pause when the project ends.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `query` | no | Free-text search terms to find events. |
| `order_by` | no | Order of events: 'startTime' (ascending by start time) or 'updated' (ascending by last modification time). |
| `time_max` | no | Upper bound (exclusive) for an event's start time to filter by. |
| `time_min` | no | Lower bound (exclusive) for an event's end time to filter by. |
| `page_token` | no | Token from a previous response's `nextPageToken` to fetch the subsequent page of results. |
| `calendar_id` | no | Identifier of the Google Calendar to query. |

from composio's catalog for Google Calendar (action `GOOGLECALENDAR_FIND_EVENT`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Find event** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Google Calendar asks for to run it: `calendar`, `calendar.readonly`, `calendar.events`, `calendar.events.readonly`.

## where it stops

- **ask what matched.** an unfamiliar title can belong to the right meeting if the clue appears in its people or description.
- **one batch may leave meetings out.** ask the bot to finish the search.
- **get actual dates for a repeating meeting.** request individual occurrences rather than one series.

## more a bot can do in Google Calendar

- [delete event](https://dusk.bot/integrations/google-calendar/delete-event)
- [create event](https://dusk.bot/integrations/google-calendar/create-event)
- [get event instances](https://dusk.bot/integrations/google-calendar/get-event-instances)
- [patch event details](https://dusk.bot/integrations/google-calendar/patch-event)
- [create a calendar](https://dusk.bot/integrations/google-calendar/create-a-new-calendar)
- [list events across calendars](https://dusk.bot/integrations/google-calendar/list-events-from-all-calendars)
- [query calendar availability](https://dusk.bot/integrations/google-calendar/query-calendar-availability)

[everything a bot can do in Google Calendar](https://dusk.bot/integrations/google-calendar)

## try it in 2 minutes

1. connect google calendar with read only
2. name the calendar and a person or topic
3. give a start date, end date and time zone
4. open the closest match and compare its people, topic and date

a strange title can still be the right meeting. ask why the search matched it.

## what it looks like

before

```
"when did we meet rhea from larkmoor studio?"
her studio appears only in the description.
```

after the bot

```
search: "larkmoor" on primary, september to november
matches: 12 september and 3 october
the bot followed every page, including an empty one
```

an illustration with made-up names and numbers.

## mistakes people make

**asking for "the training" without dates**

name the calendar and a short date window first.

**getting one result for a repeating meeting**

ask for individual occurrences within your chosen dates.

**giving the calendar by its display name**

the search needs the calendar id. let the bot look it up from your calendar list first.

## questions

### can it find a meeting from a person’s name?

**yes, people can be the clue.** search also checks attendee and organiser details. add dates to cut unrelated matches.

### can it search all my calendars at once?

**name each calendar you want searched.** this action searches one at a time; the bot can search them separately.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Calendar toolkit (catalog version 20261103_00)](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026

## read next

- [**a calendar bot that finds you room to think** see the gaps before changing the week.](https://dusk.bot/integrations/google-calendar)
- [**remove the right google calendar event** free the slot. keep the rest of the series.](https://dusk.bot/integrations/google-calendar/delete-event)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**an ai executive assistant for inbox and calendar work** prepare the day without giving it away.](https://dusk.bot/ai-executive-assistant)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**an ai agent for listing drafts and showing prep** property facts first, polished copy second.](https://dusk.bot/for/real-estate-agents)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
