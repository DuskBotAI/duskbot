---
title: "Copilot CLI vs Claude Code for the same terminal tasks"
description: "Compare GitHub Copilot CLI and Claude Code commands for the same jobs. See who approves edits, which branch you get and what scripts return."
url: https://dusk.bot/vs/copilot-cli-vs-claude-code
---

# github copilot cli vs claude code

pick copilot cli to work from github issues or switch between claude and gpt. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/vs/copilot-cli-vs-claude-code#how-made)

pick claude code to find a past session by pull request number or require specific fields in a script's reply. [2] [17] both can edit several files and run shell commands from your terminal. [11] [12]

## the short version

### pick copilot cli if

- you want github code search ready when you sign in, provided your account allows mcp. [1]
- you want a second working directory that starts at your current commit by default. [1]
- you need a local shell sandbox on a supported windows 11 machine without wsl. [13] [14]

### pick claude code if

- you want to reopen the conversation that produced a pull request. [2]
- you want new worktrees to start from the remote default branch while you work on a feature. [9]
- your script needs a reply that follows a json schema and a limit on how many turns claude takes. [2] [17]

## which commands do the same job in each tool?

|  | Copilot CLI | Claude Code |
| --- | --- | --- |
| sign in from the shell [1] [2] | `copilot login` | `claude auth login` |
| start a conversation [1] [2] | `copilot` | `claude` |
| start in plan mode [1] [2] | `copilot --plan` | `claude --permission-mode plan` |
| choose a model inside a session [7] [4] | `/model` | `/model` |
| see mcp connections inside a session [1] [4] | `/mcp list` | `/mcp` |
| pick a previous conversation [1] [2] | `copilot --resume` | `claude --resume` |
| resume a session named checkout [1] [2] | `copilot --resume=checkout` | `claude --resume checkout` |
| continue the most recent match [1] [2] | `copilot --continue` | `claude --continue` |
| open a separate git worktree [1] [9] | `copilot --worktree=review` | `claude --worktree review` |
| limit built-in tools to reading files [1] [2] | `copilot --available-tools=view` | `claude --tools Read` |
| see usage inside a session [1] [25] | `/usage` | `/usage` |
| see the installed version [1] [2] | `copilot version` | `claude --version` |

## does choosing claude in copilot cli give me claude code?

**no. you change the model and keep copilot's tools, permissions and billing.** [3] [11]

