---
title: "Create a GitHub issue with AI from bug notes or a screenshot"
description: "Copy a bug report prompt, see a draft and search GitHub for duplicates. Set dusk bot to ask before filing, or use Copilot to fill in an issue form."
url: https://dusk.bot/integrations/github/create-an-issue
---

# how do i create a github issue with ai?

**ask dusk bot to turn your bug notes into a github issue for `owner/repository`.** the desktop app costs $0 for personal use or $12 a month for work. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/github/create-an-issue#how-made)

to file, give the bot read and write access to github. new bots start on **Full access** and can file without asking. choose **Ask for approval** to review first. [3]

## create an issue, in plain words

**looking for dusk bot on github?** [browse the source code](https://github.com/DuskBotAI/duskbot) or [report a bug in dusk bot](https://github.com/DuskBotAI/duskbot/issues). dusk bot is [source-available](https://dusk.bot/license).

### what prompt should i use for a bug report?

**ask for a title, the steps you tried and the expected and actual results.** replace the example repository and paste your notes below the prompt. if you attach a screenshot, say what you did just before taking it. [1]

```
draft a github issue for copperfinch/booking-desk. show it here without filing it.

write a title that says what went wrong and when.
list the steps i tried, in order.
separate what i expected from what happened.
leave out guesses about the cause.

put questions for me below the draft. don't invent missing steps.
```

once you've [ruled out a duplicate](https://dusk.bot/integrations/github/create-an-issue#how-do-i-avoid-filing-the-same-bug-twice), say “file this draft in the same repository and give me the issue link.”

see also: [bug triage](https://dusk.bot/use-cases/bug-triage), [github issue triage](https://dusk.bot/routines/github-issue-triage)

## a routine to copy

paste this into a chat with your bot

```
every friday at 16:00, read this week's notes in the booking-desk bug reports folder. use only notes marked ready for copperfinch/booking-desk. skip notes that already link to a filed issue. stay quiet if none qualify.

search that repository for each symptom. if the search fails, stop and tell me. if you find a likely match, show me the link and ask what to do.

for each new bug, draft a title, steps, expected result and actual result here. use only the reporter's notes. list any questions below the draft.

ask me before you change anything. file only the drafts i confirm. leave them unassigned and return the links here.
```

**when**

fridays at 16:00. on your computer, keep dusk bot open and the computer awake. [2]

**needs**

access to the bug reports folder and permission to search and create issues in `copperfinch/booking-desk`

what comes back looks like this (an example)

```
copperfinch/booking-desk · draft for review

room field is blank when i reopen a booking confirmation

1. choose a room.
2. save the booking.
3. reopen the confirmation.

expected: the confirmation shows the room i chose.
actual: the room field is blank.

no matching issue found.
question for renata before filing: does the booking itself still show the room?
```

## good jobs for it

- **a bug during a demo.** include the last step that worked and the first one that failed.
- **a keyboard accessibility bug.** name the key you pressed and which control you couldn't reach.
- **a missing instruction.** link to the exact paragraph and say which step you had to work out yourself.
- **an agreed task.** describe what counts as done. leave the assignee and deadline blank unless someone chose them.

## before it runs

dusk bot counts **Create an issue** as a change: it alters something in GitHub, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions GitHub asks for to run it: `public_repo`, `repo`.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

for github issues, choose **Ask for approval** under **Before it acts**. the sending setting below covers comments.

## how to start

1. **connect github.** choose **Connect apps** in dusk bot, then [github](https://dusk.bot/integrations/github). use a github token or your own composio account. [1]
2. **limit the bot to searching and creating issues.** your own github account can open issues with read access to the repository. [5] the bot needs read and write in dusk bot to file one. [1]
3. **try one note.** mark it ready and put your folder and repository names in the routine. send the message, then choose **Run now** in the bot's side panel. [2]
4. **read the title before you approve it.** the screenshot can show a blank room field. it can't tell you whether the booking still exists.

## limits worth knowing

- **the repository must exist and have issues enabled.** if issues are off, github returns `410 Gone`. [5] the bot can't create a repository or turn issues on with this action.
- **filing a report doesn't reproduce the bug or fix it.** if the note skips a step, ask the reporter what they did between the last two screens.

## how do i avoid filing the same bug twice?

**[search github](https://dusk.bot/integrations/github/search-issues-and-pull-requests) for the symptom, then compare the steps.** for the booking example, try `repo:copperfinch/booking-desk is:issue "room name"`. this includes closed issues and excludes pull requests. [6]

| what did you find? | what should you do? |
| --- | --- |
| same steps, same blank field on an open issue | use the existing report. add any new evidence there. |
| same steps on a closed issue | read the closing note. if the bug came back after a fix, include the version you tried. |
| the field goes blank before saving | try both sequences. if the failures differ, file separately and link the reports. |
| no matches | broaden the search from `"room name"` to `room` before filing. |

## more a bot can do in GitHub

- [add labels to an issue](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [close an issue](https://dusk.bot/integrations/github/close-an-issue)
- [add an issue comment](https://dusk.bot/integrations/github/create-an-issue-comment)
- [get a pull request](https://dusk.bot/integrations/github/get-a-pull-request)
- [list repository issues](https://dusk.bot/integrations/github/list-repository-issues)
- [search issues and pull requests](https://dusk.bot/integrations/github/search-issues-and-pull-requests)

[everything a bot can do in GitHub](https://dusk.bot/integrations/github)

## questions

### can i create a github issue without assigning it to anyone?

**yes.** github needs the repository owner, repository name and a title. the issue body, labels, assignees and milestone are optional. [5]

### why did github create the issue without my label?

**without push access, github can accept the issue and silently drop the label.** the same rule applies to assignees and milestones when you file through the github api. [5] open the issue link to see what github saved. ask a maintainer to add anything missing.

### should i use github copilot or dusk bot?

**choose github copilot if you want to fill out a repository's issue form.** name the repository in [copilot chat](https://github.com/copilot) and describe the bug or attach a screenshot. review the fields and click **Create**. github lists this feature as a public preview. [7]

**choose dusk bot for a weekly review of bug notes.** a routine can read your folder and search for matching issues before you decide which drafts to file. [2]

### can chatgpt or claude write the issue without posting it?

**yes.** choose chatgpt or claude as the ai for your bot. [8] paste your notes into dusk bot and ask for a draft in chat. you can leave github disconnected. [1]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
5. [GitHub Docs: create an issue with the REST API](https://docs.github.com/en/rest/issues/issues#create-an-issue), checked 28 december 2026
6. [GitHub Docs: searching issues and pull requests](https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests), checked 28 december 2026
7. [GitHub Docs: using GitHub Copilot to create or update issues](https://docs.github.com/en/copilot/how-tos/copilot-on-github/copilot-for-github-tasks/use-copilot-to-create-or-update-issues), checked 28 december 2026
8. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
9. [composio, GitHub toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/github), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**see which github pull requests still need your review** the reviews that still have your name on them.](https://dusk.bot/routines/github-pr-review-reminder)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**an asana assistant for the work between tasks** find the work holding up the handoff.](https://dusk.bot/integrations/asana)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)
- [**a canva bot for finding assets and preparing exports** find the design. check the export.](https://dusk.bot/integrations/canva)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
