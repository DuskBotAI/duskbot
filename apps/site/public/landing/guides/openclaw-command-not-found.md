---
title: "How to fix the OpenClaw “command not found” error"
description: "Find where npm put OpenClaw on macOS, Linux or Windows. Fix your PATH or retry an install blocked by scripts, permissions or missing Git."
url: https://dusk.bot/guides/openclaw-command-not-found
---

# how do i fix “openclaw: command not found”?

npm's global bin folder is usually missing from `PATH`. [17] add the folder containing openclaw to `PATH` and reopen your terminal. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-command-not-found#how-made)

run `npm prefix -g` to find it. look for `openclaw` inside `bin` on macos or linux, or `openclaw.cmd` in the printed folder on windows. [1] [2] if it's missing, check for install errors. [4]

## did the install fail or did my shell miss openclaw?

the default macos, linux and windows installers use global npm. [3] the prefix tells you where to look. finding the file there tells you which fix to try first. even if npm reported success, look back for a warning about blocked scripts. [1] [5]

**chose git in the installer?** skip the npm prefix. look for `~/.local/bin/openclaw` on macos or linux, or `%USERPROFILE%\.local\bin\openclaw.cmd` on windows. [18] [18]

| what you see | where to look | what to fix first |
| --- | --- | --- |
| `openclaw: command not found` [1] | macos or linux. compare `echo "$PATH"` with the folder containing `openclaw` | if `<npm-prefix>/bin` is missing from the output, add it to your shell startup file |
| `openclaw is not recognized` [2] [3] | windows. look for `openclaw.cmd` in the folder from `npm config get prefix` | add that folder to your user `PATH` and reopen powershell |
| `npm error spawn git` [6] | windows. see whether git for windows is installed and on `PATH` | make git available, reopen powershell and retry the installer |
| `EACCES` [3] [9] | linux. see whether root owns the folder from `npm prefix -g` | use a node version manager or a global folder you own |
| scripts blocked by `allowScripts` [4] [8] | run `npm -v` to find your npm version | allow the openclaw package's install scripts when you retry |
| `ENOSPC` during an update [10] | look at the disks holding npm's global folder and cache | free space on the affected disk before retrying |

## how do i get zsh or bash to find openclaw?

**try npm's bin folder in your current terminal before editing a file.** `PATH` is the list of folders your shell searches for commands. on macos and linux, npm puts global commands one folder below the prefix. [1]

if `openclaw` is missing from `PATH`, `install.sh` prints the exact line to copy into your shell profile. [18]

if you found `openclaw` in npm's bin folder, run these two lines. [17] [19]

```
export PATH="$(npm prefix -g)/bin:$PATH"
openclaw --version
```

**a version appears.** copy only the `export` line into your shell's startup file. use `${ZDOTDIR:-$HOME}/.zshrc` for zsh or `~/.bashrc` for bash. open a new terminal or run `rehash` in zsh or `hash -r` in bash. [17] [17] then run `openclaw --version` again. [1] [4]

**still missing.** run `echo "$PATH"` and look for the prefix with `/bin` at the end. if it's already there, go back to the install output. [1] [4]

**it disappears in every new terminal.** if you use a node version manager, make sure your startup file loads it. if the installer printed `nvm use <version>`, run that command in each new terminal where openclaw is missing. it switches node for that session only. the installer keeps your default node version. [1] [3]

## why can't powershell find openclaw or git?

**if windows can't find openclaw, add npm's folder itself to your user `PATH`.** get the folder name in powershell. [18]

```
npm config get prefix
```

open **Settings → System → Environment Variables**. add the printed folder to your user `PATH`. it's usually `%AppData%\npm`. leave off `\bin` and reopen powershell. [1] [6]

**if powershell blocks `openclaw.ps1`,** it found the command. leave the execution policy alone. for the default npm folder, ask the command file beside it for the version. [20]

```
& "$env:APPDATA\npm\openclaw.cmd" --version
```

if the error names a different folder, use the `openclaw.cmd` in that folder. [2]

**if npm says `spawn git`,** a dependency can need git even during an npm install. install **Git for Windows**, make sure `git` is on `PATH`, reopen powershell and retry the installer. [21] [3]

## how do i fix an npm permissions error on linux?

