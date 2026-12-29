---
title: "What the Claude Code sandbox blocks and what gets through"
description: "See what Claude Code can read, write and send with sandboxing on. Protect a test folder, check that the limits apply and decide when you need a container."
url: https://dusk.bot/guides/claude-code-sandbox
---

# what does the claude code sandbox block?

the claude code sandbox limits where shell commands can write and which hosts they reach. [9]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-sandbox#how-made)

by default, a sandboxed command can still read most files and delete code inside your project. [1] [7] hooks, local mcp servers and file tools run outside the sandbox. [9] to limit those tools too, run the whole session in a container or virtual machine. [3]

## what can claude code still do with sandboxing on?

**blocking a write can still leave a file readable.** these are the terminal defaults as of 30 december 2026. [1] the limits cover commands from the bash, powershell and monitor tools, including programs those commands start. [subagents](https://dusk.bot/guides/claude-code-subagents) use the same sandbox. [9]

| action in claude code | blocked by the sandbox? | terminal defaults with sandboxing on |
| --- | --- | --- |
| write to a neighboring project [1] [2] | yes, by default | commands can write to the starting folder, working folders you add, the temp folder and paths such as `/tmp/claude` and `~/.npm/_logs` |
| overwrite or delete project files [1] [7] | no | commands can change your source code. writes to protected files such as `.git/config` and `.mcp.json` can fail |
| read files outside the project [1] | only some files | sandboxed commands can still read most files, credentials included. both `~/.npmrc` and `~/.kube/config` stay readable |
| read ssh or cloud keys [1] | partly | from v2.1.341, the terminal hides `~/.aws` and most of `~/.ssh` from sandboxed commands by default. the `Read` tool and unsandboxed retries can still reach them. exported variables can expose secrets |
| connect to a new website [1] | the proxy checks the host | manual mode asks about new hosts. auto mode can approve a host named for a command. with permissions skipped, a new host can connect without a prompt |
| upload to an allowed site [1] [7] | no | a command can send anything it can read to that site, including credentials |
| use built-in file or web tools [1] | no | `Read`, `Edit`, `Write` and `WebFetch` follow claude code's permission rules |
| run a command hook or local mcp server [1] [3] | no | both can access the same files and sites you can. use a container to limit the whole session for unattended work |
| retry outside the sandbox [1] [7] | no | auto mode or a matching allow rule can approve an unsandboxed retry without asking you |
| run commands from a malicious repository [3] [9] | no guarantee | a hostile project can get around the sandbox. anthropic says it is not a security boundary |

see also: [ai agent sandbox](https://dusk.bot/glossary/ai-agent-sandbox)

## when should i run claude code in a container?

**use a container if your hooks or [local mcp servers](https://dusk.bot/guides/claude-code-mcp-servers) need the same limits as your shell commands.** a development container runs claude code and its tools together in a separate environment. [3] [4]

say a formatter tries to change a file in a neighboring project. the bash sandbox can stop the write when claude runs the formatter in the shell. if a hook starts the same formatter automatically after an edit, it has your access to both projects. [9] [8]

- share a **copy of the project** if you want to review changes first. edits to a shared, writable folder also change the files on your computer. [4]
- leave **personal keys** outside. if the job needs a key, use one that expires soon or works only for that repository. [4]
- limit **outgoing connections** to the destinations the job needs. claude code still sends prompts and the files it reads to your model provider. [3]

to limit hooks and file tools on your computer without docker, anthropic also offers a separate sandbox runtime. it wraps the whole process. [3]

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

on the **mode** tab, choose **sandbox commands, with regular permissions** and press enter. claude code saves your choice in the project's `.claude/settings.local.json` file. if you use auto mode, restart claude code so it can request access to sites for individual commands. [7]

commands from the docs, read 30 december 2026. [7]

## will claude code ask before it changes a file?

**no. regular permissions can still allow edits without asking.** your permission mode decides which actions can start. the sandbox limits what a shell command can do once it starts. [5] [9]

on a fresh install of claude code v2.1.283 or later, interactive terminal sessions start in **auto mode** when available. a model reviews actions in the background. if auto mode is unavailable, claude code starts in manual mode. [5]

to review changes yourself, keep regular permissions and press ShiftTab until the status bar shows manual mode. [5]

bash commands can delete project files without a prompt if you choose **auto-allow**. in manual mode, auto-allow approves most sandboxed bash commands for you. [7]

in claude code v2.1.345 and later, auto-allow leaves auto mode's review in place. on earlier versions, auto-allow can skip that review. [7]

[skipping permissions](https://dusk.bot/guides/claude-code-dangerously-skip-permissions) removes most safety checks across tools. keep those checks on. the bash sandbox alone can't protect the rest of your computer. [5] [3]

## how do i keep a test run from rewriting its expected results?

**protect the folder that holds the expected results before you run the tests.** say you want the test runner to read `fixtures/` and write new reports to `results/`. an accidental update to the expected results could make a broken test pass.

start claude code at the project root. with sandboxing on, merge this rule into `.claude/settings.local.json`. append it to any existing `deny` list. [2] [10]

```
{
  "permissions": {
    "deny": ["Edit(/fixtures/**)"]
  }
}
```

`Edit` covers claude's built-in file edits and writes. the sandbox also uses the rule to deny writes by shell commands. it leaves the test data readable. [1] [10]

1. open `/permissions` and find the rule under **deny**. [10]
2. in `/sandbox`, open **config** and look for the folder under **writes denied**. if it's missing, stop before running the suite. [1]
3. turn on **strict sandbox mode** under **overrides** and make sure the test runner isn't excluded. [7]

**the slash depends on the setting.** in this project rule, `/fixtures/**` starts in your working folder. if you use `sandbox.filesystem.denyWrite` in project settings instead, write `./fixtures`. a leading slash there starts at the filesystem root. [2] [10]

see also: [claude code rules](https://dusk.bot/guides/claude-code-rules)

**what can change in this test run?**

- **fixtures** the sandboxed runner can read the expected answers and compare them.
- **results** the runner can write its report here under the default limits.
- **an automatic hook** a hook can still change the expected answers outside the sandbox.

this assumes the test runner stays sandboxed. run the whole session in a container with a project copy if hooks also need limits. [1] [3]

## how can i tell if sandboxing is working?

with the default limits, a write to your home folder should fail if you started claude code in a project subfolder. [7]

use manual mode and make sure `~/sandbox-probe` doesn't already exist. ask claude to run this through bash and approve the initial attempt if prompted. typing it yourself after `!` can run it outside the sandbox. [1] [7]

```
touch ~/sandbox-probe
```

decline any **unsandboxed** retry and ask claude for the original error. expect `Operation not permitted` on macos or `Read-only file system` on linux and wsl2. command and expected errors from the docs, read 30 december 2026. [7]

if the file appears, stop and open the sandbox panel again. a **dependencies** tab on its own means a required program is missing or blocked. by default, claude code can run commands without sandboxing when setup fails. [7]

## how do i stop claude code from retrying outside the sandbox?

**in `/sandbox`, open the overrides tab and turn on strict sandbox mode.** this blocks claude's requests to retry outside the sandbox. excluded commands and commands you type after `!` can still run outside it. [7]

a missing dependency is a different problem. to stop a local session from starting if sandboxing is unavailable, merge these keys into your [user settings](https://dusk.bot/guides/claude-code-settings) in `~/.claude/settings.json`. [2]

```
{
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false
  }
}
```

this applies across projects. on an unsupported system such as native windows, the startup check can prevent claude code from opening. keep a copy of your old settings. [2] [3]

## questions

### does an empty list of allowed domains block internet access?

no. the list starts empty. manual mode asks about new hosts by default. auto mode can approve hosts claude names for a command. to block unlisted hosts for sandboxed commands, set `sandbox.network.strictAllowlist` to `true` in your user settings. web tools still follow their own rules. [1] [2]

with that setting on, claude code ignores the repository's allowed hosts. review your user and managed lists, including any `WebFetch` allow rules. [2]

### how do i keep claude code from reading a secret?

keep the secret outside the environment where claude code runs. for local work, use `sandbox.credentials.files` to deny access to a file or `sandbox.credentials.envVars` to hide a variable. add a separate `Read` deny rule for the file to cover claude's built-in reader. [2] [7]

from v2.1.257, `permissions.blockReadsOutsideWorkingDirectories` can also limit reads in your home folder. some files git and claude code need stay readable. file permissions still matter. [1] [2]

### can claude code undo a file deletion by a sandboxed command?

claude code's checkpoints can't restore a file that only bash touched. use a backup or version control. if claude's file tools edited the file earlier in the conversation, a checkpoint can also undo later shell changes. [6]

## sources

1. [anthropic on default sandbox access and exceptions](https://code.claude.com/docs/en/sandbox-reference), checked 30 december 2026
2. [claude code settings for files, network access and startup](https://code.claude.com/docs/en/settings-reference), checked 30 december 2026
3. [anthropic on choosing a sandbox, container or virtual machine](https://code.claude.com/docs/en/sandbox-environments), checked 30 december 2026
4. [anthropic on development containers and shared files](https://code.claude.com/docs/en/devcontainer), checked 30 december 2026
5. [claude code permission modes and terminal defaults](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
6. [which shell changes claude code checkpoints can restore](https://code.claude.com/docs/en/checkpointing), checked 30 december 2026
7. [anthropic's bash sandbox setup and verification commands](https://code.claude.com/docs/en/sandbox-setup), checked 28 december 2026
8. [how claude code starts hooks](https://code.claude.com/docs/en/hooks), checked 30 december 2026
9. [anthropic's overview of bash sandboxing in claude code](https://code.claude.com/docs/en/sandboxing), checked 28 december 2026
10. [anthropic on edit rules, project paths and the permissions panel](https://code.claude.com/docs/en/permissions), checked 30 december 2026

## read next

- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**is it safe to let ai control your computer?** a signed-in browser can still send mail.](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)
- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
