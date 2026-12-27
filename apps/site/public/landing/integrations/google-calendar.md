---
title: "How to use Claude as a Google Calendar bot"
description: "Connect Google Calendar to Claude on the $0 plan or check up to five accounts in dusk bot. Find a 90-minute gap without moving meetings or inviting guests."
url: https://dusk.bot/integrations/google-calendar
---

# how do i use claude as a google calendar bot?

claude’s $0 plan includes a google calendar connector for finding free time and booking meetings. [5] [6]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-calendar#how-made)

open [connectors](https://claude.ai/connectors), choose google calendar and sign in with google. [7] if you use separate logins, dusk bot can check up to five google accounts. [1] set calendar access to read only so the bot can suggest times in chat without moving meetings.

## what a bot can do in Google Calendar

**ask for openings before you book.**

“find two 90-minute slots next week for everyone invited to friday’s design review. use weekdays from 09:00 to 17:00 london time. leave 15 minutes after each call. tell me whose availability you can’t see. don’t book anything.”

dusk bot’s [Create Event action](https://dusk.bot/integrations/google-calendar/create-event) skips conflict checks. google emails every guest by default. [11]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Find free slots | read | find gaps across calendars. the bot still needs to filter them by length. |
| Find event | read | search one calendar by guest, topic or date. |
| List Google Calendars | read | see which calendars the account can access. ask to include hidden ones. |
| Get Google Calendar | read | confirm the calendar’s name and time zone. |
| Get current date and time | read | work out which date “tomorrow” means where you are. |
| Get Event Instances | change | list dates in a recurring series. ask to include cancellations. |
| List Events from All Calendars | change | combine calendars without duplicate events. one failed calendar can leave gaps in the list. |
| Create Event | change | reserve a block of time. leave guests off a personal reminder. |
| Patch Event | change | change a meeting’s start and end times without replacing the event. |
| Update Google event | change | replace an event. details you leave out can disappear. |

composio, the connection service behind dusk bot's apps, lists **50 Google Calendar actions** (version 20261103_00, read 12 november 2026 [11]). dusk bot treats 12 as reads, 0 as sends and 38 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [real estate agents](https://dusk.bot/for/real-estate-agents), [todoist](https://dusk.bot/integrations/todoist)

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

**choose Ask for approval before you connect the calendar.** a new bot starts on **Full access**. by default, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to review each one first. [4]

dusk bot is a desktop app for running ai bots. you choose the ai, such as claude or chatgpt. [8] under **Connect apps**, link your own composio account once. [1]

sign in separately for each google account. label them `work` and `personal`. give the bot read-only access and ask which calendars it sees under each label. connect [outlook](https://dusk.bot/integrations/outlook) separately for microsoft appointments.

![The Connect apps window in dusk bot, listing Gmail, Google Calendar, Google Drive, Slack, GitHub, Notion and more, each with a Connect button.](https://dusk.bot/art/shots/apps.webp?v=e6d21e90)

in the connect apps window, choose connect beside google calendar. google handles the sign-in.

## routines to copy

**read-only access covers all three reviews.** adjust the hours and time zone, then send a message to your bot. the schedule card shows the next runs. try **Run now** in the bot’s side panel to see the first review in chat. [2]

### where can i fit 90 minutes of focused work?

```
every sunday at 18:00 london time, find two 90-minute blocks next week across my work and personal google calendars. use weekdays from 09:00 to 17:00. keep 12:00 to 13:00 for lunch. leave 15 minutes after calls.

if either calendar fails, tell me which one and stop. show the dates and times here and explain why they fit. if there’s only one opening, show just that one. don’t book anything.
```

sundays at 18:00 · up to two options for the week

### when do i have back-to-back meetings tomorrow?

```
every weekday at 16:30 london time, read tomorrow’s work google calendar. flag back-to-back meetings and gaps under 15 minutes. show me when each meeting ends and the next starts. suggest which one i could ask to move. reply here without contacting anyone or changing events.
```

weekdays at 16:30 · the busiest stretches of tomorrow’s calendar

### how much of next month goes to recurring meetings?

```
on the last friday of each month at 11:00 london time, review the recurring meetings in your memory notes. use find event on my work google calendar to list next month’s dates. total the hours per series, excluding cancellations. ask me here which series to keep tracking. leave all events alone.
```

last friday of the month at 11:00 · dates and hours for each series

see also: [zoom](https://dusk.bot/integrations/zoom)

## what it asks you first

**choose Ask for approval to review each calendar change.** on **Full access**, a bot with write access can create, move or delete events without asking. the sending rule doesn’t cover these edits, even when google emails guests. [4] [11]

for focus blocks, allow the bot to read calendars and use **Create Event**. leave updates and deletions off. name the calendar, date and time zone. add “show me the proposed time and ask me before you change anything.”

see also: [recruiters](https://dusk.bot/for/recruiters)

## what it cannot do

- **reserve a slot with read-only access.** a suggestion leaves the time open. look again before booking.
- **see commitments on calendars you left out.** if a calendar fails to load, treat availability as unknown.
- **search a whole year for gaps at once.** composio’s **Find free slots** covers up to 89 days per search. split longer periods into shorter windows. [11]
- **run locally while your computer sleeps or dusk bot is closed.** a review less than 12 hours late runs once when you return. dusk bot skips older runs. dusk cloud wakes up to run reviews on time. [2]

## do i need to set up a google calendar mcp server for claude?

**no. claude has a google calendar connector.** [5]

1. in a claude chat, click **+** and open **Connectors**.
2. choose **Manage connectors**, then click **+** beside **Connectors**.
3. select **Google Calendar**. click **Connect** or **Install** and sign in with google. [7]

ask claude to list the calendars it can see, including shared ones. claude can also respond to invitations and set up recurring meetings. [5]

on team or enterprise, an owner may need to enable google calendar first. [5]

## what does a google calendar bot cost?

**claude’s $0 plan covers one-off searches.** [5] [6] if you already pay for claude pro, try a scheduled review in cowork first. [10]

| option | monthly price | use it for |
| --- | --- | --- |
| dusk bot on your computer | $0 for personal use, $12 for a work license | a [weekly preview](https://dusk.bot/routines/weekly-calendar-preview) across separate logins. keep the app open and your computer awake. [2] [9] |
| claude free | $0 | finding a time everyone can make on shared calendars. [5] [6] |
| claude pro | $20 | a scheduled calendar review in cowork with your laptop closed. [6] [10] |
| dusk cloud plus | $20 | personal routines while your laptop sleeps. [2] [9] |
| dusk cloud pro | $50 | cloud routines with a work license for one person. [9] |

if you use a paid ai plan in dusk bot, [your ai provider bills you separately](https://dusk.bot/docs/account-and-billing).

## which gap fits a 90-minute meeting?

**offer thursday.** on tuesday, the train leaves at 15:00 and the walk to the station takes 30 minutes.

gaps in google calendar

```
tuesday, 13:30 to 15:00
thursday, 13:30 to 15:00
```

usable time

```
tuesday, 13:30 to 14:30 (60 minutes)
thursday, 13:30 to 15:00 (90 minutes)
```

an illustration with made-up names and numbers.

## questions

### can i find a meeting if i only remember who was there?

**yes.** give the bot a name or email and a date range. **Find event** searches guest and organiser details one calendar at a time. [11] for background before the call, use the [meeting prep routine](https://dusk.bot/routines/meeting-prep-brief).

### why does listing recurring meetings need write access?

**dusk bot counts Get Event Instances as a change, even though it only lists dates.** the same goes for **List Events from All Calendars**. for a read-only search, use **Find event** on each calendar and ask for individual dates. [11]

### can i move one meeting without changing the whole series?

**yes. name the calendar and the exact meeting date.** ask the bot to show both times and the time zone before it moves anything. have it use **Patch Event** with the identifier for that date alone. [11]

### why did my calendar routine run an hour early?

**ask dusk bot which time zone the routine uses.** tell it the city and working hours you meant. compare the next runs on the schedule card with your local time. [2] [3]

## sources

1. [dusk bot docs: connected calendars](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: schedules and time zones](https://dusk.bot/docs/routines)
3. [dusk bot docs: troubleshooting](https://dusk.bot/docs/troubleshooting)
4. [dusk bot docs: permissions](https://dusk.bot/docs/computer)
5. [anthropic, google workspace connectors](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors), checked 28 december 2026
6. [anthropic, claude plans and pricing](https://claude.com/pricing), checked 28 december 2026
7. [anthropic, how to connect an app to claude](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 28 december 2026
8. [dusk bot docs, choosing an ai](https://dusk.bot/docs/getting-started)
9. [dusk bot plans and licenses](https://dusk.bot/pricing)
10. [anthropic, scheduled tasks in claude cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 28 december 2026
11. [composio, Google Calendar toolkit (catalog version 20261103_00)](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026

## read next

- [**what does an ai executive assistant do?** what do you owe before your first call?](https://dusk.bot/ai-executive-assistant)
- [**what’s in my daily brief from gmail and google calendar?** what needs a reply before your first meeting.](https://dusk.bot/use-cases/daily-briefing)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai assistant for the admin around your business** customer admin, ready for your decision.](https://dusk.bot/for/small-business-owners)
- [**can i use dusk bot for free as a student?** quiz me on my notes, one question at a time.](https://dusk.bot/for/students)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
