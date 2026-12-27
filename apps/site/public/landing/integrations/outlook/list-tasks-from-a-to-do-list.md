---
title: "Read a Microsoft To Do list with AI through Outlook"
description: "See one To Do list's open tasks and due dates with AI, without changing anything in Outlook."
url: https://dusk.bot/integrations/outlook/list-tasks-from-a-to-do-list
---

# review one microsoft to do list with your ai bot

**see what needs doing before the week gets away from you.** through outlook, a bot reads one microsoft to do list with task statuses and due dates.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/outlook/list-tasks-from-a-to-do-list#how-made)

name the list and it finds it. you get a private checklist with undated work kept separate. long lists arrive in parts; ask it to reach the end.

## where it helps

- **bring the household maintenance list back into view.** see due dates without assigning new ones.
- **prepare for a planning call.** read important tasks without marking them complete.
- **review what has not started.** focus on one named project list.
- **decide which tasks need deadlines.** collect the undated work without inventing dates.

see also: [google tasks](https://dusk.bot/integrations/google-tasks)

## the short version

**get the deadlines and the forgotten tasks in one view.** the bot can filter a list by status, importance or dates, then sort by due date or title. keep tasks without deadlines in their own group.

name the list and say whether to include completed work. for long lists, ask it to keep fetching until the end. that first batch can leave half your backlog out.

a task with a hard date often needs real time set aside. [create calendar event](https://dusk.bot/integrations/outlook/create-calendar-event) can block that time, and [create to do task](https://dusk.bot/integrations/outlook/create-to-do-task) adds the follow-ups the review turns up.

## step by step

1. **connect outlook for reading.** the task review needs read-only access.
2. **name the list.** match the first few tasks to the one you meant.
3. **choose the scope.** ask for the relevant statuses and keep undated work separate from late work.
4. **review one result.** then set the weekly time. pause the routine when the opening checklist is retired.

## send this to your bot

paste this into a chat with your bot

```
every monday at 18:25, read the microsoft to do list called pinecross opening checks. keep reading until you reach the end. show unfinished tasks due before this friday here. put undated tasks in a separate group.

keep the current status beside each task. flag any date you cannot interpret. never complete tasks, assign deadlines or edit the list.
```

**when**

mondays at 18:25

**needs**

outlook read only, with access to microsoft to do lists and tasks

what comes back looks like this (an example)

```
pinecross opening checks

due before friday
- test the reception bell: not started, due thursday

no due date
- ask oisín where the spare signs are: not started

list complete. choose which undated task needs a deadline.
```

see also: [update issue in linear](https://dusk.bot/integrations/linear/update-issue)

## what can go wrong

- **one list at a time.** confirm its name before trusting the tasks in the summary.
- **long lists arrive in batches.** the bot must read them all before calling the review complete.
- **filters leave things out.** not-started tasks are only part of unfinished work. ask which statuses the bot included.
- **sleeping computers miss schedules.** a run under 12 hours late runs once on return. older runs skip.

## permissions and asking first

dusk bot counts **List tasks from a To Do list** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Outlook asks for to run it: `Tasks.Read`, `Tasks.ReadWrite`.

## more a bot can do in Outlook

- [create calendar event](https://dusk.bot/integrations/outlook/create-calendar-event)
- [reply to email](https://dusk.bot/integrations/outlook/reply-to-email)
- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [create to do task](https://dusk.bot/integrations/outlook/create-to-do-task)
- [decline a calendar invitation](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [download an attachment](https://dusk.bot/integrations/outlook/download-outlook-attachment)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)
- [move message to folder](https://dusk.bot/integrations/outlook/move-message-to-folder)

[everything a bot can do in Outlook](https://dusk.bot/integrations/outlook)

## what it looks like

before

```
freya's home list holds a boiler service, a gutter clean and a window quote.
only the boiler service has a due date.
```

after the bot

```
due soon: boiler service, friday
no date yet: gutter clean, window quote
nothing marked complete. no dates added.
```

an illustration with made-up names and numbers.

## mistakes people make

**turning no date into a late task**

give undated work its own group. decide its deadline yourself.

**reviewing only tasks that have not started**

include other unfinished statuses when you want the full outstanding list.

## questions

### will this mark tasks as read or completed?

**this action only lists details.** keep outlook read only and return the findings in dusk chat.

### can i ask for only high-priority tasks?

**yes.** it can filter by importance, status and dates. ask it to state the filter with its answer.

### can i start with just the list name?

**yes.** it looks up your lists by name, then reads the right one.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Outlook toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**meeting prep briefs for outside calls, every weekday at 8** the last conversation, before the next one.](https://dusk.bot/routines/meeting-prep-brief)
- [**a sunday evening preview of next week's calendar** clashes and crunch days, flagged every sunday.](https://dusk.bot/routines/weekly-calendar-preview)
- [**match weekly receipts to the sheet you already keep** find the gaps before updating your records.](https://dusk.bot/routines/weekly-receipts-sweep)
- [**ai email triage: let a bot sort your inbox and draft the replies** the routine, the guard rails, the limits.](https://dusk.bot/use-cases/email-triage)
- [**pull the outlook mail that meets a precise condition** one mail folder, with a clear filter.](https://dusk.bot/integrations/outlook/query-emails)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
