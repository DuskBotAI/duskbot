---
title: "Check a GitHub pull request with AI from its link"
description: "Paste a GitHub pull request link and get the title, status and purpose in plain words. Keep access read only; fetch files and reviews when you need them."
url: https://dusk.bot/integrations/github/get-a-pull-request
---

# read one github pull request before the next decision

**walk into standup knowing what the pr does.** paste the github link and a bot reads the pull request into plain words.

by [the dusk bot team](https://dusk.bot/about) · checked 27 november 2026 · [how we made this](https://dusk.bot/integrations/github/get-a-pull-request#how-made)

the link gives it the repository owner, name and request number. you get the returned details without changing the pr. fetch changed files, reviews and test results separately when you're deciding whether to merge.

## what it does

**get the point of the pr before opening another tab.** this action reads a known pull request. the bot takes the owner, repository and number from its link. it goes straight there rather than searching for a likely match.

ask what changed, why the author wants it and whether the pr is still open. use separate reads for changed files and reviewer comments.

want to tell the author what you think? the bot can [comment on the pull request](https://dusk.bot/integrations/github/create-an-issue-comment). no link? [search issues and pull requests](https://dusk.bot/integrations/github/search-issues-and-pull-requests) to find it.

## when you would use it

- **walk into standup knowing what the pr does.** paste the link, get three plain lines.
- **spot a pr that changed overnight.** ask for the current title, status and description beside yesterday's summary.
- **bring a non-coding teammate along.** ask for a plain explanation of the proposed change.

## try it

paste this into a chat with your bot

```
every weekday at 12, read pull request 58 in plumtree/harbor-kit while it remains open. tell me what it proposes and tell me if the title, status or description changed since yesterday. say which details you could not read. keep it read only. when it closes, tell me once and ask me to pause this routine.
```

**when**

weekdays at 12:00, while the pull request stays open

**needs**

github connected with read only access to plumtree/harbor-kit

what comes back looks like this (an example)

```
plumtree/harbor-kit #58
pull request: simplify the address form
status: open
this summary covers the pull request record.
files, reviews and test runs need separate reads.
```

## set it up

1. connect github as **read only**. include the repository you need.
2. paste the pull request link. ask the bot to confirm which pull request it found.
3. ask your question. request files or reviews separately if the decision needs them.
4. if you're following it daily, set the routine. pause it when the pull request closes.

## what it needs from you

| input | required | what it is |
| --- | --- | --- |
| `repo` | yes | The name of the repository, without the .git extension. |
| `owner` | yes | The username of the account that owns the repository. |
| `pull_number` | yes | The number that identifies the specific pull request. |

from composio's catalog for GitHub (action `GITHUB_GET_A_PULL_REQUEST`, read 12 november 2026 [4]). your bot fills these in from what you tell it.

## how dusk bot handles it

dusk bot counts **Get a pull request** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions GitHub asks for to run it: `repo`.

## where it stops

- **a number alone isn't enough.** request 58 in another repository is different work.
- **merge decisions need the files, reviews and tests.** this action reads the pull request details; it doesn't collect that evidence or run code.
- **a correct link doesn't grant access.** your connected github account must be able to open private repositories.

## more a bot can do in GitHub

- [list repository issues](https://dusk.bot/integrations/github/list-repository-issues)
- [search issues and pull requests](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [add labels to an issue](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [close an issue](https://dusk.bot/integrations/github/close-an-issue)
- [add an issue comment](https://dusk.bot/integrations/github/create-an-issue-comment)
- [create an issue](https://dusk.bot/integrations/github/create-an-issue)

[everything a bot can do in GitHub](https://dusk.bot/integrations/github)

a pr title tells you the plan. the files tell you what actually changed.

## try it in 2 minutes

1. connect github with read only access
2. copy one pull request link
3. ask for the pull request in three lines
4. ask which files, reviews and test results you still need

## what it looks like

before

```
teodor pastes github.com/solent/api/pull/44.
you have five minutes before standup.
```

after the bot

```
title: retry failed webhook calls
state: open, not merged
why: the author wants retries after timeouts
files and reviews: a separate read.
```

an illustration with made-up names and numbers.

## before making the call

- the link points to the right repository
- the summary names the pull request
- you have the changed files when the decision needs them
- reviews and tests need their own evidence

## mistakes people make

**asking about '#58' without a repository**

paste the full link. numbers repeat across repositories.

**reading 'open' as 'ready to merge'**

look at files, reviews and test results before deciding.

## questions

### can i give it just the pull request url?

**yes, use the normal github link.** the bot takes the owner, repository and number from it. you don't need to copy those parts separately.

### will checking it also approve or merge it?

**no. this action only reads.** keep the bot read only when its job is to explain pull requests.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, GitHub toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/github), checked 12 november 2026

## read next

- [**get a github issue list with the filters you mean** the queue, narrowed to your question.](https://dusk.bot/integrations/github/list-repository-issues)
- [**a github bot that reads the work before you weigh in** issues and pull requests, with context.](https://dusk.bot/integrations/github)
- [**triage a github issue when it opens** a new report, with context for a maintainer.](https://dusk.bot/routines/github-issue-triage)
- [**see which github pull requests still need your review** the reviews that still have your name on them.](https://dusk.bot/routines/github-pr-review-reminder)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**close a specific github issue after you confirm the outcome** close the issue for the reason you chose.](https://dusk.bot/integrations/github/close-an-issue)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
