---
title: "How to uninstall Hermes Agent and choose what to keep"
description: "Preview a Hermes uninstall, verify your backup and see which option keeps your chats, removes the desktop app or deletes your data."
url: https://dusk.bot/guides/uninstall-hermes-agent
---

# how to uninstall hermes agent

to uninstall hermes agent from source, run `hermes uninstall --dry-run` first. [11] `hermes uninstall` keeps chats, settings and secrets by default. [11] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/uninstall-hermes-agent#how-made)

to delete data too, back up before running `hermes uninstall --full` from the default agent. [11] named profiles stay unless you agree to remove them. [1] removing a desktop package through windows settings or the mac trash leaves your data intact. [1]

## which hermes uninstall option should i use?

if you're deleting data, make a private backup first. do the data cleanup while you still have the hermes command. [1] [7] stable and canary share chats and settings when they use the same hermes home. [11]

| your goal | what to run or choose | what goes | what to check |
| --- | --- | --- | --- |
| preview a source uninstall [1] [2] | `hermes uninstall --dry-run` | nothing | the preview covers the right install |
| keep the agent [3] | `hermes uninstall --gui` on a source build | the desktop app and its own data | your agent still has its settings and chats |
| keep chats for a reinstall [2] [3] | `hermes uninstall` on a source install | the app and agent | your settings, chats and secrets stay |
| start fresh from source [1] [3] | after backing up, run `hermes uninstall --full` | the app, agent and user data | whether you kept any named profiles |
| remove the windows package [1] [5] | **Windows Settings → Apps → Installed apps** | the store or msix app | look for saved data in `%LOCALAPPDATA%\hermes` unless you changed it |
| remove the mac package [1] [3] | quit hermes and move the app to **Trash** | the app you picked | look for saved data in `~/.hermes` unless you changed it |

