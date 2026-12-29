---
title: "Claude Code --dangerously-skip-permissions, and safer options"
description: "What claude --dangerously-skip-permissions lets through, what still asks, why it refuses root, and three safer settings that remove most prompts."
url: https://dusk.bot/guides/claude-code-dangerously-skip-permissions
---

# claude code --dangerously-skip-permissions: what it does, and safer ways

skipping permissions lets claude code edit files and run commands without asking you first.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-dangerously-skip-permissions#how-made)

the risk is that one bad command, or a trick hidden in a file it reads, runs before you see it. the flag is `--dangerously-skip-permissions`. [1] keep it for a throwaway container or virtual machine. [1] on your own laptop use auto mode: it removes most prompts, and a second model still reviews the commands. [1]

## how do i bypass permissions in claude code?

start claude code with the bypass flag as a non-root user inside the container or virtual machine. a malicious readme could trick claude into running a command you never approved. cut off its internet access if the job can run without it. [1] [9]

the commands below are from the docs, read 28 december 2026. [1] [2]

```
claude --dangerously-skip-permissions
```

on the first interactive launch, claude code asks you to accept the risk. decline and the session ends. if you continue, look for **bypass permissions on** in the status bar. [1]

if you're tired of approving every step of a bug fix, use auto mode instead. a second model reviews commands for you. it can still miss a mistake. [1]

```
claude --permission-mode auto
```

an edit to `.git/config` changes settings for your repository. because claude code protects that file, a mode that allows ordinary edits can still ask you first. [1]

| claude code mode | what runs without asking | what if claude edits .git/config? |
| --- | --- | --- |
| `bypassPermissions` [1] [7] | most edits and commands. claude still pauses for `ask` rules and deletions it flags as critical | the edit can go through immediately. a matching `deny` rule still blocks it |
| `auto` [1] | routine project edits and commands the reviewing model clears | the model decides whether to allow the edit |
| `acceptEdits` [1] | edits, moves and some deletions in your working folders | claude asks you first. it also asks before most other shell commands |
| manual (`default`) [1] [6] | project reads and some read-only commands. with sandbox auto-allow, most sandboxed bash commands too | claude asks you first |
| `plan` [1] | reads and some shell commands to explore the code | you or the reviewing model decide. if bypass is available, the edit can go through during planning |
| `dontAsk` [1] [3] | project reads, some read-only commands and tools you approved in advance | claude code blocks the edit. by default it denies calls that would prompt |

## why does claude code still ask in bypass mode?

claude code still asks when a rule requires approval or it recognizes a command that could wipe a critical folder. [1]

