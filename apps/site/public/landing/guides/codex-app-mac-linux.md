---
title: "Where to download the Codex app for Mac and Linux"
description: "Find Codex in ChatGPT for Mac, open a folder from Terminal and pick the right Linux preview package for Ubuntu, Debian, Fedora or Arch."
url: https://dusk.bot/guides/codex-app-mac-linux
---

# how to get the codex app on mac and linux

codex now lives inside the chatgpt desktop app. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-app-mac-linux#how-made)

download chatgpt for macos from `chatgpt.com/download/` or get the linux preview as a `.deb`, an `.rpm` or an arch script. [1] [2] sign in and choose **codex** in the sidebar. [1] with the codex command line tool on mac, run `codex app .` to open your current folder. [9]

## which codex desktop download fits my computer?

| system | versions and processors | installer | updates | desktop features |
| --- | --- | --- | --- | --- |
| macos [1] [2] [6] | openai doesn't say | chatgpt for macos from `chatgpt.com/download/` | openai doesn't say | local projects, computer use and control from your phone |
| ubuntu [2] | 24.04 lts and 26.04 lts, x64 or arm64 | `.deb` package | `apt` | projects and local files, no computer use yet |
| debian [2] | 13, x64 or arm64 | `.deb` package | `apt` | projects and local files, no computer use yet |
| fedora [2] | 43 and 44, x64 or arm64 | `.rpm` package | `dnf` | projects and local files, no computer use yet |
| arch linux [2] | current, fully updated rolling release, x64 or arm64 | `install-arch.sh` detects your processor | full system upgrade with `pacman` | projects and local files, no computer use yet |
| windows [2] [3] | openai doesn't say | chatgpt from the microsoft store | enterprise options under **deploy the windows app** | computer use and file previews. full access can cause data loss beyond your project. keep the default powershell sandbox or switch the agent to **wsl** in **settings** and restart for [wsl2](https://dusk.bot/guides/codex-windows) |

## where is codex if i already have chatgpt on my mac?

**choose codex in the sidebar to open the developer tools.** [1] [5]

starting from scratch? go to `chatgpt.com/download/` and choose the macos download. [1] open the app and sign in with your chatgpt account. [1]

openai gives no minimum macos version, chip requirement or update method in its desktop quickstart. [5]

the default auto permission lets codex edit files and run commands inside your project without asking. [10] write access includes deleting files where your system allows it. [11] choose the smallest folder that contains everything the task needs.

open that folder for a task that needs local files. [5] if you'd like to ask a coding question first, **new chat** beside **recents** starts codex without a project. [12]

