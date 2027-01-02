---
title: "Install Codex on Windows and fix sandbox setup errors"
description: "Choose the desktop app, PowerShell or WSL2. Get the install commands and fix sandbox setup failures, Windows error 1385 and blocked scripts."
url: https://dusk.bot/guides/codex-windows
---

# how to run codex on windows with or without wsl

codex runs on windows without the windows subsystem for linux (wsl). [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-windows#how-made)

install the chatgpt desktop app with `winget install --id 9PLM9XGG6VKS -s msstore` in powershell (admin approval required). [1] [5] choose **codex** in the product selector. [7] for the command-line interface (cli), use the standalone powershell installer. [4] use wsl2 for linux tools or existing wsl projects. [3]

## which codex setup should i use on windows?

| route | choose it if | where to work |
| --- | --- | --- |
| desktop app [1] | you want file previews, parallel chats and a pane for reviewing changes | keep your project on a windows drive. the app runs commands in powershell by default |
| native cli in powershell [4] [5] | you prefer a command-line interface (cli) or want to call codex from scripts | open powershell in your windows project folder |
| wsl2 [3] | you need linux tools or already develop inside wsl | run codex in linux and keep your project under your linux home folder |

## how to install the codex desktop app on windows

**if you install the desktop app yourself, an administrator must approve the installation.** [5]

open powershell and run this to get chatgpt from the microsoft store. [1]

```
winget install --id 9PLM9XGG6VKS -s msstore
```

if windows can't find `winget`, update windows or install windows package manager first. [2]

open chatgpt and choose **codex** in the product selector. [7] select **add new project** or press `Ctrl+O` to open your project folder. [1]

the review pane relies on git. if git is missing on windows, run `winget install Git.Git` in powershell. [1]

## how to install the codex cli in powershell

**install codex under the windows account you'll use for coding.** the standalone installer puts its files in the current user's profile and updates that user's command search path. [5]

this installer bypasses powershell's script policy for this run. [4] if you already have npm, you can also [install the cli with npm](https://dusk.bot/guides/install-codex-cli) using the global package. [4]

for the standalone install, open a new powershell window and run this command. [4]

```
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
```

open a fresh powershell window without administrator rights in your project folder. [5] [4] these lines show which copy powershell found, print its version and start codex. [5]

```
Get-Command codex
codex --version
codex
```

choose **sign in with chatgpt** on the first run. [4] for a first task, ask codex to explain how the project runs without editing any files.

## how to run codex in wsl2

**keep projects you work on inside wsl2 in your linux home folder.** a folder like `~/code/my-app` gives you faster file access and fewer permission problems than working through `/mnt/c/...` on a windows drive. [3]

open powershell as an administrator. run the first line if you need to install wsl. [3] the second opens a linux shell. [3]

```
wsl --install
wsl
```

inside wsl2, open your project folder and install the linux cli. [3] the second command starts codex. [4]

```
curl -fsSL https://chatgpt.com/codex/install.sh | sh
codex
```

using the desktop app? open **settings**, switch the agent from **windows native** to **wsl** and restart the app. [1] changing the integrated terminal alone leaves the agent where it was. [1]

press `Ctrl+O` and enter `\\wsl$\` in file explorer. choose your linux distribution and project folder. [1] wsl1 support ended after codex 0.114. [3]

see also: [claude code on windows](https://dusk.bot/guides/install-claude-code-windows), [codex for mac and linux](https://dusk.bot/guides/codex-app-mac-linux)

## why does the windows sandbox ask for admin approval?

**the sandbox controls which files a command can use and whether it can reach the network.** [2] network access starts off by default. [8]

on compatible devices, the desktop app automatically prefers microsoft execution containers (`mxc`) for consumer accounts. [2] this isolates commands without admin approval for setup, extra windows accounts or local firewall rules. [2]

microsoft introduced `mxc` in windows 11 24h2 (build 26100.9278) and 25h2 (build 26200.9278). [2] support is still rolling out, so a matching build alone doesn't guarantee it. [2]

on windows 10 and earlier windows 11 builds, codex uses a legacy sandbox. [2] the same two options apply when `mxc` is unavailable or disabled. [2]

- **elevated** is the preferred fallback. an administrator approves setup, but commands inside the sandbox run without admin rights. [2] setup creates dedicated windows accounts and adds firewall rules. [2]
- **unelevated** uses a restricted version of your windows account when policy allows it. [2] network isolation is weaker, and codex can't enforce rules that block reads of particular paths. [2]

when the foreground command ends, `mxc` stops any child processes still running. [2] if a script starts your development server in the background, test that workflow before switching.

for enterprise deployments and the standalone cli, enable the same preference in your [codex configuration file](https://dusk.bot/guides/codex-config-toml) to try `mxc` first. [2]

```
[features]
prefer_mxc = true
```

your administrator can set this as a default or enforce `features.prefer_mxc = true` through `requirements.toml`. [2] if the device or workplace policy doesn't support `mxc`, codex falls back to the legacy setup. [2]

## what to do if codex sandbox setup didn't finish

**if you dismissed the administrator prompt, restart codex and retry `elevated` sandbox setup.** [2] approve the prompt if you're allowed to. [2]

- **work laptop.** ask your administrator whether windows permits local account creation, firewall changes and the sandbox accounts' required sign-in rights. [2] they can also prepare the elevated sandbox for your account in advance. [2]
- **windows error 1385.** windows is refusing the type of sign-in the sandbox account needs. [2] ask your administrator to review those rights even if the accounts already exist. [2]
- **still blocked.** if your organization permits the weaker `unelevated` option, use it temporarily while your administrator investigates. [2]

in the desktop app, open **settings > configuration > open config.toml**. [9] for the native cli, edit `%USERPROFILE%\.codex\config.toml`, the default configuration file it shares with the windows app. [1] [2] under `[windows]` set `sandbox` to `"unelevated"` for the fallback. [2]

if `mxc` fails, codex cli 0.162.0 and later can test it without changing your saved selection. [2] run this from your project folder in powershell. [2]

```
codex -c windows.sandbox=mxc sandbox --include-managed-config --permission-profile :workspace -- cmd.exe /d /c echo MXC_OK
$LASTEXITCODE
```

look for `MXC_OK` followed by `0` to confirm the command started successfully. [2] use `/status` and `/debug-config` inside the cli to inspect your normal session settings. [5]

before sharing logs, look through them for sensitive information. [6] never send the contents of `CODEX_HOME/.sandbox-secrets/` to support. [2] the sandbox log is `CODEX_HOME/.sandbox/sandbox.log`, normally `%USERPROFILE%\.codex\.sandbox\sandbox.log` on windows. [1] [2] send it with your windows build, sandbox choice and error message. [2]

## when powershell says running scripts is disabled

**if the error names `npm.ps1`, look at powershell's script policy first.** [1]

```
npm.ps1 cannot be loaded because running scripts is disabled on this system.
```

this restriction can also stop powershell scripts that codex writes for you. [1]

relaxing the policy can allow scripts that powershell previously blocked. [1] on a work computer, ask your administrator before changing it.

if a less restrictive policy is appropriate, setting it to `RemoteSigned` is a common fix. [1]

```
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned
```

## what can full access change on windows?

**full access lets codex reach beyond your project folder and can lead to accidental data loss.** [1] it removes filesystem and network limits. [10]

the default auto preset lets codex edit files and run commands inside your workspace. it asks before going beyond it. [8] write access includes deleting files where windows permits it. [11]

save your work in git before a task and again afterward so you can revert changes. [4]

if you want fewer interruptions, look for **approve for me** below the message box. [6] both **ask for approval** and **approve for me** keep the sandbox in place on windows and wsl2. [1] see [how codex approvals work](https://dusk.bot/guides/codex-dangerously-skip-permissions) before changing those limits.

## how to remove the windows sandbox accounts

**removing codex? this command clears the legacy sandbox accounts and network rules across the whole pc.** [10] on a shared computer, agree on the cleanup with anyone else who uses codex first.

to use `elevated` after cleanup, you'll need to repeat setup with administrator approval. [2]

run the cleanup from powershell with the codex cli. [10]

```
codex sandbox uninstall
```

your codex home folder stays intact. [10] the windows app and native cli share `%USERPROFILE%\.codex` by default. [1]

if you also want to remove the desktop app, uninstall it through windows settings. [10] local coding chats and settings stay in your codex home folder by default. [10]

## questions

### does codex work on windows 10?

openai recommends windows 11. recent, fully updated windows 10 installations get best-effort support. in practice, you need windows 10 version 1809 or newer for the required console features. [2] windows 10 lacks `mxc`, so the preferred fallback is the `elevated` sandbox, which needs administrator approval for setup. [2]

### why can't powershell find codex after installation?

open a new powershell window under the account that ran the installer. [5] for a standalone installation, look for `%LOCALAPPDATA%\Programs\OpenAI\Codex\bin` in that account's `PATH` environment variable. [5] if the wrong version starts, run `Get-Command codex` to find the installation powershell picked. [5]

### where should i keep my files if i use both windows and wsl?

if the agent runs in powershell, keep the project on a windows drive and use `/mnt/<drive>/...` to reach it from linux. [1] if the agent runs in wsl2, keep the project under your linux home folder for faster file access. [3]

### why are my codex chats and settings missing in wsl2?

the wsl cli uses its linux home directory by default. it doesn't automatically share saved sign-ins, settings or chat history with the windows app. [1] you can sync the two codex folders or set `CODEX_HOME` inside wsl to point to the windows folder. [1]

## sources

1. [openai on the windows desktop app and powershell](https://learn.chatgpt.com/docs/windows/windows-app), checked 28 december 2026
2. [openai on windows sandbox setup and troubleshooting](https://learn.chatgpt.com/docs/windows/windows-sandbox), checked 28 december 2026
3. [openai on running codex inside wsl](https://learn.chatgpt.com/docs/windows/wsl), checked 28 december 2026
4. [openai on installing and running the codex cli](https://learn.chatgpt.com/docs/codex/cli), checked 28 december 2026
5. [openai on windows installation and administrator permissions](https://learn.chatgpt.com/docs/enterprise/windows-deployment), checked 29 december 2026
6. [openai on codex permissions and sharing logs](https://learn.chatgpt.com/docs/reference/troubleshooting), checked 29 december 2026
7. [openai chatgpt quickstart](https://learn.chatgpt.com/docs/quickstart), checked 29 december 2026
8. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
9. [openai best practices for codex](https://learn.chatgpt.com/guides/best-practices), checked 29 december 2026
10. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
11. [codex permission profiles](https://learn.chatgpt.com/docs/permissions), checked 29 december 2026

## read next

- [**how to install codex on linux** get codex running on your linux machine.](https://dusk.bot/guides/codex-linux)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
