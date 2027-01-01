---
title: "AI morning briefing prompt for Gmail and Google Calendar"
description: "Copy an 8:15 am weekday prompt and see a sample daily brief. Find deadlines that fall during meetings and spot conflicting directions before you leave."
url: https://dusk.bot/use-cases/daily-briefing
---

# what’s in my daily brief from gmail and google calendar?

an ai morning briefing shows what to bring to meetings and which replies can’t wait.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/use-cases/daily-briefing#how-made)

on your computer, dusk bot costs $12 a month for work and is free for personal use. [6] connect gmail and google calendar with read-only access. ask for a weekday brief in chat at 8:15 am. keep dusk bot open and your computer awake. [1]

## the routine

in dusk bot, a desktop app for running ai bots, choose **Connect apps**. use your own composio account to link [gmail](https://dusk.bot/integrations/gmail) and [google calendar](https://dusk.bot/integrations/google-calendar). set both to **Read only** for this bot. [2]

replace `work` with your account labels and `london` with your time zone. send the message once. the schedule card shows the next runs. [1]

paste this into a chat with your bot

```
every weekday at 8:15 am london time, give me a short brief in this chat. use only the connected gmail and google calendar accounts labelled work. start with the date and time zone.

read today’s calendar and the past week’s email threads in time order. include my replies and skip drafts. list open requests due today, even those unrelated to meetings. quote each deadline. if it falls during a meeting, suggest an earlier time to reply. mark any deadline that’s already passed.

list meetings from earliest to latest. say what to bring. if there’s no prep, say so. match email by project or event. a shared name alone isn’t enough. show both sources if they disagree.

mark suggestions separately from requests. name the sender or event. link to the original when possible. flag anything you couldn’t read. don’t label mail, draft replies, send anything or change events.
```

**when**

weekdays at 8:15 am, london time

**needs**

read-only access to work gmail and google calendar

what comes back looks like this (an example, not a real inbox)

```
tuesday 15 december · 8:15 am · london

room booking · tell tess whether to keep the room.
gmail · tess, “venue hold” · “please confirm before noon.”
suggestion · reply before 9:30 am. your meetings run until 12:30 pm.

9:30 to 11 am · warehouse handover
bring the revised delivery note. karim asked for it in his 7:50 am email.
location unclear · the invite says bay 2. karim’s email says bay 3.

11 am to 12:30 pm · staff training
no prep requested in the invite.

couldn’t read · the loading bay map attached to karim’s email.
```

see also: [ai executive assistant](https://dusk.bot/ai-executive-assistant), [weekly calendar preview](https://dusk.bot/routines/weekly-calendar-preview), [gmail outages, day by day](https://dusk.bot/status/gmail), [google calendar outages, day by day](https://dusk.bot/status/google-calendar)

![The Connect apps window in dusk bot, listing Gmail, Google Calendar, Google Drive, Slack, GitHub, Notion and more, each with a Connect button.](https://dusk.bot/art/shots/apps.webp?v=e6d21e90)

the connect button beside gmail starts the sign-in. connect google calendar separately using the same work account.

## why reply before 9:30 if the deadline is noon?

**your meetings run from 9:30 am to 12:30 pm without a break.** tess asked for a decision before noon. the bot suggests replying before the handover because your next break comes too late.

the room booking has no calendar entry of its own. a search limited to emails about today’s meetings would miss it.

## what if the email and the calendar invite disagree?

**show both versions until the organiser confirms which is right.** in the example, open karim’s map before you leave. if it shows both loading bays, ask him where to meet.

- **same person, different project?** google calendar can find events by attendee or title. [5] if the invitation just says “handover”, add the project name to the prompt.
- **two sets of instructions?** gmail can return the messages in a thread out of order. [4] compare the times on the replies before you act on the last message in the list.

for a closer look at one call, use the [meeting prep brief](https://dusk.bot/routines/meeting-prep-brief).

## will my briefing run if my laptop is asleep?

**a local briefing waits until your laptop wakes and dusk bot is open.** if you return less than 12 hours late, the routine runs once. dusk bot skips older runs. [1]

| when you reopen dusk bot | what happens to the 8:15 am brief |
| --- | --- |
| 9 am | runs before the handover |
| 1 pm | runs after the room deadline |
| 9 pm | skips the missed brief |

[dusk cloud](https://dusk.bot/docs/dusk-cloud) wakes up for the scheduled run even with your laptop off. [1]

## the guard rails

- **leave personal accounts out.** read-only access blocks changes through the work connections. [2] ask for a subject and link instead of copying private email into chat.
- **look beyond the past week when needed.** if a request came in earlier, add its subject and date to the prompt. tell the bot about calls and deadlines that never made it into either app.
- a new bot starts on **Full access**. without a sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day.
- set **Sending on your behalf** to **Ask every time** to review each send through a connected app. [8] that setting doesn’t cover clicks on a website’s send button.

## questions

### how can i see today’s brief without waiting until tomorrow?

open the routine in the bot’s side panel and choose **Run now**. the brief appears in chat. the same panel shows recent runs. [1] if the schedule looks wrong, ask which time zone the bot used. [3]

### can i include two gmail accounts in my daily brief?

yes. dusk bot supports up to five accounts per app. give each mailbox a distinct label and name both in the prompt. say which calendar to use too. [2]

### how much does a daily briefing cost?

dusk bot is free for personal use on your computer. a [work license](https://dusk.bot/docs/account-and-billing) costs $12 a month. dusk cloud pro costs $50 a month and includes a work license for one person. [6] your ai provider bills you separately for any paid usage.

### does claude already have a morning brief?

yes. try claude duet first if you already have pro, max, ultra or team in a supported country. as of 28 december 2026, the plan includes a morning brief at no extra cost. it runs in the cloud and counts toward your weekly limit. [7]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: troubleshooting](https://dusk.bot/docs/troubleshooting)
4. [composio: gmail actions](https://docs.composio.dev/toolkits/gmail), checked 28 december 2026
5. [composio: google calendar actions](https://docs.composio.dev/toolkits/googlecalendar), checked 28 december 2026
6. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
7. [anthropic on the claude duet morning brief and usage limits](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet), checked 28 december 2026
8. [dusk bot docs on computer use and approvals](https://dusk.bot/docs/computer)

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**how can real estate agents use ai between showings?** see which buyers still need an answer.](https://dusk.bot/for/real-estate-agents)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)
- [**an ai assistant for the admin around your business** customer admin, ready for your decision.](https://dusk.bot/for/small-business-owners)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**can ai draft gmail replies without sending them?** one draft per unanswered thread.](https://dusk.bot/integrations/gmail/create-email-draft)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
