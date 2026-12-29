---
title: "Claude Code settings and which settings.json to edit"
description: "Pick the right Claude Code settings.json for yourself or your team. See what happens in a subfolder, trace a permission and copy a starter file."
url: https://dusk.bot/guides/claude-code-settings
---

# which claude code settings file should i edit?

edit `~/.claude/settings.json` for your defaults across projects or `.claude/settings.local.json` for a change only you need in one project. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-settings#how-made)

commit `.claude/settings.json` to share settings with teammates. [1] for a single value like `theme`, the priority order is managed, then command line, project local, shared project, user. [1] use `/permissions` to trace rules that came from several files. [5]

## where are the four claude code settings files?

the `~` tells you which folder to open. `~/.claude` is in your home folder. `.claude` on its own is inside your project. [1] read down until you find the first source that sets your key. permission lists can draw rules from several files. [1]

| priority, highest first | file or flag | who gets the setting |
| --- | --- | --- |
| managed [1] [2] | `managed-settings.json` or a policy sent to your device | everyone your organization includes in the policy |
| command line [1] | `--settings` with json or a file path | you, for this session only |
| project local [1] | `.claude/settings.local.json` | you, in this project. if you create the file yourself, add it to `.gitignore` before committing |
| shared project [1] | `.claude/settings.json` | teammates who pull your commit |
| user [1] | `~/.claude/settings.json` | you, in every project on this computer. on windows the file is `%USERPROFILE%\.claude\settings.json` |

