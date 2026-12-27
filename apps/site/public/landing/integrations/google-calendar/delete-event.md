---
title: "Delete Google Calendar events with AI, one date at a time"
description: "Clear the Google Calendar event you meant to cancel. Choose the date, keep the rest of a repeating series and decide who gets a cancellation notice."
url: https://dusk.bot/integrations/google-calendar/delete-event
---

# remove the right google calendar event

**free the slot without wiping the whole series.** a bot can delete a google calendar event, including one occurrence of a repeating meeting.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/google-calendar/delete-event#how-made)

name the calendar and date so it finds the right one. deletion counts as a calendar change, so put the confirmation step in your request rather than relying on sending approval.

## what it does

**cancel friday's meeting and keep next week's.** give the bot an event reference or ask it to find the meeting. name the date you mean; deleting the series removes every occurrence.

google can email guests about the cancellation. choose who should hear, since those notices don't follow dusk's sending setting. your connected account needs permission to delete from that calendar.

no reference handy? [find event](https://dusk.bot/integrations/google-calendar/find-event) returns it first. for one date in a series, [get event instances](https://dusk.bot/integrations/google-calendar/get-event-instances) gives that date its own id.

## when you would use it

- cancel a training session after the facilitator withdraws it
- remove one date during an office closure while keeping the series
- clear an abandoned personal planning block from the right calendar
- remove a duplicate booking left after a reschedule, keeping the copy that holds the guests

## try it

paste this into a chat with your bot

```
every monday at 4, find next week’s work-calendar events whose titles start with "temporary hold:". ask me before you change anything. show the title, date and whether each event repeats. ask which exact events to delete and who should get cancellation notices. delete only the events i confirm, then report the result here. never delete a whole series. never call a failed lookup a cancellation.
```

**when**

mondays at 16:00

**needs**

google calendar read and write; permission to delete the chosen events

what comes back looks like this (an example)

```
temporary hold: wrenstone visit
friday 10:00: one standalone event.
waiting for your deletion and notification choices.
```

## set it up

1. connect the calendar; allow **read and write** only when you need cancellations
2. ask the bot to show the title, calendar, date and whether it repeats
3. write the ask-first rule in the routine; sending approval does not hold this change
4. open your calendar and confirm that only the chosen event disappeared

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `event_id` | yes | Unique identifier of the event to delete. |
| `calendar_id` | no | Identifier of the Google Calendar (e.g., email address, specific ID, or 'primary' for the authenticated user's main calendar) from which the event will be deleted. |
| `send_updates` | no | Options for who should receive notifications about event changes. |

from composio's catalog for Google Calendar (action `GOOGLECALENDAR_DELETE_EVENT`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Delete event** as a change: it alters something in Google Calendar, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Calendar asks for to run it: `calendar`, `calendar.app.created`, `calendar.events`, `calendar.events.owned`.

## where it stops

- **find the event before calling it cancelled.** a failed lookup can mean you searched the wrong calendar.
- **use an account with deletion rights.** subscribed calendars can refuse changes even when you can read them.
- **one date and the whole series are different jobs.** name the exact occurrence.

## more a bot can do in Google Calendar

- [find event](https://dusk.bot/integrations/google-calendar/find-event)
- [create event](https://dusk.bot/integrations/google-calendar/create-event)
- [get event instances](https://dusk.bot/integrations/google-calendar/get-event-instances)
- [patch event details](https://dusk.bot/integrations/google-calendar/patch-event)
- [create a calendar](https://dusk.bot/integrations/google-calendar/create-a-new-calendar)
- [list events across calendars](https://dusk.bot/integrations/google-calendar/list-events-from-all-calendars)
- [query calendar availability](https://dusk.bot/integrations/google-calendar/query-calendar-availability)

[everything a bot can do in Google Calendar](https://dusk.bot/integrations/google-calendar)

say "only this occurrence" when you mean one meeting in a repeating series.

## try it in 2 minutes

1. find one event without changing it
2. read its date, calendar and series
3. choose who gets a cancellation notice
4. confirm only that event

## what it looks like

before

```
weekly induction, every monday.
the 16 december session is off for the office closure.
```

after the bot

```
the 16 december instance found and deleted
every other monday stays
guest emails: none, as you chose
```

an illustration with made-up names and numbers.

## mistakes people make

**trusting the sending setting to hold deletions**

include a confirmation step in the routine itself.

**cancelling by title alone**

name the date and say whether you mean one occurrence or the series.

**reading "not found" as already gone**

a not-found reply can mean the event sits on another calendar. name the calendar and ask again.

## questions

### will dusk ask before cancelling a meeting?

**only if you tell it to.** the sending control does not hold this calendar change. write the confirmation step into your request.

### can it delete only next week's occurrence?

**yes, choose the dated occurrence.** have it show that date before deleting, and leave the series alone.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Calendar toolkit (catalog version 20261103_00)](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026

## read next

- [**find the calendar event behind a half-remembered name** find the appointment by what you recall.](https://dusk.bot/integrations/google-calendar/find-event)
- [**a calendar bot that finds you room to think** see the gaps before changing the week.](https://dusk.bot/integrations/google-calendar)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**an ai executive assistant for inbox and calendar work** prepare the day without giving it away.](https://dusk.bot/ai-executive-assistant)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**an ai agent for listing drafts and showing prep** property facts first, polished copy second.](https://dusk.bot/for/real-estate-agents)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
