---
title: "How to create a to-do list in Slack and add tasks from chat"
description: "Make a checklist on Slack Free or turn messages into tasks on a paid plan. See how subtasks count toward the limit and preview AI suggestions before saving."
url: https://dusk.bot/integrations/slack/create-slack-list-item
---

# how do i create a to-do list in slack?

**on slack free, open a channel canvas and choose checklist in the toolbar.** [5] [6] on a paid plan, go to **home → files → + → list** on desktop.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/slack/create-slack-list-item#how-made)

type your first task in **untitled item**. tick **completion** when you're done. [4] pro and business+ allow 1,000 items per list. enterprise grid allows 5,000. subtasks count toward both limits. [4]

## what it does

**give each task its own row.** click **add item** at the bottom of the list for the next task. fill in **assignee** and **due date** if you know them. if those columns are missing, choose **task tracking fields** under **field type**. [4]

### how do i add a slack message to a list?

hover over the message, click the three dots and choose **add to list**. select a list and click **add**, or choose **create new list**. slack opens the task so you can fill in the details. on mobile, press and hold the message to find **add to list**. [4]

### how do i format a checklist in slack?

**use a canvas for boxes you can tick.** if you only need to share a list, bullets in a message will do. [6] [7]

| what you need | how to do it |
| --- | --- |
| bullets in a message | type an asterisk and press space in the standard message editor. [7] |
| a checklist on slack free | start typing in a channel canvas. choose **checklist** from the toolbar at the bottom. [5] [6] |
| steps within a task | in a slack list, hover over the task and choose **open item → add subtask**. each step can have its own assignee and due date. [4] |

### can slack add items automatically?

**yes, slack can add a row for each form response.** open **workflows** in the list and click **set up** beside **form**. choose the questions and publish the workflow. [8]

### how do i add slack list items with ai?

**connect slack in dusk bot, then paste the list link and name the columns to fill.** [1] [9] ask for a preview first. a new bot with permission to edit the list can otherwise add the row straight away. [3]

dusk bot is a desktop app for running ai bots. a work license costs $12 a month if you run it on your computer. [12]

## when you would use it

- **two people report the same broken door.** ask the bot to match the room and the fault, then propose one repair.
- **one message mentions two broken doors.** ask for a separate task for each room so you can tick them off independently.
- **the next event needs the same setup.** copy last week's checklist row. replace the assignee and due date along with the title, or the old details can carry over. [9]

