---
title: "Codex on Linux installation and sandbox fixes"
description: "Choose the Codex CLI, editor or desktop app on Ubuntu, Fedora or Arch. Fix the Ubuntu 24.04 sandbox warning and sign in on a headless server."
url: https://dusk.bot/guides/codex-linux
---

# how to install codex on linux

for codex on linux, install the command-line interface (cli) with `curl -fsSL https://chatgpt.com/codex/install.sh | sh` or use the chatgpt desktop preview (`.deb`, `.rpm` or arch script). [2] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-linux#how-made)

install `bubblewrap` first for the sandbox. [1] start the cli with `codex` in your project folder. [2] no browser? enable device code login (beta) and run `codex login --device-auth` on the server. [4]

## which way should you run codex on linux?

| route | pick it when | where to start |
| --- | --- | --- |
| cli [2] | you want to edit files and run tests from your terminal | install the linux cli and run `codex` in your project folder |
| desktop preview [3] | you want a window for your projects and local files | install the chatgpt package for your distribution and processor. computer use is unavailable on linux |
| editor [4] | you want codex beside the code you're editing | install the codex extension and choose **sign in with chatgpt** |
| headless server [4] [6] | your project and build tools live on a linux machine without a browser | install the cli on the server. enable device code login (beta) in chatgpt security settings or ask your workspace admin to allow it. then run `codex login --device-auth` on the server |

