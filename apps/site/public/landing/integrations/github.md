---
title: "How to connect Claude to GitHub and review pull requests"
description: "Connect Claude to a GitHub repository, find missing private repos and get @claude to reply. Copy read-only routines for issues, reviews and release notes."
url: https://dusk.bot/integrations/github
---

# how do i use claude with github?

in claude chat, choose **+**, then **Add from GitHub** to pick a repository. [5] for pull requests, use claude code’s github plugin on pro ($20 a month). [6] [7]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/github#how-made)

a claude project syncs file names and contents from one branch. it leaves out pull requests and commit history. [5] to ask `@claude` for a fix in a github comment, set up the claude code github action. [8]

## what a bot can do in GitHub

**in claude chat, search for your repository by name or paste its link.** sign in on github if prompted. select **Add repository** and send your question. [5]

```
where do we decide how many times to retry a failed upload?
show me the file and the test that covers the last attempt.
if you can’t find a test, say which files you looked at.
```

looking for dusk bot on github? [read the code](https://github.com/DuskBotAI/duskbot) or [browse releases](https://github.com/DuskBotAI/duskbot/releases). dusk bot is [source-available](https://dusk.bot/license). [9]

### which github integration do i need?

| what you need | where to start | how it works |
| --- | --- | --- |
| a fresh copy of selected files | a claude project | under project knowledge, click **+**, choose **GitHub** and select the files. use **Sync now** after a change. [5] |
| issues and reviews in claude code | [github plugin](https://claude.com/marketplace/plugins/github) | connect your github account. the plugin uses github’s own mcp server. [7] |
| a code change from a github comment | claude code github action | [enable the mentions workflow](https://dusk.bot/integrations/github#how-do-i-get-claude-to-respond-on-github), then tag `@claude` in the issue. [8] |
| a weekly list of stalled reviews | dusk bot | give the bot read-only access to github and schedule a report in chat. [1] [2] |

dusk bot is a desktop app for running ai bots. **a new bot with write access can post github comments without asking.** the table and setup steps below assume you’ve set **Sending on your behalf** to **Ask every time**. [3]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search issues and pull requests | read | try `repo:owner/repo is:issue timeout`. switch to `is:pr` to look for a fix |
| List repository issues | read | exclude pull requests before counting issues. the list includes both. [10] |
| Get an issue | read | read the steps that triggered the error |
| Get issue comments | read | look for a workaround or a later correction from the reporter |
| Get a pull request | read | open the exact change by owner, repository and pull request number |
| List pull requests files | read | see whether the author changed the test as well as the code |
| List reviews for a pull request | read | read submitted reviews in order. the first one can be out of date |
| List commits on a pull request | read | look for a fix the author pushed after the last review |
| List commits | read | draft release notes from commit messages. this action defaults to 1 commit per page. ask for 100 and follow every page |
| Add labels to an issue | change | apply an agreed label such as `needs-reproduction` |
| Close an issue | change | close an issue with the reason `completed` or `not_planned`. add an explanation separately |
| Create an issue comment | send: emails wait for your yes, the rest can go out alone | post a question on an issue or pull request. choose **Ask every time** to see it before it goes out |

composio, the connection service behind dusk bot's apps, lists **905 GitHub actions** (version 20261104_00, read 12 november 2026 [15]). dusk bot treats 474 as reads, 13 as sends and 418 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create an issue comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [github](https://dusk.bot/mcp/github), [supabase](https://dusk.bot/integrations/supabase), [gitlab merge request digest](https://dusk.bot/routines/gitlab-merge-request-digest), [is github down right now?](https://dusk.bot/status/github)

## more things a bot can do in GitHub

- [add labels to an issue](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [create an issue](https://dusk.bot/integrations/github/create-an-issue)
- [search issues and pull requests](https://dusk.bot/integrations/github/search-issues-and-pull-requests)

## connect GitHub

1. open **Connected apps** in the sidebar.
2. pick GitHub and sign in on GitHub's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your GitHub.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**choose Connect apps in dusk bot, then github.** link your own composio account and sign in on github’s site. select the bot and set github to **read only**. [1] a pasted github token skips that setting and the sending rules below.

paste a pull request link. ask “what did the last reviewer request? show me any later commit that addresses it.” open the review to verify the answer. read the first few reports before allowing changes.

## routines to copy

**these routines only need read access to github.** replace `owner/repo` with the owner and repository from your github link. send the message in dusk bot. the schedule card shows the next run. to try it now, open the routine in the bot’s side panel and choose **Run now**. [2]

### has anyone reported this bug before?

```
every 30 minutes, look for new issues in owner/repo. exclude pull requests. search older issues for the same error and compare the steps to reproduce it. link possible matches here and flag weak evidence. list any missing steps. stay quiet if there are no new issues. don't label, assign, close or comment.
```

every 30 minutes · possible duplicates and missing details for [issue triage](https://dusk.bot/routines/github-issue-triage)

### who needs to reply on each pull request?

```
every tuesday at 10 am, read open pull requests in owner/repo. compare reviews with later commits and changed files. group them here by waiting for the author, waiting for a reviewer or unclear. link the review behind each choice. if none need attention, say so. leave github unchanged.
```

tuesdays at 10:00 · a [review list](https://dusk.bot/routines/github-pr-review-reminder) with the next step for each change

### what belongs in this week’s release notes?

```
every thursday at 3 pm, read commits on the default branch of owner/repo since monday. fetch 100 per page and follow every page. draft release notes here. separate fixes from additions. link the commits. flag unclear effects on customers. if there are no commits, say so. don't create a tag or publish a release.
```

thursdays at 15:00 · an unpublished draft in chat

## what it asks you first

**Ask every time** covers github comments. it doesn’t cover closing an issue. dusk bot treats the comment as a send and the closure as a change. [3]

- **connected apps with no sending rule.** a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]
- **changes.** on **Full access**, a bot with the right permissions can label, assign or close issues without asking. it can also merge pull requests and submit reviews. choose **Ask for approval** to review these too. you can also tell a routine “ask me before you change anything.” [3]
- **browser clicks.** sending rules cover the connection. if the bot clicks a comment button on github’s website, the comment can go through without a prompt. [3]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

in dusk bot, Ask for approval covers issue changes. Ask every time covers comments sent through the github connection.

## what it cannot do

- **change github through a read-only connection.** dusk bot blocks writes before they reach github. you can also allow only the actions you choose. [1]
- **prove a test passed by reading a change.** these routines read the list of changed files, reviews and commit messages. they don’t run the code or reproduce the bug.
- **run locally while your computer sleeps or dusk bot is closed.** on your return, a routine less than 12 hours late runs once. dusk bot skips older runs. dusk cloud wakes for scheduled work even with your laptop off. [2] [11]

## how do i get @claude to respond on github?

**enable the mentions workflow in github actions.** you need admin access to the repository for setup. [8]

1. sign in to the github cli with `gh auth login`. open claude code in the repository and run `/install-github-app`.
2. give the [claude github app](https://github.com/apps/claude) access to that repository. choose **Set up GitHub Actions workflows** and keep `@claude` mentions selected.
3. choose a claude subscription token or an api key. review the changes, then create and merge the setup pull request. [8]
4. test it with the comment `@claude which test covers a failed upload?` on an issue.

no reply? by default, the person commenting needs write access. make sure the workflow is enabled and the repository has the matching secret. use `@claude` as a word on its own. [8]

see also: [gitlab](https://dusk.bot/integrations/gitlab)

## why can’t claude see my private github repository?

**your organisation may require single sign-on even when claude shows github as connected.** if only one repository is missing, ask a github admin to grant the claude app access to it. [5]

if all its private repositories are missing, open [github’s application settings](https://github.com/settings/applications) and select **Claude**. under **Organization access**, choose **Grant**. if you see **Request**, an admin needs to approve it. reconnecting github in claude won’t grant that access. [5]

## how much does it cost to use claude with github?

**claude’s $0 plan includes web connectors.** individual plans with claude code start at $20 a month for pro. [6] [12]

the claude code github action uses github actions minutes on github’s runners. a subscription token draws on your claude plan. an api key puts usage on your api bill. [8]

dusk bot costs $0 for personal use on your own computer. for work, you pay for a license and your ai plan separately. [13] if you already have claude pro, the license adds $12 a month. [6] [13]

```
claude pro                 $20
dusk bot work license    + $12
monthly total              $32
```

## does the author still owe the reviewer a test?

**the author added the test. the review alone doesn’t tell us whether it passed.**

pull request #84

```
09:10 · keiko requested changes
please test a second upload after a timeout.

10:25 · the author added that test in upload.test.ts
```

review note in chat

```
ask the author for the result of the retry test. keiko’s review came before the latest commit.
```

an illustration with made-up names and numbers.

## questions

### can i use chatgpt instead of claude for github?

yes. in dusk bot, choose chatgpt for the bot and connect github separately. [1] you can switch models later without losing the bot’s chats, files or memory. [4]

### can a new github issue start a routine?

yes. claude code cloud tasks can start when an issue opens. github triggers are in research preview. [14] a new dusk bot installation gets no github events by default. ask the bot to look for issues every 30 minutes instead. [2]

### do i need to set up a github mcp server to use dusk bot?

no. connect github with your own composio account. if you prefer an mcp server, add one you trust under **Plugins**, **MCP servers**. [1] the read-only setting and sending rules don’t cover that server or a pasted github token.

### which issue should i work on first if github and linear disagree?

if your team sets priority in [linear](https://dusk.bot/integrations/linear), use that order. ask for the github issue and any [slack discussion](https://dusk.bot/integrations/slack) alongside it. have the bot link each source and flag any disagreement for the team.

## sources

1. [dusk bot docs, files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs, routines](https://dusk.bot/docs/routines)
3. [dusk bot docs, permissions and sends](https://dusk.bot/docs/computer)
4. [dusk bot docs, bots](https://dusk.bot/docs/bots)
5. [anthropic, using github in claude chats and projects](https://support.claude.com/en/articles/10167454-use-the-github-integration), checked 28 december 2026
6. [anthropic, claude plans and pricing](https://claude.com/pricing), checked 28 december 2026
7. [anthropic, the github plugin for claude code](https://claude.com/marketplace/plugins/github), checked 28 december 2026
8. [anthropic, claude code github actions](https://code.claude.com/docs/en/github-actions), checked 28 december 2026
9. [dusk bot license](https://dusk.bot/license)
10. [github, listing issues and identifying pull requests](https://docs.github.com/en/rest/issues/issues?apiVersion=2022-11-28), checked 28 december 2026
11. [dusk bot docs, how dusk cloud works](https://dusk.bot/docs/dusk-cloud)
12. [anthropic, web connectors in claude](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 28 december 2026
13. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
14. [anthropic, github events for claude code cloud tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
15. [composio, GitHub toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/github), checked 12 november 2026

## read next

- [**triage bug reports before they reach an engineer** give the engineer a better starting point.](https://dusk.bot/use-cases/bug-triage)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**a jira bot that shows what changed in your sprint** read the issue history before the verdict.](https://dusk.bot/integrations/jira)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**how do i use ai to label gmail messages in bulk?** archive the notices. keep the replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
