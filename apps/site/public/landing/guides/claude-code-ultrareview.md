---
title: "Claude Code ultrareview commands, cost and free runs"
description: "Run Claude Code ultrareview on a branch or pull request. See what gets uploaded, when a free run counts and how to get findings in CI."
url: https://dusk.bot/guides/claude-code-ultrareview
---

# when should i use ultrareview in claude code?

claude code ultrareview uses several cloud agents to find and reproduce bugs, typically for $5 to $25 per review after any free runs. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-ultrareview#how-made)

at the claude code prompt, type `/code-review ultra` for your branch or add a github pull request number. [1] `/ultrareview` still works as an alias. [3]

## when is a local code review enough?

start locally while you’re editing a function or fixing a known bug. a local review uses your normal plan allowance or api billing. it leaves your free ultrareviews intact. [2] [1]

save a cloud run for a change that crosses several parts of the app. a password reset that also signs out existing sessions is a good example.

type the slash commands below inside claude code. a cloud branch review uploads your repository. the managed github service charges your organization and posts comments on pull requests. [1] [8]

| what you need | which review to use | what happens |
| --- | --- | --- |
| quick feedback as you work [1] [2] | local `/code-review` | claude looks for bugs in your changes on any plan. allow seconds to a few minutes |
| one directory [2] | local `/code-review src/auth` | claude takes the path as the review target |
| a teammate’s pull request [2] [3] | local `/code-review high 1234` | you get a review at high effort in your conversation |
| a deeper pass before merging [1] | ultrareview `/code-review ultra` | agents work in parallel in the cloud and independently verify each reported bug |
| a branch that will merge into `develop` [1] | `/code-review ultra develop` | claude compares your current branch with `develop` instead of the default branch |
| a cloud review without local edits [1] | `/code-review ultra 1234` | the cloud sandbox clones the pull request from `github.com` |
| inline comments after every push [6] [7] | managed github code review | a team or enterprise owner or claude ship admin enables reviews for the repository |
| managed reviews only on request [6] [7] | github code review on `Manual` | someone with write access comments `@claude review` on the pull request to start one |

see also: [claude code vs github copilot](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)

## how much does ultrareview cost, and do free runs reset?

**pro, max and ultra get 3 free runs per account. they never reset.** [1] team and enterprise get none. the organization pays from the first review. [1]

as of 29 december 2026, anthropic lists a typical paid review at $5 to $25 per review, depending on the size of the change. [1] ultrareview remains a research preview. [1]

