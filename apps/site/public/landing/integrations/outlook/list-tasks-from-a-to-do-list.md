---
title: "Read a Microsoft To Do list with AI through Outlook"
description: "See one To Do list's open tasks and due dates with AI, without changing anything in Outlook."
url: https://dusk.bot/integrations/outlook/list-tasks-from-a-to-do-list
---

# review one microsoft to do list with your ai bot

**see what needs doing before the week gets away from you.** through outlook, a bot reads one microsoft to do list with task statuses and due dates.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/outlook/list-tasks-from-a-to-do-list#how-made)

name the list and it finds it. you get a private checklist with undated work kept separate. long lists arrive in parts; ask it to reach the end.

## where it helps

- **bring the household maintenance list back into view.** see due dates without assigning new ones.
- **prepare for a planning call.** read important tasks without marking them complete.
- **review what has not started.** focus on one named project list.
- **decide which tasks need deadlines.** collect the undated work without inventing dates.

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

## what can go wrong

- **one list at a time.** confirm its name before trusting the tasks in the summary.
- **long lists arrive in batches.** the bot must read them all before calling the review complete.
- **filters leave things out.** not-started tasks are only part of unfinished work. ask which statuses the bot included.
- **sleeping computers miss schedules.** a run under 12 hours late runs once on return. older runs skip.

## permissions and asking first

dusk bot counts **List tasks from a To Do list** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Outlook asks for to run it: `Tasks.Read`, `Tasks.ReadWrite`.

## inputs

| input | required | what it is |
| --- | --- | --- |
| `todo_task_list_id` | yes | The unique identifier of the To Do task list to retrieve tasks from. |
| `top` | no | Maximum number of tasks to retrieve per page (OData $top parameter). |
| `skip` | no | Number of tasks to skip before returning results (OData $skip parameter). |
| `filter` | no | OData filter expression to narrow down results (OData $filter parameter). |
| `orderby` | no | List of properties to sort results by (OData $orderby parameter). |
| `page_token` | no | Opaque continuation token for the next page. |

from composio's catalog for Outlook (action `OUTLOOK_LIST_TODO_TASKS`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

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

## try it in 2 minutes

1. connect outlook with read-only access
2. name one to do list
3. ask for unfinished tasks and their due dates
4. compare one result with the original list

ask what the filter left out. an empty short list can hide a busy long one.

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

- [**an outlook bot for the mail around your meetings** meeting context from the mail you have.](https://dusk.bot/integrations/outlook)
- [**put an agreed appointment on your outlook calendar with ai** an agreed time, on the intended calendar.](https://dusk.bot/integrations/outlook/create-calendar-event)
- [**ask ai to reply to a specific outlook email** a reply tied to the message you meant.](https://dusk.bot/integrations/outlook/reply-to-email)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**see which google tasks still need a decision** plan the day without rewriting due dates.](https://dusk.bot/integrations/google-tasks)
- [**meeting prep briefs for outside calls, every weekday at 8** the last conversation, before the next one.](https://dusk.bot/routines/meeting-prep-brief)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