- **a push.** an `ask` rule for `Bash(git push *)` pauses a matching push. a `deny` rule blocks it outright. adding an `allow` rule won't change either result. [1] [3]
- **a deletion.** by default, the terminal asks if it recognizes `rm` or `rmdir` targeting your working directory, home folder or filesystem root. claude can still delete a source file inside that project without asking. [1]
- **a question.** the `AskUserQuestion` tool still waits for you to choose an answer. some [mcp tools](https://dusk.bot/guides/what-is-mcp) also require a human response. [1]

to find out whether a rule caused the prompt, open the permissions panel inside claude code. it lists each rule alongside the settings file it came from. [3]

```
/permissions
```

see also: [prompt injection](https://dusk.bot/glossary/prompt-injection)

## why does claude code refuse root or sudo?

as root, a command could change system files before you see it. claude code refuses bypass as root or under `sudo` on linux and macos. that includes adding bypass to the mode switcher. [1] [9]

if you see "--dangerously-skip-permissions cannot be used with root/sudo privileges for security reasons", restart claude code from a regular account without `sudo`. [1]

your laptop login can be a regular account while the dev container runs as root. in `devcontainer.json` make sure `remoteUser` names a non-root account. [4]

see also: [openclaw safety](https://dusk.bot/guides/is-openclaw-safe)

## what are three safer ways to cut permission prompts?

choose auto for long tasks, accept edits for repeated file changes or sandbox auto-allow for shell commands. stick with manual review for unfamiliar code. [1] [6]

**for a long task**, look at the status bar first. you may already be in auto mode. it's the default for interactive terminal sessions from version 2.1.283 when available. [1] if auto is missing, look at your model and your team's settings. an unsupported model or a policy that disables auto sends you back to manual. [1]

**when you're approving the same edit across files**, `acceptEdits` lets you review the changes together. it can also move or delete ordinary project files without asking. keep manual mode if you want to approve those operations yourself. [1]

```
claude --permission-mode acceptEdits
```

**when builds and tests keep stopping for permission**, use the bash sandbox in manual mode. auto-allow skips most prompts for sandboxed commands, so a script could delete project files without asking. pick regular permissions if you want to review those commands yourself. [6]

on macos there's nothing extra to install. windows users need wsl2 for the sandbox. linux and wsl2 need bubblewrap and socat first. [5] [6]

start in your project folder. [1]

```
claude --permission-mode manual
```

inside claude code, open the sandbox panel and choose auto-allow on the mode tab. [6]

```
/sandbox
```

if a retry says **unsandboxed**, approving it lets the command run outside those limits. decline to keep the limits in place. [5]

## is the bash sandbox enough to make bypass safe?

no. the built-in sandbox limits where shell commands can write and which sites they can reach. claude's file tools, hooks and local mcp servers run outside it. even a sandboxed command can still read some credentials. [5]

before you [give an agent control of a computer](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer), look at the shared folders. if a container can write to your real project, those edits show up on your laptop too. give it a disposable copy and leave your ssh keys and cloud credentials outside. [4] [7]

## can i add bypass to shift+tab without turning it on?

yes. in an interactive terminal, even having bypass in the cycle can let edits run before you approve a plan. if you want to review the plan first, start a fresh session without bypass. [1] [2]

```
claude --permission-mode plan
```

in an isolated container or virtual machine, this starts in manual mode. the `--allow-dangerously-skip-permissions` flag adds bypass to the ShiftTab cycle without selecting it. [1] [2]

```
claude --permission-mode default --allow-dangerously-skip-permissions
```

this last command turns off most safety checks immediately, just like `--dangerously-skip-permissions` does. stick with auto mode on your own machine. [1]

```
claude --permission-mode bypassPermissions
```

## questions

### how do i turn off yolo mode in claude code?

with no prompt open, press ShiftTab until the status bar shows manual mode. for a fresh session, leave out the bypass flags. if bypass keeps coming back, look in `~/.claude/settings.json` for a `permissions.defaultMode` set to `bypassPermissions`. accepting the startup warning alone doesn't enable bypass for future sessions. [1] [8]

### why did claude code ignore my bypass setting?

claude code ignores a bypass default in the project's `.claude/settings.json` and `.claude/settings.local.json` files. cloud sessions ignore it from all settings files. a session with `--restricted` refuses bypass, and an administrator can block it with `permissions.disableBypassPermissionsMode`. [8] [1]

### should i use bypass permissions for an unattended test run?

use `dontAsk` if you know which tools the job needs. even in bypass mode, a non-interactive `-p` run denies calls that still need a prompt by default. [1]

this example lets the project's test script run and lets claude read files without asking. use it only in a trusted, isolated project. otherwise, review those requests in manual mode. [1] [3]

```
claude -p "run the test suite" --permission-mode dontAsk --allowedTools "Bash(npm test)" "Read"
```

if you [leave claude code running overnight](https://dusk.bot/run-claude-code-24-7), look for denied calls before you trust the result.

## sources

1. [anthropic on permission modes, protected files and deletion prompts](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
2. [claude code command-line flags](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
3. [anthropic on permission rules and how to find them](https://code.claude.com/docs/en/permissions), checked 28 december 2026
4. [anthropic on dev container users, shared folders and credentials](https://code.claude.com/docs/en/devcontainer), checked 28 december 2026
5. [what the claude code bash sandbox covers](https://code.claude.com/docs/en/sandboxing), checked 28 december 2026
6. [bash sandbox setup and auto-allow](https://code.claude.com/docs/en/sandbox-setup), checked 28 december 2026
7. [anthropic on isolating the whole claude code session](https://code.claude.com/docs/en/sandbox-environments), checked 28 december 2026
8. [which claude code settings take effect at startup](https://code.claude.com/docs/en/settings-reference), checked 28 december 2026
9. [claude code security and prompt injection](https://code.claude.com/docs/en/security), checked 28 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)
- [**is claude max worth $100 a month?** daily coding can still fit on pro.](https://dusk.bot/ai-plans/is-claude-max-worth-it)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
