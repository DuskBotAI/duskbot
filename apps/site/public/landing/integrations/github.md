---
title: "GitHub AI assistant for issues, pull requests and releases"
description: "Give a bot in dusk bot a GitHub repo to follow. Get issue triage, pull request context and release notes, with clear limits on what it can change."
url: https://dusk.bot/integrations/github
---

# a github bot that reads the work before you weigh in

**walk into standup knowing why the pull request stalled.** connect github to a dusk bot for issue context, changed files and release outlines.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/github#how-made)

choose claude, chatgpt or another ai. a read-only bot brings the findings here. add labels, assignments or comments later, once you want it to act on the queue as well as read it.

## what a bot can do in GitHub

**find the workaround before asking someone to debug it again.** search earlier reports, read the issue and see what reviewers already said. these actions give the bot the context for a useful answer.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search issues and pull requests | read | look for earlier reports of the same error before calling a bug new |
| Get an issue | read | read the reproduction steps and the original report |
| Get issue comments | read | find the workaround someone already left in the comments |
| List pull requests files | read | see which files a proposed change touches |
| List reviews for a pull request | read | read reviewer feedback before summarising what is blocked |
| List commits | read | gather commit messages for a release briefing |
| Add labels to an issue | change | apply a triage label after you have agreed the rules |
| Create an issue comment | send: emails wait for your yes, the rest can go out alone | post a requested follow-up through the sending approval setting |

composio, the connection service behind dusk bot's apps, lists **905 GitHub actions** (version 20261104_00, read 12 november 2026 [5]). dusk bot treats 474 as reads, 13 as sends and 418 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create an issue comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [github review reminder](https://dusk.bot/routines/github-pr-review-reminder)

## more things a bot can do in GitHub

- [add labels to an issue](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [close an issue](https://dusk.bot/integrations/github/close-an-issue)
- [create an issue](https://dusk.bot/integrations/github/create-an-issue)
- [add an issue comment](https://dusk.bot/integrations/github/create-an-issue-comment)
- [get a pull request](https://dusk.bot/integrations/github/get-a-pull-request)
- [list repository issues](https://dusk.bot/integrations/github/list-repository-issues)
- [search issues and pull requests](https://dusk.bot/integrations/github/search-issues-and-pull-requests)

## connect GitHub

1. open **Connected apps** in the sidebar.
2. pick GitHub and sign in on GitHub's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your GitHub.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**start with the repo you need for tomorrow's standup.** open **connected apps**, connect github and give your review bot read-only access. sign in on github's page, then name the exact owner and repository.

the catalog lists what github can do. your bot can use only the actions you allow.

## routines to copy

**get the duplicate report, stalled review or release outline before the meeting.** pick one repo and one question. these routines return findings here. read the first few results before allowing writes.

### spot a duplicate report

```
every 30 minutes, look for new issues in amberquay/widget. for each one, search earlier reports for the same error. tell me possible duplicates and missing reproduction details here. say when the evidence is thin. never label, assign, close or comment.
```

every 30 minutes · possible duplicates and missing details, with issue references

### find who a review needs next

```
every tuesday at 10, read open pull requests and reviews in amberquay/widget. group them by waiting for author, waiting for reviewer and unclear. name the review behind each choice. if none need attention, say so. leave github unchanged.
```

tuesdays at 10:00 · a review queue grouped by who needs to act

### prepare release reading

```
every thursday at 3, read commits in amberquay/widget since monday. draft a release outline here with fixes and additions separate. flag changes whose effect on customers is unclear. if no commits match, say so. never create a release or tag.
```

thursdays at 15:00 · an unpublished release outline

see also: [supabase](https://dusk.bot/integrations/supabase), [gitlab](https://dusk.bot/integrations/gitlab)

## what it asks you first

**let the bot read the queue before you let it run the queue.** comments count as sends.

a new bot starts on **Full access**, where comments can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

labels, assignments, closures, merges and submitted reviews are other app changes. they don't wait for a send card. keep review bots read only; for writes, put 'ask me before you change anything' in the routine.

## what it cannot do

- **keep merge and label tools outside a reading job.** read only blocks merges, labels and assignments before they reach github.
- **give overnight triage an awake host.** local work stops during sleep or when dusk closes; dusk cloud works with your machine off.
- **use the diff summary to decide what needs testing.** these routines gather evidence; they do not run code or reproduce the bug.

## give every report a repo boundary

**paste the full repo name so the right queue gets attention.** your github account may reach several projects. name the exact one in each routine.

explain what the labels mean before allowing label changes. if a report lacks reproduction steps, ask for them before calling the bug diagnosed.

the [issue triage routine](https://dusk.bot/routines/github-issue-triage) turns that into a recurring report.

## let each source answer its own question

**keep priority where the team plans the work.** if that's [linear](https://dusk.bot/integrations/linear), use linear for priority and github for issue and code context. a code comment shouldn't quietly rewrite the release plan.

a [slack digest](https://dusk.bot/integrations/slack) can add discussion. have the bot name the source behind each suggestion.

when sources disagree, put both in the report so the team can settle it.

## what it looks like

an invented review example, not a customer result.

before

```
ruth sees a stalled pull request and assumes it needs another reviewer.
```

after the bot

```
the bot points to the latest review asking for a failing test to be fixed. ruth follows up with the author. github stays unchanged.
```

an illustration with made-up names and numbers.

## mistakes people make

**treating a diff summary as a passing test**

ask what the bot read and what actually ran.

**giving a reader merge access**

keep the review job read only.

## questions

### can i connect claude to github without building my own bot?

**yes, connect github and pick the bot’s ai.** those choices are separate. changing ai keeps that bot’s chats and memory.

### can it close issues without asking me?

**write access can permit closure without a sending card.** stay read only for advice, or tell the routine to ask before any change.

### where does my issue triage bot run when my laptop is closed?

**local triage stops during sleep or when dusk closes.** dusk cloud gives the routine an always-on machine.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: permissions and sends](https://dusk.bot/docs/computer)
4. [dusk bot docs: bots](https://dusk.bot/docs/bots)
5. [composio, GitHub toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/github), checked 12 november 2026

## read next

- [**triage bug reports before they reach an engineer** give the engineer a better starting point.](https://dusk.bot/use-cases/bug-triage)
- [**an ai assistant for product managers with scattered context** bring the evidence to the next decision.](https://dusk.bot/for/product-managers)
- [**a jira bot that shows what changed in your sprint** read the issue history before the verdict.](https://dusk.bot/integrations/jira)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**add new airtable rows without rewriting existing records** the sign-in sheet becomes attendance rows.](https://dusk.bot/integrations/airtable/create-records)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
