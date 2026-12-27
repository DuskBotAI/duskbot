---
title: "GitLab bot for merge reviews and failed pipeline jobs"
description: "Find the review thread, blocking dependency or failed job behind a GitLab merge request. Copy routines that return evidence without touching the branch."
url: https://dusk.bot/integrations/gitlab
---

# which gitlab merge request needs a reviewer?

**find the thread holding up a merge before you ask someone to review it again.**

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/gitlab#how-made)

a gitlab bot in dusk can read open merge requests, their discussions and the jobs behind a failed pipeline. give it a project and target branch. ask for the request number and the next decision in your chat.

## what a bot can do in GitLab

**start at the merge request and follow the evidence.** a reviewer can answer a design question. a failed test needs someone to read the trace. these actions help you tell which job comes next.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get Project Merge Requests | read | find open requests aimed at the release branch |
| List Merge Request Discussions | read | read the follow-up under a reviewer’s original question |
| List Merge Request Dependencies | read | find another request that must land first |
| Get Merge Request Approvals | read | see who has already approved the change |
| List Project Pipelines | read | find failed pipelines for the branch under review |
| List Pipeline Jobs | read | pick out the failed job within a pipeline |
| Get Job Trace | read | read the failing command and its error |

composio, the connection service behind dusk bot's apps, lists **317 GitLab actions** (version 20261116_00, read 20 november 2026 [4]). dusk bot treats 158 as reads, 9 as sends and 150 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create commit comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [gitlab merge request digest](https://dusk.bot/routines/gitlab-merge-request-digest)

## connect GitLab

1. open **Connected apps** in the sidebar.
2. pick GitLab and sign in on GitLab's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your GitLab.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**give the review bot a project it can read.** sign in to gitlab from connected apps. choose the bot, grant reading access and tell it the target branch. try one open request by number before asking it to cover the whole branch.

## routines to copy

**pick the question your release meeting keeps circling back to.** each message leaves the answer in dusk chat. none needs permission to approve code or retry a job.

### questions left in review

```
every weekday at 10, read open merge requests targeting our release branch. find reviewer questions with no answer later in the discussion. give me the request number and the question here. skip drafts and resolved threads.
```

weekdays at 10 · a reading list for the next review session

### first error in the job

```
at 3 each weekday, find the latest failed pipeline on our default branch. open the failed jobs and read their traces. list the job names and the first relevant error for each here. leave out environment values. never retry a job.
```

weekdays at 3 pm · job ids and errors to investigate

### merge order

```
every thursday at noon, list the open requests targeting our release branch. follow their recorded dependencies. show which request needs to land before which other one. flag any dependency you cannot see. leave the merge buttons to me.
```

thursdays at noon · a proposed merge order with any missing dependencies

see also: [github](https://dusk.bot/integrations/github)

## what it asks you first

**leave approval, merge and retry off the action list.** these actions change gitlab and can run without a send prompt. keep reviews read only. if you enable a change later, write “ask me before you change anything” into that routine. replying to a discussion counts as a send.

a new bot starts on **Full access**, where replies and comments can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

## what it cannot do

- **see a private blocker through its dependent request.** gitlab omits the blocking request details when your account lacks access.
- **tell which approval rule passed from the approver list alone.** rule-level approval state needs gitlab premium or ultimate.
- **start on a gitlab event through this connector.** use a schedule for review rounds.

## when to stay in gitlab

**keep merge decisions with the people who own the branch.** if you only need to approve one change, open its diff in gitlab. use the bot when the answer spans several discussions or a pipeline trace you would otherwise have to track down.

## what it looks like

a fictional example.

before

```
martin cole opens a release request with an approval and a failing pipeline. the reviewer already answered the design question.
```

after the bot

```
next stop: the package job. the trace says the manifest is missing. no further review request yet.
```

an illustration with made-up names and numbers.

## questions

### can i read reviews across a whole release branch?

**yes. name the project and target branch.** ask the bot to follow every results page before it reports an empty queue.

### does a failed job trace explain the cause?

**it gives you the error the job printed.** ask the bot to quote that line and label any proposed cause as a guess.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending permissions](https://dusk.bot/docs/computer)
4. [composio, GitLab toolkit (catalog version 20261116_00)](https://docs.composio.dev/toolkits/gitlab), checked 20 november 2026

## read next

- [**triage bug reports before they reach an engineer** give the engineer a better starting point.](https://dusk.bot/use-cases/bug-triage)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
