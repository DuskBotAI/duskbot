---
title: "Codex auto review for permissions and GitHub PRs"
description: "Set up Approve for me on desktop or in the terminal, retry a denied action and turn on automatic GitHub pull request reviews with your own rules."
url: https://dusk.bot/guides/codex-auto-review
---

# which codex auto review do you need?

for permission requests, **approve for me** is the desktop default unless a prior choice or workspace policy applies. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-auto-review#how-made)

open permissions below the message box, or run `codex --approve-for-me` for one terminal chat. [3] [8] for github pull requests, enable **review code > automatic review**. [4] on eligible plans, comment `@codex review` for one review in a connected repository with code review enabled. [4] [6]

## permission review or github code review?

| question | approve for me | automatic github review |
| --- | --- | --- |
| what it checks [1] [4] | a proposed action against your request and workspace rules | the lines changed in a pull request, using your repository's review rules |
| where to switch it on [1] [4] | desktop permissions below the message box, or the terminal's approval settings | codex settings > your repository > review code, then personal preferences |
| what it costs [1] [6] | eligible permission reviews don't count toward codex usage limits on chatgpt plans | automatic and comment-triggered reviews both count toward code review usage |
| what it can miss [1] [4] | actions that already have permission, or risks hidden in untrusted content | lower-priority issues. github comments cover only p0 and p1, the highest priorities |

