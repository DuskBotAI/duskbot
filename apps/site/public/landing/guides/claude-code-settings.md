---
title: "Claude Code settings and which settings.json to edit"
description: "Find all four Claude Code settings files, trace a value to its source and copy a starter settings.json with each line explained."
url: https://dusk.bot/guides/claude-code-settings
---

# which claude code settings file should i edit?

claude code settings control which model anthropic's coding agent uses and when it asks permission.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-settings#how-made)

edit `~/.claude/settings.json` for your defaults on this computer or `.claude/settings.local.json` for yourself in one project. [1] commit `.claude/settings.json` to share defaults with your team. for a setting like `theme`, the priority order is managed, then command line, project local, shared project, user. [1]

## where are the four claude code settings files?

the `~` tells you which folder to open. `~/.claude` is in your home folder. `.claude` on its own is inside your project. [1] read down until you find the first source that sets your key. permission lists can draw rules from several files. [1]

| priority, highest first | file or flag | who gets the setting |
| --- | --- | --- |
| managed [1] [2] | `managed-settings.json` or a policy sent to your device | everyone your organization includes in the policy |
| command line [1] | `--settings` with json or a file path | you, for this session only |
| project local [1] | `.claude/settings.local.json` | you, in this project. if you create the file yourself, add it to `.gitignore` before committing |
| shared project [1] | `.claude/settings.json` | teammates who pull your commit |
| user [1] | `~/.claude/settings.json` | you, in every project on this computer. on windows the file is `%USERPROFILE%\.claude\settings.json` |

## how do i see which file set a value?

start with the `Setting sources` line in claude code's status tab. it lists the sources that loaded, so you still need to look for the key in each one. [1]

open the tab inside the terminal session where you noticed the change. commands are from the docs, read 28 december 2026. [1]

```
/status
```

- `Command line arguments` means you should look at what followed `--settings` when you started claude code. [1]
- `(remote)` means the policy came from a server. if you can't see the policy, ask your administrator about the key. [2]
- for the files on your computer, search for the exact key in priority order. empty files won't appear in the list. [1]

say only your user file and the shared file set `spinnerTipsEnabled`. the team's `true` beats your `false`, even if `Project local settings` appears because you saved a permission there. to hide the tips in this project, set `spinnerTipsEnabled` to `false` in the local file. [1] [3]