**give npm a global folder your account can write to.** npm recommends a node version manager. if you already use nvm, the openclaw installer can use its copy of node. [9] [3]

without nvm, rerunning `install.sh` can switch an unwritable npm prefix to `~/.npm-global` and update your shell profile. [18]

for a fresh linux install without a version manager, these commands change where npm puts global packages for your account. [17] [1]

```
mkdir -p "$HOME/.npm-global"
npm config set prefix "$HOME/.npm-global"
export PATH="$HOME/.npm-global/bin:$PATH"
```

save the last line in your zsh or bash startup file. run `npm prefix -g` again and look for `.npm-global` at the end. then retry the install without `sudo` using the command for your npm version below. [1] [9]

if an existing install failed during an update, first make sure you're using the account that installed it. [10]

## which version of node does openclaw need?

**use node 26.15.1 or newer on the 26.x line, or 24.24.0 or newer on 24.x.** those releases include security fixes that the minimum versions lack. [22]

run both commands in the terminal where the install failed. [8]

```
node -v
npm -v
```

openclaw accepts node 24 starting at 24.16.0 and node 26 starting at 26.1.0. node 22, 23 and 25 are unsupported. [17] [17]

avoid node 26 releases before 26.15.1. a critical `JSON.parse` flaw can let a remote attacker crash the process or run code. [17] [7]

if node is missing, the standard installer provides node 26 on macos or node 24 on linux. if you already use fnm, you can install and select node 26 yourself. [1]

```
fnm install 26
fnm use 26
```