see also: [openclaw on mac](https://dusk.bot/guides/openclaw-macos-app)

## how do i open my current mac folder from the terminal?

**the dot tells codex to open the folder you're standing in.** [9]

if you have the [codex command line tool](https://dusk.bot/guides/install-codex-cli), also called the cli, run this from your project folder. [9]

```
codex app .
```

if the desktop app is missing, `codex app` opens the installer. [9] you can also put a folder path in place of the dot. [9]

wrong project? run `pwd` to see which folder the terminal is using. [7] if several projects share a repository and codex misses your team's setup, open the project folder containing the relevant `.codex` directory. [7]

## why does a feature work in the terminal but not in the mac app?

**the desktop app and the cli can run different versions of codex.** [7]

compare the two before reinstalling anything. the first command prints your cli version. the second prints the version inside the mac app. [7]

```
codex --version
/Applications/Codex.app/Contents/Resources/codex --version
```

the `Codex.app` name in that path is intentional. chatgpt keeps it for compatibility. [7]

if the versions match, look at which account and workspace you're using. your plan and workspace settings also affect the tools in the message box. [5]

## which linux preview package matches my processor?

**on ubuntu and debian, a processor called `x86_64` takes the download marked `amd64`.** [2]

as of 29 december 2026, the linux desktop app is a preview release. [2] other distributions may work outside the supported list. [2] for a terminal-only setup, see [codex on linux](https://dusk.bot/guides/codex-linux).

run this in a linux terminal to identify your processor. [2]

```
uname -m
```

match the result to one of these downloads from openai. [2]

- `x86_64` means x64. [2] take [chatgpt_amd64.deb](https://persistent.oaistatic.com/codex-app-prod/linux/deb/latest/chatgpt_amd64.deb) for ubuntu or debian and [chatgpt.x86_64.rpm](https://persistent.oaistatic.com/codex-app-prod/linux/rpm/latest/chatgpt.x86_64.rpm) for fedora. [2]
- `aarch64` and `arm64` both mean arm64. [2] take [chatgpt_arm64.deb](https://persistent.oaistatic.com/codex-app-prod/linux/deb/latest/chatgpt_arm64.deb) for ubuntu or debian and [chatgpt.aarch64.rpm](https://persistent.oaistatic.com/codex-app-prod/linux/rpm/latest/chatgpt.aarch64.rpm) for fedora. [2]
- on arch, the installer detects your processor for you. [2]

## how do i install the linux desktop app?

**the linux installers use administrator privileges.** [2] compare your package's download address with the openai link above for your distribution and processor. if you're unsure where the file came from, download it again using that link. read the arch script before giving it permission to run.

**ubuntu or debian**

save the download in your downloads folder. these commands install the x64 package. [2] for arm64, replace the filename with `chatgpt_arm64.deb` before running them. [2]

```
cd ~/Downloads
sudo apt install ./chatgpt_amd64.deb
```

**fedora**

use the following commands for x64. [2] for arm64, change the filename to `chatgpt.aarch64.rpm` first. [2]

```
cd ~/Downloads
sudo dnf install ./chatgpt.x86_64.rpm
```

**arch linux**

the installer asks you to confirm a full system upgrade. [2] save any unfinished work before you proceed. download the script first. [2]

```
curl --proto '=https' --tlsv1.2 -fL -o install-arch.sh \
  https://persistent.oaistatic.com/codex-app-prod/linux/install-arch.sh
```

open the downloaded script and read it. when you're ready for the system upgrade, run the installer. [2]

```
sudo bash install-arch.sh
```

on all four distributions, open **chatgpt** from your applications menu and sign in with your chatgpt account. [2]

see also: [claude desktop download](https://dusk.bot/guides/claude-desktop-download)

## how do i update the linux app?

**updates come through your package manager.** [2] installation adds openai's signed package repository, the source your system uses for later updates. [2]

on **ubuntu or debian**, refresh the package list and upgrade chatgpt. [2]

```
sudo apt update
sudo apt install --only-upgrade chatgpt
```

on **fedora**, use the refresh option when upgrading chatgpt. [2]

```
sudo dnf upgrade --refresh chatgpt
```

on **arch**, this upgrades the entire system alongside chatgpt. [2] pick a time when you can finish the upgrade.

```
sudo pacman -Syu
```

## what does the desktop app add to my terminal workflow?

**use the desktop review pane when you need to separate your edits from the last thing codex changed.**

the terminal already shows changed files with `/diff` and offers a code review with `/review` inside a codex chat. [9]

if your project is inside a git repository, the review pane shows changes based on its git state, including edits you made yourself. [7] in the diff pane, where you compare changed lines, select **last turn** to isolate the latest codex edits. [7]

say you edited the header and footer in a git repository. codex then fixed a button. each lives in a separate file, and those are the only changes.

```
all changes = 2 files you edited + 1 file codex edited = 3 files
last turn = 1 file
```

pop the chat out beside your editor and turn on **always on top** to keep it visible while you work. [4]

**computer use** lets chatgpt interact with apps through their on-screen controls. [8] computer use is not available on linux yet. [2]

## can i control the mac app from my phone?

**yes. start pairing on your mac.** [6] the cli and editor extension can't set up mobile access. [6]

use the latest desktop and phone apps with the same chatgpt account and workspace. [6] you need codex access, and your workspace admin may need to enable remote control. [6]

1. on your mac, open **settings > connections > control this mac or pc** and choose **set up** or **add**. [6]
2. approve remote access and scan the qr code with your iphone or android phone. [6]
3. confirm your account and workspace. finish any requested identity verification. [6]

you can start tasks, approve commands and review changes from your phone. [13] the connected mac provides the files, credentials and permissions. [6]

keep the desktop app open and the mac online. [6] under **settings > general**, turn on **prevent sleep while running** to keep local chats going while you're away. [4]

## questions

### can i close my macbook while controlling codex from my phone?

keep the macbook plugged in. with the lid closed, connect an external display as well. [6] choosing **sleep** still stops remote access. [6] if the computer needs to sleep, eligible accounts can run [codex cloud tasks](https://dusk.bot/guides/codex-cloud) instead. [14]

### why is codex asking for access to music on my mac?

macos can ask for permission when codex needs to read your home directory. [7] music, downloads and desktop have additional access controls. [7] if the task only needs one project, start by opening that project's folder.

### where did my codex chats go after i opened chatgpt?

chatgpt and codex keep separate conversation histories. [12] switch to codex, select the filter beside **chats** and choose **chronological**. [7] if the chat is still missing, open **settings > archived chats** and use **unarchive** to restore it. [4]

### why do keyboard shortcuts sometimes fail on the linux app?

native wayland support is experimental, so keyboard shortcuts, window placement and focus can misbehave. [2] in a wayland session, chatgpt uses xwayland when available. [2]

## sources

1. [openai on downloading chatgpt and opening codex on desktop](https://learn.chatgpt.com/docs/app), checked 28 december 2026
2. [openai on linux downloads, installation and updates](https://learn.chatgpt.com/docs/linux/linux-app), checked 28 december 2026
3. [openai on the windows desktop app and wsl](https://learn.chatgpt.com/docs/windows/windows-app), checked 29 december 2026
4. [chatgpt desktop app settings](https://learn.chatgpt.com/docs/reference/settings), checked 29 december 2026
5. [openai desktop quickstart and product selector](https://learn.chatgpt.com/docs/quickstart), checked 29 december 2026
6. [openai on connecting a phone to a desktop computer](https://learn.chatgpt.com/docs/remote-connections), checked 28 december 2026
7. [openai on codex desktop troubleshooting and version differences](https://learn.chatgpt.com/docs/reference/troubleshooting), checked 29 december 2026
8. [openai on computer use and desktop features](https://learn.chatgpt.com/docs/features), checked 29 december 2026
9. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
10. [codex help: agent approvals security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
11. [codex permission profiles](https://learn.chatgpt.com/docs/permissions), checked 29 december 2026
12. [openai projects and chats](https://learn.chatgpt.com/docs/projects), checked 29 december 2026
13. [codex help: mobile](https://learn.chatgpt.com/docs/mobile), checked 28 december 2026
14. [codex cloud](https://learn.chatgpt.com/docs/cloud), checked 29 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)
- [**antigravity vs codex** start with the plan you already pay for.](https://dusk.bot/vs/antigravity-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
