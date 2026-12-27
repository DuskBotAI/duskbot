---
title: "Google Calendar AI assistant for gaps and meeting plans"
description: "Find room for focused work and spot tomorrow’s back-to-back meetings with a Google Calendar bot. Copy routines that bring the options to your chat."
url: https://dusk.bot/integrations/google-calendar
---

# a calendar bot that finds you room to think

**tomorrow is wall-to-wall meetings. find that out before tomorrow.**

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-calendar#how-made)

connect google calendar and have a dusk bot bring you the busy stretches, free slots and options for the week. choose the ai behind it. start with suggestions in chat and read-only access, so you can decide where to make room before touching anyone’s appointment.

## what a bot can do in Google Calendar

**find space for the work that meetings keep pushing out.**

name your calendars, working hours and time zone. the bot reads events and suggests gaps in chat. tell it which breaks and travel time to protect; an empty slot is not always time you want to give away.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List Google Calendars | read | **choose the calendars.** list those the connected account can access. |
| Get Google Calendar | read | **plan from the right diary.** read its calendar details before looking for gaps. |
| Get current date and time | read | **pin down tomorrow.** get the current date and time before interpreting relative dates. |
| Find event | read | **recover the meeting you half remember.** search by a person, topic or date. |
| Find free slots | read | **make room for focused work.** find uninterrupted space between commitments. |
| Get Event Instances | change | **list the dates in a repeating series.** dusk treats this action as a change; read-only bots use find event instead. |
| Create Event | change | **add an agreed block.** creating it needs write access. |
| Update Google event | change | **move the appointment you chose.** make only the edit you asked for. |

composio, the connection service behind dusk bot's apps, lists **50 Google Calendar actions** (version 20261103_00, read 12 november 2026 [5]). dusk bot treats 12 as reads, 0 as sends and 38 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [recruiters](https://dusk.bot/for/recruiters), [real estate agents](https://dusk.bot/for/real-estate-agents), [zoom](https://dusk.bot/integrations/zoom)

![The Connect apps window in dusk bot, listing Gmail, Google Calendar, Google Drive, Slack, GitHub, Notion and more, each with a Connect button.](https://dusk.bot/art/shots/apps.webp?v=e6d21e90)

connect apps, in the sidebar. you sign in on each app's own page.

## more things a bot can do in Google Calendar

- [create a calendar](https://dusk.bot/integrations/google-calendar/create-a-new-calendar)
- [create event](https://dusk.bot/integrations/google-calendar/create-event)
- [delete event](https://dusk.bot/integrations/google-calendar/delete-event)
- [find event](https://dusk.bot/integrations/google-calendar/find-event)
- [get event instances](https://dusk.bot/integrations/google-calendar/get-event-instances)
- [list events across calendars](https://dusk.bot/integrations/google-calendar/list-events-from-all-calendars)
- [patch event details](https://dusk.bot/integrations/google-calendar/patch-event)
- [query calendar availability](https://dusk.bot/integrations/google-calendar/query-calendar-availability)

## connect Google Calendar

1. open **Connected apps** in the sidebar.
2. pick Google Calendar and sign in on Google Calendar's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Google Calendar.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**connect the calendar you actually work from.**

sign in through connected apps and enable it for your planning bot. say which calendar counts as work and which time zone to use.

commitments across accounts? connect each account separately. label them clearly so the bot can tell work from personal.

see also: [todoist](https://dusk.bot/integrations/todoist)

## routines to copy

**get the calendar review before the week gets away from you.** copy a job and change its working hours. all three return suggestions in chat and leave events alone.

### focus block shortlist

```
every sunday at 6 in the evening, read next week’s work google calendar. find two uninterrupted 90-minute slots between 9 and 5. avoid lunchtime. show the dates and explain the options here. never create or change events.
```

sundays at 18:00 · two possible focus blocks, with dates and times

### tomorrow’s breathing room

```
every weekday at 4:30, read tomorrow’s work google calendar. flag back-to-back meetings and gaps shorter than 15 minutes. suggest where i could request breathing room. return the suggestions here and leave all events unchanged.
```

weekdays at 16:30 · a short warning about tomorrow’s busiest stretches

### recurring meeting review

```
on the last friday of each month at 11, read the recurring-meeting list in your memory notes. find next month’s occurrences on my work google calendar. list their dates and the calendar space they occupy here. ask which series i want to keep reviewing. never cancel or change any.
```

last friday of the month at 11:00 · an inventory of next month’s recurring meetings

## what it asks you first

**keep control of the week by starting read only.** you can limit the bot to the app actions it needs. allow focus-block creation later without opening every calendar change.

creating, moving and deleting events are app edits. they do not wait on the sending rule. before allowing writes, say "ask me before you change anything" and name the exact calendar and event.

## what it cannot do

- **a suggestion reserves nothing.** read-only bots cannot move or create events.
- **missing calendars mean missing commitments.** the bot cannot include accounts you never connected.
- **run the review on a machine that will be awake.** local runs missed by less than 12 hours run once when you return. older runs skip; dusk cloud runs on time.

## say what free time means

**protect lunch before asking for free time.** include working hours, breaks and travel time. if dates look wrong, ask which time zone the routine uses.

the [weekly calendar preview](https://dusk.bot/routines/weekly-calendar-preview) brings you the broader week before you choose what to move.

## walk into the meeting with the background too

**once you have the date, get the context.** a [meeting prep routine](https://dusk.bot/routines/meeting-prep-brief) uses the background material that a calendar slot cannot give you.

if the appointments live in microsoft, use [outlook](https://dusk.bot/integrations/outlook). connect that calendar separately from google.

## before asking it to change a meeting

- the bot found the right calendar and event
- the proposed date and time zone match what you want
- the request says ask before changing anything
- the bot has only the change actions the job needs

## mistakes people make

**letting the bot call lunchtime free**

put lunch and travel boundaries in the request.

**connecting only half your commitments**

include the relevant calendars before trusting a free-slot suggestion.

## questions

### can ai help without moving meetings?

**yes, keep it read only.** ask for events, gaps and suggestions in chat. leave event-changing actions disabled.

### will it ask before rescheduling?

**put the pause in the request before allowing writes.** say "show the proposed time and wait for my go-ahead". rescheduling is an app edit, so send approval does not cover it.

### why did the routine run at the wrong time?

**ask which time zone the routine uses.** give it yours and your working hours, then look at the next runs on its card.

## sources

1. [dusk bot docs: connected calendars](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: schedules and time zones](https://dusk.bot/docs/routines)
3. [dusk bot docs: troubleshooting](https://dusk.bot/docs/troubleshooting)
4. [dusk bot docs: permissions](https://dusk.bot/docs/computer)
5. [composio, Google Calendar toolkit (catalog version 20261103_00)](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026

## read next

- [**ai executive assistant or ai chief of staff: which do you need?** one runs your day. one chases the loose ends.](https://dusk.bot/ai-executive-assistant)
- [**your morning brief: today's meetings and the mail behind them** today, with the context you need.](https://dusk.bot/use-cases/daily-briefing)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**an ai assistant for the admin around your business** customer admin, ready for your decision.](https://dusk.bot/for/small-business-owners)
- [**an ai assistant for students who want to learn** study help that leaves the learning to you.](https://dusk.bot/for/students)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
