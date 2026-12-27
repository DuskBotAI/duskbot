---
title: "AI morning briefing from your email and calendar"
description: "Copy a morning routine that joins today’s calendar with relevant email, flags missing prep and leaves both apps unchanged."
url: https://dusk.bot/use-cases/daily-briefing
---

# your morning brief: today's meetings and the mail behind them

**walk into the 9:30 knowing what you owe by noon.** a morning brief joins today's calendar with the mail behind it.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/use-cases/daily-briefing#how-made)

give the bot read-only access to work email and calendar. get confirmed requests, suggested prep and missing sources here, with links when available. read the few things that matter before the first meeting starts.

## the routine

**start with work mail and one work calendar.** allow this bot to read both under connected apps. change the time and calendar name to match your morning.

paste this into a chat with your bot

```
every weekday at 8:15, brief me here using work gmail and my work calendar only. start with today’s date and time zone. read today’s meetings and recent email threads about their attendees or projects. join them only when the connection is clear.

list my first meeting, what i need to bring and requests due today. name the time, sender or event and source link when available. separate confirmed requests from suggested prep. show both sources if they disagree. finish with any source you could not read.

keep it short. if there is nothing to prepare, say so. never label mail, create drafts, reply or change events.
```

**when**

weekdays at 8:15; confirm the time zone with the bot

**needs**

work gmail and google calendar connected with read only

what comes back looks like this (an example, not a real inbox)

```
morning brief for alex, 8:15 local time
first: 9:30, brambleford handover with ben.
confirmed: ben’s latest email asks for the revised delivery note. source: "brambleford handover" thread.
due today: chloe needs a venue decision before noon. source: "venue hold" email.
suggested: read your delivery note before the handover.
could not read: ben’s attachment. its contents still need a look.
```

see also: [weekly calendar preview](https://dusk.bot/routines/weekly-calendar-preview)

## join the right context, not every message

**get the email behind the meeting, without the rest of the inbox.** name the work accounts and ask why each thread belongs beside its event. an attendee's name alone can pull in the wrong conversation.

gmail can read messages and full threads. google calendar can find events. the brief needs no writes to either app. [4] [5]

leave loose matches out, or show them as questions. the brief earns its place by making the next conversation easier.

see also: [ai chief of staff](https://dusk.bot/ai-chief-of-staff)

## separate requests from suggestions

**know what you owe, then what would help you prepare.** 'send the note by noon' is a request. 'you could read the note' is a suggestion. keep them separate.

if the event title is vague, add the project name to the routine. use the [meeting prep brief](https://dusk.bot/routines/meeting-prep-brief) for a call needing a deeper read.

the [gmail guide](https://dusk.bot/integrations/gmail) and [calendar guide](https://dusk.bot/integrations/google-calendar) cover each connection. put a source beside each commitment so you can open the request yourself.

## let the brief admit what it missed

**get the brief before you open the laptop.** [dusk cloud](https://dusk.bot/docs/dusk-cloud) runs routines on time. local runs need dusk open and the computer awake. a run missed by less than 12 hours happens once when you return; older runs skip.

ask the brief to show missing attachments and other gaps. it can't know about a call outside your calendar or a deadline only mentioned aloud.

open the original event before heading to the meeting. use its time and location to plan the trip.

## the guard rails

- **keep both apps read only.** a morning reading job needs no changes.
- **name the work accounts.** leave personal mail and appointments outside the request.
- **require a source for each deadline.** mark prep suggestions as suggestions.
- **quote only what you need.** an event title and link can spare sensitive message text.

## mistakes people make

**turning every attendee email into prep**

require a clear project or meeting connection.

**counting suggestions as agreed deadlines**

keep confirmed requests and suggested prep in separate groups.

the missed attachment might be the thing your first meeting is about. keep that gap visible.

## questions

### what are people actually using scheduled ai tasks for?

**the morning brief is the one people keep.** today's meetings, the email behind each one, and what you owe by noon.

### can it brief me on two gmail accounts?

**yes, name both labelled accounts.** dusk supports up to five connected accounts per app. name the calendar too.

### why did my brief arrive after i opened my laptop?

**local routines pause during sleep.** open the routine in the bot's side panel to see its recent runs, and ask which time zone the routine uses.

### can i use this for my job?

**work use needs a work license.** personal use is free. dusk cloud pro includes a work license for one person; see [billing](https://dusk.bot/docs/account-and-billing).

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: troubleshooting](https://dusk.bot/docs/troubleshooting)
4. [composio: gmail actions](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026
5. [composio: google calendar actions](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026

## read next

- [**an ai executive assistant for inbox and calendar work** prepare the day without giving it away.](https://dusk.bot/ai-executive-assistant)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**an ai agent for listing drafts and showing prep** property facts first, polished copy second.](https://dusk.bot/for/real-estate-agents)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)
- [**an ai assistant for the admin around your business** customer admin, ready for your decision.](https://dusk.bot/for/small-business-owners)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