see also: [list events across calendars in google calendar](https://dusk.bot/integrations/google-calendar/list-events-from-all-calendars)

## try it

paste this into a chat with your bot

```
every weekday at 15:25, read today's messages marked “ready for list” in #facilities and their replies. compare each problem and room with all open tasks in the repairs list. skip duplicates and ask me about uncertain matches.

show me one proposed row per repair here, with the problem under name and the room under location. ask me if the room is missing and leave assignee blank unless someone took the job. add only rows i approve and report the result here without posting in the channel.
```

**when**

weekdays at 15:25. if you run dusk bot on your computer, keep it awake and the app open. [2]

**needs**

slack **read and write** for this bot, access to #facilities and permission to edit the repairs list

what comes back looks like this (an example)

```
repairs · 2 reports, 1 proposed row

name       replace the door sign
location   west meeting room
assignee   blank

both reports describe the same missing sign.
shall i add this row?
```

## set it up

1. in the repairs list, click **+** at the end of the top row. add a text field called **location**. [4]
2. in dusk bot, choose **Connect apps** and link your own composio account. sign in to [slack](https://dusk.bot/integrations/slack) with an account that can edit the list. channel access alone isn't enough. [1] [4]
3. set **Before it acts** to **Ask for approval**. give the bot **read only** access to slack for the first preview. paste the list link and one request. [3]
4. compare the preview with the request. switch slack to **read and write** and ask the bot to save the row. open it in slack before scheduling the routine. [1] [2]

see also: [slack channel digest](https://dusk.bot/routines/slack-channel-digest)

## how dusk bot handles it

dusk bot counts **Create Slack List item** as a change: it alters something in Slack, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Slack asks for to run it: `lists:write`.

a new bot starts on **Full access**. if you let it edit slack, it can add rows without asking. creating a row isn't a channel message, but slack can notify the person you assign if the list is shared with them. [3] [4]

on **Full access** with no sending rule, emails through connected apps wait for your yes. messages, comments and posts through those apps can go out without asking, up to 25 a day. [3]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

choose Ask for approval to review new rows. the separate Ask every time setting covers sends through connected apps.

## where it stops

- **look in the archive before recreating an old task.** slack automatically archives the oldest items when a list fills up. open the list's three-dot menu and choose **view archived items**. [4] a bot needs a separate lookup for archived rows. [10]
- **match the value to the column.** put deadlines in a date field. for text columns, type as you normally would. the connector converts plain text to the rich text slack requires. [9] [14]
- **a request at 15:30 on friday misses the 15:25 run.** by monday it no longer counts as “today”. to catch late requests, replace “today's messages” with “messages since the last successful run”.

## more a bot can do in Slack

- [create a reminder](https://dusk.bot/integrations/slack/create-a-reminder)
- [list unread channel messages](https://dusk.bot/integrations/slack/list-unread-channel-messages)
- [update a message](https://dusk.bot/integrations/slack/update-a-slack-message)
- [add reaction to message](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [read conversation history](https://dusk.bot/integrations/slack/fetch-conversation-history)
- [schedule message](https://dusk.bot/integrations/slack/schedule-message)
- [search messages](https://dusk.bot/integrations/slack/search-messages)
- [send message](https://dusk.bot/integrations/slack/send-message)

[everything a bot can do in Slack](https://dusk.bot/integrations/slack)

## questions

### why can't i create a list in slack?

slack lists require a paid plan, and frontline members can't create them. [4] if you're on a paid plan and still don't see **list**, ask a workspace owner whether lists are enabled. [13]

### how do i create a slack list on my phone?

on a paid plan, tap **home → files → + → new list**. name the list and tap **done**. tap an empty item to enter your first task. [4]

### can ai add a subtask to a slack list?

yes. give dusk bot the list link and ask it to add “pack the microphones” under “prepare the meeting room”. if two tasks share that name, give it the parent item's id. [9]

### can i look up the assignee after adding a slack task?

yes. ask dusk bot to return the list id and item id when it adds a row. with those ids and **read only** access, it can look up the saved assignee and due date. [11]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [slack help, use lists in slack](https://slack.com/help/articles/27452748828179-Use-lists-in-Slack), checked 28 december 2026
5. [slack plans and features](https://slack.com/help/articles/115003205446-Slack-plans-and-features-by-plan), checked 28 december 2026
6. [slack help, use a canvas in slack](https://slack.com/help/articles/203950418-Use-a-canvas-in-Slack), checked 28 december 2026
7. [slack help, format your messages](https://slack.com/help/articles/202288908-Format-your-messages-in-Slack), checked 28 december 2026
8. [slack help, set up automations for lists](https://slack.com/help/articles/37752114318227-Set-up-automations-for-lists-in-Slack), checked 28 december 2026
9. [slack developer docs, create or copy a list item](https://docs.slack.dev/reference/methods/slackLists.items.create/), checked 28 december 2026
10. [slack developer docs, read active or archived items](https://docs.slack.dev/reference/methods/slackLists.items.list/), checked 28 december 2026
11. [slack developer docs, look up a list item](https://docs.slack.dev/reference/methods/slackLists.items.info/), checked 28 december 2026
12. [dusk bot pricing](https://dusk.bot/pricing)
13. [slack help, manage list settings](https://slack.com/help/articles/28932867593875-Manage-list-settings-in-Slack), checked 28 december 2026
14. [composio, Slack toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/slack), checked 12 november 2026

## read next

- [**how to connect claude code to telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**turn your handover notes into a new slack canvas** a new canvas for a specific handover.](https://dusk.bot/integrations/slack/create-slack-canvas)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
