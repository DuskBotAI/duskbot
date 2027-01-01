---
title: "How to install Claude Code on Ubuntu with apt or the script"
description: "Install Claude Code on Ubuntu with apt or the native script. Pick how updates work, fix exit code 137 on a small server and sign in over SSH."
url: https://dusk.bot/guides/install-claude-code-ubuntu
---

# how to install claude code on ubuntu

to install claude code on ubuntu, run anthropic's script for automatic updates. choose apt to manage updates with the rest of ubuntu. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/install-claude-code-ubuntu#how-made)

open a terminal in your project folder to start claude code, anthropic's coding agent. [4] over ssh, open the sign-in link on your laptop and paste the code back into the server terminal. [2]

## what's the install command for claude code on ubuntu?

run this in your ubuntu terminal under your own account. bash runs the script as it downloads. if you'd like to verify anthropic's signing key first, skip the script and use apt. [1]

commands from the docs, read 28 december 2026. [1]

```
curl -fsSL https://claude.ai/install.sh | bash
```

the download has no progress bar. wait for the installer to finish, then open a fresh terminal. [1] if ubuntu can't find `curl`, use the first apt command below and retry the script. [1]

| claude code on ubuntu | where to start | what to expect |
| --- | --- | --- |
| system requirements [1] | use ubuntu 20.04 or later with internet access | claude code needs 4 gb or more of ram and an x64 or arm64 processor |
| native script [1] | run anthropic's script once for your linux account | automatic updates on the `latest` channel by default. restart claude code to use the new version |
| apt [1] | verify the key, add anthropic's repository and install the `claude-code` package | choose `stable` or `latest`. you install updates through apt |
| `Killed` during setup [1] [2] | close other programs and retry. installing needs roughly 512 mb of free memory | claude code still needs at least 4 gb of ram to run |
| ssh without a browser [2] | start sign-in on the server and open the terminal's link on your laptop | the browser gives you a code. paste it into the ssh session, including the `#` |

