---
title: "Claude Desktop download for Mac, Windows and Linux"
description: "Get the official Claude Desktop installer, pick the right Windows ARM download, copy the Linux commands and see what the app adds over the browser."
url: https://dusk.bot/guides/claude-desktop-download
---

# where do i download claude desktop?

get claude desktop directly from **https://claude.com/download**. [10]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-desktop-download#how-made)

under **desktop**, pick the mac or windows download, use the microsoft store link, or choose **linux → see docs** for ubuntu and debian. [1] skip download portals and look-alike claude sites. malwarebytes found a fake windows installer that opened claude normally while giving attackers remote access. [2]

## which claude desktop download do i need?

these are the minimum requirements as of 29 december 2026. [4] you must be at least 18 and in a country or region where anthropic offers claude. [3] before removing or reinstalling the app, save anything you keep only in cowork. reinstalling can put local data at risk, especially on windows. [4] [8]

| system | minimum version | which download | how it updates | how to remove it |
| --- | --- | --- | --- | --- |
| mac [4] [5] [6] [10] | macos 13 ventura [4] | the same macos installer for intel and apple silicon [10] | automatic by default. [6] to update now, choose **claude → check for updates…** [10] | quit claude. in finder, open **applications**. use the uninstaller if present, otherwise drag claude to the trash. [5] anthropic doesn’t say whether uninstalling removes local cowork sessions or settings on mac. [4] [6] |
| windows [4] [7] [8] [10] | windows 10 [4] | standard download for x64 and windows 11 arm64. [10] separate arm64 installer for windows 10 arm64. [10] | automatic by default for the direct download. [8] press **alt** → **help → check for updates…** or update the store edition in microsoft store. [10] | find claude in **start**, right-click it and choose **uninstall**. [7] |
| linux (beta) [4] [9] | ubuntu 22.04 lts or debian 12 bookworm, on x64 or arm64 [4] | anthropic’s apt repository, or the matching `.deb` if apt setup fails [9] | through apt or your system updater with the repository registered [9] | remove the package with apt. [9] then remove any repository entry you added yourself. [9] anthropic doesn’t say whether this removes local cowork sessions or settings. [9] commands below. |

## what does claude desktop add over the website?

**install desktop if you want to call up claude while working in another app.** [1] you can also give it access to tools on your computer. [1]

if your files live in google drive and your conversations happen in slack, you can use both connectors in the browser already. [1]

