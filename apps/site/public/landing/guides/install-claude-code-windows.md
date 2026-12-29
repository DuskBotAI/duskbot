---
title: "How to install Claude Code on Windows with PowerShell or WSL"
description: "Choose native Windows or WSL, copy the Claude Code command for PowerShell, CMD or Linux, and fix the errors you get in the wrong shell."
url: https://dusk.bot/guides/install-claude-code-windows
---

# how to install claude code on windows

to install claude code on windows, open powershell from the start menu. paste `irm https://claude.ai/install.ps1 | iex` and press enter. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/install-claude-code-windows#how-made)

if your project runs in the windows subsystem for linux (wsl), use the linux installer inside wsl. [1] run `claude --version` in a fresh terminal to confirm the install. [1]

## should i install claude code on native windows or in wsl?

install claude code, anthropic's coding assistant, where you normally run your project. [1] [5]

- **native windows** for powershell or command prompt (cmd). if you're unsure, start here. [1]
- **wsl** for projects that depend on linux tools. [1]
- **wsl 2** for claude code's bash sandbox. native windows and wsl 1 can't run the sandbox. [1]

commands from the docs, read 28 december 2026. [1] [3]

| what you see | where you are | what to do |
| --- | --- | --- |
| `PS C:\` or an `&&` separator error [1] | powershell on windows | `irm https://claude.ai/install.ps1 \| iex` |
| `C:\` without `PS`, or an error about `irm` [1] [10] | cmd on windows. use an empty folder so the installer can't overwrite and delete an existing `install.cmd` file | `curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd` |
| a linux prompt in ubuntu [1] [3] | linux in wsl. use wsl 2 for the bash sandbox | `curl -fsSL https://claude.ai/install.sh \| bash` |
| the installer has finished [1] [5] | a fresh window in the same shell | run `claude --version` first. if you see a version number, run `claude` in your project folder and sign in |

