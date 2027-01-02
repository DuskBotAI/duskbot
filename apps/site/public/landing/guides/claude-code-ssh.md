---
title: "Claude Code SSH setup in the terminal and Desktop"
description: "Run Claude Code on a remote server from your terminal or Claude Desktop. Sign in without a browser, reconnect with tmux and fix SSH key errors."
url: https://dusk.bot/guides/claude-code-ssh
---

# how do i run claude code over ssh?

to run claude code over ssh, connect with `ssh devbox` and run `claude` in the server’s project folder. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-ssh#how-made)

or open `Code` in claude desktop, choose `Add SSH connection` and select the remote folder. [1] replace `devbox` with your host. for unreliable connections, start tmux on the server first. [4]

## should i use ssh, remote control or a cloud session?

choose ssh if the project needs files or tools on a particular server. both ssh options run claude code there. [1] [3] remote control lets you reach an existing session from another device. a cloud session gets its own environment. [5] [6]

| what you want | what to use | what you need |
| --- | --- | --- |
| work in your server’s terminal [3] [12] | `ssh devbox` then `claude` | install the cli and sign in on the server |
| get the same terminal back after a dropout [4] | ssh and tmux | start tmux on the server before launching claude |
| review remote edits in a desktop window [1] [17] | desktop’s `Code` tab | desktop installs its own copy on the server when you first connect |
| connect through a jump host [1] [2] | an ssh config alias | put `ProxyJump` in the host entry. on windows, desktop needs microsoft’s openssh client for this |
| open the server’s website on your laptop [2] | a separate ssh tunnel | desktop leaves port forwarding off on its connection |
| reply to a running session from your phone [5] | `/remote-control` | keep the original machine and claude process running. an api key alone won’t work |
| work while your own machines are off [6] | a cloud session | choose an anthropic-hosted environment and give it access to the code. usage counts toward your plan |

