---
title: "What Claude Code --dangerously-skip-permissions skips"
description: "See which commands Claude Code can run without approval, what still prompts in bypass mode and why deleting a container won’t undo some edits."
url: https://dusk.bot/guides/claude-code-dangerously-skip-permissions
---

# what does --dangerously-skip-permissions do in claude code?

**claude code can delete project files and change git settings without asking in bypass mode.**

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-dangerously-skip-permissions#how-made)

use auto mode on your laptop and reserve `--dangerously-skip-permissions` for a disposable container or virtual machine with no internet access. [1] even there, edits to a shared project folder change the files on your computer. [4]

## how do i bypass permissions in claude code?

**if you want fewer prompts on your computer, try auto first.** a separate model reviews risky actions. it can miss a mistake. these commands come from anthropic's docs, read 30 december 2026. [1] [2]

```
claude --permission-mode auto
```

**bypass drops that review.** a malicious readme can trick claude into running a command you never approved. use a trusted project in an isolated machine, without internet access or your real project folder. start as a non-root user. [1] [9]

```
claude --dangerously-skip-permissions
```

on the first interactive launch, claude code asks you to accept the risk. decline and the session ends. if you continue, look for **bypass permissions on** in the status bar. [1]

an edit to `.git/config` changes settings for your repository. because claude code protects that file, a mode that allows ordinary edits can still ask you first. [1]

| claude code mode | what runs without asking | what if claude edits .git/config? |
| --- | --- | --- |
| `bypassPermissions` [1] [7] | most edits and commands. claude still pauses for `ask` rules and deletions it flags as critical | the edit can go through immediately. a matching `deny` rule still blocks it |
| `auto` [1] | routine project edits and commands the reviewing model clears | the model decides whether to allow the edit |
| `acceptEdits` [1] | edits, moves and some deletions in your working folders | claude asks you first. it also asks before most other shell commands |
| manual (`default`) [1] [6] | project reads and some read-only commands. with sandbox auto-allow, most sandboxed bash commands too | claude asks you first |
| `plan` [1] | reads and some shell commands to explore the code | you or the reviewing model decide. if bypass is available, the edit can go through during planning |
| `dontAsk` [1] [3] | project reads, some read-only commands and tools you approved in advance | claude code blocks the edit. by default it denies calls that would prompt |