see also: [claude code sandbox](https://dusk.bot/guides/claude-code-sandbox)

## how do i see which file set a value?

**run `/status` and find the `Setting sources` line on the status tab.** it lists the sources that loaded, so you still need to look for the key in each one. [1]

use the terminal session where you noticed the change. commands checked against anthropic's docs on 30 december 2026. [1]

- `Command line arguments` means you should look at what followed `--settings` when you started claude code. [1]
- `(remote)` means the policy came from a server. if you can't see the policy, ask your administrator about the key. [2]
- for the files on your computer, search for the exact key in priority order. empty files won't appear in the list. [1]

say only your user file and the shared file set `spinnerTipsEnabled`. the team's `true` beats your `false`, even if `Project local settings` appears because you saved a permission there. to hide the tips in this project, set `spinnerTipsEnabled` to `false` in the local file. [1] [3]

## why do i see my local settings but miss the team's file?

**the two project files can load from different folders.** in the terminal, claude code looks for shared settings where you start. in a git repository, it usually keeps your local settings at the root. [1]

say you launch `claude` from `shop/web`. the team committed a rule to ask before a push in `shop/.claude/settings.json`. you saved a personal approval at the root, too. your approval can load while the team's rule is missing. [1] [5]

start a new session in `shop` and run `/permissions`. look for the shared rule under **ask**. you can confirm it there without attempting a push. [5]

**where does a permanent approval go?** in a git worktree, look in the main checkout's local file. on windows, outside git or when your home folder is the repository root, look beside the shared settings file instead. [1]

the same exception applies if someone else owns the repository root or its `.git` or `.claude` entry. claude code can also read a local file left in the subfolder by an older version. [1]

see also: [update claude code](https://dusk.bot/guides/update-claude-code)

**start in shop/web on a mac you own**

- **your approval** can load from shop/.claude/settings.local.json at the git root.
- **the team's rule** claude looks for shop/web/.claude/settings.json in this session.

this example assumes you own the repository and its settings folders. opening shop instead brings the shared rule back. [1]

## what should i put in my first settings.json?

**start with manual mode if you want to review edits before they happen.** from version 2.1.283, claude code starts fresh interactive terminal sessions in auto when available. [9] auto can edit project files and run commands without asking you. a background model reviews actions for risk. [9] claude code's rewind feature skips files that only bash changed. [10]

save this starter in `~/.claude/settings.json` for your own terminal sessions. if you already have a file, merge the keys you want into it. keep your existing rules in the same `permissions` group. [1] [3]

```
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "spinnerTipsEnabled": false,
  "permissions": {
    "defaultMode": "default",
    "ask": ["Bash(git push *)"]
  }
}
```

- the outer braces enclose the settings. use strict json, with no comments or trailing commas. [1]
- `$schema` lets editors such as vs code suggest keys and flag mistakes as you type. [1]
- `spinnerTipsEnabled` set to `false` hides the rotating tips while claude works. [3]
- `permissions` groups the starting mode and tool rules. the first closing brace ends this group. [3]
- the value `default` for `defaultMode` means manual mode. manual asks before most edits, commands and network access. claude can still read files in the working folder without asking. [9]
- `ask` requests approval for bash commands starting with `git push` even in auto mode. the rule matches both the bare command and one with arguments. options between `git` and `push` can slip past this rule because it matches the command text. [3] [5]

start a new terminal session and look for **manual mode on** below the claude code prompt. [9]

## which file did a permission rule come from?

**open permissions inside claude code to see the file behind each rule.** [5]

```
/permissions
```

find `Bash(git push *)` under **ask** to verify the starter without pushing anything. when you approve a bash command permanently in the terminal, claude code saves the rule in your project local file. look for it under **allow**. [5]

claude code combines `permissions.allow` entries across files. an empty local list adds no approvals and leaves the team's rules in place. [1] when several rules match, claude code checks `deny` first, then `ask`, then `allow`. a local approval can't cancel a shared request for confirmation. [5]

## how do i try a setting for one session?

pass `--settings` when you start claude code. in bash or zsh, this brings the tips back for one session unless your organization sets that key. [1]

```
claude --settings '{"spinnerTipsEnabled": true}'
```

to keep a preference such as your [claude code theme](https://dusk.bot/guides/claude-code-themes), open the config menu inside claude code. the menu offers a few personal options and saves most choices in your user file. [1] [12]

```
/config
```

## which settings follow me to a claude code cloud session?

**your local and user files stay on your computer.** a [cloud session](https://dusk.bot/claude-code-from-your-phone) that starts and stays with one repository can read its committed `.claude/settings.json`. [1]

don't rely on the repository's permission rules, hooks or `env` in a cloud project thread. anthropic-hosted sessions with several repositories skip them too. inspect permissions before handing over work. [1]

## why is claude code ignoring my settings.json?

claude code can skip a whole file for a trailing comma or skip a single malformed permission rule. this read-only command lists the errors. run it from the same project folder in your shell. [1] [6]

```
claude doctor
```

- **the model stayed the same.** claude code reloads most settings as you edit, but reads `model` at startup. open a new session. at launch, the `--model` flag beats the `ANTHROPIC_MODEL` environment variable, which beats the file value. in the `/model` picker, press `s` to switch just for this session. [1] [7]
- **the starting mode differs in vs code.** the extension ignores both project files when choosing the starting mode. look at `claudeCode.initialPermissionMode` in the extension settings, then the last mode you chose. [9]

## where is managed-settings.json on my computer?

if the managed source shows `(file)`, look in the system folder for your operating system. [2]

- macos uses `/Library/Application Support/ClaudeCode/managed-settings.json`
- linux and wsl use `/etc/claude-code/managed-settings.json`
- windows uses `C:\Program Files\ClaudeCode\managed-settings.json`

if you see `(drop-ins)`, look in the neighboring `managed-settings.d` folder. your organization can also send policy without putting a file on your computer. [2]

## can i look up a setting's source in code?

yes. if you use anthropic's typescript agent sdk, its experimental `resolveSettings()` function reports the source of each top-level key. look at `provenance.spinnerTipsEnabled?.source` for the tips setting. [4]

the result can differ from a live session. the function skips server policy unless you pass it in and never runs a policy helper. it also looks for the local file in the starting directory. from a subfolder, the terminal may use a file at the repository root instead. [1] [4]

## questions

### why can't i find a claude code settings file after installing?

installing claude code doesn't create a settings file. saving a theme creates your user file. if you set `CLAUDE_CONFIG_DIR`, look for `settings.json` in that folder instead. [1]

### does claude code read permissions from ~/.claude.json too?

no. claude code keeps account details, folder trust decisions and some [mcp server settings](https://dusk.bot/guides/claude-code-mcp-servers) in `~/.claude.json` in your home folder. put personal permission rules and hooks in `~/.claude/settings.json` inside the hidden `.claude` folder. [1] [6]

### should i put coding rules in settings.json or claude.md?

put team conventions and build instructions in `CLAUDE.md` so [claude code can remember them](https://dusk.bot/guides/claude-code-memory). to block a tool, use a permission rule in `settings.json` instead. claude code enforces tool rules even when a prompt asks for something else. [5] [6]

### can i turn off usage reports in claude code settings?

yes. by default, direct connections to anthropic send usage metrics to anthropic and third-party logging services. set `DISABLE_TELEMETRY` to the string `"1"` in your user file's `env` section. [3] [8]

set `DISABLE_ERROR_REPORTING` the same way to stop separate reports to an error tracking service. [8]

if your organisation requires **trusted devices**, turning off telemetry also disables remote control. otherwise, in the terminal from v2.1.283, you can still connect manually. for automatic connections, choose **on** for **enable remote control for all sessions** in `/config`. [11]

## sources

1. [anthropic on claude code settings files and precedence](https://code.claude.com/docs/en/settings), checked 28 december 2026
2. [anthropic on managed settings and system paths](https://code.claude.com/docs/en/managed-settings), checked 30 december 2026
3. [claude code settings reference](https://code.claude.com/docs/en/settings-reference), checked 30 december 2026
4. [anthropic's typescript agent sdk and resolveSettings()](https://code.claude.com/docs/en/agent-sdk/typescript#resolvesettings), checked 30 december 2026
5. [claude code permission rules and bash matching](https://code.claude.com/docs/en/permissions), checked 30 december 2026
6. [anthropic on finding invalid settings](https://code.claude.com/docs/en/debug-your-config), checked 30 december 2026
7. [claude code model selection at startup](https://code.claude.com/docs/en/model-config), checked 30 december 2026
8. [anthropic on usage metrics and error reporting](https://code.claude.com/docs/en/data-usage), checked 30 december 2026
9. [anthropic on starting modes and manual approval](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
10. [claude code checkpoints and changes made by bash](https://code.claude.com/docs/en/checkpointing), checked 30 december 2026
11. [anthropic on remote control with telemetry disabled](https://code.claude.com/docs/en/remote-control), checked 30 december 2026
12. [claude code help: commands](https://code.claude.com/docs/en/commands), checked 28 december 2026

## read next

- [**what does --dangerously-skip-permissions do in claude code?** what still prompts in bypass mode.](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**which claude code rules can stop an edit?** a deny rule can stop a direct edit.](https://dusk.bot/guides/claude-code-rules)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
