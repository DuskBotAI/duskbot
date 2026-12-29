---
title: "How to update Claude Code or roll back one version"
description: "Find out how you installed Claude Code and get the right update command for Mac, Windows or Linux. Choose stable or latest, pin a version or roll back."
url: https://dusk.bot/guides/update-claude-code
---

# how to update claude code

to update claude code, first run `claude doctor` to see which copy your terminal opens. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/update-claude-code#how-made)

run `claude update` for a native install, or use the package manager you installed claude code with. [1] save the number from `claude --version` in case you need to go back. restart claude code after updating and compare versions. [1]

## which claude code update command should i use?

match the install shown by `claude doctor` to the table. if you see more than one, find the path your terminal uses before you choose. [2]

from the docs, read 28 december 2026. [1]

```
claude doctor
claude --version
```

| install or goal | what to look for | command or setting |
| --- | --- | --- |
| native, updates automatically [1] [2] | `~/.local/bin/claude` on mac or linux, `%USERPROFILE%\.local\bin\claude.exe` on windows | `claude update` |
| homebrew, stable [1] [2] | homebrew lists `claude-code` without a suffix | `brew upgrade claude-code` |
| homebrew, latest [1] [2] | homebrew lists `claude-code@latest` | `brew upgrade claude-code@latest` |
| winget [1] [7] | `winget list` shows `Anthropic.ClaudeCode` | `winget upgrade Anthropic.ClaudeCode` |
| global npm [1] [2] | `@anthropic-ai/claude-code` in npm's global list. npm 12 skips install scripts by default | `npm install -g @anthropic-ai/claude-code@latest` |
| apt [1] [15] | `ii` beside `claude-code` in `dpkg -l` on debian or ubuntu | `sudo apt update` then `sudo apt install claude-code` |
| dnf [1] [9] | `claude-code` in `dnf list --installed` on fedora or rhel | `sudo dnf upgrade claude-code` |
| apk [1] [10] | `claude-code` in `apk list --installed` on alpine | `apk update && apk upgrade claude-code` |
| verify the update [1] | the version after a restart | `claude --version` |
| choose a channel for a native install [1] [5] | latest gets new releases right away. stable waits about a week | `/config` then **auto-update channel** |
| move to stable without going back [1] [5] | the option to stay on your current version | choose it to set `minimumVersion` and allow newer releases |
| pin one release [1] [6] | you'll need to install security fixes yourself | set `DISABLE_AUTOUPDATER` to `1` for native or npm |
| go back one native release [3] [4] | the entry below yours in anthropic's changelog | `claude install <version>` using the previous release number |

