---
title: "How to install Claude Code on Mac, Windows and Linux"
description: "Install Claude Code on Mac, Windows, Linux or WSL. Compare Homebrew with the native installer, find which copy runs and fix five common errors."
url: https://dusk.bot/guides/install-claude-code
---

# how to install claude code on mac, windows and linux

to install claude code, anthropic's coding assistant, run `curl -fsSL https://claude.ai/install.sh | bash` in your terminal on mac, linux or wsl. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/install-claude-code#how-made) · [Deutsch](https://dusk.bot/de/claude-code-installieren) · [Português](https://dusk.bot/pt-br/instalar-claude-code) · [日本語](https://dusk.bot/ja/claude-code-install)

on windows, run `irm https://claude.ai/install.ps1 | iex` in powershell. [2] once `claude --version` prints a number in a new terminal, run `claude` in your project folder to sign in. [3]

## which claude code install command should i use?

pick one installer, then follow the last two rows. native installs update themselves. homebrew and winget leave updates to you by default. [2]

on a mac, press CmdSpace and search for **terminal**. on windows, open **powershell** from the start menu. its prompt starts with `PS` by default. [4] [5]

the native commands download and run a script from `claude.ai` without a progress bar. [4] commands from the docs, read 28 december 2026. [2]

| where to run it | command | what to look for |
| --- | --- | --- |
| mac, linux or wsl (native) [2] [5] | `curl -fsSL https://claude.ai/install.sh \| bash` | native launcher at `~/.local/bin/claude` |
| windows powershell (native) [2] [5] | `irm https://claude.ai/install.ps1 \| iex` | native copy at `%USERPROFILE%\.local\bin\claude.exe` |
| mac with homebrew [2] [5] | `brew install --cask claude-code` | `claude-code` for the stable release |
| windows with winget [2] [6] | `winget install Anthropic.ClaudeCode` | `Anthropic.ClaudeCode` in winget's id column |
| new terminal after install [3] | `claude --version` | a version number followed by `(Claude Code)` |
| your project folder [3] | `claude` | a browser sign-in prompt on first use |

