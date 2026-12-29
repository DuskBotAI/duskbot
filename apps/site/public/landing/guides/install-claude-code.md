---
title: "How to install Claude Code on Mac, Windows and Linux"
description: "Install Claude Code on Mac, Windows, Linux or WSL. Check which copy opens, confirm who pays for the first request and fix five common setup errors."
url: https://dusk.bot/guides/install-claude-code
---

# how do i install claude code on mac, windows or linux?

to install claude code on mac, linux or wsl, open a terminal and run `curl -fsSL https://claude.ai/install.sh | bash`. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/install-claude-code#how-made) · [Deutsch](https://dusk.bot/de/claude-code-installieren) · [Português](https://dusk.bot/pt-br/instalar-claude-code) · [日本語](https://dusk.bot/ja/claude-code-install)

on windows, use `irm https://claude.ai/install.ps1 | iex` in powershell. [2] both commands download and run anthropic’s installer. [4] open a new terminal, run `claude --version`, then run `claude` in your project folder to sign in. [3]

## which claude code install command should i use?

**use the native installer if you want automatic updates.** pick homebrew or winget if you usually manage updates yourself. choose one of the first four rows. finish with the last two. [2]

on a mac, press CmdSpace and search for **terminal**. on windows, open **powershell** from the start menu. its prompt starts with `PS` by default. [4] [5]

