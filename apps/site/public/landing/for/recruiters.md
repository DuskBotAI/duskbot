---
title: "An AI assistant for recruiters planning interviews"
description: "Copy prompts to verify resume claims, find a slot the whole panel can attend and draft a candidate update. See how to catch a calendar gap that is too short."
url: https://dusk.bot/for/recruiters
---

# how can recruiters use ai to prepare for interviews?

an ai assistant can match a resume to your role brief, find interview times and draft candidate updates.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/for/recruiters#how-made)

keep the hiring decision with a recruiter and ask for a source beside each claim. dusk bot, a desktop app for running ai bots, can work from files and read-only gmail and calendar connections. [1] a work license costs $12 monthly on your computer, plus any ai charges. [3]

## which recruiting tasks can i give an ai assistant?

| when | what a bot does |
| --- | --- |
| before sourcing | **separate essential skills from preferences.** turn each requirement into a question you could ask anyone applying for the role. |
| reading a resume | **find the original wording.** a candidate who helped with a migration may have planned it, tested it or moved the data. find out which. |
| booking interviews | **compare the whole panel’s availability.** include the candidate’s time zone, the length of the interview and any break the panel needs. |
| after the interview | **prepare a draft from a confirmed decision.** keep private interviewer notes out of the candidate’s email. |
| before the weekend | **find updates you promised.** flag a missing decision even when the team has nothing new to share. |

