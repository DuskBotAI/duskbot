---
title: "Search GitHub issues and pull requests with dusk bot"
description: "Find dusk bot’s source code on GitHub. Try a search that connects a bug report to a proposed fix, then copy a read-only routine for your repository."
url: https://dusk.bot/integrations/github/search-issues-and-pull-requests
---

# how do i search github issues and pull requests with ai?

dusk bot’s source code is on github at [DuskBotAI/duskbot](https://github.com/DuskBotAI/duskbot). to search issues with ai, connect github as **read only**. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/github/search-issues-and-pull-requests#how-made)

in the dusk bot desktop app, send your bot the repository name and exact error. ask it to compare earlier issues with proposed fixes in pull requests. start with one repository because github’s search api returns at most 1,000 results per query. [8]

## search issues and pull requests, in plain words

**for a single lookup, use github search.** paste this query to search the titles of both [issues](https://github.com/DuskBotAI/duskbot/issues) and [pull requests](https://github.com/DuskBotAI/duskbot/pulls) in dusk bot’s repository. [5]

```
repo:DuskBotAI/duskbot in:title "server voice"
```

a title search for `silent` would find [issue #786](https://github.com/DuskBotAI/duskbot/issues/786) and miss [pull request #795](https://github.com/DuskBotAI/duskbot/pull/795). both titles contain “server voice”. [6] [7]

how do you know they belong together? the pull request description says `Closes #786`. [7]

see also: [copilot vs chatgpt](https://dusk.bot/vs/copilot-vs-chatgpt)

## a routine to copy

paste this into a chat with your bot

```
every tuesday at 9 am, search larchstone-dev/atlas for "export timeout". search open issues and open pull requests separately. sort each list by most recently updated.

show both queries here. open the closest matches. does the proposed fix cover the kind of export that failed? flag unread pages and incomplete results.

don’t label, close, assign or comment on anything.
```

**when**

tuesdays at 9:00. on your computer, keep dusk bot open and the computer awake. [2]

**needs**

read-only access to github. replace `larchstone-dev/atlas` and the error message with yours.

what comes back looks like this (an example)

```
repo:larchstone-dev/atlas is:issue is:open "export timeout"
#47 reports a timeout on large scheduled exports.

repo:larchstone-dev/atlas is:pr is:open "export timeout"
#52 adds a retry for manual exports.

#52 doesn’t mention scheduled exports. i can’t tell whether it fixes #47.
```

see also: [github issue triage](https://dusk.bot/routines/github-issue-triage)

## good jobs for it

- **has anyone reported this error?** search open and closed issues before filing a duplicate. add `label:bug` if the project uses that label. [5]
- **has anyone proposed a fix?** add `linked:pr` to find issues with a closing reference like `Closes #786`. if the author left out the issue number, search open pull requests by component instead. [5]
- **which issues should i cover while a teammate is away?** use `assignee:username` for their assigned issues. `author:username` finds the ones they filed. [5]

## before it runs

dusk bot counts **Search issues and pull requests** as a read: it looks and changes nothing. a bot you allow only to read can use it.

**read only** blocks comments and other changes through this github connection. [1]

a new bot starts on **Full access**. with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to review each one first. [3]

## how to start

1. open **Connect apps** in dusk bot. connect [github](https://dusk.bot/integrations/github) and set this bot’s github access to **read only**. [1]
2. give the bot `owner/repository` and the error text. ask it to show the exact query. before calling a report a duplicate, compare the symptoms, component and affected versions.
3. to repeat the search, send the schedule in chat. try **Run now** in the bot’s side panel. edit the [routine](https://dusk.bot/docs/routines) as you narrow down the cause. [2]

![The Connect apps window in dusk bot, listing Gmail, Google Calendar, Google Drive, Slack, GitHub, Notion and more, each with a Connect button.](https://dusk.bot/art/shots/apps.webp?v=e6d21e90)

in connect apps, choose connect beside github. then choose which bot can search your repositories.

## limits worth knowing

- **github only returns results your account can read.** a search across several repositories can skip a private one without warning. [8]
- **a closed issue doesn’t tell you which version has the fix.** use `is:pr is:merged` to find merged changes. compare the release notes with the version you run. [5]

## how many results can a github search return?

**github’s search api returns up to 100 results per page and 1,000 per query.** if the bot stops at 100, ask it to fetch the next page. [8]

at 1,000, split the search by date. run it once with `created:<2026-07-01` and again with `created:>=2026-07-01`. the second search includes july 1, so there’s no gap. [5]

## more a bot can do in GitHub

- [add an issue comment](https://dusk.bot/integrations/github/create-an-issue-comment)
- [get a pull request](https://dusk.bot/integrations/github/get-a-pull-request)
- [list repository issues](https://dusk.bot/integrations/github/list-repository-issues)
- [add labels to an issue](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [close an issue](https://dusk.bot/integrations/github/close-an-issue)
- [create an issue](https://dusk.bot/integrations/github/create-an-issue)

[everything a bot can do in GitHub](https://dusk.bot/integrations/github)

## questions

### can i search only pull requests on github?

yes. add `is:pr` to your search, or ask dusk bot for pull requests only. use `is:issue` for issues alone. [5]

a github app using a user access token must search the two separately. a combined request returns error `422`. [8]

### does an empty search mean nobody reported the bug?

no. try a shorter phrase and remove `in:title` so github also searches descriptions and comments. confirm the repository name and access before widening the search. if github flags the results as incomplete, retry a narrower query. [5] [8]

### can i use chatgpt or claude to search github issues in dusk bot?

yes. choose chatgpt or claude for your bot, then connect github separately. your github account determines which private repositories the bot can search. [9] [8]

### can i use dusk bot’s github code for work?

yes, with a $12 monthly work license. [4] dusk bot is source-available under the [polyform noncommercial license](https://dusk.bot/license). personal use on your computer costs $0.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
5. [github docs: searching issues and pull requests](https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests), checked 28 december 2026
6. [github: dusk bot issue #786](https://github.com/DuskBotAI/duskbot/issues/786), checked 28 december 2026
7. [github: dusk bot pull request #795](https://github.com/DuskBotAI/duskbot/pull/795), checked 28 december 2026
8. [github docs: search api limits, timeouts and access](https://docs.github.com/en/rest/search/search), checked 28 december 2026
9. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
10. [composio, GitHub toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/github), checked 12 november 2026

## read next

- [**see which github pull requests still need your review** the reviews that still have your name on them.](https://dusk.bot/routines/github-pr-review-reminder)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**triage bug reports before they reach an engineer** give the engineer a better starting point.](https://dusk.bot/use-cases/bug-triage)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**an asana assistant for the work between tasks** find the work holding up the handoff.](https://dusk.bot/integrations/asana)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
