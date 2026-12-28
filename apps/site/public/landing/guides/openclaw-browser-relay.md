---
title: "How to pair the OpenClaw browser relay and share one Chrome tab"
description: "Pair the OpenClaw Chrome extension, switch from All tabs to Selected tabs and see which signed-in tabs your agent can use before you give it a task."
url: https://dusk.bot/guides/openclaw-browser-relay
---

# how do i set up the openclaw browser relay?

the openclaw browser relay lets your ai agent click and type in your signed-in chrome profile.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-browser-relay#how-made)

by default, new automatic pairings expose all eligible tabs in that chrome profile. [1] run setup where you use chrome, then enable the openclaw chrome extension. [1] to share just one tab, choose **selected tabs** in the extension's settings. move that tab into the **openclaw** group. [1]

## which openclaw browser extension do i need?

look for **openclaw** by **openclaw foundation** in the chrome web store. the extension needs chrome 125 or newer. [2]

| openclaw browser relay | setup and tab access |
| --- | --- |
| current name [1] | openclaw chrome extension, with a built-in profile named chrome |
| pair on mac or linux [1] [2] | run setup on the computer with chrome, then enable openclaw. the extension pairs automatically on supported setups |
| pair on windows [1] [2] | add openclaw from the chrome web store after setup. for windows, the store directs you to pair manually |
| default access [1] [3] | new automatic pairings start with **all tabs**. the agent can act as you in any eligible tab in that chrome profile |
| share one tab [1] | choose **selected tabs** and put only that tab in the **openclaw** group. move it out to revoke access |
| confirm access [1] [5] | list tabs with openclaw's `chrome` profile. in **selected tabs** mode, only tabs in the group should appear |
| keep logins separate [5] | skip the extension and use the default `openclaw` browser profile. it has its own sign-ins |

## how do i pair the openclaw chrome extension?

run setup on the computer with chrome. local pairing needs either openclaw or an openclaw browser node there. a node lets a gateway on another computer send commands to this browser. [1] [7]

choose a separate chrome profile before you pair. openclaw can use accounts that are already signed in there. leave sync and password managers off. [3]

all commands are from the docs, read 28 december 2026. [1] [4]

1. open chrome in that profile. on windows, setup needs the helper `OpenClaw.BrowserBootstrap.exe` from the package or the windows companion app. [1]
2. run this command in a terminal. leave it running while you finish in chrome. [1] `openclaw browser extension install`
3. on **mac**, quit google chrome completely, reopen it and approve openclaw. if there's no prompt, use the store. on **linux or windows**, or if you use **chromium**, add openclaw from the chrome web store once setup succeeds. [1] [2]
4. enable openclaw in that profile and open the extension popup. on mac and linux, pairing should happen automatically. on windows, expect to pair manually. if you see **manual setup required**, use the manual steps below. [1] [2]
5. choose **selected tabs** in the extension's **settings**. move only the tab you want to share into the **openclaw** group. [1]

