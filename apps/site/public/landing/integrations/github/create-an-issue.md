---
title: "Create a GitHub issue with AI from a clear bug report"
description: "Give a developer a GitHub issue they can start on: what happened, what you expected and the steps you tried, with a review before filing."
url: https://dusk.bot/integrations/github/create-an-issue
---

# turn your bug notes into a github issue with ai

**a useful bug report saves the next person a round of questions.** give your bot the repository and what you saw.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/github/create-an-issue#how-made)

it can file an issue with a title, body, labels and assignees. the repository must allow issues. creation is a write, so say "show me before you file it" when you want a review.

## create an issue, in plain words

**give the developer enough to start, without a follow-up interview.** the bot needs the repository owner, name and issue title. add what happened, what you expected and the steps you actually tried. leave unknown details as questions.

labels, assignees and milestones are optional. github can quietly skip extras your account cannot set. open the finished issue to see which ones stuck.

## a routine to copy

paste this into a chat with your bot

```
every friday at 4, read bug notes added this week to the booking-desk bug reports folder. use only notes marked ready for copperfinch/booking-desk.

- prepare a title, observed result, expected result and reproduction steps from each note
- search the repository for matching reports
- show any matches and proposed issues here

ask me before you change anything. create only the issues i confirm. don't invent steps or assign anyone. if a matching report exists, ask what to do. skip notes that already link to a filed issue.
```

**when**

fridays at 16:00

**needs**

access to the bug reports folder; github read and write for issue search and creation in copperfinch/booking-desk

what comes back looks like this (an example)

```
issue proposal: booking confirmation loses the room name
repository: copperfinch/booking-desk

renata's note: choose a room, save a booking, reopen the confirmation.
expected: the selected room name stays visible.
actual: the room field is blank.

search found no matching report. waiting before creation.
```

see also: [bug triage](https://dusk.bot/use-cases/bug-triage), [github issue triage](https://dusk.bot/routines/github-issue-triage)

## good jobs for it

- **save the demo failure.** turn your customer demonstration notes into steps someone can follow.
- **make accessibility work concrete.** describe the missing behaviour and exactly how you found it.
- **fix a docs gap.** file the small writing change in the repository that owns it.
- **capture an agreed task.** leave the deadline and owner blank unless someone chose them.

## before it runs

dusk bot counts **Create an issue** as a change: it alters something in GitHub, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions GitHub asks for to run it: `public_repo`, `repo`.

## how to start

1. **name the repository exactly.** connect github and give its owner and repository, not just an internal nickname.
2. **allow only needed actions.** issue search and creation need read and write. read only cannot file anything.
3. **read the proposal first.** tell it to wait for your confirmation before creating the issue.
4. **see what stuck.** open the new issue and look for the labels, assignees and milestone you requested.

## limits worth knowing

- **issues must already work there.** this action cannot create a repository or turn its issues on.
- **success can hide skipped extras.** github can file the issue while dropping labels, assignees or a milestone your account cannot set.
- **creation doesn't pause by itself.** keep an ask-first line in the routine if you want to review it.
- **the issue starts the investigation.** your evidence gives a developer somewhere to begin; filing alone neither reproduces nor fixes the bug.

## more a bot can do in GitHub

- [add labels to an issue](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [close an issue](https://dusk.bot/integrations/github/close-an-issue)
- [add an issue comment](https://dusk.bot/integrations/github/create-an-issue-comment)
- [get a pull request](https://dusk.bot/integrations/github/get-a-pull-request)
- [list repository issues](https://dusk.bot/integrations/github/list-repository-issues)
- [search issues and pull requests](https://dusk.bot/integrations/github/search-issues-and-pull-requests)

[everything a bot can do in GitHub](https://dusk.bot/integrations/github)

## quick checklist

- the repository has issues enabled
- the steps describe what someone really tried
- uncertain details remain questions
- the final issue has the extras you requested

## mistakes people make

**filing a polished guess**

leave missing evidence as questions. tidy wording cannot replace a reproduction step.

**treating a successful create as a complete setup**

open the issue. labels and assignments can disappear without stopping creation.

## questions

### can it file an issue without assigning a developer?

**yes, ownership can stay blank.** only the title, repository owner and repository name are required. assignees are optional.

### why did my new issue appear without its label?

**github can quietly drop a label your account cannot set.** creation can still succeed. open the issue and look at its labels.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, GitHub toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/github), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**see which github pull requests still need your review** the reviews that still have your name on them.](https://dusk.bot/routines/github-pr-review-reminder)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**an asana assistant for the work between tasks** find the work holding up the handoff.](https://dusk.bot/integrations/asana)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)
- [**a canva bot for finding assets and preparing exports** find the design. check the export.](https://dusk.bot/integrations/canva)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
