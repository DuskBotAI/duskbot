---
title: "List GitHub issues with AI by label, owner or milestone"
description: "Filter a GitHub repository's issues by labels, assignee, milestone or update time. Have a bot separate pull requests and report without editing the queue."
url: https://dusk.bot/integrations/github/list-repository-issues
---

# get a github issue list with the filters you mean

**walk into the handover knowing which issues still need an owner.** give the bot a github repository and narrow it by label, assignee, milestone or recent updates.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/github/list-repository-issues#how-made)

it brings the matching work here without editing the queue. github includes pull requests too, so ask for those in a separate list.

## where it helps

- find unassigned accessibility reports before deciding who can help
- list a teammate’s issues before a coverage handover
- collect a milestone’s work without moving or reprioritising it
- find closed issues that picked up fresh activity this week
- find issues that mention a teammate before they hand over the area

## the short version

**get the queue down to the work you can act on.** name the assignee, label, milestone or state you need. the bot can find a milestone's number from its name.

'updated since monday' includes older issues with new activity. use opening dates when you want new issues. long lists arrive in batches of up to 100; have the bot reach the end before counting.

searching across repositories or by wording? [search issues and pull requests](https://dusk.bot/integrations/github/search-issues-and-pull-requests) fits better. found an untagged one? [add labels](https://dusk.bot/integrations/github/add-labels-to-an-issue) after you agree.

## step by step

1. connect github with **read only** for a report that changes nothing
2. paste the repo link and name the label, person or milestone
3. read the filters beside the first result and find the separate pull request list
4. schedule the report, then pause it when the staffing question ends

## send this to your bot

paste this into a chat with your bot

```
every wednesday at 11, list open, unassigned issues labelled accessibility in hazelpoint/atlas-desk. finish every result batch. keep pull requests separate. show issue numbers, titles and the filters you used here. report any batch you could not read. if no issues match, say so. never assign people, add labels or close anything.
```

**when**

wednesdays at 11:00

**needs**

github connected; read only repository access

what comes back looks like this (an example)

```
hazelpoint/atlas-desk
filters: open, unassigned, accessibility
#118 keyboard focus missing on search
#126 chart labels need text alternatives
pull requests excluded from the issue count.
```

## what can go wrong

- **pull requests can inflate the count.** ask for separate lists.
- **old work can come back to life.** use updated for recent activity, opened for newly filed issues.
- **repo names can repeat.** paste the full github link.

## permissions and asking first

dusk bot counts **List repository issues** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions GitHub asks for to run it: `repo`.

## inputs

| input | required | what it is |
| --- | --- | --- |
| `repo` | yes | REQUIRED. |
| `owner` | yes | REQUIRED. |
| `page` | no | Page number for the set of results. |
| `sort` | no | The field to sort the results by. |
| `type` | no | Filter issues by type name. |
| `since` | no | Filters issues to include only those updated at or after the specified time. |

from composio's catalog for GitHub (action `GITHUB_LIST_REPOSITORY_ISSUES`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## more a bot can do in GitHub

- [search issues and pull requests](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [add labels to an issue](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [close an issue](https://dusk.bot/integrations/github/close-an-issue)
- [add an issue comment](https://dusk.bot/integrations/github/create-an-issue-comment)
- [get a pull request](https://dusk.bot/integrations/github/get-a-pull-request)
- [create an issue](https://dusk.bot/integrations/github/create-an-issue)

[everything a bot can do in GitHub](https://dusk.bot/integrations/github)

## try it in 2 minutes

1. connect github with read only
2. paste one repository link
3. ask for open issues with one exact label
4. read the filters beside the issue count

a count without its filters is a number you cannot plan around.

## what it looks like

before

```
ulla wants unassigned bug reports in wexcombe/site.
the repository has 260 open items.
```

after the bot

```
filter: open, label bug, no assignee
batches read: 2
issues: 41
pull requests listed apart: 3
```

an illustration with made-up names and numbers.

## mistakes people make

**counting pull requests as unresolved reports**

ask for issues and pull requests in separate groups.

**asking for new issues with an update filter**

say whether you mean opening dates or recent activity.

**trusting the default batch as the whole list**

a batch holds 30 unless the bot asks for up to 100. ask it to fetch every page before it counts.

## questions

### can it show only issues nobody owns?

**yes, unassigned is a supported filter.** add a label or milestone to keep the list short.

### why are old issues appearing in my weekly list?

**someone touched them this week.** the update filter includes old issues with new activity during your chosen week.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, GitHub toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/github), checked 12 november 2026

## read next

- [**triage a github issue when it opens** a new report, with context for a maintainer.](https://dusk.bot/routines/github-issue-triage)
- [**a github bot that reads the work before you weigh in** issues and pull requests, with context.](https://dusk.bot/integrations/github)
- [**see which github pull requests still need your review** the reviews that still have your name on them.](https://dusk.bot/routines/github-pr-review-reminder)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**close a specific github issue after you confirm the outcome** close the issue for the reason you chose.](https://dusk.bot/integrations/github/close-an-issue)
- [**write the github issue comment that moves things along** the right comment on the right issue.](https://dusk.bot/integrations/github/create-an-issue-comment)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
