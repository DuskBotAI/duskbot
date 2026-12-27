---
title: "Add GitHub issue labels with AI using your rules"
description: "Add the labels your team agrees on to a GitHub issue with AI. Existing labels stay, and a missing name becomes a new label, so spelling matters."
url: https://dusk.bot/integrations/github/add-labels-to-an-issue
---

# ask ai to add the right labels to a github issue

**give every keyboard bug the same label, without losing the labels already there.** paste a github issue and the exact names to add. the bot keeps existing labels.

by [the dusk bot team](https://dusk.bot/about) · checked 12 november 2026 · [how we made this](https://dusk.bot/integrations/github/add-labels-to-an-issue#how-made)

missing names become new labels, so a typo becomes part of your system. label changes bypass sending approval; put an ask-first instruction in the job if you want a preview.

## where it helps

- **missing steps:** add needs-reproduction after checking the report lacks them.
- **keyboard trouble:** use your existing accessibility label for a navigation bug.
- **wrong component:** add the agreed label for the affected part of the product.
- **another look:** add a review label when the owner requests one.

## the short version

**make the next issue easier to find.** paste its link, or describe it so the bot can find it. give your allowed labels and what each means.

use the owner, repository and issue number together. "acessibility" becomes a real label if it does not exist. the bot adds labels without removing the ones already there.

## step by step

1. **name your labels.** connect github and give the bot the allowed spellings and meanings.
2. **keep its reach small.** allow read and write, limited to issue reads and label addition.
3. **try one report.** ask for the issue and proposed label before it changes anything.
4. **open the issue.** confirm the saved labels match your choice, then set the routine. pause it when label rules change.

## send this to your bot

paste this into a chat with your bot

```
when a github issue opens in ticket-desk/box-office, read the report. propose access-check only for keyboard access problems. otherwise propose no label. show the issue number and the words supporting your choice here. ask me before you change anything. after i agree, add only access-check and report the saved labels. never create other spellings, remove labels or touch another repository.
```

**when**

when an issue opens in ticket-desk/box-office

**needs**

github read and write for this bot; allow issue reads and label addition in this repository

what comes back looks like this (an example)

```
ticket-desk/box-office #28
- reporter: hannah
- evidence: the date picker cannot be reached with the keyboard.
- proposed label: access-check

proposed addition: access-check. current labels will stay.
```

## what can go wrong

- **your allowed list is the spelling guide.** missing names become labels. keep the routine to the names you gave it.
- **use the full issue reference.** the same number can belong to a different repository.
- **keep triage running overnight.** github events arrive at once. dusk cloud keeps the bot working while your computer sleeps.

## permissions and asking first

dusk bot counts **Add labels to an issue** as a change: it alters something in GitHub, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions GitHub asks for to run it: `repo`, `public_repo`.

## inputs

| input | required | what it is |
| --- | --- | --- |
| `repo` | yes | Repository name, without the `.git` extension (case-insensitive). |
| `owner` | yes | Username or organization name owning the repository (case-insensitive). |
| `labels` | yes | Array of label names to add to the issue. |
| `issue_number` | yes | Positive integer that uniquely identifies the issue within the repository. |

from composio's catalog for GitHub (action `GITHUB_ADD_LABELS_TO_AN_ISSUE`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in GitHub

- [close an issue](https://dusk.bot/integrations/github/close-an-issue)
- [create an issue](https://dusk.bot/integrations/github/create-an-issue)
- [add an issue comment](https://dusk.bot/integrations/github/create-an-issue-comment)
- [get a pull request](https://dusk.bot/integrations/github/get-a-pull-request)
- [list repository issues](https://dusk.bot/integrations/github/list-repository-issues)
- [search issues and pull requests](https://dusk.bot/integrations/github/search-issues-and-pull-requests)

[everything a bot can do in GitHub](https://dusk.bot/integrations/github)

## try it in 2 minutes

1. paste one issue link
2. give the exact label name
3. ask for a proposal before any change
4. open the issue and read its labels

agree on label names before you automate them.

## what it looks like

before

```
hannah reports a keyboard problem on issue #28. it currently has only bug.
```

after the bot

```
after your yes: bug and access-check. no extra spelling, no labels removed.
```

an illustration with made-up names and numbers.

## mistakes people make

**letting it invent labels**

give it a short allowed list, with meanings.

**recognising the title and skipping the repository**

match the owner, repository and issue number.

## questions

### will this replace the labels already on the issue?

**it adds to them.** existing labels stay. tell it to add only the one you named.

### what happens if the label does not exist?

**github creates it.** exact spellings prevent a collection of bug, bugs and bug-report labels.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, GitHub toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/github), checked 12 november 2026

## read next

- [**close a specific github issue after you confirm the outcome** close the issue for the reason you chose.](https://dusk.bot/integrations/github/close-an-issue)
- [**a github bot that reads the work before you weigh in** issues and pull requests, with context.](https://dusk.bot/integrations/github)
- [**turn your bug notes into a github issue with ai** give the report a clear place to land.](https://dusk.bot/integrations/github/create-an-issue)
- [**triage a github issue when it opens** a new report, with context for a maintainer.](https://dusk.bot/routines/github-issue-triage)
- [**see which github pull requests still need your review** the reviews that still have your name on them.](https://dusk.bot/routines/github-pr-review-reminder)
- [**write the github issue comment that moves things along** the right comment on the right issue.](https://dusk.bot/integrations/github/create-an-issue-comment)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
