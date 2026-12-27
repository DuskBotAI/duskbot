---
title: "How to uninstall OpenClaw completely on Mac, Windows and Linux"
description: "Back up OpenClaw, preview what will be deleted and remove the gateway and CLI on Mac, Windows or Linux. Stop a gateway that keeps coming back."
url: https://dusk.bot/guides/uninstall-openclaw
---

# how do i uninstall openclaw completely?

to uninstall openclaw, run `openclaw backup create --verify` first. [4] use `openclaw uninstall --dry-run --all` to preview the cleanup.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/uninstall-openclaw#how-made)

if the list looks right, run `openclaw uninstall --all` to remove the gateway service, local data, workspace and mac app. [1] even after all 4 are gone, the command itself stays. for a global npm install, run `npm rm -g openclaw` last. [2]

## what does openclaw uninstall delete?

by default, `openclaw uninstall` offers to remove only the gateway service. accept that choice to keep your files and stop openclaw from starting at login. [1] [5]

if your terminal says **command not found**, skip to [manual service removal](https://dusk.bot/guides/uninstall-openclaw#why-does-openclaw-keep-starting-if-the-command-is-gone).

| what to remove | command | what happens |
| --- | --- | --- |
| gateway service [1] [5] | `openclaw uninstall --service` | keeps settings, sessions and workspace files |
| state and settings [1] [3] | `openclaw uninstall --state` | removes settings, sessions and credentials. keeps workspaces and, on mac, the gateway service |
| workspace [1] [3] | `openclaw uninstall --workspace` | deletes the workspace and its contents, including instructions, memory and skills. keeps sessions and credentials |
| mac app [1] [2] | `openclaw uninstall --app` | removes the app at `/Applications/OpenClaw.app` |

## where should i run the uninstall commands?

**use the computer that runs the gateway.** if you connect to a server, that's where your sessions and workspace live. [2] [3] open a terminal on mac or linux, powershell on windows, or a linux shell in wsl2. [5]

```
openclaw gateway status --deep
```

compare the two config paths, one for the command line (cli) and one for the service. if they differ, find the right profile or data folder before you back up. [6]

the default data folder is `~/.openclaw` in your home directory. [3] a profile called `work` uses `~/.openclaw-work` instead. start each openclaw command for that profile with `openclaw --profile work` and repeat for each profile you want to remove. [2] [7]

**on older linux installs**, look for `clawdbot-gateway.service` or `openclaw.service` with `systemctl --user status` followed by the service name. if it belongs to this install, stop it before you back up. versions 2026.12.15 and 2026.11.33 can delete data while the old service still runs. [2]

see also: [openclaw, clawdbot and moltbot](https://dusk.bot/guides/openclaw-clawdbot-moltbot-explained)

## how do i back up my agent before deleting openclaw?

**save the archive somewhere you won't delete.** run this from a private folder outside your openclaw data and workspace. [4]

```
openclaw backup create --verify --json
```

if verification fails, stop here. the `.tar.gz` archive includes settings, saved sign-ins, session databases and workspaces. keep it off shared drives. [4]

**need an old conversation?** even a verified backup skips `.jsonl` transcripts in session folders. the `--json` flag lists those files under `skipped` in the output. copy any you need separately. the backup also skips chat worktrees and your edits in `~/.openclaw/dev`, and saves links without the files they point to. commit or copy those first. [4]

your instructions and notes live in `~/.openclaw/workspace` by default. save `AGENTS.md`, `SOUL.md`, `USER.md`, `MEMORY.md` and the `memory` folder elsewhere if you want a plain text copy. [3]

if you're [switching apps](https://dusk.bot/alternatives/openclaw), [import your agent](https://dusk.bot/guides/uninstall-openclaw#can-i-move-my-agent-to-another-app-before-uninstalling) while the folder is still there.

see also: [openclaw vs hermes agent](https://dusk.bot/vs/openclaw-vs-hermes-agent)

## how do i uninstall openclaw on mac, windows or linux?

**all three systems use the same uninstaller.** if the gateway runs in your terminal, press CtrlC there to stop it. [5]

after your backup, run `openclaw doctor --fix` to clear old `openclaw-update-runtime-*` folders. this also applies recommended repairs. [2] [8]

preview the folders openclaw plans to delete. this step changes nothing. [1]

```
openclaw uninstall --dry-run --all
```

if you see a project folder you still use, **stop here**. run `openclaw uninstall` and leave **workspace** unchecked. if a project folder is set as your workspace, `--all` deletes it and everything in it. [1] [2]

only run this next command if you want everything on the list gone. once you confirm, openclaw can't undo the deletion. [1]

```
openclaw uninstall --all
```

if the service won't uninstall, openclaw keeps your state and workspaces. fix the service error and retry before removing the cli. [1]

**the three commands that matter**

1. **back it up** `openclaw backup create --verify`
2. **uninstall it** `openclaw uninstall --all`
3. **remove the command** `npm rm -g openclaw`

## how do i remove the openclaw command and verify it's gone?

**check the service and the command separately.** run `openclaw gateway status --deep` again before removing the cli. read the service status. a stopped gateway can still have a service ready to start it again. [5] [6]

once the service is gone, use the row for your global install. [2]

| installed with | run this last |
| --- | --- |
| npm, the default for the install scripts | `npm rm -g openclaw` |
| pnpm | `pnpm remove -g openclaw` |
| bun | `bun remove -g openclaw` |

in a new terminal, use `command -v openclaw` on mac or linux. use `Get-Command openclaw -ErrorAction SilentlyContinue` in powershell. [2]

no output means the shell can't find the command. a path may point to a second install. see where it leads before deleting anything. [2]

## why does openclaw keep starting if the command is gone?

**removing the cli can leave the gateway service behind.** use only the commands for your system. these remove the default service and leave your data in place. [2] [5]

**mac** uses a launchagent. for the `work` profile, replace `ai.openclaw.gateway` with `ai.openclaw.work` in both lines. [2]

```
launchctl bootout gui/$UID/ai.openclaw.gateway
rm -f ~/Library/LaunchAgents/ai.openclaw.gateway.plist
```

**linux and wsl2** use a systemd user service. run these lines in bash. for `work`, use `openclaw-gateway-work.service` in both places. [2] [5]

```
systemctl --user disable --now openclaw-gateway.service
rm -f ~/.config/systemd/user/openclaw-gateway.service{,.bak}
systemctl --user daemon-reload
```

**windows** usually runs the gateway as a scheduled task. end the running task in powershell first. deleting the schedule alone won't stop the running gateway. [9] [10]

for `work`, use `OpenClaw Gateway (work)` as the task name and `.openclaw-work` as the folder. [2]

```
schtasks /End /TN "OpenClaw Gateway"
schtasks /Delete /F /TN "OpenClaw Gateway"
Remove-Item -Force "$env:USERPROFILE\.openclaw\gateway.cmd"
Remove-Item -Force "$env:USERPROFILE\.openclaw\gateway.vbs"
```

if windows refused to create the task, remove the openclaw login item from your startup folder instead. [5]

## what files can openclaw leave behind?

**even `--all` leaves update recovery copies and mac logs behind.**

- **update copies** can contain secrets. if you used the default settings, look for `~/.openclaw.update-captures` beside the state folder. delete it if you no longer need it. [1]
- **on mac**, look for `~/Library/Logs/openclaw/gateway.log` or the matching profile log. delete it if you don't need it. [2]
- **manual service removal** leaves your local data. deleting `~/.openclaw` by hand also deletes the workspace inside it. move any files you want to keep first. look for any config or workspace you stored elsewhere too. [1] [2]

## does uninstalling openclaw revoke access to my accounts?

**no. a key in a backup can still work.** in each provider's account settings, revoke the api keys you created for openclaw. replace any that may have leaked. [4] [11]

| account | how to remove access |
| --- | --- |
| telegram | ask `@BotFather` for a replacement bot token with the `/token` command. [12] |
| whatsapp | on your phone, open **linked devices**, select the openclaw session and tap **log out**. [13] |
| slack | find the app under **manage apps**, then **installed apps**. remove it or revoke only your authorization if others use it. [14] |
| discord | in the server's member list, right-click the bot and choose **kick** if you have permission. [15] |
| google | in your account's connections, select the app and choose **remove access**. [16] |
| github | open **settings**, **applications**, then **authorized oauth apps**. revoke the matching app. [17] |

## questions

### can i uninstall openclaw if i already deleted the cli?

yes. if you have npx, use `npx -y openclaw uninstall --dry-run --all` to preview the cleanup. save the files you need first. `npx -y openclaw uninstall --all --yes --non-interactive` fetches the uninstaller and removes the listed items without asking again. [2]

### can i get my agent back if i reinstall openclaw?

yes, if you kept the archive. reinstall openclaw, then run `openclaw backup restore backup.tar.gz --target ./restored` with your actual archive name and a new folder. stop the gateway before moving the restored state into place. run `openclaw doctor` before starting it again. [4]

### can i move my agent to another app before uninstalling?

yes. hermes agent's import plugin offers a preview. [18] rakazo accepts your openclaw folder or a backup of it. [19] in dusk bot, our app, open **settings**, **general**, then **start import**. it reads local settings, persona, memory, skills and the routine list. it skips logins, keys, sessions and transcripts.

### does uninstalling openclaw on my laptop stop a remote gateway?

no. the gateway and its data stay on the server until you remove them there. [2] [managed hosting](https://dusk.bot/alternatives/openclaw-hosting) also covers updates. as of 28 december 2026, hostinger charges $119.76 up front for 24 months at $4.99 a month. it renews at $9.99 a month. [20]

## sources

1. [openclaw uninstall command](https://docs.openclaw.ai/cli/uninstall), checked 28 december 2026
2. [openclaw uninstall guide](https://docs.openclaw.ai/install/uninstall), checked 28 december 2026
3. [where openclaw keeps its files](https://docs.openclaw.ai/help/faq/where-things-live-on-disk), checked 28 december 2026
4. [openclaw backup command](https://docs.openclaw.ai/cli/backup), checked 28 december 2026
5. [openclaw getting started](https://docs.openclaw.ai/start/getting-started), checked 28 december 2026
6. [openclaw gateway status and service checks](https://docs.openclaw.ai/cli/gateway/query), checked 28 december 2026
7. [openclaw profiles](https://docs.openclaw.ai/cli), checked 28 december 2026
8. [openclaw doctor and automatic repairs](https://docs.openclaw.ai/cli/doctor), checked 28 december 2026
9. [openclaw on windows and wsl2](https://docs.openclaw.ai/platforms/windows), checked 28 december 2026
10. [microsoft on deleting a scheduled task](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/schtasks-delete), checked 28 december 2026
11. [openclaw on replacing exposed credentials](https://docs.openclaw.ai/gateway/security/operator-incident-response), checked 28 december 2026
12. [telegram on botfather tokens](https://core.telegram.org/bots/features), checked 28 december 2026
13. [whatsapp on unlinking a device](https://faq.whatsapp.com/834124628020911), checked 28 december 2026
14. [slack on removing apps and authorizations](https://slack.com/help/articles/360003125231-Remove-apps-and-custom-integrations-from-your-workspace), checked 28 december 2026
15. [discord on removing an app from a server](https://support.discord.com/hc/en-us/articles/21334461140375-Using-Apps-on-Discord), checked 28 december 2026
16. [google account access for linked apps](https://support.google.com/accounts/answer/13533235?hl=en), checked 28 december 2026
17. [github on revoking oauth access](https://docs.github.com/en/apps/oauth-apps/using-oauth-apps/reviewing-your-authorized-oauth-apps), checked 28 december 2026
18. [hermes agent import from openclaw](https://hermesagent.com/docs/guides/migrate-from-openclaw), checked 28 december 2026
19. [rakazo import from a folder or backup](https://rakazo.com/docs/import-an-agent), checked 28 december 2026
20. [hostinger managed openclaw pricing](https://www.hostinger.com/managed-openclaw), checked 28 december 2026

## read next

- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**openclaw setup without the terminal** the installer is only the start.](https://dusk.bot/alternatives/openclaw-no-setup)
- [**openclaw vs dusk bot: running it day to day** the setup is only the first decision.](https://dusk.bot/vs/openclaw)
- [**what is the best model for openclaw?** compare the cost of the same job on each model.](https://dusk.bot/guides/best-model-for-openclaw)
- [**which ai agents keep working when your laptop is closed?** what keeps running, on which plan, at what price.](https://dusk.bot/agents-when-laptop-closed)
- [**an ai agent that controls your computer: what it can do and how to start** what it can click, and what you should.](https://dusk.bot/ai-agent-that-controls-your-computer)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