see also: [claude code output styles](https://dusk.bot/guides/claude-code-output-styles), [claude code status line](https://dusk.bot/guides/claude-code-status)

## what should i put in my first settings.json?

start with manual mode if you want to review edits before they happen. from version 2.1.283, claude code starts fresh interactive terminal sessions in auto when available. [9] auto can edit project files and run commands without asking you. a background model reviews actions for risk. [9] claude code's rewind feature skips files that only bash changed. [10]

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
- `ask` requests approval for bash commands starting with `git push` even in auto mode. the star covers arguments. options between `git` and `push` can slip past this rule because it matches the command text. [3] [5]

start a new terminal session and look for **manual mode on** below the claude code prompt. [9]

see also: [claude code modes](https://dusk.bot/guides/claude-code-modes), [claude code templates](https://dusk.bot/guides/claude-code-templates)

## which file did a permission rule come from?

open the permissions menu inside claude code to see the file behind each rule. [5]

```
/permissions
```

find `Bash(git push *)` under **ask** to verify the starter without pushing anything. when you approve a bash command permanently in the terminal, claude code saves the rule in your local file. look for it under **allow**. [5]

claude code combines `permissions.allow` entries across files. an empty local list adds no approvals and leaves the team's rules in place. [1] when several rules match, claude code checks `deny` first, then `ask`, then `allow`. a local approval can't cancel a shared request for confirmation. [5]

## how do i try a setting for one session?

pass `--settings` when you start claude code. in bash or zsh, this brings the tips back for one session unless your organization sets that key. [1]

```
claude --settings '{"spinnerTipsEnabled": true}'
```

to keep a preference such as your [claude code theme](https://dusk.bot/guides/claude-code-themes), open the config menu inside claude code. the menu offers a few personal options and saves most choices in your user file. [1] [11]

```
/config
```

## why is claude code ignoring my settings.json?

claude code can skip a whole file for a trailing comma or skip a single malformed permission rule. this read-only command lists the errors. run it from the same project folder in your shell. [1] [6]

```
claude doctor
```

- **the shared file is missing.** claude code looks for `.claude/settings.json` in the session's working folder. starting in a subfolder can miss the team's file even when the local file loads. start at the repository root if that's where the shared file lives. [1]
- **the model stayed the same.** claude code reloads most settings as you edit, but reads `model` at startup. open a new session. at launch, the `--model` flag beats the `ANTHROPIC_MODEL` environment variable, which beats the file value. [1] [7]
- **the starting mode differs in vs code.** the extension ignores both project files when choosing the starting mode. look at `claudeCode.initialPermissionMode` in the extension settings. [9]

see also: [claude code environment variables](https://dusk.bot/guides/claude-code-environment-variables)

## where is managed-settings.json on my computer?

if the managed source shows `(file)`, look in the system folder for your operating system. [2]

- macos uses `/Library/Application Support/ClaudeCode/managed-settings.json`
- linux and wsl use `/etc/claude-code/managed-settings.json`
- windows uses `C:\Program Files\ClaudeCode\managed-settings.json`

if you see `(drop-ins)`, look in the neighboring `managed-settings.d` folder. your organization can also send policy without putting a file on your computer. [2]

## can i look up a setting's source in code?

yes. if you use anthropic's typescript agent sdk, its experimental `resolveSettings()` function reports the source of each top-level key. look at `provenance.spinnerTipsEnabled?.source` for the tips setting. [4]

the result can differ from a live session. the function skips server policy unless you pass it in and never runs a policy helper. [4]

## questions

### why can't i find a claude code settings file after installing?

installing claude code doesn't create a settings file. saving a theme creates your user file. if you set `CLAUDE_CONFIG_DIR`, look for `settings.json` in that folder instead. [1]

### does claude code read permissions from ~/.claude.json too?

no. claude code keeps account details, folder trust decisions and some [mcp server settings](https://dusk.bot/guides/claude-code-mcp-servers) in `~/.claude.json` in your home folder. put personal permission rules and hooks in `~/.claude/settings.json` inside the hidden `.claude` folder. [1] [6]

### should i put coding rules in settings.json or claude.md?

put team conventions and build instructions in `CLAUDE.md` so [claude code can remember them](https://dusk.bot/guides/claude-code-memory). to block a tool, use a permission rule in `settings.json` instead. claude code enforces tool rules even when a prompt asks for something else. [5] [6]

### can i turn off usage reports in claude code settings?

yes. by default, direct connections to anthropic send usage metrics to anthropic and third-party logging services. set `DISABLE_TELEMETRY` to the string `"1"` in your user file's `env` section. this can also disable remote control. [3] [8]

set `DISABLE_ERROR_REPORTING` the same way to stop separate reports to an error tracking service. [8]

## sources

1. [anthropic on claude code settings files and precedence](https://code.claude.com/docs/en/settings), checked 28 december 2026
2. [anthropic on managed settings and system paths](https://code.claude.com/docs/en/managed-settings), checked 28 december 2026
3. [claude code settings reference](https://code.claude.com/docs/en/settings-reference), checked 28 december 2026
4. [anthropic's typescript agent sdk and resolveSettings()](https://code.claude.com/docs/en/agent-sdk/typescript#resolvesettings), checked 28 december 2026
5. [claude code permission rules and bash matching](https://code.claude.com/docs/en/permissions), checked 28 december 2026
6. [anthropic on finding invalid settings](https://code.claude.com/docs/en/debug-your-config), checked 28 december 2026
7. [claude code model selection at startup](https://code.claude.com/docs/en/model-config), checked 28 december 2026
8. [anthropic on usage metrics and error reporting](https://code.claude.com/docs/en/data-usage), checked 28 december 2026
9. [anthropic on starting modes and manual approval](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
10. [claude code checkpoints and changes made by bash](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
11. [claude code help: commands](https://code.claude.com/docs/en/commands), checked 28 december 2026

## read next

- [**how do i stop claude code asking for permission every time?** run the tests. ask before a push.](https://dusk.bot/guides/claude-code-permissions)
- [**how does claude code turn a prompt into a file edit?** the model chooses. the tool edits.](https://dusk.bot/guides/claude-code-architecture)
- [**how do i change the model in claude code?** change the model without losing the chat.](https://dusk.bot/guides/claude-code-change-model)
- [**claude code --dangerously-skip-permissions: what it does, and safer ways** what still prompts in bypass mode.](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**how do i use claude code plan mode?** leave without approving the plan.](https://dusk.bot/guides/claude-code-plan-mode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