see also: [claude desktop download](https://dusk.bot/guides/claude-desktop-download)

## install the linux sandbox tools first

**install `bubblewrap` on the machine where codex will run commands.** [1]

the sandbox limits which files commands can change and whether they can reach the network. [1] linux uses `bwrap` and `seccomp` to enforce those limits by default. [5]

**ubuntu or debian** [1]

```
sudo apt install bubblewrap
```

**fedora** [1]

```
sudo dnf install bubblewrap
```

on arch, install `bubblewrap` through your package manager. [1] if you have several copies, codex uses the first `bwrap` it finds on `PATH`, your shell's list of directories to search for commands. [1]

when codex can't find `bwrap`, it falls back to a bundled helper. [1] linux must let that helper create a user namespace, part of the sandbox, without administrator privileges. [1]

## start codex in the terminal or vs code

**make a git checkpoint before starting codex so you can undo changes.** [2]

in a git folder, plain `codex` recommends **auto** and needs no extra flags to use it. [5] depending on your setup, codex may start in `read-only` until you trust the folder. [5]

in **auto**, codex can edit files and run commands in your working folder without asking. [5] write access includes deleting files when linux permits it. [12]

**terminal or server.** run the standalone linux installer on the machine that holds your project. [2]

```
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

if you have a browser, open your project directory, run `codex` and choose **sign in with chatgpt**. [2] see the [cli installation guide](https://dusk.bot/guides/install-codex-cli) if you prefer npm or homebrew.

**vs code.** find `openai.chatgpt` in extensions and install openai's codex extension. [13] [14] if the icon is missing, open the command palette and run `Codex: Open Codex Sidebar` to bring it up. [13] the [editor extension](https://dusk.bot/guides/codex-vs-code) shares its sandbox settings with the cli. [15]

see also: [openclaw on mac](https://dusk.bot/guides/openclaw-macos-app)

## fix the user namespace warning on ubuntu 24.04

**if ubuntu 24.04 still warns about user namespaces after you install `bubblewrap`, load the extra apparmor profile.** [1]

apparmor can stop `bwrap` from creating a user namespace without administrator privileges. [1] the extra profile lets `bwrap` work while keeping the system-wide restriction in place. [1]

on ubuntu 24.04, copy and load the profile with these commands. [1]

```
sudo apt update
sudo apt install apparmor-profiles apparmor-utils
sudo install -m 0644 \
  /usr/share/apparmor/extra-profiles/bwrap-userns-restrict \
  /etc/apparmor.d/bwrap-userns-restrict
sudo apparmor_parser -r /etc/apparmor.d/bwrap-userns-restrict
```

the last command loads the profile without a reboot. [1] start codex again to confirm the namespace warning is gone.

if the profile is missing or the warning persists, **the fallback below disables apparmor's restriction on unprivileged user namespaces for the whole system.** [1] that weakens protection for every program. try the profile first. on a shared machine, leave this decision to the administrator.

```
sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0
```

on ubuntu 25.04, the `apparmor` package already includes this profile. installing `bubblewrap` from ubuntu's package repository should be enough. [1]

## sign in on a linux server without a browser

**start sign-in on the server and finish it in your own browser.** [4]

for a personal account, enable device code login in your chatgpt security settings. for a managed workspace, ask an admin to enable it in workspace permissions. [4]

run this on the server to start the beta device code flow. [4]

```
codex login --device-auth
```

open the link on your laptop, sign in and enter the one-time code. [4] back on the server, confirm which sign-in method is active. [4]

```
codex login status
```

## what if device code login is blocked?

**forward the browser's reply through your ssh connection.** this lets the ordinary browser login reach codex on the remote machine. [4]

on the computer with your browser, replace `user@remote` with your server login. the default sign-in port is 1455. [4]

```
ssh -L 1455:localhost:1455 user@remote
```

in that remote terminal, run `codex login` and open the printed address in your local browser. [4] if login fails again, look for `codex-login.log` in your configured log directory. [4]

**copying `~/.codex/auth.json` puts your access tokens on another machine in plain text.** [4] keep it out of chat, support tickets and git. [4] for an ec2 dev box, sign in on the host and don't copy another machine's login cache to it. [6]

on other trusted servers, treat copying the login file as a last resort. run `codex login` on a computer with a browser. [4] if `~/.codex/auth.json` exists, copy it over ssh to the same path on the server. [4] if your operating system stores credentials in its keyring, there may be no file to copy. [4]

## install the desktop preview on your distribution

**the linux desktop app is a preview release.** [3] computer use is not available on linux yet. [3]

supported desktops include ubuntu 24.04 and 26.04 lts, debian 13, fedora 43 and 44, and fully updated arch linux. [3] run `uname -m` before choosing a package. [3] `x86_64` means x64. `aarch64` or `arm64` means arm64. [3]

choose your distribution and processor under [download the right package](https://learn.chatgpt.com/docs/linux/linux-app#download-the-right-package). [3] see the [desktop app guide](https://dusk.bot/guides/codex-app-mac-linux) for a walkthrough.

**ubuntu or debian.** open the folder containing the downloaded package. on arm64, use `chatgpt_arm64.deb` in place of the x64 filename below. [3]

```
sudo apt install ./chatgpt_amd64.deb
```

**fedora.** run this from the download folder. on arm64, use `chatgpt.aarch64.rpm` instead. [3]

```
sudo dnf install ./chatgpt.x86_64.rpm
```

**arch linux.** the installer performs a full system upgrade after you confirm. [3] it detects your processor automatically. [3]

```
curl --proto '=https' --tlsv1.2 -fL -o install-arch.sh \
  https://persistent.oaistatic.com/codex-app-prod/linux/install-arch.sh
sudo bash install-arch.sh
```

open **chatgpt** from your applications menu and sign in. [3] choose **codex** in the product selector. [16]

## run codex inside a docker container

**keep the linux sandbox enabled if your container lets `bwrap` create it.** [5]

for an interactive session, allow edits inside the workspace and require approval to go beyond it. [5]

```
codex --sandbox workspace-write --ask-for-approval on-request
```

if the sandbox fails to start, inspect the host and container settings. either can block user namespaces, `setuid` execution of `bwrap` or the `seccomp` operations codex needs. [5]

if tests run but a dependency download fails, look at network permissions first. `workspace-write` keeps command network access off by default. [5] package managers inherit that restriction. [1]

removing the inner sandbox gives a malicious project a way to send out credentials available inside the container. [5] rely on docker alone only for a trusted repository in a container configured to provide the isolation you need. [5]

## update or remove codex on linux

**update the copy you use.** the desktop app and cli can include different codex versions. [8]

**cli.** if your installed release supports self-update, `codex update` looks for a new version and applies it. [17] you can also rerun the linux installer. [2]

**desktop app.** installation adds a signed openai package repository. [3] use your distribution's update command.

- **ubuntu or debian** uses `sudo apt update` followed by `sudo apt install --only-upgrade chatgpt` to update the app. [3]
- **fedora** uses `sudo dnf upgrade --refresh chatgpt` to refresh the package list and upgrade the app. [3]
- **arch** updates the whole system when you run `sudo pacman -Syu` to get the latest app. [3]

**before removal**, save any chats and settings you want to keep. by default, local transcripts are in `~/.codex/sessions` and archived chats in `~/.codex/archived_sessions` (under `$CODEX_HOME` if you set it). [8] the cli and editor share their login, so signing out of either affects both. [4] run `codex logout` to clear stored credentials. [4]

**standalone cli.** openai gives no uninstall step for the linux `install.sh` installer. [2] in a fresh login shell, run `command -v codex` to locate the copy your shell uses. [6] remove that file only if you've confirmed it belongs to your standalone installation.

**npm cli.** the global package is `@openai/codex`. [2] remove it through npm only if you installed the cli with npm.

**desktop app.** the package is `chatgpt` on ubuntu, debian and fedora. [3] use apt to remove it on ubuntu or debian, or dnf on fedora. openai doesn't say whether removing the app also removes its signed package repository. [3]

**arch linux.** use pacman to find and remove the installed chatgpt package. openai gives no removal command for arch. [3]

## questions

### why does codex work over ssh but the desktop app can't find it?

the app starts codex through the remote user's login shell. [7] open a fresh ssh session and run `command -v codex` followed by `codex --version` to confirm that shell can find it. [6] in the desktop app, open **settings > connections > ssh**, enable the host and choose a remote project folder. [6]

### can i control codex on a linux server from my phone?

the [remote control setup](https://dusk.bot/guides/codex-remote-control) needs a mac or windows computer running the chatgpt desktop app as the phone's host. [7] your workspace admin may need to enable remote control. [7] connect that computer to your linux project over ssh first. your phone connects to the desktop host while commands run on the linux server. [7]

if you'd rather text a job than keep a codex session open, there's also dusk bot, which we make. its bots can live on your own ubuntu 22.04 or 24.04 server and work through openai's codex cli. [9] message one in telegram from your phone while the server is on.

sign in to codex from the app, never on the server. for personal use you pay us nothing. the server is yours to pay for and look after, [9] and codex work still uses your plan.

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. [10] set **Sending on your behalf** to **Ask every time** to see each one first.

for commands and file changes, choose **Ask for approval** before you give it your code. [11]

### does the codex linux app work on wayland?

the app uses xwayland when available in a wayland session. [3] native wayland support is experimental. window positioning, focus and keyboard shortcuts can misbehave. [3] to try it, fully quit chatgpt and run `chatgpt --ozone-platform=wayland` from a terminal. [3]

### can i use an api key instead of browser sign-in on linux?

yes, for local work. [4] openai bills api key usage separately at standard api rates. [4] if your environment already holds the key in `OPENAI_API_KEY`, run `printenv OPENAI_API_KEY | codex login --with-api-key` to sign in locally. [4] codex cloud still requires a chatgpt sign-in. [4]

## sources

1. [openai on the linux sandbox and ubuntu apparmor profiles](https://learn.chatgpt.com/docs/sandboxing), checked 29 december 2026
2. [openai on installing and running the codex cli](https://learn.chatgpt.com/docs/codex/cli), checked 28 december 2026
3. [openai on the chatgpt desktop preview for linux](https://learn.chatgpt.com/docs/linux/linux-app), checked 28 december 2026
4. [openai on codex sign-in and headless devices](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
5. [openai on sandbox permissions and development containers](https://learn.chatgpt.com/docs/agent-approvals-security), checked 29 december 2026
6. [openai on setting up a remote linux development host](https://learn.chatgpt.com/docs/environments/dev-box), checked 29 december 2026
7. [openai on remote connections and ssh projects](https://learn.chatgpt.com/docs/remote-connections), checked 28 december 2026
8. [openai on codex troubleshooting and session storage](https://learn.chatgpt.com/docs/reference/troubleshooting), checked 29 december 2026
9. [dusk bot docs: your own server](https://dusk.bot/docs/your-own-server)
10. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
11. [dusk bot docs: what a bot may do on your computer](https://dusk.bot/docs/computer)
12. [codex permission profiles](https://learn.chatgpt.com/docs/permissions), checked 29 december 2026
13. [codex ide extension](https://learn.chatgpt.com/docs/codex/ide), checked 29 december 2026
14. [codex marketplace listing](https://marketplace.visualstudio.com/items?itemName=OpenAI.chatgpt), checked 29 december 2026
15. [codex developer settings](https://learn.chatgpt.com/docs/developer-settings), checked 29 december 2026
16. [openai chatgpt quickstart](https://learn.chatgpt.com/docs/quickstart), checked 29 december 2026
17. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026

## read next

- [**how to skip permission prompts in codex** skip the prompts. keep the file limits.](https://dusk.bot/guides/codex-dangerously-skip-permissions)
- [**how to run codex on windows with or without wsl** install codex on windows and fix sandbox errors.](https://dusk.bot/guides/codex-windows)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