see also: [claude code on windows](https://dusk.bot/guides/install-claude-code-windows)

## how do i sign in to claude code?

sign in with your [paid claude plan](https://dusk.bot/ai-plans/claude-code) or console account in the browser window that opens. when you return to the terminal, your project folder and model name appear above the prompt. [3]

if no browser opens, press c at the login prompt. paste the link into your browser and sign in. copy the whole code back into the terminal, including the `#` in the middle. [5]

want to use your [subscription instead of api credits](https://dusk.bot/guides/claude-subscription-vs-api)? decline any prompt to use an existing `ANTHROPIC_API_KEY` on first launch. claude code remembers your choice. [7] [3]

## should i install claude code with homebrew on a mac?

choose homebrew if you want to [update claude code](https://dusk.bot/guides/update-claude-code) alongside your other mac apps. [2]

the standard homebrew package, or cask, follows the stable channel. stable usually runs about a week behind and skips releases with serious bugs. [2]

for a feature the day it ships, choose this cask instead. `@latest` changes the release channel. you still handle updates. [2] [5]

```
brew install --cask claude-code@latest
```

## how can i tell which claude code install i'm using?

find the file your terminal opens. homebrew can list claude code while your terminal still opens the native copy. [5]

on **mac, linux or wsl**, list every match. if you see a path, run the second line to inspect the active copy. [5]

```
which -a claude
ls -la "$(command -v claude)"
```

a link into `~/.local/share/claude/versions/` identifies the native installer. a path under `~/.claude/local/` points to an older npm install. [5]

**homebrew** lists `claude-code` for stable or `claude-code@latest` for latest. an empty result means neither cask is installed. [5]

```
brew list --cask | grep claude-code
```

for a global **npm** install on mac or linux, look for `@anthropic-ai/claude-code` with a version number. [5]

```
npm -g ls @anthropic-ai/claude-code 2>/dev/null
```

in **windows powershell**, the first command lists matches. the second shows which file powershell opens. [5]

```
where.exe claude
Get-Command claude | Select-Object Source
```

a match in **winget** alone doesn't tell you which copy runs. winget lists apps installed other ways too. [6]

```
winget list
```

if you get a version number but no session, run this read-only check of the install and settings. [2]

```
claude doctor
```

see also: [install codex cli](https://dusk.bot/guides/install-codex-cli)

## how do i fix these five claude code install errors?

if your editor only shows exit code 1, start `claude` in the same project's terminal. look for the specific error there. [8]

### 1. why can't brew find the claude-code cask?

refresh homebrew's list of casks, then repeat the install command. [5]

```
brew update
```

### 2. why does windows reject `irm` or `&&`?

if windows doesn't recognize `irm`, you're in command prompt. open powershell from the start menu. [2] if powershell rejects `&&`, you pasted the command prompt line. use the powershell row instead. [2]

the command prompt installer writes `install.cmd` in the current folder and deletes it on success. use an empty folder or switch to powershell to protect any file with that name. [2]

```
curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd
```

### 3. why do i get a syntax error near `<` or a 403?

html after the `<` sign means your terminal received a web page. wait a few minutes and retry. if the script still fails, try homebrew on mac or winget on windows. [5]

**app unavailable in region** means anthropic doesn't offer claude code in your country. a 403 during download can also mean a network block. ask your network administrator whether the firewall allows `downloads.claude.ai` before switching installers. [5]

### 4. why does linux say killed during setup?

on linux, exit code 137 during installation often means the server ran out of memory. [5] installing needs roughly 512 mb of free memory. [5] close other programs or add swap space, then retry. [5]

### 5. why does my terminal say “command not found: claude”?

restart your terminal or the editor that contains it. either can keep an old `PATH`, the list of folders your terminal searches. [5]

on mac, linux or wsl, look for the native launcher. [5]

```
ls -la ~/.local/bin/claude
```

if the file is missing, editing `PATH` won't help. look for a homebrew or npm copy before installing again. if the file exists but `which -a claude` didn't list it, add the folder once. [5]

these lines save and reload the change for **zsh**, the default shell on mac. [5]

```
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

for **bash on linux or wsl**, use these lines instead. [5]

```
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc
```

on **windows**, look for the native file in powershell. [5]

```
Test-Path "$env:USERPROFILE\.local\bin\claude.exe"
```

`False` means the native file is missing. if you see `True` but windows can't find the command, open **environment variables**. add `%USERPROFILE%\.local\bin` to your **user path**. [5]

open a fresh terminal and repeat the version check after any path change. [5]

## will claude code run on my computer?

claude code needs 4 gb or more of ram and an x64 or arm64 processor. [2] you'll also need internet access in a country where anthropic offers claude code. [2]

| system | minimum version |
| --- | --- |
| mac | macos 13 [2] |
| windows | windows 10 version 1809 or windows server 2019 [2] |
| linux | ubuntu 20.04, debian 10 or alpine 3.19 [2] |

on alpine linux, install bash and curl before you use the native command. alpine leaves both out by default. [2]

see also: [claude code on ubuntu](https://dusk.bot/guides/install-claude-code-ubuntu)

## questions

### can i use claude code with claude's free plan?

no. claude code access comes with pro, max, ultra, team and enterprise. [2] you can also use a claude console account with prepaid api credits or a supported cloud provider such as amazon bedrock. [3]

### do i need node.js or npm to install claude code?

no. the native installer needs neither. the npm package needs node.js 18 or later. [2] npm 12 skips install scripts by default. npm can also miss the download if you disable optional dependencies. [5] if npm reports a permission error, use the native installer. adding `sudo` can break future updates. [5] [2]

### do i need git or wsl to install claude code on windows?

no. you can install claude code in powershell without administrator rights or git for windows. [2] if your project uses linux tools, run the linux installer inside the wsl terminal. choose wsl 2 if you need to sandbox commands. native windows and wsl 1 lack that option. [2]

### why does claude code work in vs code but not in my terminal?

the vs code extension keeps a private copy for its chat panel. it doesn't add claude code to your terminal's search path. install the command separately for terminal use. [5]

## sources

1. [anthropic on claude code in the terminal](https://code.claude.com/docs/en/overview), checked 28 december 2026
2. [anthropic on install commands, requirements and release channels](https://code.claude.com/docs/en/setup), checked 28 december 2026
3. [anthropic on the first claude code session](https://code.claude.com/docs/en/quickstart), checked 28 december 2026
4. [anthropic's terminal guide for new users](https://code.claude.com/docs/en/terminal-guide), checked 28 december 2026
5. [anthropic on finding installed copies and fixing install and login errors](https://code.claude.com/docs/en/troubleshoot-install), checked 28 december 2026
6. [microsoft on the apps winget lists](https://learn.microsoft.com/en-us/windows/package-manager/winget/list), checked 28 december 2026
7. [anthropic on how claude code chooses between an api key and a subscription](https://code.claude.com/docs/en/authentication), checked 28 december 2026
8. [claude code help: errors](https://code.claude.com/docs/en/errors), checked 28 december 2026

## read next

- [**how do i change claude code themes?** pick a theme you can read.](https://dusk.bot/guides/claude-code-themes)
- [**how do i uninstall claude code?** remove the command and keep your chats.](https://dusk.bot/guides/uninstall-claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