see also: [founders](https://dusk.bot/for/founders)

## the routines

### what should i ask about this resume?

```
every monday at 10 am, read new profiles in my recruiting folder. match each to the current role brief using the vacancy reference. stop if the role is unclear.

for each requirement, quote the relevant words from the profile and give the file name and heading. keep preferences separate. where the evidence is incomplete, ask a neutral interview question. use the same requirements for everyone applying for that role.

never rank, score or recommend people. leave out personal details unrelated to the role. don’t infer protected traits. reply in chat and change no files. stay quiet if no new profiles arrived.
```

use only material you can share with your ai provider. strip personal contact details from the copy you use for interview prep. [6]

### when can the whole panel meet?

```
every weekday at 11 am, read open interview scheduling threads in recruiting gmail. use the latest times each candidate gave us. match the vacancy to the panel list and interview length in my scheduling file.

compare the candidate’s windows with the named interviewers’ google calendars. find the common time first. then fit the whole interview plus any panel break in the scheduling file. use the interview date when converting time zones. show both the candidate’s time and the panel’s time, with dates.

if a calendar is missing or unreliable, don’t propose a time. flag the gap. if the candidate gave no time zone, draft a clarification here. never send, invite, move or cancel anything.
```

use the **Find free slots** read action. it can return a gap shorter than the interview. compare the length yourself before you offer it. [7]

### who did we promise to update this week?

```
every thursday at 4 pm, compare this week’s promised candidate updates in recruiting gmail with sent replies and the decision log in my folder. match the candidate reference and vacancy together. use the latest confirmed decision. ignore drafts.

flag missing or conflicting decisions. where the next step is clear, draft a short update here using only the wording the recruiter approved for the candidate. keep interview scores and private notes out. never invent feedback, promise an offer or send anything.
```

record an update you gave by phone in the log too. the scheduling thread alone won’t tell the bot you called.

## what counts as evidence when ai screens a resume?

**a resume tells you what someone wrote about their experience.** ask for the exact line before you use it to prepare a question. a missing detail calls for a question, not a verdict.

| resume detail | what it supports | what to ask |
| --- | --- | --- |
| helped move customers to a new system | participation in the move | which part did you handle yourself? |
| wrote the support handbook | writing the handbook | how did you find out if the instructions worked? |
| team met its response target | a team result | which change did you make and how did you track it? |

read the original yourself. keep age, health, family and nationality out of the notes. if you need software to decide who advances, skip these routines. they organise information for a person to review.

**what should go into the interview brief?**

**keep**

- stated experience
- source file and heading

**clarify**

- individual contribution
- missing context

**leave out**

- guesses about personal traits
- automated hiring verdicts

## why does a free calendar slot still fail?

**the gap can be too short, or one person’s calendar may be missing.** composio’s **Find free slots** returns gaps without filtering for meeting duration. when a calendar fails, it can return no slots and mark the result unreliable. [7]

look for an overlap across the whole panel and the window the candidate offered. keep a break for notes on the panel’s calendar. ask the candidate for another window if the interview won’t fit. confirm the date and time zones again before sending an invitation.

## how do i keep interview notes away from the scheduling bot?

**give the scheduling bot only the mailbox and calendars it needs.** put the panel list and interview lengths in their own file. keep assessments elsewhere. bots can read each other’s chats by default, so turn that off under **Permissions** before working with candidate material. [8]

1. choose **Connect apps** and link your own composio account. sign in to the recruiting [gmail](https://dusk.bot/integrations/gmail) and [google calendar](https://dusk.bot/integrations/google-calendar). [4] [5]
2. set those connections to read only. allow just the actions you need. keep browser access out of the routine. [1]
3. paste the scheduling prompt in chat. inspect the schedule card and choose **Run now** in the bot’s side panel. [2]

if you later grant calendar edits, choose **Ask for approval**. at the default level the bot can move a meeting without asking. read-only access through composio blocks those edits. [9]

see also: [lead research](https://dusk.bot/use-cases/lead-research)

## what can i tell a candidate when the hiring team hasn’t decided?

**acknowledge the delay and ask the recruiter for a realistic update date.** no decision means no rejection or offer to communicate. leave the date out until someone takes responsibility for it.

before you send, match the candidate and vacancy to the decision log again. someone applying for another opening at your company can have a different next step there.

## which slot fits a 45-minute interview?

**the later slot fits.** the panel also needs ten minutes for notes. in this example everyone uses the same time zone.

estelle’s availability

```
tuesday
candidate · 9:00 to 11:00
interviewer A · 9:00 to 11:00
interviewer B · 9:00 to 9:30 and 10:00 to 11:00
```

proposal for the recruiter

```
skip 9:00. the panel has only 30 minutes together.

offer 10:00 to 10:45.
keep the panel free until 10:55 for notes.
no invitation sent.
```

an illustration with made-up names and numbers.

## before an update reaches a candidate

- a person made the decision and wrote down the next step
- the wording matches that record
- dates and time zones match the scheduling thread
- no missing feedback became an invented reason

## questions

### can i use this without an applicant tracking system?

yes. attach a role brief and a profile in chat for one review. for recurring interviews, keep current files in a project folder. [1] leave official decisions in the system your hiring team uses.

### can it book an interview automatically with read-only access?

no. these read-only composio connections can help find a time. you send the invitation and confirm that everyone can still attend.

### what does an ai recruiting assistant cost?

as of 30 december 2026, the [work license](https://dusk.bot/pricing) costs $12 monthly on your computer. local routines need it awake with dusk bot open. [2] [3] dusk cloud pro costs $50 monthly and includes a work license for one person. your ai provider bills paid usage separately. [3]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
4. [composio: gmail actions](https://docs.composio.dev/toolkits/gmail), checked 30 december 2026
5. [composio: google calendar actions](https://docs.composio.dev/toolkits/googlecalendar), checked 30 december 2026
6. [where prompts go](https://dusk.bot/docs/privacy-and-data)
7. [composio calendar reference, find free slots](https://docs.composio.dev/toolkits/googlecalendar.md), checked 30 december 2026
8. [dusk bot 0.2.30, permissions for reading other bots’ chats](https://dusk.bot/changelog)
9. [approval levels and computer access](https://dusk.bot/docs/computer)

## read next

- [**how can real estate agents use ai between showings?** see which buyers still need an answer.](https://dusk.bot/for/real-estate-agents)
- [**what can an ai assistant do for a small business owner?** did we count the deposit twice?](https://dusk.bot/for/small-business-owners)
- [**what’s in my daily brief from gmail and google calendar?** what needs a reply before your first meeting.](https://dusk.bot/use-cases/daily-briefing)
- [**which ai executive assistant is best for my workday?** what do you owe before your first call?](https://dusk.bot/ai-executive-assistant)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**what is a meeting brief and how do i write one?** one meeting brief in six lines.](https://dusk.bot/routines/meeting-prep-brief)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
