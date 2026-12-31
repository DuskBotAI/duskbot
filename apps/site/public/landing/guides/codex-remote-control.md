---
title: "Codex remote control from a phone or another computer"
description: "Connect Codex to a Linux server over SSH, get a CLI pairing code and fix dropped connections without opening a public port."
url: https://dusk.bot/guides/codex-remote-control
---

# how to control codex remotely over ssh or from your phone

for codex remote control over ssh, open **settings > connections** in the chatgpt desktop app and add your server. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-remote-control#how-made)

from a phone, connect through an awake mac or windows pc running chatgpt. [1] for a short-lived manual pairing code, run `codex remote-control start` followed by `codex remote-control pair`. [2] this doesn't connect the chatgpt phone app. [1]

## which codex connection fits your setup?

| connection | where to start | what must stay running |
| --- | --- | --- |
| iphone or android phone to a mac or windows pc [1] [4] | open **settings > connections > control this mac or pc** in chatgpt and [pair your phone](https://dusk.bot/guides/codex-mobile) | the computer, awake and online with the desktop app open |
| desktop app to a server over ssh [1] | add the server under **settings > connections** and choose its project folder | the computer, awake with the desktop app running, plus a server it can reach over ssh |
| manual pairing for managed remote control clients [2] [1] | run `codex remote-control start` then `codex remote-control pair` for a short-lived code. this doesn't set up phone access | the machine and its codex background service |

see also: [claude code over ssh](https://dusk.bot/guides/claude-code-ssh)

## how do i connect the desktop app to a server over ssh?

**test the ssh login from the computer running the chatgpt desktop app.** [1]

ssh is how the app logs in to the remote computer, also called the host. [1] use a trusted key and give the account only the access your project needs. [1]

**1. give the server a name.** on the computer running chatgpt, add an entry to `~/.ssh/config` like this one. [1] replace the example address, username and key path with yours.

```
Host devbox
  HostName devbox.example.com
  User you
  IdentityFile ~/.ssh/id_ed25519
```

**2. try the login.** open a terminal on that same computer and connect using the name you chose. [1]

```
ssh devbox
```

**3. install codex and sign in on the server.** the desktop app starts the [codex app server](https://dusk.bot/guides/codex-app-server) through your remote account's login shell. [1] that shell needs to find `codex` on its `PATH`, the list of folders it searches for commands. [1]

for [codex on linux](https://dusk.bot/guides/codex-linux), you can use the standalone installer. [10]

```
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

if the server has no browser, use the beta device sign-in command below. [11] your personal security settings or workspace admin must allow device sign-in. [11]

```
codex login --device-auth
```

**4. choose the remote folder.** back in the desktop app, open **settings > connections**. add or enable the ssh host named `devbox` and select the project folder on that server. [1]

see also: [claude code on ubuntu](https://dusk.bot/guides/install-claude-code-ubuntu)

## how do i get a pairing code from the codex cli?

**start the background service before you request a pairing code.** [2]

managed remote control clients and ssh workflows use these commands. [2] on macos, `codex remote-control --help` in codex-cli 0.177.3 marks the command as experimental. phone setup still requires the desktop app. [1]

on the host, run these commands in the codex command line interface (cli). the first starts the app server as a background service, also called a daemon. [2] the second prints a short-lived code for manual pairing. [2]

```
codex remote-control start
codex remote-control pair
```

keep the code private. enter it only in a client you trust that asks for a manual pairing code.

openai doesn't name a specific app for entering the code or publish a fixed lifetime for it. [2] add `--json` to the pairing command and look for `expiresAt` to see when yours expires. [2]

running `codex remote-control` alone uses the managed background server when eligible and can fall back to running in your terminal. [2] to keep it in the foreground, use `codex remote-control --no-daemon` on its own. the flag cannot be combined with `start`, `stop` or `pair`. [2]

## can i close my laptop if the server stays on?

**your phone still needs the desktop host when that host connects to a server over ssh.** [1]

say your tests run on a linux server and your phone connects through the mac at work. if the mac sleeps, loses its connection or closes chatgpt, you lose remote access. [1] the server can be perfectly healthy.

on a mac laptop, keep the power connected. with the lid closed, you need an external display as well. [1] choosing **sleep** still stops remote access. [1]

on windows, tasks using **computer use** need an unlocked desktop because they run in the foreground. [1] avoid leaving an unlocked work computer where someone else can reach it.

## what travels between my phone and the server?

**remote project chats run commands and edit files on the ssh host.** [1]

your phone sends prompts, approvals and follow-up messages to chatgpt. [1] you can review changed files, test results, terminal output and screenshots remotely. [1]

the connected host provides the credentials, local tools and browser setup available to the session. [1] its sandbox restrictions and approval rules still apply. [1]

syncing a conversation doesn't copy the project folder to another computer. [12] before asking for your first edit, open the project terminal. use `pwd` to confirm the directory and `git status` to confirm the branch. [5]

## do i need to open a port for codex remote control?

**never open the codex app server port directly to the internet or a shared network.** [1]

the desktop connection uses a secure relay to reach authorized devices without making the host public. [1] for a server outside your current network, use ssh through a vpn or mesh network if needed. [1]

there's a particular risk if you set up your own [app server connection](https://dusk.bot/guides/codex-app-server). during rollout, a websocket listener that accepts connections from other machines can let them in without authentication by default. [3]

keep plain `ws://` connections on the same computer or inside an ssh tunnel. [3] for other remote websocket connections, configure authentication and tls encryption. [3]

## who can pair a device and how do i revoke access?

**phone pairing requires codex access and the same chatgpt account and workspace on both devices.** [1]

only pair devices you own and trust. [4] your workspace admin may need to enable **remote control** first. [1]

on the host, open **settings > connections** to manage connected devices. [1] openai doesn't publish steps for revoking a single device's access. [1]

if you no longer trust a device, turn off **remote control** on the host to stop remote access. [1] signing out turns off remote control and keeps existing device pairings. [1] turning remote control back on restores the previous connections. [1]

openai doesn't publish a cli command to revoke one individual pairing. [2] to shut down the whole background service, save your work first, then run this on the host. [2]

```
codex remote-control stop
```

## why isn't codex remote control working?

**start with the last connection that worked.**

- **the ssh host is missing.** codex ignores entries that contain only host patterns. [1] give the server a concrete name like `devbox` in your ssh config.
- **ssh works but codex won't start.** confirm the remote login shell can find codex. [1] run `codex login status` on the server to see the sign-in method. [11] use `codex doctor` there to inspect the installation and configuration. [13]
- **the pairing code expired.** with the daemon running, request a fresh code using `codex remote-control pair` on the host. [2]
- **remote control disappeared after signing back in.** turn **remote control** back on to restore existing connections. [1] if **add** returns an error, restart the host's desktop app. [1]
- **an approval never arrives.** on ios, open **codex** or **remote** if your app still uses that label. [1] confirm the account and workspace match the host. [1]
- **the app and terminal behave differently.** they can include different codex versions. [5] run `codex --version` in the terminal to identify the installed cli release. [5]

## questions

### can i use codex remote control on linux?

for a linux server, use the desktop app's ssh connection to open the remote project and run commands there. [1] the phone setup supports desktop hosts on macos and windows. [1] starting the cli service doesn't set up that phone connection. [1]

if you'd rather text a job than keep a codex session open, we make dusk bot, an app that runs openai's codex cli for you. your bots can live on your own ubuntu 22.04 or 24.04 server, so no laptop has to stay awake. [6]

sign in to codex from the app, never on the server. for personal use you pay us nothing. you pay for the server and look after it, [6] and codex work still uses your plan. work use needs a license. [9]

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. [7] set **Sending on your behalf** to **Ask every time** to see each one first.

for commands and file changes, choose **Ask for approval** before you give it your code. [8]

### can i control my work mac from another computer?

yes, when the feature is available on your mac or windows pc. open **settings > connections > control other devices** in the chatgpt desktop app and add the work computer. [1] keep the work computer awake, online and running chatgpt. [1]

### what's the difference between codex --remote and codex remote-control?

use `codex --remote` to connect your terminal to an existing app server. [3] use `codex remote-control` on the host to start managed remote access. [2] in a remotely connected terminal, `/status` shows the remote address and server version. [2]

### can i move an existing codex chat to my server?

yes. if the chat is still running, handoff interrupts the current response. [1] let the response finish before handing off. save the same git repository as a project on both computers, matching any subfolder. [1]

below the chat, select the run location, choose the server, review the branch and select **hand off**. [1] codex creates or reuses a worktree on the server and transfers the chat and git state. [1]

## sources

1. [openai on remote connections and ssh setup](https://learn.chatgpt.com/docs/remote-connections), checked 28 december 2026
2. [openai codex command line reference](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
3. [openai codex app server connections and authentication](https://learn.chatgpt.com/docs/app-server), checked 29 december 2026
4. [openai on codex mobile access and trusted devices](https://learn.chatgpt.com/docs/mobile), checked 29 december 2026
5. [openai on troubleshooting codex](https://learn.chatgpt.com/docs/reference/troubleshooting), checked 29 december 2026
6. [dusk bot docs: your own server](https://dusk.bot/docs/your-own-server)
7. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
8. [dusk bot docs: what a bot may do on your computer](https://dusk.bot/docs/computer)
9. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
10. [codex help: cli](https://learn.chatgpt.com/docs/codex/cli), checked 28 december 2026
11. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
12. [openai projects and chats](https://learn.chatgpt.com/docs/projects), checked 29 december 2026
13. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026

## read next

- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how to get the codex app on mac and linux** the mac download is called chatgpt.](https://dusk.bot/guides/codex-app-mac-linux)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
