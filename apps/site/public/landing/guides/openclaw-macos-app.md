---
title: "How to install OpenClaw on Mac with the app or Terminal"
description: "Pick the right OpenClaw download for your Mac, get a reply, decide which permissions to refuse and remove the app without losing your chats."
url: https://dusk.bot/guides/openclaw-macos-app
---

# should i install the openclaw macos app or use terminal?

on macos 26.2 or later, get the openclaw menu bar app at `https://openclaw.ai/install` for chat and voice. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-macos-app#how-made)

choose **Download Universal** for apple silicon or intel. [1] open `OpenClaw.app`, leave **On this Mac** selected and click **Next**. [5] on older macs running macos 13.5 or later, use the terminal installer for browser chat. [22] [6]

## what's the difference between the mac app and terminal?

**quitting the app stops its gateway by default. [23] terminal setup offers to keep it running.** [24] the gateway is the part of openclaw that keeps your chats connected to your model. [25]

| install | macos required | what you get | what happens when you quit |
| --- | --- | --- | --- |
| current mac app [2] [4] | 26.2 or later | menu bar chat, voice and a built-in gateway. no separate node install | the gateway stops. to change that, turn on **Keep OpenClaw running when the app is closed** during setup |
| terminal installer [3] [5] | 13.5 or later with official node builds | a command line and a browser dashboard | **Yes** is the default for background use. the gateway keeps running after you close terminal |

## which openclaw download fits my mac?

**start with your macos version, then match the file to your chip.** as of 29 december 2026, the install site offers v2026.12.22 for apple silicon and intel. [1]

under **macOS desktop app**, choose **Apple silicon** for the file ending in `-arm64.dmg` or **Intel** for the one ending in `-x86_64.dmg`. the universal file has no chip suffix. [1]

if you found `2026.10.3` in the mac guide, that's an older release. `2026.10.9` was the last app for macos 15.0. [2] [26] from `2026.10.10` on, the app needs macos 26.2. [26]

on macos 15, i'd use terminal to get a current release. openclaw doesn't test or support the command line on macos 11 through 13.4. [3]

## what should i see when i first open the app?

**once your model passes a live test, a welcome chat opens and your agent introduces itself.** [5]

1. open the disk image. install the app at `/Applications/OpenClaw.app` and launch it there. moving it later can make macos forget permissions. [7]
2. click **Open** on the download warning. choose **On this Mac** and click **Next**. watch for **Getting things ready** as the gateway starts. [5]
3. to pick an account yourself, choose **Set up manually**. select **ChatGPT** and finish signing in through your browser, or choose **API key**. [2] [5]

automatic setup keeps your configured model. otherwise it tries up to three connections and saves the first that answers. [5] [24] if it reuses your codex login, the two apps share sessions. choose **Use a separate login** to keep them apart. [2]

if a step fails, choose **Try again**. if setup finished but the chat never opened, click the openclaw menu bar icon. [5]

keep openclaw's data on a local disk, outside icloud drive and other synced folders. sync delays and file locks can affect sessions and credentials. [4]

