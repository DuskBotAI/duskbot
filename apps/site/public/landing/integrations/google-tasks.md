---
title: "Google Tasks bot for overdue work and unfinished errands"
description: "Review overdue tasks across lists, put errands in one place and recover completed work for a timesheet. Keep dates and task order under your control."
url: https://dusk.bot/integrations/google-tasks
---

# see which google tasks still need a decision

**decide what to do with the overdue tasks you keep carrying forward.**

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/google-tasks#how-made)

a google tasks bot in dusk can read across your lists and bring back each task with its notes and original list. ask for a shortlist to work through today. leave every due date in place until you choose what moves.

## what a bot can do in Google Tasks

**keep the list name beside every task.** two tasks called “pick up keys” may belong to different jobs. the cross-list action returns the list id and title. the single-task lookup uses both ids to reopen exactly the task you mean.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List task lists | read | find the work and personal lists even when their titles look alike |
| List All Tasks Across All Lists | read | collect open work across lists and keep each task’s source |
| List Tasks | read | filter one list by due dates or completion dates |
| Get Task | read | refresh a task before relying on its latest notes |
| Patch Task | change | change just the due date you agreed to move |
| Move Task | change | move an errand to another list or position it under a parent |
| Insert Task | change | add a new follow-up to the intended list |

composio, the connection service behind dusk bot's apps, lists **18 Google Tasks actions** (version 20261116_00, read 20 november 2026 [3]). dusk bot treats 5 as reads, 0 as sends and 13 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [todoist](https://dusk.bot/integrations/todoist)

## connect Google Tasks

1. open **Connected apps** in the sidebar.
2. pick Google Tasks and sign in on Google Tasks's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Google Tasks.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**connect the google account that holds your lists.** let your planning bot read google tasks. ask it to show your list titles, then name the ones that belong in the daily review. keep a client list out of the errands routine if the two share a name.

## routines to copy

**choose the moment you usually reopen the list.** these messages build a plan from the tasks you already wrote. change the list names in the bot’s job to match yours.

### decide on overdue work

```
each weekday at 8, read incomplete tasks due before today from my work lists. group them by original due date. include the task notes if they name someone waiting. give me the three oldest first in this chat. leave every due date alone.
```

weekdays at 8 am · overdue decisions with the original deadlines intact

### errands to take along

```
every saturday at 10, read my home and errands lists. find unfinished tasks whose title or notes name a pickup, return or drop-off. group them by the place actually named. put tasks without a place together here. do not move them between lists.
```

saturdays at 10 am · one errand list for the trip, grouped by place

### completed work for my timesheet

```
every friday at 4, list tasks i completed on my client lists since monday. include completed and hidden tasks. group the titles by client list and completion day here. copy any duration i wrote in the notes. leave hours blank everywhere else.
```

fridays at 4 pm · a timesheet aid with only the hours you recorded

see also: [asana](https://dusk.bot/integrations/asana)

## what it asks you first

**review a proposed move before handing over the task list.** moving tasks, changing dates and inserting tasks are writes. they can run without asking. keep planning read only. for an editing routine, write “ask me before you change anything” and have it name the task and destination.

## what it cannot do

- **store a due hour with the insert action.** google tasks keeps the date and discards the time. a run at ten does not give the task a ten o’clock due time.
- **open a task by its id alone.** the single-task action also requires its list id.
- **assume the cross-list result covers everything.** it defaults to 1,000 tasks and indicates when it cuts off results. narrow the lists or adjust the limit before calling the review complete.

## when to keep the pencil yourself

**change a single obvious date in google tasks.** a chat adds a step when you already know the task and its new deadline. use dusk when the next decision depends on notes and due dates spread across several lists.

## what it looks like

a fictional example.

before

```
frank meyer has “return sample” on his home list and “return lamp” on his errands list. only the lamp task names a shop.
```

after the bot

```
trip list: take the lamp to the lighting shop. the sample still needs a destination. both tasks keep their original lists and dates.
```

an illustration with made-up names and numbers.

## questions

### can a google tasks ai assistant reorder my list?

**yes, with the move action enabled.** give the destination list or the sibling it should follow. ask for a proposed order in chat first.

### will repeating a request to add a task create a duplicate?

**it can.** if the first insert gave an unclear result, have the bot read the destination list. confirm whether the task already exists before trying again.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [composio, Google Tasks toolkit (catalog version 20261116_00)](https://docs.composio.dev/toolkits/googletasks), checked 20 november 2026

## read next

- [**how do i use claude as a google calendar bot?** find 90 minutes without moving a meeting.](https://dusk.bot/integrations/google-calendar)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