see also: [restart claude code](https://dusk.bot/guides/restart-claude-code)

## why does claude code still ask in bypass mode?

**a permission rule or a recognized attempt to remove a critical folder can still trigger a prompt.** [1]

- **a push.** an `ask` rule for `Bash(git push *)` pauses a matching push. a `deny` rule blocks it outright. adding an `allow` rule won't change either result. [1] [3]
- **a deletion.** by default, the terminal asks if it recognizes `rm` or `rmdir` targeting your working directory, home folder or filesystem root. claude can still delete a source file inside that project without asking. [1]
- **a question.** the `AskUserQuestion` tool still waits for you to choose an answer. some [mcp tools](https://dusk.bot/guides/what-is-mcp) also require a human response. [1]

to find out whether a rule caused the prompt, open the permissions panel inside claude code. it lists each rule alongside the settings file it came from. [3]

```
/permissions
```

## will deleting the container undo a bad edit?

**no, if the container could write to your project folder.** say a cleanup script deletes an uncommitted draft from a shared folder. the draft disappears on your computer too. throwing the container away leaves the draft missing. [4]

claude code's `/rewind` won't restore a file that only bash changed. if claude's own file tools edited it earlier in the conversation, a rewind can undo later bash changes to that file. keep a separate copy of anything you can't replace. [10]

a container can still reach the internet. anthropic's example uses a firewall to limit outbound connections. it can still reach allowed destinations. if you can't isolate the job, use manual mode and approve commands yourself. [4] [1]

**how a draft disappears outside the container**

1. **your laptop** a draft lives in the project folder
2. **the container** a script deletes the draft in that same folder
3. **back on your laptop** the container is gone. the draft is still missing.

a writable shared folder gives both sides the same files. use a throwaway copy instead. [4]

## why does claude code refuse root or sudo?

**claude code refuses bypass as root or under `sudo` on linux and macos.** as root, a command could change system files before you see it. the refusal also covers adding bypass to the mode switcher. [1] [9]

if you see "--dangerously-skip-permissions cannot be used with root/sudo privileges for security reasons", restart claude code from a regular account without `sudo`. [1]

your laptop login can be a regular account while the dev container runs as root. in `devcontainer.json` make sure `remoteUser` names a non-root account. [4]

## what are three safer ways to cut permission prompts?

**choose auto for long tasks, accept edits for repeated file changes or sandbox auto-allow for shell commands.** stick with manual review for unfamiliar code. [1] [6]

**for a long task**, look at the status bar first. you may already be in auto mode. it's the default for interactive terminal sessions from version 2.1.283 when available. [1] if auto is missing, look at your model and your team's settings. an unsupported model or a policy that disables auto sends you back to manual. [1]

**when you're approving the same edit across files**, `acceptEdits` lets you review the changes together. it can also move or delete ordinary project files without asking. keep manual mode if you want to approve those operations yourself. [1]

```
claude --permission-mode acceptEdits
```

**when builds and tests keep stopping for permission**, use the [bash sandbox](https://dusk.bot/guides/claude-code-sandbox) in manual mode. auto-allow skips most prompts for sandboxed commands, so a script could delete project files without asking. pick regular permissions if you want to review those commands yourself. [6]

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

**no. the built-in sandbox only covers certain shell commands.** it limits where they can write and which sites they can reach. claude's file tools, hooks and local mcp servers run outside it. even a sandboxed command can still read some credentials. [5]

before you [give an agent control of a computer](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer), look at the shared folders. if a container can write to your real project, those edits show up on your laptop too. give it a disposable copy and leave your ssh keys and cloud credentials outside. [4] [7]

watch for retries. in manual mode the **unsandboxed** prompt gives you a chance to say no. in bypass mode, a command that fails inside the sandbox can run again outside it without asking. [5]

## can i add bypass to shift+tab without turning it on?

yes. in an interactive terminal, even having bypass in the cycle can let edits run before you approve a plan. if you want to review the plan first, start a fresh session without bypass. [1] [2]

```
claude --permission-mode plan
```

inside an isolated, disposable container with no internet access, this starts in manual mode. the `--allow-dangerously-skip-permissions` flag adds bypass to the ShiftTab cycle without selecting it. [1] [2]

```
claude --permission-mode default --allow-dangerously-skip-permissions
```

stay in auto on your own machine. the command below turns off most safety checks immediately, so a file deletion can go through before you see it. keep it inside that isolated environment. [1]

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
2. [claude code command-line flags](https://code.claude.com/docs/en/cli-reference), checked 30 december 2026
3. [anthropic on permission rules and how to find them](https://code.claude.com/docs/en/permissions), checked 30 december 2026
4. [anthropic on dev container users, shared folders and credentials](https://code.claude.com/docs/en/devcontainer), checked 30 december 2026
5. [what the claude code bash sandbox covers](https://code.claude.com/docs/en/sandboxing), checked 28 december 2026
6. [bash sandbox setup and auto-allow](https://code.claude.com/docs/en/sandbox-setup), checked 28 december 2026
7. [anthropic on isolating the whole claude code session](https://code.claude.com/docs/en/sandbox-environments), checked 30 december 2026
8. [which claude code settings take effect at startup](https://code.claude.com/docs/en/settings-reference), checked 30 december 2026
9. [claude code security and prompt injection](https://code.claude.com/docs/en/security), checked 30 december 2026
10. [anthropic on what rewind can restore after a bash command](https://code.claude.com/docs/en/checkpointing), checked 30 december 2026

## read next

- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**which claude code rules can stop an edit?** a deny rule can stop a direct edit.](https://dusk.bot/guides/claude-code-rules)
- [**which claude code settings file should i edit?** trace a setting back to its file.](https://dusk.bot/guides/claude-code-settings)
- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