paid reviews use credits outside your [claude code plan allowance](https://dusk.bot/ai-plans/claude-code). claude blocks paid reviews when usage credits are off. if you can manage billing for your account, claude links you to the billing settings to turn them on. [1]

at the claude code prompt, use this command to configure usage credits. if you’re on team or enterprise without billing access, it sends a request to your admin instead. [3]

```
/usage-credits
```

the run counts when the cloud session starts. stopping it early or having it fail still costs a free run. on a paid run, you pay for the work up to that point. [1]

## how do i run ultrareview on my branch, and what gets uploaded?

**a branch review uploads more than the lines you changed.** a full clone can send the history of every branch and uncommitted edits to tracked files. untracked files stay behind. [1] [5]

- **macos, linux and wsl.** claude leaves out uncommitted edits to files named like credentials, including `.env` and `*.tfvars`. the cloud session can still get the committed versions. [5]
- **native windows.** claude uploads uncommitted edits to tracked files regardless of their names. set sensitive edits aside before launching, or review a github pull request instead. [5] [1]

inside your git repository, type this at the claude code prompt. the cloud run uses a free review or usage credits. [1]

```
/code-review ultra
```

the launch dialog shows the file and line counts, plus your remaining free runs or estimated cost. confirm if the scope looks right. claude compares your branch with the default branch, including staged and uncommitted changes. [1]

claude code introduced `/ultrareview` in v2.1.111. in v2.1.223, `/review` became an alias for the local `/code-review` command. anthropic now recommends `/code-review ultra` for the cloud review. [4] [3]

## how do i review a github pull request without posting anything?

**pass the pull request number and leave posting off.** claude gets the code from `github.com` and uploads nothing from your computer. [1]

at the claude code prompt, connect a github account that can read the repository. [1]

```
/web-setup
```

replace `1234` with the pull request number. confirm the cost or free run in the launch dialog. [1]

```
/code-review ultra 1234
```

if you want to share the findings, claude will publish one comment under your github account. in v2.1.227 or later, choose `Run and post the findings to the PR as me` in the launch dialog. the comment carries no approval. [1]

keep that session open until the findings arrive. closing it cancels the post, even if you resume the conversation later. [1]

on github enterprise server, use a branch review instead. ultrareview’s pull request mode requires `github.com`. [1]

see also: [codex auto review](https://dusk.bot/guides/codex-auto-review)

## how long does ultrareview take, and how do i stop it?

**allow 5 to 15 minutes for a typical review.** [1] keep coding in the same session. claude sends a notification with file locations and an explanation of each bug when it finishes. [1]

at the claude code prompt, open the [background task list](https://dusk.bot/guides/claude-code-tasks) and select the review to see its details. [1]

```
/tasks
```

stopping the review archives its cloud session. you get no partial findings and you lose the free run if you used one. [1] to stop anyway, select the running review in the task list and stop it there. [1]

if claude says it can’t find the session after you switched accounts, sign back into the original account. while the review is still running, resume the conversation from your shell. [1]

```
claude --resume
```

## why did claude code run a local review or refuse to start?

**start with your account and version.** at the claude code prompt, open `Settings` > `Status` with this command. [3]

```
/status
```

- **api key.** ultrareview needs a claude.ai sign-in. unset `ANTHROPIC_API_KEY` or the credential taking precedence, restart claude code and run `/login` inside it. [1]
- **team or enterprise.** [update claude code](https://dusk.bot/guides/update-claude-code) to v2.1.321 or later. earlier versions run locally. your organization also needs cloud sessions and usage credits enabled. [1]
- **amazon bedrock, google cloud’s agent platform or microsoft foundry.** the command runs locally on these providers. [1]
- **organization settings.** zero data retention, the hipaa configuration for claude code and cowork, and customer-managed encryption keys each rule out ultrareview. turning on `Allow self-hosted environments` also blocks it. [1]
- **missing feature flags.** `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` stops claude from fetching the flags ultrareview needs. [1]

if those restrictions apply, use the local review within your usual session allowance. [2]

```
/code-review
```

## how do i get ultrareview findings in ci?

**use the shell subcommand that waits for the findings.** claude code added it in v2.1.120. [4] running the slash command through `claude -p` can leave you with a cloud review running and no findings in your script. [1]

the shell subcommand accepts billing and terms without asking. on a branch with no shared history, it also accepts a review of every tracked file. use a pull request number to target that change instead. [1]

only use the trust flag below on a checkout you trust. a ci job can’t answer the trust question, so the command stops without it. [1] run this in your ci shell with the same claude.ai sign-in and credit settings as an interactive review. [1]

```
claude ultrareview 1234 --json --trust-workspace
```

read the findings from `stdout` and progress from `stderr`. exit code `0` means the review finished, even if it found bugs. `1` includes launch failures and timeouts. [1]

the default timeout is 45 minutes. the cloud review can keep running afterward. retrying starts another review and can cost another run. [1]

## questions

### can i ask ultrareview to look at one folder?

use a local review for a folder. in ultrareview, a single word can mean a base branch. a longer request such as `look at the login changes` becomes a note. the review still covers your branch. [2] [1]

if you want cleanup rather than bug reports, [claude code’s simplify command](https://dusk.bot/guides/claude-code-simplify) can target a path and apply edits. [3]

### what if my repository or diff is too large?

if the repository bundle is too large, a `github.com` pull request avoids the upload. opening a draft pull request shares the pushed changes with people who can read the repository. use that route only if you’re ready to share them. [1]

if the diff itself is too large, split the change. the default branch limits are 500 changed files and 8,000 changed lines. [1] the refusal shows the current limits. switching to a pull request won’t get around them. [1]

### why does ci say `Error: Workspace not trusted`?

claude can’t ask for folder approval in a ci job. trusting the folder allows git and claude code to run programs named in its configuration. use a branch you trust and let the cloud clone the pull request. [1]

from v2.1.309, the following shell command grants trust for one run without prompting. it also accepts the review charge or uses a free run. [1]

```
claude ultrareview 1234 --trust-workspace
```

### how do i get automatic reviews on github?

use the managed code review service on team or enterprise. it posts inline findings and bills your organization for token usage. new repositories default to reviews after every push. [6] [8]

an owner or claude ship admin opens `Organization settings` > `Claude Ship` > `Review`, turns on the switch and adds the repositories. [7]

to limit spending, open `Repositories` > `Edit` > `Review runs` and choose `Once after PR creation` or `Manual (@claude review)`. [7]

## sources

1. [anthropic’s ultrareview commands, requirements and pricing](https://code.claude.com/docs/en/ultrareview), checked 29 december 2026
2. [local code review targets, effort and billing](https://code.claude.com/docs/en/code-review-local), checked 29 december 2026
3. [claude code commands and aliases](https://code.claude.com/docs/en/commands), checked 29 december 2026
4. [claude code changelog and review command versions](https://code.claude.com/docs/en/changelog), checked 29 december 2026
5. [what claude code uploads from a local repository](https://code.claude.com/docs/en/claude-code-on-the-web), checked 29 december 2026
6. [managed github code review and plan requirements](https://code.claude.com/docs/en/code-review), checked 29 december 2026
7. [github code review setup and review frequency](https://code.claude.com/docs/en/code-review-setup), checked 29 december 2026
8. [managed code review billing and spending limits](https://code.claude.com/docs/en/code-review-costs), checked 29 december 2026

## read next

- [**how to connect github mcp to one repo** review the diff without a merge button.](https://dusk.bot/mcp/github)
- [**lovable vs claude code for building an app** one app, one github repository.](https://dusk.bot/vs/lovable-vs-claude-code)
- [**how to use the codex plugin for claude code** get a second opinion on the code.](https://dusk.bot/guides/codex-plugin-for-claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
