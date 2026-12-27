---
title: "Calendly bot for booking prep and finding open slots"
description: "Prepare from Calendly invitee details, find real openings for a specific event type, and reconcile attendance changes before a group session."
url: https://dusk.bot/integrations/calendly
---

# a calendly bot that brings the booking details to the call

**know why someone booked before you ask them to explain it again.** a calendly bot can read today's bookings and pull the details each invitee gave you.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/calendly#how-made)

get a call brief in dusk chat, see who's still on the group roster, or ask which openings calendly actually offers for a particular appointment type.

## what a bot can do in Calendly

**start from the appointment, then read its invitees.** an event type describes the service people book. a scheduled event is the actual appointment. each invitee has a separate record. that's where to look for the details behind a discovery call.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List scheduled events | read | find your active discovery calls inside today's time window |
| Get event | read | confirm which booking matches a particular session |
| List event invitees | read | read the active roster for a group appointment |
| Get event invitee | read | inspect one person's booking details before their call |
| List Event Types | read | identify the appointment type for which you need openings |
| List event type available times | read | look up bookable slots for that type in a short future window |
| List user busy times | read | see busy intervals when diagnosing a gap in availability |

composio, the connection service behind dusk bot's apps, lists **57 Calendly actions** (version 20261120_00, read 20 november 2026 [3]). dusk bot treats 36 as reads, 2 as sends and 19 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [zoom](https://dusk.bot/integrations/zoom)

## connect Calendly

1. open **Connected apps** in the sidebar.
2. pick Calendly and sign in on Calendly's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Calendly.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**pick your host account and the event type you actually offer.** connect calendly in dusk bot and give the bot reading access. tell it your time zone and what you call a discovery call. try a known booking and compare the invitee detail with the appointment you expected.

## routines to copy

**say which date and whose calendar matter.** a group roster and a personal availability search answer different questions. set the event type and group session names in chat, then use the message that matches the job.

### discovery call briefs

```
every weekday at 8, find my active discovery calls today. read each booking's invitee details. give me the call time, name and any reason they gave for booking. turn a missing answer into one opening question. keep unrelated contact details out of the brief.
```

weekdays at 08:00 · a short opening note for each discovery call

### openings for a longer consult

```
at noon every monday, find available times for my long consultation event type over the next five days. show the earliest opening on each day in my time zone. mark days with no returned slots. leave the times open for booking.
```

mondays at 12:00 · bookable consultation times grouped by day

### group clinic roster

```
each thursday at 3, find tomorrow's group clinic. list its active invitees. list cancellations separately so i can update my paper roster. keep repeat names separate unless their booking details match. if two clinics fit the name, show me the start times before picking one.
```

thursdays at 15:00 · a roster for the host to take into the clinic

see also: [calendly booking prep](https://dusk.bot/routines/calendly-booking-prep)

## what it asks you first

**looking up a slot leaves it available to others.** read-only access covers these three jobs. canceling a scheduled event changes the booking. it has no automatic send approval. leave cancellation off the action list for a prep bot.

## what it cannot do

- **look up a month's open slots in one call.** the event type availability action accepts a future window of at most seven days. split a longer search into shorter windows.
- **pull another host's organization bookings on ordinary personal access.** use your own user scope for your schedule. organization-level member or group queries require an admin or owner.
- **promise a time will stay open.** the lookup reads availability. it doesn't reserve a place for someone who might book later.

## when to use the booking link

**use the calendly link directly when someone just needs to choose a time.** a list in chat ages as people book. the bot is more useful when the host needs to choose staffing, prepare questions or reconcile a roster before the session.

## what it looks like

a fictional brief for a studio consultation.

before

```
marisol booked a consultation about framing a family photograph. the booking gives the print size but says nothing about the wall space.
```

after the bot

```
reason: frame a family photograph. print size already provided.
opening question: how much wall space do you have for the finished frame?
```

an illustration with made-up names and numbers.

## questions

### can a busy-time lookup tell me which appointments are bookable?

**use the event type's available times for that.** a busy interval helps explain a gap. a stretch that looks empty doesn't tell you which appointments calendly offers there.

### what goes in the brief when someone skips a booking question?

**leave the answer blank and bring one question.** keep wording from the invitee separate from your suggested opener so the host knows which came from the booking.

## sources

1. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [composio, Calendly toolkit (catalog version 20261120_00)](https://docs.composio.dev/toolkits/calendly), checked 20 november 2026

## read next

- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**put a new event in google calendar by asking** a new appointment, with the details checked.](https://dusk.bot/integrations/google-calendar/create-event)
- [**find the outlook appointment you can only partly remember** the right meeting from the clues you have.](https://dusk.bot/integrations/outlook/search-calendar-events)
- [**what is an ai routine?** give the repeat job a finish line.](https://dusk.bot/glossary/ai-routine)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**scheduled ai tasks: which app, how many, and what it costs** four schedulers and their real limits.](https://dusk.bot/scheduled-ai-tasks)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
