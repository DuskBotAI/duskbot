---
title: "AI meeting notes without recording the call"
description: "Turn rough notes or a transcript into decisions and action items. Copy a Notion routine that quotes each commitment and flags dates nobody agreed to."
url: https://dusk.bot/use-cases/meeting-notes
---

# how do i get ai meeting notes without recording?

paste rough notes into dusk bot and ask for a quote beside each decision and action item. on your computer, personal use is free and a work license costs $12 a month. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/use-cases/meeting-notes#how-made)

for live transcription, otter basic costs $0. it covers up to 30 minutes per meeting and 300 minutes a month. [5]

## the routine

**for one meeting, start with the date and who said what.** paste your notes or transcript into chat with this prompt.

```
what did we decide? who agreed to do what, and by when? quote the line behind each answer. leave the owner or date open if nobody agreed. list unanswered questions separately.
```

for a weekly recap, choose **Connect apps** in dusk bot. link [notion](https://dusk.bot/integrations/notion) through your own composio account. share the meeting page and give the bot read-only access. [1] [2] replace the sample link below with yours.

paste this into a chat with your bot

```
every thursday at noon, read the notes under today’s date on our notion review page. include nested notes. use only the notion connection.
https://www.notion.so/c0b67ca1355243a8888f1b197d2d7ae1

skip the agenda and earlier meetings. if the notes are missing, unfinished or partly unreadable, tell me what’s missing and stop.

reply here with the meeting date and three headings.

decisions · what did we agree on?
action items · keep the exact verb. copy the owner and due date only when agreed. mark either as open if missing. don’t assume last week’s owner took the job again.
open questions · include proposals nobody accepted.

quote a short line for each decision and action. use the corrected wording if someone amended the notes. if two lines still disagree, show both under open questions. leave notion unchanged.
```

**when**

thursdays at noon, after the team finishes writing. confirm the next run on the schedule card. [3]

**needs**

read-only access to the meeting page. link to the page itself because the notion block reader can’t use a database view link. [1]

what comes back looks like this (an example, not a real inbox)

```
10 december · packaging review

decisions
paper labels for the pilot · “paper for this run.”

action items
order paper labels · due date open
terence · “i’ll order the paper labels.”

open questions
“can we get them by friday?”
“should we switch to foil for the full run?”
```

see also: [microsoft teams](https://dusk.bot/integrations/microsoft-teams), [miro](https://dusk.bot/integrations/miro)

## how do i tell if a date is a deadline?

**a date counts as a deadline when someone agrees to do a specific job by then.** terence agreed to order the labels. someone asked about friday delivery. even a confirmed delivery date wouldn’t tell terence when to place the order.

read the proposed task back to the person doing the work. if someone suggested their name, look for the reply where they accepted. if nobody volunteered, ask the meeting chair to find an owner.

## how do i turn notion meeting notes into tasks?

**keep the minutes read-only and copy the actions you approve to a separate follow-up page.** compare each action with open and completed tasks first. a reminder about the pilot order belongs with the existing task. a new order for the full run gets its own checkbox.

if you want dusk bot to add the checkboxes, switch to **Ask for approval** first. [6] keep the read actions and allow **Append task blocks** as the only extra notion action. [1] [2] send the follow-up page link with this separate request.

```
read the follow-up page, including completed tasks. compare the action, owner and meeting date with each proposed task. show me only new tasks. ask me before you change anything. reread the list before adding one checkbox per approved task. skip duplicates. leave the minutes alone.
```

the name on a checkbox is plain text. it doesn’t assign the task to a person in a notion database. [1]

see also: [crm updates](https://dusk.bot/use-cases/crm-updates)

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

in dusk bot, choose **Ask for approval** to review new notion checkboxes. **Ask every time** covers sends through connected apps.

## why did the ai meeting summary miss a decision?

**the bot may have read the summary without the transcript.** in notion notetaker, click a citation in the summary to see the original words. [8]

| where the answer is | how to recover it |
| --- | --- |
| inside a notion toggle | ask the bot to read nested blocks under the date and flag anything it couldn’t reach. [1] |
| in a notion meeting transcript | use **Get page markdown** with `include_transcript` set to `true`. by default, notion returns a link in place of the transcript. [1] [7] |
| in a later conversation | add a dated follow-up from the person who decided. ask for a fresh recap that separates it from the original decision. |

## which ai note taker should i use for a live meeting?

**choose otter basic for short calls on zoom, google meet or microsoft teams.** a 45-minute review exceeds the 30-minute limit even if you have all 300 monthly minutes left. [5]

if you have notion business or enterprise, try **notion notetaker** in the desktop app. the browser only picks up your microphone, so it misses voices you hear through headphones. [8]

type `/meet` on a notion page. get everyone’s consent before selecting **Start transcribing**. select **Stop** when the call ends to generate the summary. [8]

see also: [zoom](https://dusk.bot/integrations/zoom)

## the guard rails

- keep personnel discussions off the meeting page. quote only what the recap needs. if you use a cloud model, your ai provider receives the notes you paste into chat. [9]
- a new bot starts on **Full access**. with no sending rule, emails through connected apps wait for your yes. messages, comments and posts through those apps can go out without asking, up to 25 a day. [6]
- set **Sending on your behalf** to **Ask every time** to review each send through a connected app. this setting doesn’t stop a bot from clicking send on a website. [6]

## questions

### can i use my own notes without connecting notion?

yes. dusk bot, a desktop app for running ai bots, accepts pasted text or a document via **Attach files**. [2] include the part where someone accepted the work. the agenda only tells you what people planned to discuss.

### what if someone corrects the minutes?

use the corrected wording and keep the original meeting date. if the note taker finishes late, open the routine in the bot’s side panel and choose **Run now** that day. [3] for an older meeting, give the bot the exact date in chat.

### will the recap run if my laptop is closed?

a desktop routine pauses while your computer sleeps or dusk bot is closed. if you return less than 12 hours late, it runs once. dusk bot skips older runs. dusk cloud wakes up for the scheduled recap. [3]

## sources

1. [composio: notion actions](https://docs.composio.dev/toolkits/notion), checked 28 december 2026
2. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
5. [otter plans and transcription limits](https://otter.ai/pricing), checked 28 december 2026
6. [dusk bot docs on approval levels and sending](https://dusk.bot/docs/computer)
7. [notion on including meeting transcripts in page text](https://developers.notion.com/reference/retrieve-page-markdown), checked 28 december 2026
8. [notion notetaker setup, audio and transcript citations](https://www.notion.com/help/how-to-use-notion-notetaker), checked 28 december 2026
9. [dusk bot docs on privacy and data](https://dusk.bot/docs/privacy-and-data)

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**can i use dusk bot for free as a student?** quiz me on my notes, one question at a time.](https://dusk.bot/for/students)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**add a batch of notes to an existing notion page** add the notes where they belong.](https://dusk.bot/integrations/notion/add-multiple-content-blocks)
- [**how do i get ai to read a notion page as markdown?** see the line behind each decision.](https://dusk.bot/integrations/notion/get-page-markdown)
- [**find a notion page or database by asking for its title** find the title before reading the page.](https://dusk.bot/integrations/notion/search-notion-pages-and-databases)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