all github copilot plans include the cli. if work provides your account, your organization must enable copilot cli. [5] claude code accepts a pro, max, ultra, team or enterprise account, a claude console account or a supported cloud provider. [6] see [claude code vs github copilot](https://dusk.bot/ai-plans/claude-code-vs-github-copilot) if you're choosing a subscription.

in copilot, enter `/model` and press Shift+Tab to group models by maker. your plan and organization decide which ones appear. [7] the choice lasts for that session. in claude code, `/model` saves your choice for future sessions. press s on a model to use it for this session alone. [1] [4]

copilot also accepts your own provider, including ollama. the model needs streaming and tool calls. [3] anthropic doesn't support routing claude code to other makers' models. [8] compare [codex and copilot](https://dusk.bot/vs/codex-vs-copilot) for gpt or [claude code and opencode](https://dusk.bot/ai-plans/claude-code-vs-opencode) for a choice of providers.

see also: [github copilot pricing](https://dusk.bot/ai-plans/github-copilot)

## can both tools read the same project instructions?

**yes. put shared instructions in `AGENTS.md` at the repository root.** copilot also reads `CLAUDE.md`, `.claude/rules/` and `.github/copilot-instructions.md` together. [1]

claude code gained direct `AGENTS.md` support in v2.1.277. [10] by default, a project `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` in your folder or above it takes precedence. [10]

if copilot knows your test command and claude doesn't, open `/config` inside claude code. choose `Project instructions` and set it to `claude-md-and-agents-md`. [10] if that setting is missing, put `@AGENTS.md` on its own line in the adjacent `CLAUDE.md` file. [10]

to see which instruction files copilot found, run this in your project shell. [1]

```
copilot instruction list
```

keep the test command in one place so the [two instruction files](https://dusk.bot/guides/claude-md-vs-agents-md) can't disagree.

see also: [github copilot vs microsoft copilot](https://dusk.bot/vs/github-copilot-vs-microsoft-copilot)

## which one asks before editing my files?

**choose manual approval in either tool if you want to review edits yourself.** copilot can start in manual or assisted mode when neither you nor an administrator sets a preference. [30]

copilot generally allows reads. in assisted mode, a model can approve other requests it considers safe. [11] enter these commands one at a time inside copilot to see the current mode and switch to manual. [11]

```
/permissions show
/permissions manual
```

copilot can remember an approval for the whole repository. choose `Yes` for a single command if you want another prompt next time. [3] [11]

from v2.1.283, claude code starts eligible interactive terminal sessions in auto mode. [12] a model reviews actions and edits can go ahead without you. unsupported models fall back to manual. [12] to start in manual, run this in your shell. [2]

```
claude --permission-mode default
```

for a review, use the reading tools in the table. keep a separate backup of uncommitted work. reserve blanket approvals for a disposable container with no internet access. [3] [12]

you risk losing the only copy of a file for good. either tool can run commands and delete files without asking if you use copilot's `--allow-all-tools` or claude's `--dangerously-skip-permissions`. [3] [2]

## can i sandbox shell commands on windows?

**copilot supports a native windows 11 sandbox. claude code needs wsl2 for its shell sandbox**. [13] [14]

both tools also run directly on windows. [5] [26]

copilot needs windows 11 25h2 with `KB5124010` or later, or 26h1 with `KB5124006` or later. the machine must support the `BaseContainer` tier. [13]

both local shell sandboxes start off unless settings turn them on. [15] [27]

- **copilot.** enter `/sandbox enable` inside the cli. outbound connections stay on by default. open `/sandbox`, press Tab to reach `Network`, then turn off `Allow outbound connections`. [13] the sandbox also covers local mcp servers by default. [15]
- **claude code.** enter `/sandbox`, open `Mode` and choose `Sandbox commands, with regular permissions`. [16] on linux and wsl2, install `bubblewrap` and `socat` first. [16] manual mode asks before connecting to a new host. local mcp servers and built-in file edits sit outside the [shell sandbox](https://dusk.bot/guides/claude-code-sandbox). [14]

## why did a second session miss my latest commit?

**copilot starts a new worktree at your current commit. claude code starts at the remote default branch.** [1] [9]

say you committed a fix on `checkout` and haven't merged it into `main`. the copilot worktree command in the table starts with that fix. the claude command starts without it if `main` is the default branch. [1] [9]

to include your local commits, set `worktree.baseRef` to `"head"` in claude code. [9] to start copilot from the remote default branch instead, set `worktreeBaseRef` to `"defaultBranch"`. [1]

for a review, you may only need subagents. each one makes its own model requests and can use more of your allowance. [18] [19] prefix a copilot prompt with `/fleet` to let it divide independent tasks. [19] in claude code, ask a subagent to trace checkout retries while another looks for missing tests. each gets its own conversation context. [18]

## can i swap copilot and claude in a shell script?

**both accept `-p` and exit after answering. their json output needs different handling.** [1] [17]

copilot uses ai credits for the prompt. claude counts usage against your plan or bills your api account. [3] [25] run either example in the shell of a trusted project with a `package.json` file.

for copilot cli, read one json object per line. [31]

```
copilot -p "list the test scripts in package.json" --available-tools=view --output-format=json
```

for claude code, read the `result` field from the json response. [17] the extra deny rule excludes mcp tools because `--tools` controls built-in tools alone. [2]

```
claude -p "list the test scripts in package.json" --output-format json --tools Read --disallowedTools "mcp__*"
```

if your script expects an array of test names, give claude a schema with `--json-schema`. read `structured_output` and handle a missing field before using it. claude can finish without returning a valid structured reply. [17]

## how we checked

we read github's and anthropic's command references and setup guides on 29 december 2026. we compared local terminal sessions with no personal overrides. the table pairs commands by job. the makers describe what each command does, but they don't tell you which tool will write a better fix for your repository.

## questions

### why does --continue open a different conversation?

copilot looks for your repository and branch first. it can fall back to the repository, the working directory and finally your most recent session anywhere. [1] claude looks in the current directory and skips ordinary `-p` sessions when you resume interactively. [2] use `--resume` to pick the conversation yourself. [1] [2]

### how do i get back to a github pull request?

inside copilot, enter `/pr view` for the current branch. [1] if github tools are missing, enter `/mcp list` and look for `github-mcp-server`. an organization can disable it. [1] in your shell, `claude --from-pr 123` lists conversations linked to pull request 123. claude links the session automatically when it creates the pull request. [2]

### can either tool undo a change after i've edited the file myself?

copilot skips a file if your later edits changed what it last wrote. [29] claude's code restore can discard your later edits to a file it tracked. save a copy before using `/rewind`. claude can't restore a file that only shell commands changed. [28]

### where do my chats go, and can the makers train on them?

copilot keeps local sessions in `~/.copilot/session-state/` and normally syncs them to github. use `--sync-session=off` for one run. earlier uploads remain. [20] [1] on individual plans, github may train on interactions. under `Copilot settings`, set `Allow GitHub to use my data for AI model training` to `Disabled`. [22]

claude saves transcripts under `~/.claude/projects/`. [21] anthropic trains on consumer conversations when you allow model improvement. commercial accounts exclude training unless the customer opts in. [23]

telemetry has separate controls. copilot's `--disable-client-telemetry` applies to one run and leaves server collection on. [24] claude accepts `DISABLE_TELEMETRY=1` for usage metrics and `DISABLE_ERROR_REPORTING=1` for error reports. [23]

## sources

1. [github copilot cli command reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference), checked 29 december 2026
2. [claude code cli commands and flags](https://code.claude.com/docs/en/cli-reference), checked 29 december 2026
3. [github copilot cli modes, models and github tasks](https://docs.github.com/en/copilot/concepts/agents/copilot-cli/about-copilot-cli), checked 29 december 2026
4. [claude code interactive commands](https://code.claude.com/docs/en/commands), checked 29 december 2026
5. [copilot cli installation and account requirements](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli), checked 29 december 2026
6. [claude code quickstart and account options](https://code.claude.com/docs/en/quickstart), checked 29 december 2026
7. [choosing a model in copilot cli](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/choose-a-model), checked 29 december 2026
8. [anthropic's model support through gateways](https://code.claude.com/docs/en/llm-gateway), checked 29 december 2026
9. [claude code worktrees and starting branches](https://code.claude.com/docs/en/worktrees), checked 29 december 2026
10. [claude code project instructions and file precedence](https://code.claude.com/docs/en/memory), checked 29 december 2026
11. [allowing and denying tools in copilot cli](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/allowing-tools), checked 29 december 2026
12. [claude code permission modes and starting defaults](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
13. [copilot local sandbox settings and windows requirements](https://docs.github.com/en/copilot/how-tos/cloud-and-local-sandboxes/configuring-local-sandbox-settings), checked 29 december 2026
14. [claude code shell sandbox coverage and limits](https://code.claude.com/docs/en/sandboxing), checked 29 december 2026
15. [github copilot local sandbox defaults](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/about-cloud-and-local-sandboxes), checked 29 december 2026
16. [claude code sandbox setup and dependencies](https://code.claude.com/docs/en/sandbox-setup), checked 29 december 2026
17. [claude code scripts and structured output](https://code.claude.com/docs/en/headless), checked 29 december 2026
18. [claude code subagents and usage](https://code.claude.com/docs/en/sub-agents), checked 29 december 2026
19. [copilot fleet mode and subagent usage](https://docs.github.com/en/copilot/concepts/agent-capabilities/choosing-and-delegating-agent-work/delegating-and-parallelizing-work-with-agents), checked 29 december 2026
20. [github copilot session storage and syncing](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/session-data), checked 29 december 2026
21. [claude code session history and transcripts](https://code.claude.com/docs/en/sessions), checked 29 december 2026
22. [github copilot personal model training settings](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies), checked 29 december 2026
23. [claude code data use, training and telemetry](https://code.claude.com/docs/en/data-usage), checked 29 december 2026
24. [copilot cli telemetry controls](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/configure-copilot-cli), checked 29 december 2026
25. [claude code usage and api costs](https://code.claude.com/docs/en/costs), checked 29 december 2026
26. [claude code on native windows and wsl](https://code.claude.com/docs/en/setup), checked 29 december 2026
27. [claude code settings and sandbox defaults](https://code.claude.com/docs/en/settings-reference), checked 29 december 2026
28. [claude code rewind and file recovery limits](https://code.claude.com/docs/en/checkpointing), checked 29 december 2026
29. [copilot cli rollback and skipped files](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/roll-back-changes), checked 29 december 2026
30. [copilot cli permission defaults](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-config-dir-reference), checked 29 december 2026
31. [copilot cli programmatic output](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-programmatic-reference), checked 29 december 2026

## read next

- [**what's the best ai for programming?** count the fixes you have to make.](https://dusk.bot/guides/best-ai-for-programming)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**devin vs claude code** count the time you spend reviewing the fix.](https://dusk.bot/vs/devin-vs-claude-code)
- [**grok build cli vs claude code** which edits you can undo and who pays.](https://dusk.bot/vs/grok-build-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