see also: [codex for mac and linux](https://dusk.bot/guides/codex-app-mac-linux)

## how do i install openclaw on mac from terminal?

**run the installer once and it starts setup for you.** it reuses a compatible node or installs node 26 through homebrew. npm is the default install method. [8]

this command runs a downloaded script immediately. you can read `https://openclaw.ai/install.sh` first. the first run may ask for an administrator password to install homebrew. [27] [1]

use a browser profile only you control. setup gives it lasting administrator access to openclaw. [9]

choose **Custom setup** and **ask first** so setup asks before looking for ai logins and keys. [9] **Quick start** gives setup full access for that search. [24]

```
curl -fsSL https://openclaw.ai/install.sh | bash
```

if zsh can't find `openclaw`, add the `PATH` line the installer prints to your zsh profile (usually `~/.zshrc`) and open a new terminal. [28] [21]

- if setup didn't start, run `openclaw onboard` to begin. [6] [29]
- select a connection and wait for a reply. for a trial, answer **No** to **Keep OpenClaw running in the background?** and leave terminal open. **Ctrl+C** stops the gateway and keeps your settings. [5]

while the gateway is running, use `openclaw dashboard` to reopen chat in your browser. [30]

see also: [openclaw not found](https://dusk.bot/guides/openclaw-command-not-found)

## which mac permissions can i refuse for typed chat?

**you can decline Local Network access for chat with a gateway on this mac.** the prompt may name `bun`, the app's runtime. allow access if you want to find another gateway on your network. [5] [24]

- skip **Microphone** and **Speech Recognition** if you're typing. in quick chat, taking a screenshot needs **Screen Recording** and pasting a reply into another app needs **Accessibility**. [13]
- turn off **Dashboard → Settings → This Mac → Capabilities → Allow Computer Control** for chat. it's on by default, though macos permissions still apply. once approved, the agent can click and type without asking each time. [31] [12]
- if you need **Accessibility**, grant it to the signed `OpenClaw.app` only. granting it to `node` lets every script that runs through it control your mac. [7]

if a tool stops with `PERMISSION_MISSING`, open **Dashboard → Settings → This Mac → Permissions**. for a previous denial, use **Open System Settings** on the card. after granting access, choose **Try again**. permission alone won't repeat the action. [7]

## can openclaw still change files without those permissions?

**yes. by default, openclaw can run shell commands on your mac without asking.** those commands can edit or delete files your account can reach. sandboxing starts off. [32] [33]

after setup, choose **Permissions → Read only** in the chat box for a conversation that needs no changes. that blocks openclaw's shell commands and limits its file tools to reading inside the session folder. [14]

that choice applies to this chat. it won't stop a command already running or undo earlier changes. [14]

**Read only** doesn't cover plugin tools that run commands. remove those tools if the agent must never run commands. [14] it doesn't cover a cli backend's own tools either. the cli's permission settings apply. [14]

## how can i tell if the install worked?

**send a short question in the dashboard. a reply confirms your model can answer through openclaw.** [6]

- in the **mac app**, open **Connection… → Connection** from the menu bar. under **Local Gateway**, green with **No channels configured** is fine for dashboard chat. for an error, choose **Retry now** or **Open logs**. [11] [6]
- in a new **terminal** window, run `openclaw gateway status` and look for port `18789` on a default install. if the installed service is stopped, run `openclaw gateway start` to start it. [6] [34]
- if the **browser** shows an update screen, use chrome or firefox released within the last six months. safari needs version 26.2 or later on macos 26.2 or later. [10] [35]

if your message times out, look in the history before sending it again. if there's no reply, run `openclaw models status` and look for a sign-in problem. [6] [36]

for updates, open **Dashboard → Settings → Updates → This Mac** and choose **Check for Updates…**. [26] look for **Update Mac app + Gateway**. [2] update `OpenClaw.app` to update its bundled gateway. don't use npm. [23]

see also: [openclaw gui/501 error](https://dusk.bot/guides/openclaw-gui-501-gateway-error)

## how do i remove openclaw without losing my chats?

**remove the app and its service. leave state and workspace unselected.** state holds chats, sign-ins and settings. the workspace holds memory files. openclaw can't undo deletion of either. [15] [17]

quit the app before you remove it. open a new terminal so it can find the app's bundled command. [4] make a verified backup and preview all removal options without deleting anything. [16] [18]

```
openclaw backup create --verify
openclaw uninstall --dry-run --all
```

keep the backup private. it contains saved credentials. copy any `.jsonl` transcripts in session folders separately, as the backup skips them. [16]

run the interactive uninstaller below. it preselects only the gateway service. select the mac app too. deselect the service if you manage it separately and want to keep it. [37]

```
openclaw uninstall
```

the mac service log stays behind. if you also installed the global npm package, [remove the separate command line install](https://dusk.bot/guides/uninstall-openclaw) with `npm rm -g openclaw` after removing its service. [18]

## questions

### why does option-space do nothing?

quick chat is off on new installs. in **Dashboard → Settings → This Mac → App**, turn on **Quick chat enabled**. press option-space in any app. return sends your message and shows the reply above the box. [38] [13]

### what does openclaw app update required mean?

the app is too old to read your saved data. choose **Open Downloads** and install a compatible app, or wait for one. keep your data and credentials. the older app can't downgrade them. [2]

### does openclaw send a list of my mac apps anywhere?

the mac app matches suggestions locally. terminal setup can search clawhub by app name and send names and bundle ids to your model. **Quick start** skips that scan. set `wizard.appRecommendations` to `false` to turn it off. [5] [19]

### does turning off usage statistics stop update reports?

no. feature statistics are off by default. `openclaw telemetry off` also stops installation counts. the gateway still sends daily version requests and update outcomes to openclaw. the service records approximate location with the daily request. [20] set `update.checkOnStart: false` in your config to stop these reports and automatic updates. [20]

## sources

1. [openclaw mac downloads and terminal installer](https://openclaw.ai/install), checked 29 december 2026
2. [openclaw macos requirements, downloads and first run](https://docs.openclaw.ai/platforms/macos), checked 29 december 2026
3. [openclaw node versions and support for older macs](https://docs.openclaw.ai/install/node-compatibility), checked 29 december 2026
4. [openclaw bundled gateway, terminal commands and background operation](https://docs.openclaw.ai/platforms/mac/bundled-gateway), checked 29 december 2026
5. [openclaw first-run choices and macos permission prompts](https://docs.openclaw.ai/start/onboarding), checked 29 december 2026
6. [openclaw gateway status and first dashboard reply](https://docs.openclaw.ai/start/getting-started), checked 29 december 2026
7. [openclaw mac permissions and recovery after a denial](https://docs.openclaw.ai/platforms/mac/permissions), checked 29 december 2026
8. [openclaw installer scripts and homebrew defaults](https://docs.openclaw.ai/install/installer), checked 29 december 2026
9. [openclaw terminal setup, login discovery and browser access](https://docs.openclaw.ai/cli/onboard), checked 29 december 2026
10. [openclaw dashboard browser requirements](https://docs.openclaw.ai/web/control-ui), checked 29 december 2026
11. [openclaw mac gateway status colours and error details](https://docs.openclaw.ai/platforms/mac/health), checked 29 december 2026
12. [openclaw desktop control requirements and approval rules](https://docs.openclaw.ai/nodes/computer-use), checked 29 december 2026
13. [openclaw quick chat shortcut, screenshots and dictation](https://docs.openclaw.ai/platforms/mac/webchat), checked 29 december 2026
14. [openclaw chat permission modes and their limits](https://docs.openclaw.ai/gateway/permission-modes), checked 29 december 2026
15. [where openclaw saves chats, credentials and memory](https://docs.openclaw.ai/help/faq/where-things-live-on-disk), checked 29 december 2026
16. [openclaw verified backups and files they skip](https://docs.openclaw.ai/cli/backup), checked 29 december 2026
17. [openclaw uninstall choices and permanent deletion](https://docs.openclaw.ai/cli/uninstall), checked 29 december 2026
18. [openclaw removal preview, mac service logs and npm removal](https://docs.openclaw.ai/install/uninstall), checked 29 december 2026
19. [openclaw terminal setup and installed app recommendations](https://docs.openclaw.ai/start/wizard-cli-reference), checked 29 december 2026
20. [openclaw update requests, usage statistics and opt-out settings](https://docs.openclaw.ai/gateway/telemetry), checked 29 december 2026
21. [openclaw shell profile and path fixes for macos](https://docs.openclaw.ai/install/node), checked 29 december 2026
22. [openclaw: node compatibility on macos](https://docs.openclaw.ai/install/node-compatibility.md), checked 29 december 2026
23. [openclaw: mac app defaults](https://docs.openclaw.ai/platforms/mac/bundled-gateway.md), checked 29 december 2026
24. [openclaw: background service choice](https://docs.openclaw.ai/start/onboarding.md), checked 29 december 2026
25. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026
26. [openclaw: older macos releases](https://docs.openclaw.ai/platforms/macos.md), checked 29 december 2026
27. [openclaw: install](https://docs.openclaw.ai/install.md), checked 28 december 2026
28. [openclaw: installer scripts](https://docs.openclaw.ai/install/installer.md), checked 29 december 2026
29. [openclaw: cli reference](https://docs.openclaw.ai/cli/onboard.md), checked 28 december 2026
30. [openclaw: cli reference](https://docs.openclaw.ai/cli/dashboard.md), checked 28 december 2026
31. [openclaw: mac computer control](https://docs.openclaw.ai/nodes/computer-use.md), checked 29 december 2026
32. [openclaw: shell command defaults](https://docs.openclaw.ai/tools/exec.md), checked 29 december 2026
33. [openclaw: sandboxing](https://docs.openclaw.ai/gateway/sandboxing.md), checked 28 december 2026
34. [openclaw: cli reference](https://docs.openclaw.ai/cli/gateway/service.md), checked 28 december 2026
35. [openclaw: dashboard browser requirements](https://docs.openclaw.ai/web/control-ui.md), checked 29 december 2026
36. [openclaw: cli reference](https://docs.openclaw.ai/cli/models.md), checked 28 december 2026
37. [openclaw: uninstall](https://docs.openclaw.ai/install/uninstall.md), checked 29 december 2026
38. [openclaw: quick chat on mac](https://docs.openclaw.ai/platforms/mac/webchat.md), checked 29 december 2026

## read next

- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**do you need a mac mini for openclaw?** a sleeping mac can miss a job.](https://dusk.bot/guides/openclaw-mac-mini)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**how do i connect gmail to openclaw?** let the reader read. you press send.](https://dusk.bot/guides/openclaw-gmail)
- [**how do i connect openclaw to imessage?** keep system integrity protection on.](https://dusk.bot/guides/openclaw-imessage)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
