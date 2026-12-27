---
title: "Meeting brief template, example and AI prep routine"
description: "Copy a six-line meeting brief template, see a worked example and use your calendar and email to prepare for each outside call at 8 am on weekdays."
url: https://dusk.bot/routines/meeting-prep-brief
---

# what is a meeting brief and how do i write one?

a meeting brief is a short note on who’s coming, why you’re meeting and what you promised last time. write it from the invite and your last email exchange.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/routines/meeting-prep-brief#how-made)

end with one question to settle. at 8 am on weekdays, dusk bot can put a six-line brief for each outside call in your chat, earliest first. [1]

## the message

paste this into a chat with your bot

```
every weekday at 8 am, fill in this meeting brief for each of today’s outside calls. list them in this chat, earliest first.

[time] · [event title]
goal · [purpose from the invite]
people · [names and roles, citing the invite or email signature]
last exchange · [email date, subject and what each side said]
still open · [who promised what, in their words, and by when]
ask · [one suggested question for the call]

use only my work calendar and mailbox. use the internal email domains in your memory. ask me first if the accounts or domains are unclear. skip cancelled and internal-only meetings.

match guests by exact email address. read the past month’s mail on the topic, including sent mail. ignore drafts. look for a later answer before listing a promise. flag missing roles, no matching mail or a failed search. never send anything or change an event.
```

**when**

8 am on weekdays, for meetings with at least one guest outside your organisation

**needs**

read-only access to [google calendar](https://dusk.bot/integrations/google-calendar) and gmail [4] [5] or to [outlook](https://dusk.bot/integrations/outlook) for both calendar and mail. [6]

see also: [real estate agents](https://dusk.bot/for/real-estate-agents), [ai executive assistant](https://dusk.bot/ai-executive-assistant)

## what comes back

an example, not a real run

```
14:30 · northstar works, support agreement review
goal · review the weekend coverage clause in the draft agreement.
people · lena (operations lead, email signature) and joel (on the invite, role unknown).
last exchange · 22 dec, “weekend coverage”. lena asked if the agreement includes sundays. you said you’d check.
still open · you wrote “i’ll confirm before our call.” no later answer found in work mail.
ask · which hours on sunday do you need us to cover?
```

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

open the routine beside your chat to see recent runs or choose **Run now**. this example shows two inbox routines with demo data. [1]

## make it yours

- **for one meeting**, replace the first paragraph with “brief me on my next outside call now. don’t schedule a repeat.”
- **for a busy day**, add “above the meeting prep queue, list any answers i need from colleagues and when i need them.”
- **to leave meetings out**, list partner domains you count as internal. name any private calendars or event titles to skip.
- **for quarterly calls**, replace “the past month” with “since our last meeting”. keep each brief to six lines.

## when it goes wrong

- **two guests share a name.** use the address on the invite. leave out uncertain matches. if a job title matters, confirm it with the guest before relying on an old signature.
- **no email turned up.** if the search failed, ask the bot to try again. if it found no match, use the invite alone or attach notes from your last call. [2]
- **the invite changed after 8 am.** the morning brief won’t update on its own. ask for a fresh brief on that call before joining.

## how do i know if i still owe someone an answer?

**look for a sent reply that answers the original question.** in the example, you promised to confirm whether your team covers sundays. before the 14:30 call, ask your support lead which hours the team can cover.

| mailbox | how to find the latest reply |
| --- | --- |
| gmail | a thread can come back out of order. sort by message time and leave out drafts. [5] |
| outlook | the message list starts in the inbox by default. include sent items or you could miss your own reply. [6] |

if the search finds no reply, write “no answer found in work mail”. you may have settled it on a call.

## how do i set up the weekday meeting prep routine?

**set your work calendar and mail to read only for the bot that prepares your briefs.** dusk bot blocks changes through those connections. [2]

1. in the dusk bot desktop app, choose **Connect apps** and link your own composio account. sign in to your work accounts and choose which bot can read them. [2]
2. tell the bot which calendar and mailbox to use. ask it to remember your company’s email domains. [8]
3. paste the message into chat. read the next runs on the schedule card and ask the bot which time zone it used. [1] [10]
4. if your first meeting starts at 8 am, choose **Edit** and move the routine earlier. [1]

for an overview of the whole day, use the [daily briefing](https://dusk.bot/use-cases/daily-briefing).

see also: [calendly booking prep](https://dusk.bot/routines/calendly-booking-prep)

## questions

### can i use outlook without connecting gmail?

yes. choose your work calendar and mailbox in [outlook](https://dusk.bot/integrations/outlook). the routine can read both through that connection. [6]

### will i get my meeting brief if my laptop is asleep at 8 am?

on your laptop, the routine stops while the computer sleeps or dusk bot is closed. if you return less than 12 hours late, it runs once. that could be after your meeting. dusk bot skips older runs. [1] dusk cloud wakes up for the scheduled brief even with your laptop off. [3]

### what does it cost to prepare meeting briefs for work?

a dusk bot work license costs $12 a month on your computer. dusk cloud pro costs $50 a month and includes a work license for one person. your ai provider bills separately for any paid ai use. [7]

### will the bot join or record the meeting?

no. this routine prepares a written brief before the call. if you want a bot to join the meeting, grok bot can do that on its super, ultra, team and enterprise plans. [9]

## sources

1. [dusk bot docs: routines and schedule cards](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
4. [composio: google calendar actions](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026
5. [composio: gmail actions](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026
6. [composio: outlook actions](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026
7. [dusk bot work licenses and cloud plans](https://dusk.bot/docs/account-and-billing)
8. [dusk bot memory](https://dusk.bot/docs/memory)
9. [grok bot docs: joining meetings](https://docs.grok.com/grok-bot/meetings), checked 28 december 2026
10. [dusk bot routine time zones](https://dusk.bot/docs/troubleshooting)

## read next

- [**how does ai email triage work in gmail and outlook?** who needs a reply and by when.](https://dusk.bot/use-cases/email-triage)
- [**a sunday evening preview of next week's calendar** clashes and crunch days, flagged every sunday.](https://dusk.bot/routines/weekly-calendar-preview)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
