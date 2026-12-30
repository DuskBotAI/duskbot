---
title: "Asana AI assistant for project handoffs and task reviews"
description: "Connect Asana to dusk bot for dependency checks, handoff lists and project reviews. Copy three routines and see the actions and limits behind them."
url: https://dusk.bot/integrations/asana
---

# an asana assistant for the work between tasks

**walk into the handoff knowing what still blocks it.**

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/asana#how-made)

an asana bot can read tasks, comments, subtasks and dependencies together, then name the unfinished work and its owner. give that review to a dusk bot using the ai you choose. start read only. let the review earn your trust before allowing it to change tasks.

## what a bot can do in Asana

**find the missing prerequisite before the launch meeting.** the bot can read the project, comments and dependencies together. these actions get you from "launch ready" to the task still holding it up.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Retrieve tasks for project | read | collect the tasks in the launch project for a handoff review |
| Get Stories for Task | read | read task comments before calling something blocked |
| List Task Dependencies | read | find the unfinished prerequisite holding up tomorrow's handoff |
| Get Task Subtasks | read | look for unfinished details hidden below a parent task |
| Get Project Status Updates | read | compare the latest project update with the current task list |
| Get sections in a project | read | find the right section before suggesting a move |
| Create task in asana with specific details | change | turn the next step you agreed on into a task with your details |
| Update a task | change | apply a task correction after you have set the rule for changes |

composio, the connection service behind dusk bot's apps, lists **247 Asana actions** (version 20261104_00, read 12 november 2026 [4]). dusk bot treats 118 as reads, 1 as sends and 128 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create task comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [clickup](https://dusk.bot/integrations/clickup), [asana outages, day by day](https://dusk.bot/status/asana)

## more things a bot can do in Asana

- [add task comment](https://dusk.bot/integrations/asana/create-task-comment)

## connect Asana

1. open **Connected apps** in the sidebar.
2. pick Asana and sign in on Asana's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Asana.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**keep the first project review read only.**

in **connected apps**, allow the project bot to use asana. name the workspace and project, especially when projects share a name.

choose an exact list of allowed actions to keep task creation available. leave unrelated changes out of reach.

## routines to copy

**start with a question, not a workspace dump.** name your project and send one of these. findings come back to your dusk chat before you allow task edits.

### check tomorrow's handoff

```
every afternoon at 3, read tomorrow's tasks in the launch project in asana. read their subtasks and dependencies. list unfinished prerequisites and the person assigned, if assigned. return the checklist here. leave every task date alone. if nothing blocks the handoff, say so in one line.
```

daily at 15:00 · a checklist of unfinished handoff work in your chat

### compare the status note

```
every monday at 10, read the website project's latest asana status update and current tasks. flag completion claims with unfinished subtasks. name the tasks. separate missing details from actual contradictions. return questions here; don't post a status update.
```

mondays at 10:00 · questions for the project owner; no status post

### prepare a contractor return

```
every thursday at 2, find the named contractor's tasks in the design project in asana. read their comments. list questions still waiting for our answer, grouped by task. return the list here. never reassign tasks or post comments. if none need an answer, say so briefly.
```

thursdays at 14:00 · a task-by-task reply list for the contractor check-in

see also: [monday.com](https://dusk.bot/integrations/monday), [google tasks](https://dusk.bot/integrations/google-tasks), [trello](https://dusk.bot/integrations/trello)

## what it asks you first

**keep the first review from becoming a reshuffle.** read-only access blocks task creation, edits and section moves before they reach asana.

when you want edits, allow the particular actions and write "ask me before you change anything". due-date changes and reassignments do not automatically wait for an approval card.

## what it cannot do

- **it cannot see projects your connected account cannot open.** name the exact workspace and project when names overlap.
- **it cannot create tasks or correct assignments with read-only access.** these review routines leave records alone.
- **it cannot review tomorrow's handoff from a sleeping desktop.** keep the machine awake with dusk open, or use dusk cloud.

## blocked needs evidence

**put the unfinished prerequisite beside the claim that launch is ready.** tell the bot what counts as blocked for your team. ask it to show what it found and what it couldn't find.

if delivery also lives in [jira](https://dusk.bot/integrations/jira), connect it separately. teams working mainly in [linear](https://dusk.bot/integrations/linear) can start with that issue review instead.

## keep the review small

**one project and one decision are enough.** can we hand this off? what needs an answer? does the status note match the tasks?

a workspace-wide summary buries the wrong assumptions. compare the early reports with their tasks, then edit or pause the routine from the bot's side panel.

## what it looks like

before

```
james reads "launch ready" in the status note. a prerequisite still has unfinished work.
```

after the bot

```
handoff review
- status says complete
- prerequisite still open
- question for the task owner

next step: ask the prerequisite owner what remains.
```

an illustration with made-up names and numbers.

## mistakes people make

**calling every quiet task blocked**

ask for an unfinished prerequisite or a question, not a guess.

**allowing edits for a reading job**

keep the first handoff review read only.

## questions

### what are people actually using an asana ai agent for?

**try a check-in you already do by hand.** read prerequisites, compare status claims or collect unanswered contractor questions. these routines return review lists without editing tasks.

### can i use claude with asana without moving my tasks?

**yes. the tasks stay in asana.** connect it and choose your bot's ai. switching ai keeps the bot's chats and memory.

### will the bot move deadlines without checking?

**keep reviews read only to keep deadlines in place.** for a later editing job, limit the allowed actions and tell it to ask first. deadline edits do not automatically wait for approval.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending and permissions](https://dusk.bot/docs/computer)
4. [composio, Asana toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/asana), checked 12 november 2026

## read next

- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**ai teammates for a small team with work to finish** small jobs, clear handoffs, human owners.](https://dusk.bot/ai-teammates)
- [**which ai project manager should you use?** the seat price is only part of the bill.](https://dusk.bot/guides/ai-project-manager)
- [**how do i see, edit or delete claude memory?** a deleted chat can leave a memory behind.](https://dusk.bot/guides/claude-memory)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