one catch. `openclaw --version` can work on an unsupported node starting with node 22. running the gateway still needs a supported version. if you upgraded node while the gateway was running, [restart the gateway](https://dusk.bot/guides/restart-openclaw) to pick up the change. [3] [7]

## why did npm report success if openclaw still won't run?

**npm 12 can exit with code `0` and leave openclaw partly installed.** look for a warning that scripts are `blocked because they are not covered by allowScripts`. [23] [4]

allowing install scripts lets the package run code on your computer. limit that permission to openclaw. `npm approve-scripts openclaw` doesn't work for a global install. [4]

**npm 12 or npm 11.16 and later on the 11.x line.** retry with permission for this package. [19]

```
npm install -g openclaw@latest --allow-scripts=openclaw
```

**npm 11.15 and earlier.** use the install command without the scripts option. [24]

```
npm i -g openclaw@latest
```

open a new terminal and run `openclaw --version` to verify the install. if a version appears and you haven't set up openclaw yet, continue with [first-time setup](https://dusk.bot/guides/openclaw-tutorial). [4]

see also: [openclaw memory](https://dusk.bot/guides/openclaw-memory)

## how do i see why the openclaw installer failed?

**rerun the installer with more detail and look for the npm error that names the problem.** openclaw's installer guides give no specific meaning for `170/3`. look for a message about scripts, permissions or git before choosing a fix. [3] [6]

these commands download and run a remote script. only run them if you trust the source. on an existing install, a rerun updates openclaw, keeps your configuration, applies doctor repairs and restarts a running gateway. [18] [25]

**macos, linux or wsl2.** the verbose option shows the shell commands and more npm output. [18] [6]

```
curl -fsSL --proto '=https' --tlsv1.2 https://openclaw.ai/install.sh | bash -s -- --verbose
```

**windows with powershell 5 or later.** the installer has no verbose switch. these lines turn tracing on, run the installer without onboarding, then turn tracing off. [3]

```
Set-PSDebug -Trace 1
& ([scriptblock]::Create((iwr -useb https://openclaw.ai/install.ps1))) -NoOnboard
Set-PSDebug -Trace 0
```

remove credentials and personal details before sharing the output. if a fresh install opens setup, **Quick start** gives the agent full access. it can run commands on your computer without asking. choose **Custom setup** to [review access first](https://dusk.bot/guides/is-openclaw-safe). [13] [14]

see also: [openclaw gui/501 error](https://dusk.bot/guides/openclaw-gui-501-gateway-error)

## questions

### what if i used install-cli.sh instead of the regular installer?

that installer keeps openclaw under `~/.openclaw` by default. add `export PATH="$HOME/.openclaw/bin:$PATH"` to `~/.zshrc` or `~/.bashrc` and open a new terminal. if you chose a different prefix, use the line the installer printed. [18]

### why does the mac app work when my terminal can't find openclaw?

the mac app includes its own command. the default profile puts it in `~/.openclaw/bin` and named profiles use `~/.openclaw-<profile>/bin`. open a new terminal after the first installation. if the app's bundled setup failed, choose **Retry setup**. installing a global command won't repair the bundled copy. [11]

### why does my terminal show an older openclaw version than the gateway?

you may have two installations. run `type -a openclaw node` on macos or linux. on windows, run `Get-Command openclaw -All` and `Get-Command node -All` to see the copies. put the newer openclaw installation first in `PATH` and verify the version again. [15] [16]

### does openclaw send installation details by default?

yes. openclaw's telemetry service receives daily update checks, installation counts and update outcomes by default. optional feature statistics start off. `openclaw telemetry off` stops feature statistics and installation counts. setting `update.checkOnStart: false` stops all gateway telemetry, including automatic update checks and installs. [12]

## sources

1. [openclaw on node versions, shell startup files and npm folders](https://docs.openclaw.ai/install/node), checked 29 december 2026
2. [openclaw on powershell script restrictions](https://docs.openclaw.ai/platforms/windows), checked 29 december 2026
3. [openclaw installer defaults, retries and windows tracing](https://docs.openclaw.ai/install/installer), checked 29 december 2026
4. [openclaw install commands and verification](https://docs.openclaw.ai/install), checked 29 december 2026
5. [openclaw on incomplete installs with npm 12](https://docs.openclaw.ai/install/updating), checked 29 december 2026
6. [openclaw first-run fixes for missing git and installer errors](https://docs.openclaw.ai/help/faq-first-run/quick-start), checked 29 december 2026
7. [openclaw node compatibility and security fixes](https://docs.openclaw.ai/install/node-compatibility), checked 29 december 2026
8. [openclaw on finding your node and npm versions](https://docs.openclaw.ai/install/upstash), checked 29 december 2026
9. [npm on permissions errors during global installs](https://docs.npmjs.com/resolving-eacces-permissions-errors-when-installing-packages-globally), checked 29 december 2026
10. [openclaw on npm error codes during updates](https://docs.openclaw.ai/cli/update), checked 29 december 2026
11. [openclaw on the mac app's bundled terminal command](https://docs.openclaw.ai/platforms/mac/bundled-gateway), checked 29 december 2026
12. [openclaw telemetry defaults and controls](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
13. [openclaw first-run access choices](https://docs.openclaw.ai/start/onboarding), checked 29 december 2026
14. [openclaw on default command permissions](https://docs.openclaw.ai/gateway/security/trust-model), checked 29 december 2026
15. [openclaw on locating multiple installations](https://docs.openclaw.ai/cli/update/repair-and-recovery), checked 29 december 2026
16. [openclaw on older commands after an update](https://docs.openclaw.ai/gateway/troubleshooting/updates-and-rollbacks), checked 29 december 2026
17. [openclaw: node.js troubleshooting](https://docs.openclaw.ai/install/node.md), checked 28 december 2026
18. [openclaw: git install on macos and linux](https://docs.openclaw.ai/install/installer.md), checked 28 december 2026
19. [openclaw: verify the install](https://docs.openclaw.ai/install.md), checked 28 december 2026
20. [openclaw: powershell execution policy](https://docs.openclaw.ai/platforms/windows.md), checked 29 december 2026
21. [openclaw: first run faq](https://docs.openclaw.ai/help/faq-first-run/quick-start.md), checked 28 december 2026
22. [openclaw: recommended node security updates](https://docs.openclaw.ai/install/node-compatibility.md), checked 29 december 2026
23. [openclaw: incomplete npm 12 installs](https://docs.openclaw.ai/install/updating.md), checked 29 december 2026
24. [openclaw: earlier npm versions](https://docs.openclaw.ai/install/updating/update-methods.md), checked 29 december 2026
25. [openclaw: cli reference](https://docs.openclaw.ai/cli/doctor.md), checked 28 december 2026

## read next

- [**how do i set up an openclaw discord bot?** a working dm doesn't mean server access.](https://dusk.bot/guides/openclaw-discord)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**should my team use lindy ai or openclaw?** what a month of friday reports costs.](https://dusk.bot/vs/lindy)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