see also: [claude code themes](https://dusk.bot/guides/claude-code-themes), [add task comment in asana](https://dusk.bot/integrations/asana/create-task-comment), [best terminal for claude code](https://dusk.bot/guides/best-terminal-for-claude-code)

## how can i tell which copy of claude code i'm using?

the path your terminal picks tells you which copy to update. updating a second copy leaves the one you use unchanged. [2]

on mac or linux, the first command lists every match. use the second command to see which file runs. [2] for wsl, run both in your linux terminal. [1]

```
which -a claude
ls -la "$(command -v claude)"
```

- a link to `~/.local/share/claude/versions/` points to a native install. [2]
- `~/.claude/local/` belongs to an older local npm install. a global npm update leaves that copy alone. anthropic recommends moving it to the native installer. [2]

on windows, compare the list from `where.exe` with the path powershell returns on the second line. [2]

```
where.exe claude
Get-Command claude | Select-Object Source
```

if you use [claude code from your phone](https://dusk.bot/claude-code-from-your-phone) through remote control, run the update on the computer where you started the session. [13]

## how do i update a native install?

native installs update themselves in the background. [1] to get an update now, run this in your terminal, outside the conversation. [1]

```
claude update
```

restart claude code when you're ready to switch versions. [1]

if you see **auto-update failed**, `claude doctor` gives you the date of the failed attempt. running the update by hand can show you what went wrong. [2]

see also: [claude code exit code 1](https://dusk.bot/guides/claude-code-exited-with-code-1)

## how do i update claude code with homebrew or winget?

upgrade the package you already have. on a mac, this shows which homebrew package, or cask, you installed. [2]

```
brew list --cask | grep claude-code
```

if you see `claude-code`, stay on stable with this command. [1]

```
brew upgrade claude-code
```

use this only if you see `claude-code@latest`. homebrew treats that as a separate cask. [2]

```
brew upgrade claude-code@latest
```

on windows, look for `Anthropic.ClaudeCode` in the id column. winget also lists apps installed another way, so confirm the path first. [7] [2]

```
winget list
```

close claude code before upgrading if windows has locked the file. [1]

```
winget upgrade Anthropic.ClaudeCode
```

## how do i update claude code with npm?

reinstall the global package with `@latest`. a regular npm update can miss newer releases outside the original version range. [1]

on mac or linux, confirm that npm lists the global package first. [2]

```
npm -g ls @anthropic-ai/claude-code 2>/dev/null
```

find your npm version before reinstalling. [2]

```
npm --version
```

if the number starts with `12`, npm can finish without putting the `claude` command in place. follow anthropic's npm 12 instructions to allow claude code's install script or switch to the native installer. [17]

once the script can run, leave off `sudo` so later updates can write to the same folder. [1]

```
npm install -g @anthropic-ai/claude-code@latest
```

## how do i update a linux package?

use the package manager that lists `claude-code` as installed. your linux repository determines whether you get stable or latest. [1]

on **debian or ubuntu**, look for `ii` beside `claude-code` in the package list. [8] [15]

```
dpkg -l
```

to update claude code and its dependencies, ask apt to install the named package again. [1] [16]

```
sudo apt update
sudo apt install claude-code
```

anthropic's upgrade command can update other packages too. use this only if you want those upgrades as well. [1] [11]

```
sudo apt update && sudo apt upgrade claude-code
```

on **fedora or red hat enterprise linux**, look for `claude-code` in dnf's list. [9]

```
dnf list --installed
```

if it's there, upgrade with dnf. [1]

```
sudo dnf upgrade claude-code
```

on **alpine linux**, look for `claude-code` in apk's list. [10]

```
apk list --installed
```

if it's there, refresh the list and upgrade the package. [1]

```
apk update && apk upgrade claude-code
```

## what's the latest version of claude code?

as of 28 december 2026, the newest release in anthropic's changelog is `2.1.358`, published on 24 december. [3] compare that number with the one your terminal prints. [1]

```
claude --version
```

claude code can announce a release before your package manager has it. if you're already on the right channel, try again later. [1]

## should i choose stable or latest?

pick **latest** if a fix or a new model needs the newest release. pick **stable** if you'd rather wait about a week and skip releases with major problems. [1]

the native installer defaults to latest. inside claude code, open `/config` and choose **auto-update channel**. `autoUpdatesChannel` controls both background and manual updates. [5]

switching to stable can move you to an older release. choose to stay on your current version when prompted. claude code saves that number as `minimumVersion` and waits until stable offers a newer release. [1]

switching back to latest in `/config` clears the minimum. homebrew ignores this setting and follows the cask you installed. [5]

## how do i turn off automatic updates and pin a version?

to keep the exact version you have, pause background updates. you'll need to install security fixes yourself. if you only want to avoid a downgrade, keep updates on and use `minimumVersion` instead. [1]

for a native or npm install, add `env` to `~/.claude/settings.json` alongside your other settings. if `env` already exists, add only the line inside it. [1]

```
{
  "env": {
    "DISABLE_AUTOUPDATER": "1"
  }
}
```

run `claude doctor` again and look for `disabled` beside **auto-updates**. you can still update by hand. to resume automatic updates, remove the `DISABLE_AUTOUPDATER` entry. [1]

leave `DISABLE_UPDATES` unset if you plan to roll back. setting it to `1` also blocks `claude update` and `claude install`. [1]

## how do i downgrade claude code by one version?

to undo your last update, use the number you saved before updating. for the previous published release, read the entry below yours in anthropic's changelog. release numbers can skip, so don't subtract one. [3]

on a native install, pause automatic updates first so the older version stays put. [1] replace `<version>`, including the brackets, with the release number. to go back one release from `2.1.358`, use `2.1.357`. [3] [4]

```
claude install <version>
```

for global npm, replace `latest` after the last `@` in the npm command with the release number. [12] if you use homebrew, winget or a linux package, avoid `claude install` here. that command installs a separate native copy. [4]

open a new terminal and compare `claude --version` with the number you picked. [1]

## questions

### can homebrew or winget update claude code automatically?

yes. both default to manual updates. set `CLAUDE_CODE_PACKAGE_MANAGER_AUTO_UPDATE=1` to let claude code upgrade its own package in the background. apt, dnf and apk still need a manual upgrade. [1]

### why does claude code still open the old version after an update?

if the terminal points to the right copy, look for a custom launcher warning in `claude doctor`. on mac and linux, updates leave your own launch script in place. that script can keep starting an older version. [1]

### do i need to restart background sessions after updating claude code?

yes, to pick up the new version. if you [keep claude code running overnight](https://dusk.bot/run-claude-code-24-7), let active work finish first. to restart one background session, replace `<id>` with its session id. [14]

```
claude respawn <id>
```

use this only when you want to restart every running background session. [14]

```
claude respawn --all
```

## sources

1. [anthropic on installing and updating claude code](https://code.claude.com/docs/en/setup), checked 28 december 2026
2. [anthropic on conflicting installs, paths and failed updates](https://code.claude.com/docs/en/troubleshoot-install), checked 28 december 2026
3. [anthropic's claude code changelog](https://code.claude.com/docs/en/changelog), checked 28 december 2026
4. [anthropic's claude code command line reference](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
5. [anthropic on release channels and minimum versions](https://code.claude.com/docs/en/settings-reference), checked 28 december 2026
6. [anthropic on update environment variables](https://code.claude.com/docs/en/env-vars), checked 28 december 2026
7. [microsoft on listing installed apps with winget](https://learn.microsoft.com/en-us/windows/package-manager/winget/list), checked 28 december 2026
8. [ubuntu on finding installed packages with dpkg](https://ubuntu.com/server/docs/how-to/software/package-management/), checked 28 december 2026
9. [red hat on listing installed packages with dnf](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/managing_software_with_the_dnf_tool/assembly_yum-commands-list_managing-software-with-the-dnf-tool), checked 28 december 2026
10. [alpine linux on listing installed packages with apk](https://github.com/alpinelinux/apk-tools/blob/master/doc/apk-list.8.scd), checked 28 december 2026
11. [debian on what apt upgrade can change](https://manpages.debian.org/testing/apt/apt.8.en.html), checked 28 december 2026
12. [npm on installing a package by version number](https://docs.npmjs.com/cli/v11/commands/npm-install/), checked 28 december 2026
13. [anthropic on where remote control sessions run](https://code.claude.com/docs/en/remote-control), checked 28 december 2026
14. [anthropic on restarting background sessions](https://code.claude.com/docs/en/agent-view), checked 28 december 2026
15. [debian on reading package status in dpkg](https://manpages.debian.org/testing/dpkg/dpkg-query.1.en.html), checked 28 december 2026
16. [debian on upgrading only the named package and its dependencies](https://manpages.debian.org/testing/apt/apt-get.8.en.html), checked 28 december 2026
17. [anthropic's fix for npm 12 installs](https://code.claude.com/docs/en/troubleshoot-install#fix-an-npm-12-install), checked 28 december 2026

## read next

- [**how to restart claude code without losing your conversation** keep the chat, undo the edit.](https://dusk.bot/guides/restart-claude-code)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**when should i use claude code agent teams?** give each reviewer half the question.](https://dusk.bot/guides/claude-code-agent-teams)
- [**how do i use claude code for marketing?** does a $50 order qualify?](https://dusk.bot/guides/claude-code-for-marketing)
- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
