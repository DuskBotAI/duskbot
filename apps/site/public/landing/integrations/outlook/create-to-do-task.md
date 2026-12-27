---
title: "Create Microsoft To Do tasks from chat with AI"
description: "Turn an agreed next step into a Microsoft To Do task with a bot. Choose the list, title, due date and source link without guessing missing commitments."
url: https://dusk.bot/integrations/outlook/create-to-do-task
---

# put the next step in your microsoft to do list

**the promise you made on a call deserves better than a sticky note.** tell the bot the next step and the microsoft to do list it belongs in.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/outlook/create-to-do-task#how-made)

it can add notes, source links, categories, dates and reminders. give real deadlines when you have them; leave the date blank when you never agreed one.

## what it does

**keep the promise and the email behind it together.** give the bot a task title and list name. it looks up the list before creation, so you can distinguish lists with the same name.

you can add categories, source links and low, normal or high importance. dates and reminders need a time zone. due dates and reminders are separate choices; request both when you need both.

the usual chain: the bot finds the email with [query emails](https://dusk.bot/integrations/outlook/query-emails), creates the task with a link back to it, and later reads the list with [list tasks from a to do list](https://dusk.bot/integrations/outlook/list-tasks-from-a-to-do-list).

## when you would use it

- **keep a supplier promise.** capture the follow-up you accepted on a call.
- **keep the fault report handy.** link it from a repair task.
- **keep errands out of work.** name your personal list when that is where the task belongs.
- **remember a real deadline.** request both the due date and the reminder you need.

## try it

paste this into a chat with your bot

```
every weekday at 18:15, read outlook emails i flagged today for quillstone books. find concrete next steps i accepted in those threads.

- compare them with existing tasks in "shop follow-ups"
- show new task titles, source email links and stated dates here
- leave missing dates unset
- ask me before you change anything

after my ok, create only the tasks i choose. never invent deadlines or high importance. do not repeat a task after an unclear result; look for the task in the list first.
```

**when**

weekdays at 18:15

**needs**

outlook connected with read and write; allow reading email and existing to do tasks, plus task creation

what comes back looks like this (an example)

```
quillstone books task preview
list: shop follow-ups
title: request the revised delivery slip
due: no date in the email; leave unset
source: flagged supplier email
ready to create after you approve this task.
```

## set it up

1. **connect outlook for the job.** allow read and write for this bot.
2. **find its home.** ask it to show which follow-ups list it found.
3. **preview one task.** confirm its title, dates and time zone before creation. task writes do not wait on email send approval.
4. **inspect it in to do.** then set the routine’s closing-time schedule.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `title` | yes | The title of the task. |
| `todo_task_list_id` | yes | The unique identifier of the task list where the task will be created. |
| `body` | no | Task body content with content type. |
| `categories` | no | A list of category labels to organize the task (e.g., tags for filtering or grouping tasks). |
| `importance` | no | The importance level of the task. |
| `dueDateTime` | no | Date/time with timezone information for task due dates and reminders. |

from composio's catalog for Outlook (action `OUTLOOK_CREATE_TASK`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Create To Do task** as a change: it alters something in Outlook, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Outlook asks for to run it: `Tasks.ReadWrite`.

## where it stops

- **list names can repeat.** confirm which one should hold the task.
- **due and remind are different choices.** request both if you need both.
- **leave room for a deadline you have not agreed yet.** keep the date blank when the source gives none.

## more a bot can do in Outlook

- [move message to folder](https://dusk.bot/integrations/outlook/move-message-to-folder)
- [create an email draft](https://dusk.bot/integrations/outlook/create-email-draft)
- [decline a calendar invitation](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [download an attachment](https://dusk.bot/integrations/outlook/download-outlook-attachment)
- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)
- [query emails in a folder](https://dusk.bot/integrations/outlook/query-emails)
- [search calendar events](https://dusk.bot/integrations/outlook/search-calendar-events)
- [send email](https://dusk.bot/integrations/outlook/send-email)

[everything a bot can do in Outlook](https://dusk.bot/integrations/outlook)

write the task as a next action. "ask for delivery slip" beats "supplier".

## try it in 2 minutes

1. connect outlook with task write access
2. ask it to find your chosen to do list
3. give one task and its source email link
4. preview the date and reminder before creation

## what it looks like

invented example: hugo turns a supplier email into a task.

before

```
the supplier asks for a revised delivery slip. hugo agrees in an email but gives no deadline.
```

after the bot

```
hugo gets a task linked to the supplier email, with the due date left blank. the delivery-slip request is in the follow-ups list instead of buried in the thread.
```

an illustration with made-up names and numbers.

## mistakes people make

**turning "soon" into friday**

leave the date blank or ask for a real deadline.

**retrying after an unclear reply**

look for the task in the list before creating another.

## questions

### does this put an appointment on my calendar?

**no, it creates a to do task.** use calendar scheduling for an appointment.

### can the task link to its source email?

**yes, keep the source with the task.** linked resources can hold an email or document link and a readable name. get the real link first.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Outlook toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026

## read next

- [**move an outlook email into the right folder** a known message in a known folder.](https://dusk.bot/integrations/outlook/move-message-to-folder)
- [**an outlook bot for the mail around your meetings** meeting context from the mail you have.](https://dusk.bot/integrations/outlook)
- [**start a new outlook email as a draft** a new email, saved for you to finish.](https://dusk.bot/integrations/outlook/create-email-draft)
- [**decline a specific outlook invitation after your review** choose the invitation and the response first.](https://dusk.bot/integrations/outlook/decline-calendar-event)
- [**retrieve the actual file attached to an outlook email** retrieve the attachment, not its link.](https://dusk.bot/integrations/outlook/download-outlook-attachment)
- [**find outlook meeting options that fit your attendees** find a time with the right people free.](https://dusk.bot/integrations/outlook/find-meeting-times)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