- **on a mac**, quick entry opens a small chat box over the app you’re using. you can attach a screenshot or a window. [12]
- **for local files**, [desktop extensions](https://dusk.bot/guides/claude-mcp) can connect claude to folders and installed apps. [1]
- **for coding**, the [claude code tab](https://dusk.bot/vs/claude-vs-claude-code) puts a running app preview beside your conversation. you can review local changes and follow pull requests there. [1]

chat works on free, pro, max, ultra, team and enterprise. cowork and claude code require one of those paid plans. [1]

## how do i install claude on a mac or windows pc?

**windows 10 on arm64 needs a separate installer.** open anthropic’s desktop reference and follow the **arm64 installer** link beneath the download buttons. [10] on windows 11 with the same chip, use the ordinary windows button. [10]

unsure which windows installer to pick? go to **settings → system → about**. look under **device specifications** for your processor and **windows specifications** for your windows version. [11]

on windows, the individual installer asks for administrator approval (uac). [8] if you decline, you can still install claude, but desktop cowork won’t be available. [8]

**open the downloaded file, finish setup and launch claude from applications on mac or start on windows.** sign in with the account you use on the web. [4]

your chats, projects, memory and preferences follow your account. local cowork sessions stay on the computer where you started them. [1]

## what should i do in the first five minutes?

**start with a text chat and leave your folders disconnected until you know which ones claude needs.**

1. **review privacy.** anthropic receives device and connection information automatically and can process personal data in the us and other countries. [13] model training is opt-out on free, pro, max and ultra. team and enterprise exclude your content from training by default. [14]
2. on a personal account, open **settings → privacy → help improve our ai models** to opt out. conversations flagged for safety review can still help improve safety systems. [15]
3. open a recent web conversation in desktop to confirm you signed in to the right account. [1] then try a new chat with something you can judge yourself.

```
rewrite this as a short calendar invitation. keep the date and location unchanged. ask me for anything missing.

friday at the library, bring the draft agenda for the book club meeting.
```

on mac, quick entry needs accessibility permission. sharing screenshots or windows also needs screen recording permission. [12] check **turn on shortcut**, then click **continue**. switch to another app and tap **option** twice. leave claude running in the background. [12]

as of 29 december 2026, cowork’s **auto** mode is rolling out as the default on pro, max, ultra and team. enterprise starts in **manual**, except in the cowork side panel in chrome. [17]

auto skips the prompt for connector tools set to **needs approval** unless its automated check flags the action. it can overlook risks. [17] choose **manual** in the message box to review those actions first. [17]

before connecting a folder, copy a few files into a separate working folder. cowork can edit them, and cloud tasks process files they open on anthropic’s servers. by default, cowork asks before permanently deleting connected files. that protection doesn’t cover computer use. [16]

to browse extensions, open **settings → desktop app** and choose **manage** beside **extensions**. older layouts use **settings → extensions**. [4]

see also: [claude in chrome](https://dusk.bot/guides/claude-chrome-extension)

## why won’t claude install or update on my work computer?

**on windows, the option to install without cowork applies only to the individual installer.** [8] the fix depends on what you see.

- **error `0x80073D28`.** the company’s msix installer needs permission to register the cowork service. ask your administrator to approve setup or deploy the package across the machine. [8]
- **error `0x80073CF6`.** save any cowork-only files you can reach first. automatic repair removes local app settings, your saved sign-in and those files. chat history and files in your own folders survive this repair. [8] restart windows, then run the current installer with administrator approval. if the error comes back, contact anthropic support with `ClaudeSetup.log` from your `Temp` folder. [8]
- **mac permissions.** updating claude in `/Applications` requires administrator access. a copy in your own `~/Applications` folder can update without it. [6]
- **no check for updates option.** if your employer disabled automatic updates, your administrator has to provide the new version. [10]
- **microsoft store edition.** update claude in the microsoft store. [10]

**stable** is the default release channel. a feature can arrive a few days later than on **latest**. the channel selector is absent on store installations, linux and computers with a claude policy set by your employer. [4]

if chat works but cowork reports missing virtualization services, follow the [windows cowork setup guide](https://dusk.bot/guides/claude-cowork-windows). windows needs virtual machine platform enabled and a restart. [8]

see also: [codex on linux](https://dusk.bot/guides/codex-linux)

## how do i install claude desktop on linux?

**use anthropic’s apt repository on ubuntu or debian so your regular system updates include claude.** [9] other debian-based distributions haven’t been officially tested. for fedora or arch, anthropic points developers to the [claude code terminal app](https://dusk.bot/guides/install-claude-code). [9]

if either `curl` or `gpg` is missing, install both first. [9]

```
sudo apt install curl gnupg
```

download the signing key and display its fingerprint before trusting the repository. [9] [4]

```
sudo curl -fsSLo /usr/share/keyrings/claude-desktop-archive-keyring.asc https://downloads.claude.ai/claude-desktop/key.asc
gpg --show-keys /usr/share/keyrings/claude-desktop-archive-keyring.asc
```

continue only if the sole fingerprint matches this one. [4]

```
31DD DE24 DDFA B679 F42D 7BD2 BAA9 29FF 1A7E CACE
```

if the key is missing or invalid, confirm your network can reach `downloads.claude.ai` and download it again. [9]

register the repository. [9] refresh apt and install the app. [9]

```
echo "deb [arch=amd64,arm64 signed-by=/usr/share/keyrings/claude-desktop-archive-keyring.asc] https://downloads.claude.ai/claude-desktop/apt/stable stable main" | sudo tee /etc/apt/sources.list.d/claude-desktop.list
sudo apt update && sudo apt install claude-desktop
```

launch as your regular user and sign in. [9]

```
claude-desktop
```

**if cowork won’t start**, allow about 25 gb of disk space and at least 8 gb of ram for its workspace. running commands locally needs hardware virtualization (kvm). if it’s off, enable it in your bios or uefi settings and restart. [4]

the `kvm` group gives your account access to the virtualization devices cowork needs. join it even if you already have access to `/dev/kvm`. [9]

```
sudo usermod -aG kvm $USER
```

log out and back in. if you installed with `--no-install-recommends`, install the missing qemu and firmware packages for your processor, then restart claude. [9]

ubuntu 22.04 has no `virtiofsd` package. claude includes its own copy there, so omit `virtiofsd` from the command on that version. [9]

**x64** [4] [9]

```
sudo apt install qemu-system-x86 ovmf virtiofsd
```

**arm64** [4] [9]

```
sudo apt install qemu-system-arm qemu-efi-aarch64 virtiofsd
```

if cowork asks for the `vhost_vsock` kernel module, load it with the command below, then restart claude. this loads the module for the current boot only. [9]

```
sudo modprobe vhost_vsock
```

to load it on every boot, run this once. it creates or replaces `/etc/modules-load.d/vhost_vsock.conf`. [9]

```
echo vhost_vsock | sudo tee /etc/modules-load.d/vhost_vsock.conf
```

computer use is unavailable in the linux beta. the quick entry shortcut works on x11. native wayland needs your desktop’s globalshortcuts portal. [1]

## what if apt can’t find claude-desktop?

**look for a missing repository entry, an unsupported processor or an error fetching the package list.** [9]

```
cat /etc/apt/sources.list.d/claude-desktop.list
dpkg --print-architecture
sudo apt update
```

the first command should print the `deb` line above. the second should return `amd64` or `arm64`. if the last command reports `NO_PUBKEY BAA929FF1A7ECACE`, go back to the signing key step. [9]

if the repository is reachable but apt still can’t find the package, download the newest `.deb` for your processor from anthropic’s package index. [9]

```
curl -fLO "https://downloads.claude.ai/claude-desktop/apt/stable/$(curl -s "https://downloads.claude.ai/claude-desktop/apt/stable/dists/stable/main/binary-$(dpkg --print-architecture)/Packages" | grep '^Filename: pool/main/c/claude-desktop/claude-desktop_' | sort -V | tail -n 1 | cut -d' ' -f2)"
```

if you see `Remote file name has no length`, the lookup found no package path. confirm your network can reach `downloads.claude.ai` and that your architecture is `amd64` or `arm64`. [9]

run this from the folder containing the download. [9] an `unsupported file` error can mean you’re in the wrong folder. [9]

```
sudo apt install ./claude-desktop_*.deb
```

**will that file get updates?** anthropic’s linux guide says the package registers the repository by default. its help center says downloading the file won’t enroll you in regular updates. [9] [4] run the first command in this section again. if the entry is missing, add the repository before relying on apt for updates.

## how do i update or uninstall claude desktop on linux?

**use apt for both.** claude desktop has no built-in linux updater. [9]

the following command upgrades other installed packages too. review the proposed changes before confirming.

```
sudo apt update && sudo apt upgrade
```

to uninstall claude, remove the package. apt also removes the signing key and repository entry the package registered itself. [9]

```
sudo apt remove claude-desktop
```

if you added the repository manually and its entry remains, delete that entry separately. [9]

```
sudo rm /etc/apt/sources.list.d/claude-desktop.list
```

## questions

### why is there no cowork tab even though i pay for claude?

in the newer claude layout, you can start cowork tasks from an ordinary conversation. tasks run in the cloud. keep desktop open if the task needs files or apps on your computer. [4]

on windows, installing without administrator approval leaves desktop cowork unavailable. [8] ask your administrator to approve the full installation. [8]

### why does claude desktop make me sign in every time on linux?

claude needs access to your desktop keyring to remember your sign-in. if gnome keyring or kde wallet is locked, enter its password. [9]

outside kde plasma, a minimal installation or `--no-install-recommends` can leave you without a keyring. if yours is missing, install gnome keyring. [9]

```
sudo apt install gnome-keyring
```

on kde plasma, gnome keyring can conflict with kde wallet. if both are installed, remove gnome keyring with the command below, then restart your computer. [9]

```
sudo apt remove gnome-keyring
```

restart claude and sign in again. quit and reopen the app to confirm it remembers you. [9]

### should i install the linux version of claude desktop inside wsl?

no. for wsl 2, install claude desktop on windows. you can run claude code sessions inside your linux distribution from the windows app. [9]

### does updating claude desktop update claude code in my terminal?

no. desktop maintains its own copy of claude code. the terminal installation has a separate version and update process. after updating desktop, start a new local session to use its newer copy. [10]

## sources

1. [anthropic’s official claude downloads and desktop features](https://claude.com/download), checked 29 december 2026
2. [malwarebytes investigation of a fake claude windows installer](https://www.malwarebytes.com/blog/scams/2026/04/fake-claude-site-installs-malware-that-gives-attackers-access-to-your-computer), checked 29 december 2026
3. [anthropic on minimum age and supported locations](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 29 december 2026
4. [anthropic on desktop installation, requirements and release channels](https://support.claude.com/en/articles/10065433-install-claude-desktop), checked 29 december 2026
5. [apple on uninstalling mac apps](https://support.apple.com/en-us/102610), checked 29 december 2026
6. [anthropic on automatic updates for claude desktop on mac](https://support.claude.com/en/articles/12611117-deploy-claude-desktop-for-macos), checked 29 december 2026
7. [microsoft on removing windows apps](https://support.microsoft.com/en-us/windows/apps/uninstall-or-remove-apps-and-programs-in-windows), checked 29 december 2026
8. [anthropic on windows installation errors, administrator access and local data](https://support.claude.com/en/articles/12622703-deploy-claude-desktop-for-windows), checked 29 december 2026
9. [anthropic’s linux installation, troubleshooting and removal commands](https://code.claude.com/docs/en/desktop-linux), checked 29 december 2026
10. [anthropic’s desktop reference and separate windows arm64 installer](https://code.claude.com/docs/en/desktop), checked 29 december 2026
11. [microsoft on finding your processor and windows version](https://support.microsoft.com/en-us/windows/experience/find-information-about-your-windows-device), checked 29 december 2026
12. [anthropic on mac quick entry shortcuts and permissions](https://support.claude.com/en/articles/12626668-use-quick-entry-with-claude-desktop-on-mac), checked 29 december 2026
13. [anthropic’s privacy policy on device information and international data transfers](https://www.anthropic.com/legal/privacy), checked 29 december 2026
14. [anthropic’s model training defaults by plan](https://claude.com/pricing), checked 29 december 2026
15. [anthropic on changing model improvement privacy settings](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
16. [anthropic on cowork file access, cloud processing and deletion protection](https://support.claude.com/en/articles/13364135-use-claude-cowork-safely), checked 29 december 2026
17. [anthropic on automatic and manual approvals in cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 29 december 2026

## read next

- [**claude reached its tool-use limit for this turn. how do i resume?** pick up at the first unfinished step.](https://dusk.bot/guides/claude-tool-use-limit)
- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