compare the address with [anthropic’s install instructions](https://code.claude.com/docs/en/setup) before pasting a script. the download can look idle because it has no progress bar. [4] we checked the commands on 30 december 2026.

| where to run it | command | what to look for |
| --- | --- | --- |
| mac, linux or wsl (native) [2] [5] | `curl -fsSL https://claude.ai/install.sh \| bash` | native launcher at `~/.local/bin/claude` |
| windows powershell (native) [2] [5] | `irm https://claude.ai/install.ps1 \| iex` | native copy at `%USERPROFILE%\.local\bin\claude.exe` |
| mac with homebrew [2] [5] | `brew install --cask claude-code` | `claude-code` for the stable release |
| windows with winget [2] [6] | `winget install Anthropic.ClaudeCode` | `Anthropic.ClaudeCode` in winget's id column |
| new terminal after install [3] | `claude --version` | a version number followed by `(Claude Code)` |
| your project folder [3] | `claude` | a browser sign-in prompt if you need to log in [7] |

see also: [cowork on windows and linux](https://dusk.bot/guides/claude-cowork-windows)

## how do i sign in to claude code?

**start `claude` in a project you know and trust.** sign in with your [paid claude plan](https://dusk.bot/ai-plans/claude-code) or console account in the browser that opens. look for the project folder and model above the terminal prompt. [3]

if no browser opens, press c at the login prompt. paste the link into your browser and sign in. if it asks for a code, copy the whole code back into the terminal, including the `#` in the middle. [5]

### how can i tell which account will pay?

before sending a question, type `/status` at the claude code prompt. if you have both a login and an api key, it marks the one it isn’t using. [7]

say you pay for pro and used a work api key on this laptop last week. in an interactive session, decline the prompt to use `ANTHROPIC_API_KEY` if you want your [subscription](https://dusk.bot/guides/claude-subscription-vs-api). claude code remembers your choice. [7]

already accepted it? open `/config` and turn off **Use custom API key**. that switch appears only while the variable is set. [7]

run `/status` again before you start. scripts that use `claude -p` can still use an api key set in their environment. [7]

### what should i try first?

pick a small project whose files you’re allowed to share. claude code can read those files when you ask about them. [3] for example, try this in a project with a readme.

```
what command does the readme give for running the tests?
include the heading where you found it. don’t run the tests or edit files.
```

open the readme yourself. if the heading or command belongs to another project, look at the folder above the prompt.

**what does each check prove?**

1. **the command works** `claude --version` prints a version in a fresh terminal.
2. **the project is right** the folder above the prompt matches your project.
3. **the account is right** `/status` shows which login or key is active.

type `claude --version` in the terminal and `/status` inside claude code. [3] [7]

## should i install claude code with homebrew on a mac?

**choose homebrew** if you want to [update claude code](https://dusk.bot/guides/update-claude-code) alongside your other mac apps. [2]

the standard homebrew package, or cask, follows the stable channel. stable usually runs about a week behind and skips releases with serious bugs. [2]

for a feature the day it ships, choose this cask instead. `@latest` changes the release channel. you still handle updates by default. [2] [5]

```
brew install --cask claude-code@latest
```

**want stable releases and automatic updates together?** for a fresh install on mac, linux or wsl, use this native command. the channel you choose carries over to auto-updates. [2]

```
curl -fsSL https://claude.ai/install.sh | bash -s stable
```

## how can i tell which claude code install i'm using?

**find the file your terminal opens.** homebrew can list claude code while your terminal still opens the native copy. [5]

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

suppose the cask list says `claude-code` but the active link points into `~/.local/share/claude/versions/`. your terminal is using the native copy. upgrading the cask won’t change the file you just found. [2] [5] decide which to keep before [removing an extra copy](https://dusk.bot/guides/uninstall-claude-code).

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

**why would two terminals give different answers?**

**native launcher found**

- follow its link to see which version opens
- repeat in the second terminal

**a different file opens**

- look for a second install
- compare the two paths before updating

**no file found**

- restart the terminal
- find the launcher before editing your path

a version number on its own can’t tell you how you installed it. [5]

## how do i fix these five claude code install errors?

if your editor only shows **exit code 1**, start `claude` in the same project's terminal. look for the specific error there. [8]

### 1. why can't brew find the claude-code cask?

refresh homebrew's list of casks, then repeat the install command. [5]

```
brew update
```

### 2. why does windows reject `irm` or `&&`?

if command prompt rejects `irm`, you pasted a [windows powershell command](https://dusk.bot/guides/install-claude-code-windows). open powershell from the start menu. [2] if powershell rejects `&&`, you pasted the command prompt line. use the powershell row instead. [2]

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

if the file is missing, editing `PATH` won't help. look for a homebrew or npm copy before installing again. if the file exists, see whether its directory is already on your path. [5]

```
echo $PATH | tr ':' '\n' | grep -Fx "$HOME/.local/bin"
```

if the command prints the folder, skip the edits below. find the active copy instead. if it prints nothing, add the folder once. [5]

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

open a fresh terminal and run `claude --version` again after any path change. [5]

## will claude code run on my computer?

claude code needs 4 gb or more of ram and an x64 or arm64 processor. [2] you'll also need internet access in a country where anthropic offers claude code. [2]

| system | minimum version |
| --- | --- |
| mac | macos 13 [2] |
| windows | windows 10 version 1809 or windows server 2019 [2] |
| linux | ubuntu 20.04, debian 10 or alpine 3.19 [2] |

on alpine linux, install bash and curl before you use the native command. alpine leaves both out by default. [2]

on [ubuntu](https://dusk.bot/guides/install-claude-code-ubuntu), you can use apt if you want to update claude code alongside system packages. the native installer works there too. [2]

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

1. [anthropic on claude code in the terminal](https://code.claude.com/docs/en/overview), checked 30 december 2026
2. [anthropic on install commands, requirements and release channels](https://code.claude.com/docs/en/setup), checked 28 december 2026
3. [anthropic on the first claude code session](https://code.claude.com/docs/en/quickstart), checked 30 december 2026
4. [anthropic's terminal guide for new users](https://code.claude.com/docs/en/terminal-guide), checked 30 december 2026
5. [anthropic on finding installed copies and fixing install and login errors](https://code.claude.com/docs/en/troubleshoot-install), checked 28 december 2026
6. [microsoft on the apps winget lists](https://learn.microsoft.com/en-us/windows/package-manager/winget/list), checked 30 december 2026
7. [anthropic on how claude code chooses between an api key and a subscription](https://code.claude.com/docs/en/authentication), checked 30 december 2026
8. [claude code help: errors](https://code.claude.com/docs/en/errors), checked 28 december 2026

## read next

- [**how do i change claude code themes?** pick a theme you can read.](https://dusk.bot/guides/claude-code-themes)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
