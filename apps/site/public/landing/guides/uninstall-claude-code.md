---
title: "How to uninstall Claude Code on Mac, Windows and Linux"
description: "Uninstall Claude Code on Mac, Windows or Linux. Match the command to your install, keep your chats and find out why the .claude folder comes back."
url: https://dusk.bot/guides/uninstall-claude-code
---

# how do i uninstall claude code?

to uninstall claude code, use the package manager that installed anthropic's coding assistant. for a native install, remove the launcher and the versions folder. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/uninstall-claude-code#how-made)

on a mac, those paths are `~/.local/bin/claude` and `~/.local/share/claude/` by default. leave `~/.claude/` and `~/.claude.json` alone to keep your chats and settings. [1]

## which claude code uninstall command do i need?

if you're unsure how you installed claude code, start with this read-only report in your terminal. [1]

```
claude doctor
```

[export chats or sign out](https://dusk.bot/guides/uninstall-claude-code#what-should-i-save-before-i-uninstall-claude-code) while claude code still runs. close your sessions before uninstalling. if you see several installs, [find the path](https://dusk.bot/guides/uninstall-claude-code#why-does-claude-still-run-after-i-uninstall-it) before choosing a row. [2] on linux, [removing the package source](https://dusk.bot/guides/uninstall-claude-code#how-do-i-remove-the-claude-code-repository-on-linux) takes a separate step. [1]

commands from the docs, read 28 december 2026. [1] [2]

| install or issue | look for | what to do |
| --- | --- | --- |
| native on mac, linux or wsl [1] [2] | `~/.local/bin/claude` links to a saved version | [remove the launcher](https://dusk.bot/guides/uninstall-claude-code#how-do-i-uninstall-claude-code-on-mac-linux-or-wsl) and the whole `~/.local/share/claude/` folder |
| homebrew, stable [1] [2] | the `claude-code` cask on mac | `brew uninstall --cask claude-code` |
| homebrew, latest [1] [2] | the `claude-code@latest` cask on mac | `brew uninstall --cask claude-code@latest` |
| native on windows [1] [2] | `claude.exe` in `%USERPROFILE%\.local\bin` | [remove the file in powershell](https://dusk.bot/guides/uninstall-claude-code#how-do-i-uninstall-claude-code-on-windows) along with `%USERPROFILE%\.local\share\claude` |
| winget [1] | windows package `Anthropic.ClaudeCode` | `winget uninstall Anthropic.ClaudeCode` |
| global npm [1] [2] | npm lists `@anthropic-ai/claude-code` globally | `npm uninstall -g @anthropic-ai/claude-code` |
| older local npm [2] [3] | the launcher points into `~/.claude/local/` | [remove only the local subfolder](https://dusk.bot/guides/uninstall-claude-code#why-does-claude-still-run-after-i-uninstall-it) to keep your chats |
| apt [1] | `claude-code` package on debian or ubuntu | `sudo apt remove claude-code` |
| dnf [1] | `claude-code` package on fedora or red hat enterprise linux | `sudo dnf remove claude-code` |
| apk [1] | `claude-code` package on alpine linux | `apk del claude-code` |
| chats and settings [3] | transcripts in `~/.claude/projects/` | keep [your settings](https://dusk.bot/guides/uninstall-claude-code#what-files-does-claude-code-leave-behind) in `~/.claude/` and `~/.claude.json` too |
| the command still works [1] [2] | another copy or a shell alias | [find the remaining path](https://dusk.bot/guides/uninstall-claude-code#why-does-claude-still-run-after-i-uninstall-it) in a new terminal |
| the folder returns [1] | the vs code extension, jetbrains plugin or claude desktop | keep the folder or [uninstall those extensions and apps](https://dusk.bot/guides/uninstall-claude-code#why-does-the-claude-folder-keep-coming-back) first |

see also: [uninstall openclaw](https://dusk.bot/guides/uninstall-openclaw)

## how do i uninstall claude code on mac, linux or wsl?

on a mac with homebrew, uninstall whichever cask you installed. match the output below to the [stable or latest row](https://dusk.bot/guides/uninstall-claude-code#which-claude-code-uninstall-command-do-i-need). [1] [2]

```
brew list --cask | grep claude-code
```

for a native install on mac, linux or wsl, find the launcher first. [2]

```
ls -la ~/.local/bin/claude
```

an arrow pointing into `~/.local/share/claude/versions/` identifies a native install. if the file is missing, skip the next block and [look for an npm copy](https://dusk.bot/guides/uninstall-claude-code#why-does-claude-still-run-after-i-uninstall-it). [2]

these lines permanently delete the launcher and every version in the folder. if you replaced the launcher with your own script, save a copy first. [1]

```
rm -f ~/.local/bin/claude
rm -rf ~/.local/share/claude
```

## how do i uninstall claude code on windows?

use winget to remove its `Anthropic.ClaudeCode` package. for a native install, locate the file in powershell first. [1] [2]

```
Test-Path "$env:USERPROFILE\.local\bin\claude.exe"
```

if you see `False`, skip the next block. for wsl, follow the [linux steps](https://dusk.bot/guides/uninstall-claude-code#how-do-i-uninstall-claude-code-on-mac-linux-or-wsl) inside wsl. [1] [2]

only continue if you see `True`. these lines permanently delete the windows program and all its installed versions. [1]

```
Remove-Item -Path "$env:USERPROFILE\.local\bin\claude.exe" -Force
Remove-Item -Path "$env:USERPROFILE\.local\share\claude" -Recurse -Force
```

## what should i save before i uninstall claude code?

export a chat as plain text from inside the conversation. save the file outside the folders you'll delete. [4]

```
/export
```

to resume the chat in claude code, keep its project folder under `~/.claude/projects/` too. make a copy somewhere else if you may reinstall later. by default, claude code deletes most transcripts older than 30 days when it runs again. transcripts can contain passwords or keys from command output. [3]

if you're handing over the computer, sign out in your terminal before uninstalling. this clears saved [mcp](https://dusk.bot/guides/what-is-mcp) logins and plugin secrets. skip this step to keep your connections. [5]

```
claude auth logout
```

deleting `~/.claude/` can leave your claude code login in the mac keychain. on linux and windows, the folder contains your login in `.credentials.json` by default. keep backups private. [6]

see also: [uninstall hermes](https://dusk.bot/guides/uninstall-hermes-agent)

## what files does claude code leave behind?

your personal files stay in your home folder (`~` on mac and linux, `%USERPROFILE%` on windows). if you set `CLAUDE_CONFIG_DIR`, look there instead. [3]

- `~/.claude/CLAUDE.md` holds your instructions across projects. copy `~/.claude/skills/` to keep [skills you wrote](https://dusk.bot/guides/claude-skills). [3]
- `~/.claude/settings.json` holds permissions, hooks and model preferences. [3]
- `~/.claude.json` sits beside the folder. it holds account details, trusted projects and personal mcp server settings. [3]
- `~/.claude/projects/` contains the `.jsonl` transcripts and each project's memory folder. `~/.claude/history.jsonl` alone gives you your prompts without claude's replies. [3]
- `~/.claude/file-history/` holds copies of files before claude edited them. keep these for checkpoint restores. [3]
- on mac and linux, look in `~/.cache/claude/` for staged downloads and `~/.local/state/claude/` for lock files. [2]

leave the `.claude/` folder inside your project alone. teammates may share its settings and the `.mcp.json` file beside it. the `.claude/worktrees/` folder can even contain copies of your code with unfinished edits. [3] [7]

## why does claude still run after i uninstall it?

another install or a shell alias can keep the command working. in a fresh terminal, ask for the version. [1]

```
claude --version
```

a missing command means the shell can't find claude code. a version number means another copy still works. [2]

on mac, linux or wsl, list the remaining paths and match each to the table. [2]

```
which -a claude
```

in windows powershell, use this instead. [2]

```
where.exe claude
```

on mac or linux, look in `~/.zshrc` or `~/.bashrc` for an old `claude` alias. remove only the line pointing to the old copy. reopen the terminal. [2]

global npm removal leaves older local copies alone. on mac or linux, compare the local folder with npm's global list. [2]

```
ls -la ~/.claude/local/
npm -g ls @anthropic-ai/claude-code 2>/dev/null
```

the command for your system permanently deletes the `local` subfolder. skip this unless you found the old npm install there. [2]

**mac or linux**

```
rm -rf ~/.claude/local
```

**windows powershell**

```
Remove-Item -Recurse -Force "$env:USERPROFILE\.claude\local"
```

## why does the .claude folder keep coming back?

the vs code extension, jetbrains plugin and claude desktop each recreate `~/.claude/` the next time they run. [1]

keep the folder if you use those apps. otherwise, uninstall them first. in vs code, open **extensions**, choose **claude code**, then **uninstall**. [1] [8]

stop here to keep your data. the next commands permanently delete local chats, settings, tool permissions and mcp connections across projects. that includes chats from the vs code extension, plus the instructions, skills and memory in `~/.claude/`. there is no undo. [save what you need](https://dusk.bot/guides/uninstall-claude-code#what-should-i-save-before-i-uninstall-claude-code) first. [1]

**mac, linux or wsl** with default paths

```
rm -rf ~/.claude
rm ~/.claude.json
```

**windows powershell** with default paths

```
Remove-Item -Path "$env:USERPROFILE\.claude" -Recurse -Force
Remove-Item -Path "$env:USERPROFILE\.claude.json" -Force
```

## how do i remove the claude code repository on linux?

removing a linux package leaves its repository in place. keep it if you plan to reinstall. [1]

for **apt**, this deletes the claude code source list and signing key. [1]

```
sudo rm /etc/apt/sources.list.d/claude-code.list /etc/apt/keyrings/claude-code.asc
```

for **dnf**, this deletes the claude code repository file. [1]

```
sudo rm /etc/yum.repos.d/claude-code.repo
```

for **apk**, save a copy of the system repository list first. these lines edit that list and delete the claude code signing key. [1]

```
sed -i '\|downloads.claude.ai/claude-code/apk|d' /etc/apk/repositories
rm /etc/apk/keys/claude-code.rsa.pub
```

## questions

### can i delete one project's claude code history without uninstalling?

yes. replace `~/work/my-repo` with your project path in both commands. the first previews the files without deleting anything. versions before 2.1.288 call it `claude project purge` instead. [9] [3]

```
claude purge ~/work/my-repo --dry-run
```

stop at the preview to keep your data. confirming the next command permanently deletes that project's local chats, memory, tasks, file history and typed prompts. it also removes the project's entry in `~/.claude.json`, including its trust setting and mcp servers. your code stays. temporary images and older settings backups can remain. [3]

```
claude purge ~/work/my-repo
```

### why did the claude code extension reinstall itself in vs code?

connecting claude code to an open vs code window from an external terminal can reinstall the extension. to prevent that, set `autoInstallIdeExtension` to `false` in `~/.claude.json` before you uninstall the extension again. [5]

### does removing the vs code extension uninstall the claude command?

no. the vs code chat panel uses its own copy of claude code. the terminal command comes from a separate install. both can read the same conversations and settings. [8]

## sources

1. [anthropic on installing and uninstalling claude code](https://code.claude.com/docs/en/setup), checked 28 december 2026
2. [anthropic on finding duplicate installs and older npm copies](https://code.claude.com/docs/en/troubleshoot-install), checked 28 december 2026
3. [anthropic on the .claude folders, local history and project cleanup](https://code.claude.com/docs/en/claude-directory), checked 28 december 2026
4. [claude code commands for saving a conversation](https://code.claude.com/docs/en/commands), checked 28 december 2026
5. [anthropic on returning vs code extensions and saved logins](https://code.claude.com/docs/en/vs-code-troubleshooting), checked 28 december 2026
6. [where claude code stores login credentials](https://code.claude.com/docs/en/authentication), checked 28 december 2026
7. [anthropic on files in claude code worktrees](https://code.claude.com/docs/en/worktrees), checked 28 december 2026
8. [anthropic on uninstalling the vs code extension](https://code.claude.com/docs/en/vs-code-settings), checked 28 december 2026
9. [claude code help: cli reference](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026

## read next

- [**how to install claude code on mac, windows and linux** one command for your terminal. five fixes.](https://dusk.bot/guides/install-claude-code)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