see also: [install claude code](https://dusk.bot/guides/install-claude-code), [install codex cli](https://dusk.bot/guides/install-codex-cli)

## how do i install claude code in powershell?

choose **windows powershell** from start. the `(x86)` entry can trigger a 32-bit error even on a 64-bit pc. [2] you don't need administrator rights to install claude code. [1]

paste this line and press Enter. `irm` downloads anthropic's script and `iex` runs it. [11]

```
irm https://claude.ai/install.ps1 | iex
```

leave the window open even if nothing moves. the download has no progress bar. [1] if the script itself fills the screen, copy the whole line including `| iex` at the end. [2]

if you see “The token '&&' is not a valid statement separator”, you pasted the cmd installer into powershell. stay in powershell and use the line above. [1]

## why does cmd say 'irm' is not recognized?

`irm` is a powershell shortcut. cmd can't run it. [1] switch to powershell or use the cmd installer in an empty folder.

the cmd download can overwrite a file named `install.cmd` in the current folder. [10] after a successful install, cmd deletes the file without asking. you can't recover it from the recycle bin. [1] [9]

```
curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd
```

both windows commands install the same program. you can switch between cmd and powershell without reinstalling claude code. [1]

## how do i install claude code in wsl?

install claude code inside your linux distribution. [1] if you already have one, open it from start and skip to the linux command. [3]

**if you don't have wsl**, open powershell as administrator. this command sets up wsl 2 and ubuntu by default. [3] you'll need windows 11 or windows 10 version 2004 (build 19041) or later for this shortcut. [3]

```
wsl --install
```

restart your pc. open ubuntu and choose a linux username and password. [3]

**in the linux terminal**, run the claude code installer. [1]

```
curl -fsSL https://claude.ai/install.sh | bash
```

if windows powershell complains about `fsSL` or can't find `bash`, you pasted the linux line into a windows shell. open your linux terminal before you paste it again. [2]

a path starting with `/mnt/c/` means you're still working on the windows drive. for faster access from linux, microsoft recommends keeping new projects in your linux home folder. [8]

## how do i check the install and sign in?

run the version check in a new terminal in your project folder. [1] if you installed claude code inside wsl, open that same linux distribution again. [1]

```
claude --version
```

a version number means the shell can find claude code. start your first session in that window. [5]

```
claude
```

sign in through your browser. back in the terminal, look at the folder above claude code's prompt before you ask for changes. [5]

if wsl doesn't open a browser or the browser can't reach `localhost`, press c at the login prompt. open the copied link in your windows browser. paste the entire code back into the terminal, including the `#` in the middle. [2]

## why doesn't windows recognize claude after installation?

windows looks for programs in the folders on your `Path`. the claude code installer can finish without adding its folder. [2]

open a new powershell window outside your editor. the first line looks for the file. the second lists the copies windows can find. [2]

```
Test-Path "$env:USERPROFILE\.local\bin\claude.exe"
where.exe claude
```

- **`True` and no match** means the file exists but windows can't find it. open **environment variables** in windows settings. under your user variables, edit `Path` and add `%USERPROFILE%\.local\bin` as a new entry. reopen the terminal and your editor. [2]
- **`False` and no match** means there's no native copy in the expected folder. if you installed inside wsl, open your linux terminal. if you meant to install on windows, run the powershell installer. [1] [2]
- **several paths** can explain why an old version keeps opening. the native windows installer puts `claude.exe` under `%USERPROFILE%\.local\bin` by default. [2]

if the error appears **inside wsl**, look for `~/.local/bin/claude` in linux. if the file exists, follow the installer's **setup notes** to add `~/.local/bin` to your linux `PATH`. [2]

if vs code reports [exit code 1](https://dusk.bot/guides/claude-code-exited-with-code-1), choose **show logs** to see what failed. [12] for a read-only report on the install and settings, run this in the terminal. [1]

```
claude doctor
```

## can i install claude code with winget instead?

yes. try winget if powershell keeps showing html from a web page instead of the install script. [2]

if you got a `403` error, check whether anthropic supports your region. a work proxy or firewall can also block the download. [2] winget still needs access to the same download servers. [2] [1]

```
winget install Anthropic.ClaudeCode
```

the install scripts keep claude code up to date in the background. with winget, you'll need to [update claude code](https://dusk.bot/guides/update-claude-code) yourself by default. [1]

## how do i turn on claude code's bash sandbox in wsl?

on wsl 2, turn on bash sandboxing inside claude code to limit file writes and network access. [4] installing wsl alone leaves the sandbox off. [4]

in powershell, look for `2` in the version column beside your linux distribution. [3]

```
wsl -l -v
```

in ubuntu or debian, install the packages the sandbox needs. [4]

```
sudo apt-get install bubblewrap socat
```

restart claude code in your project. open the sandbox panel from the claude code prompt. [4]

```
/sandbox
```

choose the mode with **regular permissions** to keep reviewing commands. wait for claude code to confirm the sandbox is on. if you see only **dependencies**, the panel shows what's missing. [4]

## questions

### does claude code work on windows 10?

yes. the native claude code installer supports windows 10 version 1809 or later. [1] besides internet access, claude code needs 4 gb or more of ram and an x64 or arm64 processor. [1]

### do i need git for windows or node.js to install claude code?

no. the native installer works without either. claude code uses powershell for commands if you don't have git bash. install git for windows if you need claude code's bash tool. [1] the npm package needs node.js 18 or later. [1]

### why does claude code work in vs code but not in powershell?

the vs code extension comes with a copy of claude code for its own chat panel. the extension doesn't put that copy on your windows `Path`. [2] install the standalone version in powershell, then quit and reopen vs code so its terminal picks up the change. [2]

### can i use claude code on windows with claude's free plan?

no. the [claude plans that include claude code](https://dusk.bot/ai-plans/claude-code) are pro, max, ultra, team and enterprise. [1] claude console uses [prepaid api credits](https://dusk.bot/guides/claude-subscription-vs-api) instead. [5] your employer may also provide access through a supported cloud provider. [5] you must be at least 18 to use a claude account. [6] claude code is available only in regions anthropic supports. [7]

## sources

1. [anthropic on installing claude code on windows and in wsl](https://code.claude.com/docs/en/setup), checked 28 december 2026
2. [claude code install, path and sign-in errors](https://code.claude.com/docs/en/troubleshoot-install), checked 28 december 2026
3. [microsoft on installing linux on windows with wsl](https://learn.microsoft.com/en-us/windows/wsl/install), checked 28 december 2026
4. [anthropic on enabling bash sandboxing in wsl 2](https://code.claude.com/docs/en/sandbox-setup), checked 28 december 2026
5. [claude code quickstart and sign-in options](https://code.claude.com/docs/en/quickstart), checked 28 december 2026
6. [claude account age requirement](https://support.claude.com/en/articles/13117299-minimum-age-requirement-access-restriction), checked 28 december 2026
7. [anthropic's list of supported countries and regions](https://www.anthropic.com/legal/supported-regions), checked 28 december 2026
8. [microsoft on where to keep project files in wsl](https://learn.microsoft.com/en-us/windows/wsl/filesystems), checked 28 december 2026
9. [microsoft on deleting files with del](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/del), checked 28 december 2026
10. [curl on saving a download to a named file](https://curl.se/docs/manpage.html#-o), checked 28 december 2026
11. [claude code terminal guide for windows](https://code.claude.com/docs/en/terminal-guide), checked 28 december 2026
12. [claude code help: errors](https://code.claude.com/docs/en/errors), checked 28 december 2026

## read next

- [**how to install claude code on ubuntu** use your laptop to sign in on a server.](https://dusk.bot/guides/install-claude-code-ubuntu)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