see also: [codex in claude code](https://dusk.bot/guides/codex-plugin-for-claude-code)

## how do i turn on approve for me on desktop?

**you can hand off approval requests and keep the standard sandbox.** [3]

the sandbox limits which files codex can change and where commands can connect. [3] the standard workspace allows edits and commands inside your project. [2] write access can include deleting files where your operating system permits it. [9] save a copy of unfinished work first.

in the chatgpt desktop app, open the permissions control below the message box for your current chat. [3]

- **approve for me** sends eligible requests to a separate reviewer. choose **yes, allow** if prompted. [1]
- **ask for approval** sends those decisions to you. both choices use the same standard sandbox. [3]
- **full access** removes the usual file and network limits. [8] an action can then run without reaching the reviewer. [1]

codex defaults to **approve for me** on desktop unless you've already chosen a setting or a workspace approval policy applies. [3] if you want fewer interruptions, start there before [removing permission limits](https://dusk.bot/guides/codex-dangerously-skip-permissions).

## how do i enable codex auto review in the terminal?

**the terminal asks you by default unless your configuration or a managed policy chooses another reviewer.** [1]

start a chat with automatic review and the workspace-write sandbox using this command. [8]

```
codex --approve-for-me
```

according to `codex --help` (codex-cli 0.177.3 on macos), the flag covers only the chat it starts. with `codex agents` it covers the whole session. new chats then ask you again unless your configuration or a workspace policy picks the reviewer. [7]

for a lasting setting, open [your personal configuration file](https://dusk.bot/guides/codex-config-toml) at `~/.codex/config.toml` in your editor. [7] put these settings above the first bracketed heading. [10] the first keeps approval requests interactive. the second sends eligible ones to the reviewer. [2]

```
approval_policy = "on-request"
approvals_reviewer = "auto_review"
```

to take decisions back, use `approvals_reviewer = "user"` on the second line. [2] turning off approval requests altogether leaves the reviewer with nothing to decide. that's what `approval_policy = "never"` does. [1]

## what can codex do without a review?

**most actions that already have permission run without a separate review.** [1]

say you ask codex to run the tests. one test needs a package that isn't installed.

- the test command can start if your sandbox and command rules allow it. [1]
- network access starts off in the standard workspace-write sandbox. [2] if the download needs approval, the reviewer can examine the destination and why the test needs it. [1]
- a network rule that denies that destination still blocks the download. [1]

a command rule with `decision = "prompt"` can require review even inside the sandbox. [1] use that for a sensitive command you'd want someone to read every time.

the reviewer can misunderstand your request or miss a risk in untrusted content. [1] inspect the changed files yourself before relying on the result.

## what happens when auto review denies an action?

**a denial blocks the action. a timeout also blocks it, without deciding that it was unsafe.** [1]

the reviewer can block attempts to hunt for credentials, send private data to an untrusted destination, leave security protections disabled or cause irreversible damage. [1] the policy denies critical risks. high-risk actions need enough authorization from you and no matching deny rule. [2]

codex gets the reason for a denial and instructions to try a safer approach or stop and ask you. it's told not to work around the decision. [1]

for most models, the terminal stops the current turn after 3 consecutive denials or 10 in its last 50 reviews. [1] models designated for cybersecurity stop on the first denial. [1]

read the reason before allowing a retry. in the terminal, open **auto-review denials** with this command. [1]

```
/approve
```

choose one of the last 10 denials to authorize one retry of that exact action in the same context. [1] the reviewer can still refuse if policy requires it. [1]

## how much does codex auto review cost?

**chatgpt plans exclude eligible permission reviews from codex usage limits.** [1]

if you keep using codex after reaching your included limit on plus or pro, eligible requests can automatically spend credits you already have. [6]

github reviews have their own usage category. automatic reviews and reviews requested in a comment both count. [6] local code reviews go toward [general codex usage](https://dusk.bot/guides/codex-usage) instead. [6]

openai publishes no fixed price per github pull request. [6]

automatic review runs when a pull request matches your chosen trigger. [4] with automatic review off, you can pick which pull requests to review by commenting `@codex review` on each one. [4]

## how do i turn on automatic github pull request reviews?

**look for two switches named automatic review, one for the repository and one for your own pull requests.** [4]

github code review is available on chatgpt plus, pro, business, enterprise and education plans. an api key alone doesn't include it. [6] to configure automatic reviews, you need github push or admin permission for the connected repository. [4]

1. connect [your github repository](https://dusk.bot/integrations/github) to codex and open **codex settings > code review**. [4]
2. choose the repository. under **review code**, turn on **automatic review**. [4]
3. for your own pull requests, turn on **automatic review** under **personal preferences**. [4]
4. choose **review trigger** to set when the review runs. [4]

when the pull request event matches your trigger, you can leave the comment box alone. [4] findings appear on github and in **code review**. you don't need to create a cloud environment. [5]

see also: [github review reminder](https://dusk.bot/routines/github-pr-review-reminder)

## how do i get codex to review one pull request?

**post the request in a comment on the github pull request.** [4]

you need a connected repository with code review enabled and a chatgpt plus, pro, business, enterprise or education plan. [4] [6]

```
@codex review
```

codex reacts to the comment and then posts its review. [4] for a one-off concern, put the focus in the same comment. [4]

```
@codex review for issues in the database migration
```

**no reaction?** confirm that codex connects to the repository containing the pull request and that code review is on there. use the exact mention shown above. [4]

**comments work but automatic reviews don't?** revisit the repository switch and your personal preferences. compare the event on this pull request with your selected trigger. [4]

## where do i put review rules in agents.md?

**put each review rule close to the code it governs.** [4]

use the root [AGENTS.md file](https://dusk.bot/guides/codex-agents-md) for repository-wide rules. add a nested file for a particular service. codex applies both sets of relevant guidance to each changed file. [4]

for example, a payments team could put this in the refunds service's file.

```
## Code Review Rules

### refund retries

- flag a retry that could issue a second refund for the same request.
- allow a retry that retrieves the original refund and returns its result.
```

try the rule on a representative pull request. narrow it if it flags the safe case.

github reviews report only p0 and p1 issues, the highest priorities. [4] keep formatting in automated checks. review rules don't replace tests, branch protections or required approvals. [4]

## questions

### why is approve for me missing or greyed out?

available modes depend on your app version, where codex runs, local settings and your organization's requirements. [3] if you use a managed workspace, ask your admin which reviewer the workspace requires. [1]

### why does codex still ask me for permission with auto review on?

outside `codex agents`, `--approve-for-me` covers only the first chat, according to `codex --help` (codex-cli 0.177.3 on macos). for later chats, set `approvals_reviewer = "auto_review"` with `approval_policy = "on-request"` in `config.toml`. [2]

on desktop, **ask for approval** sends requests to you. [3] a workspace policy can also require manual review. [2] computer use requests for access to an app go directly to you. individual actions inside the app can separately qualify for automatic review. [1] codex can also pause for your input after the reviewer denies an action. [1]

### can i use codex auto review with an api key?

yes for local permission requests. [6] github pull request reviews require an eligible chatgpt plan. [6] api-key sessions use separate api pricing, not your chatgpt allowance. [6]

### do i use `/review` in chat or the non-interactive `codex review` command to get a github review?

to get a review posted on github, use `@codex review` in a pull request comment on a connected repository with code review enabled. [4] inside a chat, `/review` examines changes in your local git project without changing your files. [5] according to `codex --help` (codex-cli 0.177.3 on macos), `codex review` runs a code review non-interactively.

## sources

1. [openai on automatic approval reviews and denials](https://learn.chatgpt.com/docs/sandboxing/auto-review), checked 29 december 2026
2. [openai on codex sandbox and approval settings](https://learn.chatgpt.com/docs/agent-approvals-security), checked 29 december 2026
3. [openai on desktop permission modes](https://learn.chatgpt.com/docs/permission-modes), checked 29 december 2026
4. [openai on github pull request reviews and repository rules](https://learn.chatgpt.com/docs/third-party/github), checked 29 december 2026
5. [openai on local and cloud code reviews](https://learn.chatgpt.com/docs/code-review), checked 29 december 2026
6. [openai on codex pricing and code review usage](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
7. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
8. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
9. [codex permission profiles](https://learn.chatgpt.com/docs/permissions), checked 29 december 2026
10. [codex sample configuration](https://learn.chatgpt.com/docs/config-file/config-sample), checked 29 december 2026

## read next

- [**how to connect github mcp to one repo** review the diff without a merge button.](https://dusk.bot/mcp/github)
- [**when should i use ultrareview in claude code?** save the cloud review for the bigger change.](https://dusk.bot/guides/claude-code-ultrareview)
- [**how to set up codex hooks** block a command before it runs.](https://dusk.bot/guides/codex-hooks)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