see also: [best terminal for claude code](https://dusk.bot/guides/best-terminal-for-claude-code), [claude code in tmux](https://dusk.bot/guides/claude-code-tmux)

## how do i install claude code with apt?

add anthropic's signed repository first so apt can find the `claude-code` package. skip apt if the script already worked. with two copies, you can update one and keep launching the other. [1] [2]

on a fresh ubuntu machine, you may need to install `curl` and `gpg` first. [1]

```
sudo apt install curl gnupg
```

download the signing key and display its fingerprint. [1]

```
sudo install -d -m 0755 /etc/apt/keyrings
sudo curl -fsSL https://downloads.claude.ai/keys/claude-code.asc -o /etc/apt/keyrings/claude-code.asc
gpg --show-keys /etc/apt/keyrings/claude-code.asc
```

gpg should show this fingerprint and no others. if the fingerprint is missing or different, stop here. [1]

```
31DDDE24DDFAB679F42D7BD2BAA929FF1A7ECACE
```

the command below selects `stable`, usually about a week behind the newest release. [1] to get each release right away, replace `stable` with `latest` in **both places** on the first line. [1]

```
echo "deb [signed-by=/etc/apt/keyrings/claude-code.asc] https://downloads.claude.ai/claude-code/apt/stable stable main" | sudo tee /etc/apt/sources.list.d/claude-code.list
sudo apt update
sudo apt install claude-code
```

if apt reports `NO_PUBKEY BAA929FF1A7ECACE`, download the key again and verify its fingerprint before you retry. [1]

## how do i know claude code installed correctly?

in a new terminal, this command should print the claude code version. [1]

```
claude --version
```

once you see a version number, run the next command from your project folder to sign in. [4]

```
claude
```

for [pro, max, ultra, team or enterprise](https://dusk.bot/ai-plans/claude-code), sign in with your claude account. claude's free plan doesn't include claude code. [1]

claude console bills api usage separately. [4] if work pays through a cloud provider such as amazon bedrock, use your team's sign-in instructions. [3]

follow the browser prompts. when you return to the terminal, look for your project's folder above the prompt. [4]

## how do i sign in over ssh without a browser on the server?

use your laptop's browser for the sign-in. if the browser gets stuck on `localhost`, go back to the separate link above the paste prompt in your ssh terminal. [2]

1. at the claude code login prompt, press `c` to copy the link or select the whole address yourself. [2]
2. sign in on your laptop using that link. the browser will show a code. [2]
3. paste the code back into the same ssh session. keep the `#` in the middle and everything after it. [2]

if pasting does nothing, go back to the server shell and start a fresh login. open the new link on your laptop and paste the new code into the server terminal. [2]

```
claude auth login
```

confirm the sign-in from the server shell. [3] [5]

```
claude auth status --text
```

on a shared server, sign in under your own linux account. claude code keeps your login as plain text in `~/.claude/.credentials.json` on the server by default. sign in separately on each machine. copying the file between them can cause repeated logouts. [3] [2]

## why does the claude code installer say killed on ubuntu?

on a small server, `Killed` with exit code 137 usually means linux ran out of memory and stopped the installer. [2]

```
free -h
```

read the `available` column in the `Mem` row. it estimates how much ram a new program can use. [8] [9] the claude code installer needs roughly 512 mb free. [2] if you're short, close a program you can spare and retry the script.

if your server has less than 4 gb of ram, move claude code to a larger machine. [1] swap lets linux use disk space to get through the install. you still need enough ram to run claude code. [2]

before adding temporary swap, see what's active, how much disk space you have and whether the file already exists. [9]

```
sudo swapon --show
df -h
ls -lh /swapfile
```

**stop if `/swapfile` already exists.** formatting the file for swap can destroy its contents. [10] if the file is missing, look at `Avail` for the row mounted at `/` and make sure you can spare 2 gb. [2] [9]

on a server you manage, run each line separately. stop if any line fails. [2]

```
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

confirm that `/swapfile` appears in the list, then retry the installer. [2] [9]

```
sudo swapon --show
```

after a reboot, the file stays on disk. these steps don't enable swap automatically at startup. [9]

## why do i get command not found after installing claude code?

bash may be skipping the folder where the native installer put claude code. compare these results. [2]

```
ls -la ~/.local/bin/claude
which -a claude
```

if only the first command finds the launcher, add `~/.local/bin` to your bash search path once. [2]

```
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc
```

if the file is missing, changing the path won't help. installed only the vs code extension? its copy of claude code works inside the editor. run the linux installer for terminal access. [2]

## how do i update claude code on ubuntu?

for an apt install, repeat the last two installation commands to [update claude code](https://dusk.bot/guides/update-claude-code) and its dependencies. [6] [7]

```
sudo apt update
sudo apt install claude-code
```

the first line refreshes apt's package list. the second asks for the newest version on your chosen channel. [6] [7]

if you're upgrading the whole server, anthropic gives this command. **apt can upgrade other packages too**, even with `claude-code` at the end. stick to the two lines above for a targeted update. [1] [6]

```
sudo apt update && sudo apt upgrade claude-code
```

to update a native install right away, run this in your shell. [1]

```
claude update
```

if the version still looks wrong, see which copies your shell can find. claude code's read-only diagnostics also show the last recorded update attempt. [2] [1]

```
which -a claude
claude doctor
```

if you see multiple copies, find the one you meant to update before you [remove an extra installation](https://dusk.bot/guides/uninstall-claude-code). [2]

## questions

### do i need node.js to install claude code on linux?

no. the native script and apt both work without node.js. the npm package needs node.js 18 or later, but the installed claude code program runs on its own. [1]

### can i use claude code anywhere i can run ubuntu?

no. anthropic limits claude code to supported countries and regions. you must be at least 18 to use a personal claude account. [11] [12]

### will claude code ask before changing my files?

no. claude code starts new interactive terminal sessions in auto mode by default when available. claude code can edit files and run commands without asking you. press ShiftTab until you reach manual mode if you want to approve most edits and commands yourself. [13]

### does claude code send usage data from my server?

yes. with a claude subscription, claude code sends usage metrics to anthropic and third-party logging services by default. set `DISABLE_TELEMETRY=1` to opt out. this can also turn off remote control. to stop separate error reports to a third-party service, set `DISABLE_ERROR_REPORTING=1`. [14]

## sources

1. [anthropic, claude code setup and linux packages](https://code.claude.com/docs/en/setup), checked 28 december 2026
2. [anthropic, installation and sign-in problems](https://code.claude.com/docs/en/troubleshoot-install), checked 28 december 2026
3. [anthropic, claude code sign-in and credential storage](https://code.claude.com/docs/en/authentication), checked 28 december 2026
4. [anthropic, first session and account choices](https://code.claude.com/docs/en/quickstart), checked 28 december 2026
5. [anthropic, claude code command reference](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
6. [debian, how apt handles update and upgrade](https://manpages.debian.org/trixie/apt/apt.8.en.html), checked 28 december 2026
7. [debian, upgrading individual packages with install](https://manpages.debian.org/trixie/apt/apt-get.8.en.html), checked 28 december 2026
8. [linux manual, reading available memory with free](https://man7.org/linux/man-pages/man1/free.1.html), checked 28 december 2026
9. [digitalocean, inspecting disk space and enabling swap on debian](https://www.digitalocean.com/community/tutorials/how-to-add-swap-space-on-debian-11), checked 28 december 2026
10. [ubuntu manual, how mkswap formats a file](https://manpages.ubuntu.com/manpages/noble/man8/mkswap.8.html), checked 28 december 2026
11. [anthropic, supported countries and regions](https://www.anthropic.com/legal/supported-regions), checked 28 december 2026
12. [claude help center, minimum age for claude](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 28 december 2026
13. [anthropic, permission modes in the terminal](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
14. [anthropic, usage metrics and error reports](https://code.claude.com/docs/en/data-usage), checked 28 december 2026

## read next

- [**how to install claude code on mac, windows and linux** one command for your terminal. five fixes.](https://dusk.bot/guides/install-claude-code)
- [**how to install claude code on windows** look for the ps before you paste.](https://dusk.bot/guides/install-claude-code-windows)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