see also: [claude code around the clock](https://dusk.bot/run-claude-code-24-7)

## how do i start claude code on a remote server?

**log in as a regular user who can edit the project.** a shell command you approve can write anywhere that account can. running as root gives mistakes administrative reach. [8] [21]

these examples use `devbox`, an entry in your laptop’s `~/.ssh/config`. you can also use `dev@build.example.com`. for key-based login, keep the private key on your laptop. the matching public key goes in the server account’s `~/.ssh/authorized_keys`. [10]

run this in your laptop’s terminal.

```
ssh devbox
```

on first connection, compare the host fingerprint with one from the server administrator. if you manage a linux or mac server, get its fingerprint at the server console or through an existing trusted connection. [1]

```
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

don’t connect if the fingerprints differ or you can’t verify them. [1]

on linux or macos, the following command downloads and runs anthropic’s installer. run it in the remote shell if the cli is missing. [7] the [ubuntu installation guide](https://dusk.bot/guides/install-claude-code-ubuntu) also covers apt.

```
curl -fsSL https://claude.ai/install.sh | bash
```

open a fresh ssh connection and confirm the version on the server. [7]

```
claude --version
```

from v2.1.283, eligible interactive terminal sessions default to auto mode unless settings override it. claude can edit files and run commands without asking you first. [9] for a first session with more oversight, run this on the server, replacing `~/shop` with your project folder. [3] [9]

```
cd ~/shop && claude --permission-mode default
```

## how do i sign in when the ssh server has no browser?

**open the login link on your laptop and paste the resulting code into the remote terminal.** this also works when the browser tries to return to `localhost` and reports a connection error. [11]

for a separate sign-in before starting claude, run this in the server’s shell. v2.1.126 added support for pasting the browser code into this command. [13]

```
claude auth login
```

1. copy the login link the terminal prints above the paste prompt. at the interactive login screen, press C to copy it. [11]
2. open that link in your laptop’s browser and sign in. copy the whole code, including the `#` in the middle. [11]
3. paste it at `Paste code here if prompted`. after `Login successful`, press Enter. [12]

on linux, claude code normally saves the login in `~/.claude/.credentials.json` with mode `0600`. [12] sign in separately on each machine. copying that file between machines can cause login failures. [11]

## where do i add an ssh connection in claude desktop?

**open `Code` → `Runs on` or `Environment` → `Add SSH connection`.** if the selector is missing, open the folder menu below the prompt, then `Environments`. look under `Other machines` if necessary. [1]

the desktop instructions here cover claude accounts on pro, max, ultra, team and enterprise. [17] organizations using a third-party provider need desktop v1.40609.0 or later and an administrator who allows the host. [18]

the remote machine needs a supported linux, macos or windows installation, an x64 or arm64 processor, at least 4 gb of ram and internet access. [7] desktop also needs sftp, a shell that accepts ssh commands and about 1 gb free in your home directory on a file system that allows programs to run. [1]

only connect to a machine you trust. someone controlling it could use your claude account even after you disconnect. [1]

1. enter `devbox` or `dev@build.example.com` in `SSH host`. select `Test connection`. [1]
2. verify the host fingerprint before choosing `Trust and connect`. complete the ssh login, then select `Add SSH connection`. [1]
3. in `Select remote folder`, open the project and choose `Select folder`. accept `Trust workspace` only if you trust its contents. [1]

desktop puts its copy of claude code in `~/.claude/remote/`. if your remote shell still says `claude: command not found`, install the terminal cli separately. desktop’s copy isn’t on your `PATH`. [1] [2]

## how do i keep claude code running when ssh disconnects?

**start claude inside tmux on the server before the connection drops.** tmux keeps the terminal session alive when you disconnect. [4]

in the remote shell, create a session named `shop`. on ubuntu or debian, the package name is `tmux` if you need to install it. [4] [22]

```
tmux new -s shop
```

inside that new terminal, start claude in your project. [3]

```
cd ~/shop && claude
```

press Ctrl+B, release both keys, then press D to detach. after reconnecting over ssh, run this in the remote shell to return to the same session. [4]

```
tmux attach -t shop
```

if the session disappears at logout on linux, ask the administrator whether `KillUserProcesses=yes` applies to your account. it can end tmux too. [16] the [tmux guide](https://dusk.bot/guides/claude-code-tmux) covers managing several sessions.

**desktop handles disconnections differently.** for a task of six hours or less, send your final message and wait two minutes after claude starts replying before closing the lid. [1] for longer tasks, keep desktop connected and your computer awake so it can renew the login. [1]

if desktop reports `Lost connection to Claude Code on <host>`, look for the result on the server first. `Continue here anyway` can repeat the work. avoid `claude --resume` while the original process might still be writing to that conversation. [2]

## how do i paste an image into claude code over ssh?

**copy the image to the server and paste its remote path into claude.** since v2.1.314, claude code explains this when an image paste fails over ssh to linux. [13]

choose a new destination filename. `scp` can overwrite an existing file, and the transfer gives you no undo. [15] [19] run this in a second terminal on your laptop, from the folder containing `checkout.png`.

```
scp checkout.png devbox:/home/dev/shop/checkout-error.png
```

then type this at the remote claude code prompt. [13]

```
what’s wrong with the checkout form in /home/dev/shop/checkout-error.png?
```

if you’re using [remote control from your phone](https://dusk.bot/claude-code-from-your-phone), you can attach a photo directly. remote control requires pro, max, ultra, team or enterprise. on team and enterprise, an owner must enable it. [5]

see also: [codex remote control](https://dusk.bot/guides/codex-remote-control)

## why does shift+enter send my prompt over ssh?

**press Ctrl+J for a new line without changing any settings.** tmux normally treats Shift+Enter as submit, even when your laptop’s terminal supports it. [14]

for vs code, cursor (now grok build) [23] or zed, run this at a local claude code prompt in the host terminal, outside tmux. it writes the terminal’s key binding. [14]

```
/terminal-setup
```

if you use tmux on the server, add these lines to the server’s `~/.tmux.conf`. [14]

```
set -s extended-keys on
set -as terminal-features 'xterm*:extkeys'
```

apply the change from a shell on the server. [14]

```
tmux source-file ~/.tmux.conf
```

detach, attach again and restart claude code for the shortcut to work. [14]

## questions

### why does ssh work in my terminal but fail in claude desktop?

open `View details` on the error card. run the ssh command it shows in your laptop’s terminal. on windows, use powershell. [2]

for a custom key and port, the command looks like this. [2]

```
ssh -v -i ~/.ssh/id_ed25519 -p 2222 devbox
```

if ssh connects but desktop reports `Remote setup failed`, the login worked. look at sftp, free space and whether the server allows programs to run from your home directory. [1] [2]

### why can’t claude use my git ssh key on the server?

desktop turns off ssh agent forwarding. the key that gets you into the server doesn’t give git access to your repository from there. configure a separate git credential on the server. [1]

desktop also signs in only its own ssh session. a hook that starts another `claude` process needs a separate claude login on the server. [1]

### how do i fix a mac keychain error over ssh?

run this in the same remote mac shell that starts claude code. [11]

```
claude doctor
```

look for `macOS Keychain is not writable`. follow the repair step for that warning, enter the keychain password when prompted and run the diagnosis again. [11] once the warning clears, retry `/login` at the claude code prompt if sign-in failed. [20]

a locked keychain can leave your login in a plaintext file instead. a console login that creates an api key fails until the keychain accepts writes again. [11]

### how do i open a remote dev server in my laptop’s browser?

forward the port in a separate terminal on your laptop. for a site running on port 3000 on `devbox`, use this command. [2]

```
ssh -N -L 3000:localhost:3000 devbox
```

leave it running and open `http://localhost:3000`. a successful connection prints nothing. if you get `open failed: administratively prohibited`, ask the server administrator about `AllowTcpForwarding`. [2]

## sources

1. [ssh sessions in claude desktop](https://code.claude.com/docs/en/desktop-ssh), checked 29 december 2026
2. [troubleshooting desktop ssh connections and stopped sessions](https://code.claude.com/docs/en/desktop-ssh-troubleshooting), checked 29 december 2026
3. [starting claude code in a project folder](https://code.claude.com/docs/en/quickstart), checked 29 december 2026
4. [creating, detaching and reattaching tmux sessions](https://github.com/tmux/tmux/wiki/Getting-Started), checked 29 december 2026
5. [claude code remote control requirements](https://code.claude.com/docs/en/remote-control), checked 29 december 2026
6. [where claude code cloud sessions run and what they cost](https://code.claude.com/docs/en/claude-code-on-the-web), checked 29 december 2026
7. [claude code system requirements and installation](https://code.claude.com/docs/en/setup), checked 29 december 2026
8. [claude code security and shell access](https://code.claude.com/docs/en/security), checked 29 december 2026
9. [claude code permission modes and starting defaults](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
10. [openssh authentication and key files](https://man.openbsd.org/ssh), checked 29 december 2026
11. [claude code browser login and mac keychain recovery](https://code.claude.com/docs/en/troubleshoot-install), checked 29 december 2026
12. [claude code sign-in and credential storage](https://code.claude.com/docs/en/authentication), checked 29 december 2026
13. [claude code ssh login and image paste changes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
14. [claude code terminal shortcuts and tmux configuration](https://code.claude.com/docs/en/terminal-config), checked 29 december 2026
15. [openssh scp file transfer syntax](https://man.openbsd.org/scp), checked 29 december 2026
16. [systemd login settings that can stop tmux](https://www.freedesktop.org/software/systemd/man/latest/logind.conf.html), checked 29 december 2026
17. [claude desktop code tab plans and environments](https://code.claude.com/docs/en/desktop-quickstart), checked 29 december 2026
18. [desktop ssh sessions with third-party providers](https://claude.com/docs/third-party/claude-desktop/ssh-remote-sessions), checked 29 december 2026
19. [how openssh opens an existing destination file for upload](https://github.com/openssh/openssh-portable/blob/master/sftp-client.c), checked 29 december 2026
20. [claude code errors when a mac cannot save a login](https://code.claude.com/docs/en/errors), checked 29 december 2026
21. [ubuntu server guidance on limiting account privileges](https://ubuntu.com/server/docs/explanation/security/security_suggestions/), checked 29 december 2026
22. [installing tmux on linux](https://github.com/tmux/tmux/wiki/Installing), checked 29 december 2026
23. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026

## read next

- [**what's the best terminal for claude code?** start a new line without sending the prompt.](https://dusk.bot/guides/best-terminal-for-claude-code)
- [**how do i switch the claude code tui to fullscreen?** stop the flicker. keep terminal search.](https://dusk.bot/guides/claude-code-tui)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
