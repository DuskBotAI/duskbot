---
title: "Jira bot for sprint changes, reopened bugs and release reviews"
description: "Use a read-only Jira bot to see what changed since yesterday. Get issue keys for scope changes, reasons bugs reopened and questions to raise before release."
url: https://dusk.bot/integrations/jira
---

# a jira bot that shows what changed in your sprint

**a jira bot can read the sprint's issue histories and tell you which tickets changed scope or status.** give it your team's filter and a time window.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/jira#how-made)

ask for issue keys beside each change. with read-only access, the bot can explain a reopened ticket in chat and leave its status alone.

## what a bot can do in Jira

**get the story behind the status label.** ask for the issue, comments and available history together. the bot brings back scope changes and questions with issue references, ready for the sprint or release meeting.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search Issues Using JQL Enhanced (POST) | read | pull the sprint issues matching your project and saved jql |
| Get Issue | read | open the issue behind a surprising status |
| Get Issue Changelogs | read | find when the scope or status changed before asking the team about it |
| List Issue Comments | read | read the discussion behind a reopened bug |
| List Sprints | read | find the sprint your board review is about |
| Get Project Versions | read | bring back the project versions for the release discussion |
| Get Transitions | read | show which next states the issue can move to |
| Transition Issue | change | move an issue through the transition you agreed, with change access enabled |

composio, the connection service behind dusk bot's apps, lists **146 Jira actions** (version 20261104_00, read 12 november 2026 [4]). dusk bot treats 97 as reads, 2 as sends and 47 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like add comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [confluence](https://dusk.bot/integrations/confluence)

## more things a bot can do in Jira

- [add issue comment](https://dusk.bot/integrations/jira/add-comment)
- [assign an issue](https://dusk.bot/integrations/jira/assign-issue)

## connect Jira

1. open **Connected apps** in the sidebar.
2. pick Jira and sign in on Jira's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Jira.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**give it the same issue set the team uses.** connect jira and choose the bot that may read it. name the project, board and sprint. "our current sprint" needs that context.

have a saved jql filter for bugs or releases? use it, then compare the first returned issues with the team's queue.

## routines to copy

**give each review one question to answer.** use the same issue selection your team uses. these routines read evidence and return questions without moving work or promising a release.

### what changed in the sprint

```
every weekday at 4, read the jira sprint named in your job. read the issue histories for scope and status changes since the previous workday. group additions, removals and unclear history here, with issue keys. keep reading until the relevant history is complete; flag anything you cannot read. never change the sprint.
```

weekdays at 16:00 · a sprint note with additions, removals and gaps in the history

### why bugs reopened

```
every wednesday at 10, search the jira bug queue using the saved jql in your job. use our reopened-status rule from your memory notes. read matching issue histories and comments. report each reopening reason given in the issue here; leave missing reasons as questions. never assign blame or edit tickets.
```

wednesdays at 10:00 · reopening reasons with issue references, plus questions where the history is silent

### questions before the release

```
every thursday at 2, read issues from our saved release filter and the relevant project version. compare them with the release checklist in your memory notes. read comments when a status is unclear. return unresolved questions here. never change versions, statuses or dates.
```

thursdays at 14:00 · questions for the release owner, without changing the candidate

see also: [asana](https://dusk.bot/integrations/asana)

## what it asks you first

**read the workflow, then choose whether the bot can change it.** read-only access lets it inspect transitions and propose a next step. moving issues, assigning work and creating tickets need change access.

those edits don't wait for sending approval. if you enable writes, restrict the actions and put "ask me before you change anything" in the routine.

comments count as sends.

a new bot starts on **Full access**, where comments can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

## what it cannot do

- **move an issue with read-only access.** listing available transitions is a read; applying one is a change.
- **invent why a bug reopened.** comments and history provide evidence. missing explanations should remain questions.
- **declare a release ready from a filter.** the routine compares issues with your checklist and brings back unresolved work.
- **review on schedule while the local machine sleeps.** dusk bot must be open and the computer awake. dusk cloud can keep the review running.

## use your team's actual workflow

**teach it what reopened means on your team.** give the bot your status meanings and saved jql. compare the first report with the original issue histories.

need to know whether the code shipped? follow the release evidence, which may live in [github](https://dusk.bot/integrations/github). connect that separately when the review needs it.

## make the note useful for a decision

**bring the release owner questions worth answering.** sprint additions help a lead discuss scope. reopening reasons help pick a bug to investigate. unresolved release questions show the owner where a decision is needed.

teams using [linear](https://dusk.bot/integrations/linear) can use its own issue tools. [product managers](https://dusk.bot/for/product-managers) get more from a focused question than another summary of everything.

## before a recurring review

- the project, board and sprint are unambiguous
- status meanings match your team's workflow
- the review names gaps in history
- it returns questions rather than changing issues

## mistakes people make

**treating done as proof of a release**

follow the code and release evidence when you need to know what shipped.

**assuming reopened means the same thing everywhere**

give the bot your real status rule and verify a first example.

## questions

### can claude help with jira without changing tickets?

**yes.** a dusk bot can use the search and read actions with jira read only. these three routines return findings in chat.

### will it ask before changing an issue status?

**put that instruction in the routine if you enable transitions.** status changes can run without asking. stay read only while you try the reviews.

### what should i give a jira ai agent first?

**one project, one issue selection, one question.** your existing jql helps. for history reviews, include the time window and actual status meanings.

### why did my jira bot miss the latest change on a ticket?

**ask it to read every page of the issue history.** jira returns the oldest changes first. a long-running ticket can fill the first page with old activity. have the bot flag incomplete history before it concludes that nothing changed.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: permissions and sending](https://dusk.bot/docs/computer)
4. [composio, Jira toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/jira), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**triage a github issue when it opens** a new report, with context for a maintainer.](https://dusk.bot/routines/github-issue-triage)
- [**triage bug reports before they reach an engineer** give the engineer a better starting point.](https://dusk.bot/use-cases/bug-triage)
- [**add new airtable rows without rewriting existing records** the sign-in sheet becomes attendance rows.](https://dusk.bot/integrations/airtable/create-records)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask what an asana task actually says** the task details before you begin.](https://dusk.bot/integrations/asana/get-a-task)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
