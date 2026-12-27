---
title: "AI chief of staff: a lead bot and three routines"
description: "Build a lead bot that hands work to specialists. Copy morning brief, inbox sweep and weekly review routines, with clear limits on what the lead decides."
url: https://dusk.bot/ai-chief-of-staff
---

# an ai chief of staff for the loose ends

**get the loose ends together before they become your evening.** a lead bot in dusk can ask specialists for calendar prep, inbox requests and a weekly review.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/ai-chief-of-staff#how-made)

put them in a small group and choose leader under who answers. the lead brings you decisions with their context. you keep the priorities and promises; the bots do the preparation.

## give the lead a job, not a grand title

**coordination is useful only if it reduces your chasing.** don't connect every account and hope the lead discovers your priorities. name what it gathers, who helps and what comes back to you.

try this job:

"coordinate preparation in our group. mention the specialist whose job fits. separate confirmed facts, missing facts and decisions for me. never set priorities or make promises for me. ask me before you change anything."

**give the lead readers with distinct jobs.** add an inbox reader and a calendar reader beside the lead. choose leader under who answers and select the lead. each keeps its own ai and permissions in the group. [1]

![A bot called Quill in dusk bot shows a drafted holiday email and asks which of three subject lines should go out.](https://dusk.bot/art/shots/question.webp?v=06bc03a4)

a bot stops and asks when the choice is yours. demo data.

## make the handoff easy to follow

**a handoff needs a question and evidence.** put that rule in the group instructions. open questions return to the lead. conflicting priorities return to you.

then try one bounded request:

"help me prepare for tomorrow. @calendar, find events that need prep. @inbox, read the threads i name for those events. lead, bring me the decisions after their replies. change no events and send nothing."

**bring the findings into the group where the lead can use them.** share specialist results there yourself. each routine below returns results where you set it up. the [group chat guide](https://dusk.bot/ai-group-chat) explains the room settings.

**who does what before a busy day**

1. **the specialists read** mail and calendar, with read only access.
2. **the lead sorts** facts, gaps and open questions.
3. **you decide** priorities, promises and dates stay yours.

## morning brief: what needs an answer first

**know what needs prep before the first meeting starts.** give the calendar bot read access. find event and find free slots are read actions. [6]

try:

"every weekday at 7:45am, find today's calendar events. return a prep list here. show times, facts from descriptions and open prep questions. separate work mentioned in an event from commitments i confirmed. never change the calendar."

read the time and time zone on the schedule card. compare the early briefs with your calendar. bring one to the lead and ask which questions need answers before the first meeting.

a brief cannot know the parts of your day that aren't in its sources. [daily briefing](https://dusk.bot/use-cases/daily-briefing) covers a narrower setup.

## inbox sweep: requests without replies

**find the request buried under the loud subject lines.** connect gmail to the inbox reader and keep it read only. it can fetch mail and read threads. [5]

try:

"every weekday at 11:30am, read new work gmail since the last sweep. list direct requests, stated deadlines and decisions for me here. point to each thread. separate explicit deadlines from your interpretation. never label, archive, draft or send."

share the findings in the group before asking the lead to compare them with your stated priorities. if the sweep is noisy, narrow it to named senders or a search you tried yourself. [email triage](https://dusk.bot/use-cases/email-triage) covers that smaller job.

see also: [gmail](https://dusk.bot/integrations/gmail)

## weekly review: read the commitment tracker

**find the promise still open before you make another.** use a current file the lead can read, rather than asking it to recover a week of chat.

try:

"every friday at 3pm, read this week's commitment tracker in my project folder. list resolved items, open items and missing owners. keep source filenames with findings. if the tracker lacks an outcome, call it unknown. ask me to confirm next week's priorities. return the review here and change nothing elsewhere."

keep the tracker current. add specialist summaries as files when they belong in the review. missing context should become a question, not a confident update. the card offers edit, pause and undo; the bot's side panel shows recent runs. [3]

## set authority and operating hours

**each bot needs only its own sources.** keep the inbox and calendar readers read only. later app edits do not automatically wait for approval. [4]

local routines need an awake computer with dusk open. a run less than 12 hours late runs once on return. older runs skip. choose dusk cloud if the morning brief must arrive with your computer off. [3]

keep priorities, sensitive conversations and commitments with a person. if all you need is meeting prep and reply drafts, start with the [executive assistant setup](https://dusk.bot/ai-executive-assistant). add a lead when several preparation jobs actually need coordination.

see also: [founders](https://dusk.bot/for/founders)

## try it in 2 minutes

1. make a lead and readers with separate jobs
2. give each reader only its needed app access
3. put them in a group and choose leader
4. try tomorrow's preparation request once

## mistakes people make

**giving the lead every account**

let specialists read their sources and return findings.

**asking it to review a week of earlier chat**

keep commitments in a tracker file the routine can read.

**treating mention of a task as completion**

require an outcome in the source, or mark it unknown.

## questions

### what is a useful ai chief of staff prompt?

**name the handoff and its limit.** ask the lead to coordinate specialists, separate facts from questions and return decisions to you. name the sources and result for each job.

### what are people actually using scheduled tasks for?

**try calendar prep, inbox requests and a commitment review.** these return checkable lists. they are examples to adapt, not measured results.

### does the leader get access to every specialist's apps?

**no. permissions stay with each bot.** calendar access belongs to its reader; gmail belongs to the inbox reader. the lead asks questions and brings replies together.

### can it decide what my team should do next?

**keep that choice with you.** ask for options, missing owners and conflicting deadlines. confirm priorities before anyone acts.

### can i use this for my job?

**yes, with a work license.** personal use is free. dusk cloud pro includes a work license for one person. see [account and billing](https://dusk.bot/docs/account-and-billing).

## sources

1. [dusk bot docs: leader groups and separate permissions](https://dusk.bot/docs/group-chats)
2. [dusk bot docs: bot jobs and attached context](https://dusk.bot/docs/bots)
3. [dusk bot docs: routines and missed runs](https://dusk.bot/docs/routines)
4. [dusk bot docs: app access and sends](https://dusk.bot/docs/files-and-apps)
5. [composio: gmail actions](https://docs.composio.dev/toolkits/gmail), checked 12 november 2026
6. [composio: google calendar actions](https://docs.composio.dev/toolkits/googlecalendar), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**an ai agent for listing drafts and showing prep** property facts first, polished copy second.](https://dusk.bot/for/real-estate-agents)
- [**an ai agent for recruiting admin, with people deciding** prepare the process; people make the call.](https://dusk.bot/for/recruiters)
- [**an ai assistant for the admin around your business** customer admin, ready for your decision.](https://dusk.bot/for/small-business-owners)
- [**meeting prep briefs for outside calls, every weekday at 8** the last conversation, before the next one.](https://dusk.bot/routines/meeting-prep-brief)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