see also: [openclaw web search](https://dusk.bot/guides/openclaw-web-search)

## how can i tell if openclaw sees only the tab i shared?

list the tabs openclaw can reach through the extension. a setup result of `ready` tells you only that the extension connected. [1]

keep the gateway running. `chrome` in this command is openclaw's name for the extension connection. the profile you picked in google chrome determines whose tabs you share. [4] [5]

before signing in anywhere, open a train timetable and a weather forecast in the same chrome profile. with **selected tabs** on, put only the timetable in the **openclaw** group. the command below should list the timetable and leave out the forecast. [1]

```
openclaw browser --browser-profile chrome tabs
```

now move the shared tab out of the group and run the command again. the tab should disappear from the list while staying open in chrome. [1]

if you see extra tabs, look at the access mode in the popup. existing pairings keep their old setting. in **all tabs** mode, **pause on this tab** hides one tab temporarily. restarting chrome clears every pause. [1]

## can i limit openclaw to one website with selected tabs?

no. the group limits which tabs openclaw can control. the agent can follow a link in a shared tab and reach another site where you're signed in. [3] [4]

a web page can contain [instructions that trick openclaw](https://dusk.bot/guides/is-openclaw-safe) into taking an action. keep personal accounts in a different chrome profile even if you never add your inbox to the group. [6] [3]

see also: [openclaw mission control](https://dusk.bot/guides/openclaw-mission-control)

## how do i pair manually on windows or with a remote gateway?

use **advanced manual pairing** in the extension settings if you see **manual setup required**. the command prints a pairing string that works like a password. keep it out of logs, chat and screenshots. stick with automatic pairing if it works. [1]

for a **local relay**, keep the gateway or browser node running on the computer with chrome. generate the string there. [1]

```
openclaw browser extension pair
```

if your laptop has chrome but no openclaw or browser node, pair directly with a **remote gateway**. run this command on the gateway computer. keep the gateway on a private network. replace the example address with the gateway's secure `wss://` address. the gateway must accept connections at `/browser/extension` without an extra prefix. [1] [3]

```
openclaw browser extension pair --gateway-url wss://gateway.example.com
```

paste the result under **advanced manual pairing** and choose **pair manually**. changing the address creates a new connection, so choose the tab access mode again. [1] [4]

## why is the relay unavailable or the tab list empty?

an empty list can mean the connection works and no tabs qualify. open an ordinary web page in the shared group. the extension skips incognito tabs, internal chrome pages and existing blank tabs. [1]

for a connection error, use the first command to see whether chrome enabled the extension. the second diagnoses the `chrome` profile. [1]

```
openclaw browser extension status --json
openclaw browser doctor --browser-profile chrome
```

- if `storeDiscovered` shows `awaitingApproval`, enable openclaw in chrome. [1]
- for **waiting for local openclaw**, look for a missing helper. if you ran setup before opening chrome for the first time, launch chrome and repeat the install step. [1]
- for **relay unavailable**, look at the end of the pairing address. if it ends in `/browser/extension`, [see if the gateway is answering](https://dusk.bot/guides/restart-openclaw). for a direct local `/extension` connection on mac or linux, allow a minute for a retry before running browser doctor again. [1]

## questions

### do i need to open a port for the openclaw browser relay?

no. the extension manages its own relay port. port 18791 belongs to openclaw's browser control service by default and only accepts local connections. [8] keep browser control off the public internet. [3]

### why does openclaw open a different browser when chrome is paired?

openclaw uses its own isolated browser by default. ask the agent to use the `chrome` profile for that task. the extension works without a remote debugging prompt, so you can ask from [telegram](https://dusk.bot/guides/openclaw-telegram) while you're away. [5]

### how do i disconnect the openclaw chrome extension?

in the extension settings, choose **disconnect and disable automatic setup** to revoke the pairing. turning off **use automatic local setup** alone keeps a working pairing. if you suspect a leak, replacing the relay key disconnects every client that uses it. [1]

### where did the chat in the openclaw extension go?

openclaw retired tab copilot. the current extension has no chat. if settings says an old copilot session is blocking automation, make sure its runs have finished. choose **disconnect and disable automatic setup**, then **use local openclaw**. [1]

## sources

1. [openclaw chrome extension setup, tab access and recovery](https://docs.openclaw.ai/tools/chrome-extension.md), checked 28 december 2026
2. [openclaw foundation extension in the chrome web store](https://chromewebstore.google.com/detail/openclaw/kcdjddhmeafeomebliikmbpblkmkfoig), checked 28 december 2026
3. [openclaw browser security and signed-in accounts](https://docs.openclaw.ai/gateway/security/browser-control.md), checked 28 december 2026
4. [openclaw browser commands and remote pairing](https://docs.openclaw.ai/cli/browser.md), checked 28 december 2026
5. [openclaw browser profiles and when to use each](https://docs.openclaw.ai/tools/browser/profiles.md), checked 28 december 2026
6. [openclaw on hidden instructions in web pages](https://docs.openclaw.ai/gateway/security/prompt-injection.md), checked 28 december 2026
7. [openclaw remote browser control through a node](https://docs.openclaw.ai/tools/browser/remote.md), checked 28 december 2026
8. [openclaw: browser configuration](https://docs.openclaw.ai/tools/browser/configuration.md), checked 28 december 2026

## read next

- [**where do i find my openclaw gateway token?** share the chat link. keep the token private.](https://dusk.bot/guides/openclaw-gateway-token)
- [**what are openclaw hooks and who can trigger them?** an email sender needs no webhook token.](https://dusk.bot/guides/openclaw-hooks)
- [**how do i install openclaw plugins safely?** see what runs before you install.](https://dusk.bot/guides/openclaw-plugins)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