see also: [grok bot vs hermes](https://dusk.bot/vs/grok-bot-vs-hermes-agent), [hermes vs opencode](https://dusk.bot/vs/hermes-agent-vs-opencode)

## how can i tell which copy of hermes i installed?

**run `hermes update --plan` to see the install type and running services without changing anything.** a package can show its own update command instead. [11] [2]

`install.sh` on linux, macos or wsl2 and `install.ps1` on windows install from source. so does `Hermes-Setup.exe` even though it builds a desktop app. [4] [5]

the current mac bundle needs macos 13 or later on apple silicon. microsoft store and `.appinstaller` packages need windows 11 22h2 or later on x64 or arm64. [4]

for docker, nix or termux, use the same manager that installed hermes. the source uninstaller leaves those packages alone. [1]

## how do i preview the uninstall and find my data?

**find your agent's data folder before you review the dry run.** [1] [6]

run `hermes profile list` and find the `*` beside the active agent. replace `<name>` in `hermes profile show <name>` with that name and look for `Path` in the output. [6]

if you meant to select the base agent, `hermes profile use default` switches subsequent commands back to it. [6] preview the source uninstall in a terminal or in powershell on native windows. [11] [5]

```
hermes uninstall --dry-run
```

for the desktop app alone, this preview lists its targets without prompting or removing anything. [12]

```
hermes uninstall --gui --dry-run
```

`HERMES_HOME` selects your data folder. [4] if hermes rejects it before starting, it removes nothing. it refuses your entire home folder and folders without recognizable hermes data. a project's own `config.yaml` doesn't count. [1]

## how do i know my backup is complete?

**exit code `0` means every selected file made it into the zip.** hermes can leave a zip even when files are missing. [13] [8]

save it privately outside the folder you're removing. it includes chats, memory, skills, scheduled jobs and settings across profiles. it also holds your keys and logins from `.env` and `auth.json` files. [7]

by default, after a successful full backup, hermes keeps the newest 3 `hermes-backup-*.zip` files in the output folder. it deletes older matches automatically and leaves custom names alone. [13]

run this in your terminal. look for `~/hermes-backup-<timestamp>.zip` in your home folder. [13] [2]

```
hermes backup
```

- **exit code `1`** means the backup is incomplete. read the skipped-file report, save anything missing and retry before uninstalling. [2] [8]
- **exit code `2`** means another backup was running. let it finish first. [2]

even a complete zip leaves out browser profiles, downloaded models and the source checkout. save any code changes separately. [8]

in desktop, go to **Settings ▸ Backup & Transfer** and choose **Back up**. hermes asks where to save the zip. [7]

## do i need to stop the gateway first?

**yes, if you're deleting data.** quitting desktop leaves the gateway running, so messages and scheduled jobs can keep going. [5] [9]

stopping the shared gateway takes every agent it serves offline. from the default agent, stop it and list the gateways. if hermes asks about interrupting work, let that work finish first. [10] [2]

```
hermes gateway stop
hermes gateway list
```

look for any gateway still running.

if you installed the gateway as a service, disable it after stopping it and before removing hermes manually. [1]

- **linux.** run `systemctl --user disable hermes-gateway` [11]
- **macos.** run `launchctl remove ai.hermes.gateway` [11]

on windows, stop every hermes process using the selected data folder before you erase it. [10] [5]

## how do i uninstall from source with or without my chats?

**choose the default uninstall to keep your chats for a reinstall.** [13] [3]

on windows it also removes this install's launchers and service entries. [5]

```
hermes uninstall
```

**for a clean start, the next command permanently deletes user data too.** verify your backup first, then use it instead of the default uninstall. [11]

from the default agent, hermes keeps `profiles/` unless you agree to delete the named agents. keep the prompts if you want that choice. skipping confirmation with `--yes --full` always leaves them behind. [11] [2]

```
hermes uninstall --full
```

if `HERMES_HOME` is a symbolic link, full removal stops. point it at the real directory and preview again. if removal starts but can't finish, hermes exits with a nonzero code and lists what remains. [1]

**if the `hermes` command is broken or gone**, you can remove a source install manually on linux or macos. save any code changes first. [1] [8]

run `rm -f ~/.local/bin/hermes` to remove the launcher, then delete the source checkout, normally `~/.hermes/hermes-agent/` [11] [4]

keep `~/.hermes` for a reinstall. delete it only if you've backed up and want to erase your data too. [1]

see also: [uninstall claude code](https://dusk.bot/guides/uninstall-claude-code)

## where are the uninstall buttons in hermes desktop?

**look in Settings → About → Danger zone on installs that hermes manages.** the app closes to finish the job. [3]

- **Uninstall Chat GUI only** removes the desktop app and its data but keeps the agent and chats. on a source build, `hermes uninstall --gui` does the same job. [12]
- **Uninstall GUI + agent, keep my data** keeps your settings, chats and secrets for later. [3]
- to delete the app, agent and data, back up first and choose **Uninstall everything**. [3]

hermes hides these buttons for bundles and when it can't tell who manages the install. without a local agent, it hides the options that remove one. [3]

## how do i remove a desktop package and its data?

**delete the data separately before you remove the package.** skip that step if you want your chats back after a reinstall. [13] [1]

if stable and canary share a hermes home, deleting shared agents and chats removes them from both apps. [11] [1]

preview data removal with `hermes uninstall --data --dry-run` [13]

verify your backup and stop the gateway first. [5] [9] while the package is still installed, use `hermes uninstall` with `--data` to delete the data separately. [13]

the `.hermes-data-removed` file lets a later uninstall recognize the folder it cleaned. [11]

- **macos.** quit hermes. move `Hermes Agent.app` for stable or `Hermes Agent Canary.app` for canary to **Trash**. `Hermes.app` is the source build. [1]
- **windows.** remove the store or msix package through **Windows Settings → Apps → Installed apps**. if `hermes` still works, run `Get-Command hermes -All` in powershell to find another installation or alias. [5]

## questions

### can i get my chats back after a full uninstall?

if you saved a full backup, reinstall hermes and stop the gateway. importing overwrites matching files, so save any new work first. run `hermes import <zip>` with the path to your private backup. [7] [2]

### can i remove a named agent without uninstalling hermes?

yes. back up first. this permanently deletes that agent's settings, memories, sessions and skills. use `hermes profile delete <name>` with the agent's name. you can't delete the default agent this way. [6]

### will removing desktop also stop hermes on my server?

no. a [hermes gateway on a vps](https://dusk.bot/guides/hermes-agent-vps) runs on that server. removing the app on your computer leaves the remote process running. [9]

### why did hermes leave `node_modules` behind?

on a source build, the terminal and dashboard share the top-level `node_modules` folder. desktop removal clears its own build files and dependencies. run `hermes desktop` to rebuild the app later. [3]

## sources

1. [hermes on removal, shared data and named profiles](https://hermesagent.com/docs/getting-started/updating), checked 29 december 2026
2. [hermes command reference for uninstall, backup and import](https://hermesagent.com/docs/reference/cli-commands), checked 29 december 2026
3. [hermes desktop removal options and local files](https://hermesagent.com/docs/user-guide/desktop), checked 29 december 2026
4. [hermes installers, package requirements and data folders](https://hermesagent.com/docs/getting-started/installation), checked 29 december 2026
5. [hermes on windows, execution aliases and uninstalling](https://hermesagent.com/docs/user-guide/windows-native), checked 29 december 2026
6. [hermes profile selection and home directories](https://hermesagent.com/docs/reference/profile-commands), checked 29 december 2026
7. [hermes desktop backup and transfer](https://hermesagent.com/docs/user-guide/backup-and-transfer), checked 29 december 2026
8. [hermes on incomplete backups and excluded files](https://hermesagent.com/docs/reference/faq), checked 29 december 2026
9. [hermes on local and remote gateways after quitting desktop](https://hermesagent.com/docs/user-guide/bot-mode), checked 29 december 2026
10. [hermes gateway status and the effect of stopping the host](https://hermesagent.com/docs/user-guide/multi-profile-gateways), checked 29 december 2026
11. [hermes: updating and uninstalling](https://hermesagent.com/docs/getting-started/updating.md), checked 28 december 2026
12. [hermes: desktop](https://hermesagent.com/docs/user-guide/desktop.md), checked 29 december 2026
13. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026

## read next

- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**hermes agent vs openclaw: which should you run?** both learn. who gets to edit the steps?](https://dusk.bot/vs/openclaw-vs-hermes-agent)
- [**what’s the best model for hermes agent?** side jobs go on the bill too.](https://dusk.bot/guides/best-model-for-hermes-agent)
- [**how do i open the hermes agent dashboard?** your old port can open the new webapp.](https://dusk.bot/guides/hermes-agent-dashboard)
- [**how do i set up hermes agent on discord?** a mention can bring earlier messages along.](https://dusk.bot/guides/hermes-agent-discord)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
