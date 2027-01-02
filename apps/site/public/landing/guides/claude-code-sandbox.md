---
title: "What the Claude Code sandbox blocks and what gets through"
description: "See which files, credentials and websites Claude Code can still reach. Learn how to turn on Bash sandboxing and when to use a container."
url: https://dusk.bot/guides/claude-code-sandbox
---

# what does the claude code sandbox block?

the claude code sandbox limits where shell commands can write and which hosts they reach. [9] for unattended work, run claude code inside a container. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-sandbox#how-made)

a sandboxed command can still read most of your files and delete code in your project. [1] [7] hooks, local mcp servers and file tools run outside the sandbox. [9]

## what can claude code still do with sandboxing on?

claude code can read a file even when the sandbox blocks a write to it. [1] the limits cover commands from the bash, powershell and monitor tools, including programs those commands start. [subagents](https://dusk.bot/guides/claude-code-subagents) use the same sandbox. [9]

| action in claude code | blocked by the sandbox? | terminal defaults with sandboxing on |
| --- | --- | --- |
| write to a neighboring project [1] [2] | yes, by default | commands can write to the starting folder, working folders you add, the temp folder and paths such as `/tmp/claude` and `~/.npm/_logs` |
| overwrite or delete project files [1] [7] | no | commands can change your source code. writes to protected files such as `.git/config` and `.mcp.json` can fail |
| read files outside the project [1] | only some files | sandboxed commands can still read most files, credentials included. both `~/.npmrc` and `~/.kube/config` stay readable |
| read ssh or cloud keys [1] | partly | claude code v2.1.341 and later hides `~/.aws` and most of `~/.ssh` from sandboxed commands by default. claude's `Read` tool and unsandboxed retries can still read them. commands can still see secrets in exported variables |
| connect to a new website [1] | yes, if direct | a local proxy checks the host. even with an empty list of allowed sites, manual mode asks you and auto mode can approve a new host. with permissions skipped, the command connects without a prompt |
| upload to an allowed site [1] [7] | no | a command can send anything it can read to that site, including credentials |
| use built-in file or web tools [1] | no | `Read`, `Edit`, `Write` and `WebFetch` follow claude code's permission rules |
| run a command hook or local mcp server [1] [3] | no | both can access the same files and sites you can. use a container to limit the whole session for unattended work |
| retry outside the sandbox [1] [7] | no | auto mode or a matching allow rule can approve an unsandboxed retry without asking you |
| run commands from a malicious repository [3] [9] | no guarantee | a hostile project can get around the sandbox. anthropic says it is not a security boundary |

## when should i run claude code in a container?

use a container if your hooks or [local mcp servers](https://dusk.bot/guides/claude-code-mcp-servers) need the same limits as your shell commands. a development container runs claude code and its tools together in a separate environment. [3] [4]

say a formatter tries to change a file in a neighboring project. the bash sandbox can stop the write when claude runs the formatter in the shell. if a hook starts the same formatter automatically after an edit, it has your access to both projects. [9] [8]

- share a **copy of the project** if you want to review changes first. edits to a shared, writable folder also change the files on your computer. [4]
- leave **personal keys** outside. if the job needs a key, use one that expires soon or works only for that repository. [4]
- limit **outgoing connections** to the destinations the job needs. claude code still sends prompts and the files it reads to your model provider. [3]

anthropic recommends dev containers only for repositories you trust. [4] for code you don't trust, choose a disposable virtual machine and keep your personal files and keys off it. [3]

## how do i turn on the claude code sandbox?

start claude code in the project folder and choose a mode in the sandbox panel. the sandbox is off until you turn it on. [9]

macos needs no extra packages. [7] native windows can't run the bash sandbox. on windows, [start claude code in wsl2](https://dusk.bot/guides/install-claude-code-windows). [9]

linux and wsl2 need bubblewrap and socat first. on debian or ubuntu, run this in your linux terminal, then restart claude code. [7]

```
sudo apt-get install bubblewrap socat
```

on all supported systems, type this at the claude code prompt. [9]

```
/sandbox
```

on the **mode** tab, choose **regular permissions** and press enter. claude code saves your choice in the project's `.claude/settings.local.json` file. if you use auto mode, restart claude code so it can request access to sites for individual commands. [7]

commands from the docs, read 28 december 2026. [7]

## will claude code ask before it changes a file?

no. even with regular permissions, claude code can edit files without asking. your permission mode decides which actions can start. the sandbox limits what a shell command can do once it starts. [5] [9]

on a fresh install of claude code v2.1.283 or later, interactive terminal sessions start in **auto mode** when available. a model reviews actions in the background. if auto mode is unavailable, claude code starts in manual mode. [5]

to review changes yourself, keep regular permissions and press ShiftTab until the status bar shows manual mode. [5]

bash commands can delete project files without a prompt if you choose **auto-allow**. in manual mode, auto-allow approves most sandboxed bash commands for you. [7]

in claude code v2.1.345 and later, auto-allow leaves auto mode's review in place. on earlier versions, auto-allow can skip that review. [7]

[skipping permissions](https://dusk.bot/guides/claude-code-dangerously-skip-permissions) removes most safety checks across tools. keep those checks on. the bash sandbox alone can't protect the rest of your computer. [5] [3]

see also: [claude code modes](https://dusk.bot/guides/claude-code-modes), [codex permissions](https://dusk.bot/guides/codex-dangerously-skip-permissions)

## how can i tell if sandboxing is working?

with the default limits, a write to your home folder should fail if you started claude code in a project subfolder. [7]

use manual mode and make sure `~/sandbox-probe` doesn't already exist. ask claude to run this through bash and approve the initial attempt if prompted. typing it yourself after `!` can run it outside the sandbox. [1] [7]

```
touch ~/sandbox-probe
```

decline any **unsandboxed** retry and ask claude for the original error. expect `Operation not permitted` on macos or `Read-only file system` on linux and wsl2. command and expected errors from the docs, read 28 december 2026. [7]

if the file appears, open the sandbox panel again. a **dependencies** tab on its own means a required program is missing or blocked. by default, claude code can run commands without sandboxing when setup fails. [7]

## how do i stop claude code from retrying outside the sandbox?

turn on **strict sandbox mode** under **overrides** in the sandbox panel. claude can no longer request an unsandboxed retry. commands you've excluded can still run outside the sandbox. [7]

to require a working sandbox at startup, set `sandbox.failIfUnavailable` to `true` in your `~/.claude/settings.json` file. with sandboxing enabled, local sessions will then stop at startup if a dependency is missing. [2]

## questions

### does an empty list of allowed domains block internet access?

no. the list starts empty. manual mode asks about new hosts by default. auto mode can approve hosts claude names for a command. to block unlisted hosts for sandboxed commands, set `sandbox.network.strictAllowlist` to `true` in your user settings. web tools still follow their own rules. [1] [2]

### how do i keep claude code from reading a secret?

keep the secret outside the environment where claude code runs. for local work, use `sandbox.credentials.files` to deny access to a file or `sandbox.credentials.envVars` to hide a variable. add a separate `Read` deny rule for the file to cover claude's built-in reader. [2] [7]

### can claude code undo a file deletion by a sandboxed command?

claude code's checkpoints can't restore a file that only bash touched. use a backup or version control. if claude's file tools edited the file earlier in the conversation, a checkpoint can also undo later shell changes. [6]

## sources

1. [anthropic on default sandbox access and exceptions](https://code.claude.com/docs/en/sandbox-reference), checked 28 december 2026
2. [claude code settings for files, network access and startup](https://code.claude.com/docs/en/settings-reference), checked 28 december 2026
3. [anthropic on choosing a sandbox, container or virtual machine](https://code.claude.com/docs/en/sandbox-environments), checked 28 december 2026
4. [anthropic on development containers and shared files](https://code.claude.com/docs/en/devcontainer), checked 28 december 2026
5. [claude code permission modes and terminal defaults](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
6. [which shell changes claude code checkpoints can restore](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
7. [anthropic's bash sandbox setup and verification commands](https://code.claude.com/docs/en/sandbox-setup), checked 28 december 2026
8. [how claude code starts hooks](https://code.claude.com/docs/en/hooks), checked 28 december 2026
9. [anthropic's overview of bash sandboxing in claude code](https://code.claude.com/docs/en/sandboxing), checked 28 december 2026

## read next

- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)
- [**how does claude code turn a prompt into a file edit?** the model chooses. the tool edits.](https://dusk.bot/guides/claude-code-architecture)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**how do i stop claude code asking for permission every time?** run the tests. ask before a push.](https://dusk.bot/guides/claude-code-permissions)
- [**how do i use claude code plan mode?** leave without approving the plan.](https://dusk.bot/guides/claude-code-plan-mode)
- [**which claude code rules can stop an edit?** a deny rule can stop a direct edit.](https://dusk.bot/guides/claude-code-rules)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
