---
title: "How to pair the OpenClaw browser relay and share one Chrome tab"
description: "Pair the OpenClaw Chrome extension, switch from All tabs to Selected tabs and see which signed-in tabs your agent can use before you give it a task."
url: https://dusk.bot/guides/openclaw-browser-relay
---

# how do i set up the openclaw browser relay?

to set up the openclaw browser relay, run `openclaw browser extension install` on the computer with chrome, then enable the extension in a separate profile. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-browser-relay#how-made)

to share one tab, choose **selected tabs** and move that tab into the **openclaw** group. [1] new automatic pairings expose all eligible tabs in that chrome profile. [1]

## which openclaw browser extension do i need?

look for **openclaw** by **openclaw foundation** in the chrome web store. as of 30 december 2026, the store lists chrome 125 or newer. [2]

| openclaw browser relay | setup and tab access |
| --- | --- |
| current name [1] | openclaw chrome extension, with a built-in profile named chrome |
| pair on mac or linux [1] [2] | run setup on the computer with chrome, then enable openclaw. the extension pairs automatically on supported setups |
| pair on windows [1] [2] | add openclaw from the chrome web store after setup. for windows, the store directs you to pair manually |
| default access [1] [3] | new automatic pairings start with **all tabs**. the agent can act as you in any eligible tab in that chrome profile |
| share one tab [1] | choose **selected tabs** and put only that tab in the **openclaw** group. move it out to revoke access |
| confirm access [1] [5] | list tabs with openclaw's `chrome` profile. in **selected tabs** mode, only tabs in the group should appear |
| keep logins separate [5] | skip the extension and use the default `openclaw` browser profile. it has its own sign-ins |

## do i need the chrome extension at all?

**skip the relay if you can give openclaw a separate browser.** its default profile keeps its own sign-ins. for a public timetable, there’s no reason to share chrome. [5]

the default browser runs without a visible window. to sign in by hand, you need a desktop session with full chrome or chromium. set `browser.headless` to `false`, do the same for any profile override and restart the browser. if `OPENCLAW_BROWSER_HEADLESS=1` is set, remove that override first. [5]

keep passwords out of chat. for an existing chrome session, the choice depends on who’s at the keyboard. [5]

**which browser should i ask openclaw to use?**

- **`openclaw`** the default. sign in separately and leave personal chrome alone.
- **`user`** you’re at the computer to approve remote debugging in chrome.
- **`chrome`** you’re away. the paired extension works without that prompt.

these are openclaw’s profile names. in chrome, keep the agent’s accounts separate from yours. [5] [3]

## how do i pair the openclaw chrome extension?

**run setup on the computer with chrome.** local pairing needs either openclaw or an openclaw browser node there. a node lets a gateway on another computer send commands to this browser. [1] [7]

choose a separate chrome profile before you pair. openclaw can use accounts that are already signed in there. leave sync and password managers off. [3]

on a mac, you can skip the terminal for setup. open **dashboard → settings → this mac → browser** and choose **set up chrome on this device**. even if the app says **installed**, open chrome and make sure you've enabled the extension. [1]

for terminal setup, these are openclaw's steps as of 30 december 2026. [1] [4]

1. open chrome in that profile. on windows, setup needs the helper `OpenClaw.BrowserBootstrap.exe` from the package or the windows companion app. [1]
2. run this command in a terminal. leave it running while you finish in chrome. [1] `openclaw browser extension install`
3. on **mac**, quit google chrome completely, reopen it and approve openclaw. if there's no prompt, use the store. on **linux or windows**, or if you use **chromium**, add openclaw from the chrome web store once setup succeeds. [1] [2]
4. enable openclaw in that profile and open the extension popup. on mac and linux, pairing should happen automatically. on windows, expect to pair manually. if you see **manual setup required**, use the manual steps below. [1] [2]
5. choose **selected tabs** in the extension's **settings**. move only the tab you want to share into the **openclaw** group. [1]

see also: [openclaw web search](https://dusk.bot/guides/openclaw-web-search), [openclaw mission control](https://dusk.bot/guides/openclaw-mission-control)

## how can i tell if openclaw sees only the tab i shared?

**list the tabs openclaw can reach through the extension.** a setup result of `ready` tells you only that the extension connected. [1]

keep the gateway running. `chrome` in this command is openclaw's name for the extension connection. the profile you picked in google chrome determines whose tabs you share. [4] [5]

before signing in anywhere, open a train timetable and a weather forecast in the same chrome profile. with **selected tabs** on, put only the timetable in the **openclaw** group. the command below should list the timetable and leave out the forecast. [1]

```
openclaw browser --browser-profile chrome tabs
```

now move the shared tab out of the group and run the command again. the tab should disappear from the list while staying open in chrome. [1]

if you see extra tabs, look at the access mode in the popup. existing pairings keep their old setting. in **all tabs** mode, **pause on this tab** hides one tab temporarily. restarting chrome clears every pause. [1]

## can i limit openclaw to one website with selected tabs?

**no. the group limits which tabs openclaw can control.** the agent can follow a link in a shared tab and reach another site where you're signed in. [3] [4]

say you share a public train timetable. the train company's **my bookings** link might open your next trip without asking for a password. if you can do that in the shared profile, so can the agent. [3]

a web page can contain [instructions that trick openclaw](https://dusk.bot/guides/is-openclaw-safe) into taking an action. keep [personal accounts](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) in a different chrome profile even if you never add your inbox to the group. [6] [3]

## how do i pair manually on windows or with a remote gateway?

**pair by hand if the extension says “manual setup required”.** on windows, make sure openclaw can find the local helper first. [1] the command prints a pairing string that works like a password. keep it out of logs, chat and screenshots. stick with automatic pairing if it works. [1]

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

**a connected extension can still show an empty list.** open an ordinary web page in the shared group. the extension skips incognito tabs, internal chrome pages and existing blank tabs. [1]

if that tab stays missing, run these on the computer with chrome. the first shows whether chrome enabled the extension. the second tries the local relay with the saved key. the last diagnoses the browser profile. [1]

```
openclaw browser extension status --json
openclaw browser extension setup --action verify --browser-profile chrome --json
openclaw browser doctor --browser-profile chrome
```

- if `storeDiscovered` shows `awaitingApproval`, enable openclaw in chrome. [1]
- read `phase`, `reason` and `nextAction` in the second result. a blocked setup can still exit with code 0. this command won't start a stopped relay. [1]
- for **waiting for local openclaw**, look for a missing helper. if you ran setup before opening chrome for the first time, launch chrome and repeat the install step. [1]
- for **relay unavailable**, look at the end of the pairing address. if it ends in `/browser/extension`, [see if the gateway is answering](https://dusk.bot/guides/restart-openclaw). for a direct local `/extension` connection on mac or linux, allow a minute for a retry before running browser doctor again. [1]

## questions

### do i need to open a port for the openclaw browser relay?

no. keep browser control private. [3] the extension manages its own relay port. by default, the separate browser control service listens on port 18791 for local connections only. [8] for a remote gateway, use a private network and follow the remote pairing steps above. [1] [3]

### why does openclaw open a different browser when chrome is paired?

openclaw uses its own isolated browser by default. ask the agent to use the `chrome` profile for that task. the extension works without a remote debugging prompt, so you can ask from [telegram](https://dusk.bot/guides/openclaw-telegram) while you're away. [5]

### how do i disconnect the openclaw chrome extension?

in the extension settings, choose **disconnect and disable automatic setup** to revoke the pairing. turning off **use automatic local setup** alone keeps a working pairing. if you suspect a leak, replacing the relay key disconnects every client that uses it. [1]

### where did the chat in the openclaw extension go?

openclaw retired tab copilot. the current extension has no chat. if settings says an old copilot session is blocking automation, make sure its runs have finished. choose **disconnect and disable automatic setup**, then **use local openclaw**. [1]

## sources

1. [openclaw chrome extension setup, tab access and recovery](https://docs.openclaw.ai/tools/chrome-extension.md), checked 28 december 2026
2. [openclaw foundation extension in the chrome web store](https://chromewebstore.google.com/detail/openclaw/kcdjddhmeafeomebliikmbpblkmkfoig), checked 30 december 2026
3. [openclaw browser security and signed-in accounts](https://docs.openclaw.ai/gateway/security/browser-control.md), checked 30 december 2026
4. [openclaw browser commands and remote pairing](https://docs.openclaw.ai/cli/browser.md), checked 30 december 2026
5. [openclaw browser profiles and when to use each](https://docs.openclaw.ai/tools/browser/profiles.md), checked 30 december 2026
6. [openclaw on hidden instructions in web pages](https://docs.openclaw.ai/gateway/security/prompt-injection.md), checked 30 december 2026
7. [openclaw remote browser control through a node](https://docs.openclaw.ai/tools/browser/remote.md), checked 30 december 2026
8. [openclaw: browser configuration](https://docs.openclaw.ai/tools/browser/configuration.md), checked 28 december 2026

## read next

- [**where do i find my openclaw gateway token?** share the chat link. keep the token private.](https://dusk.bot/guides/openclaw-gateway-token)
- [**what are openclaw hooks and who can trigger them?** an email sender needs no webhook token.](https://dusk.bot/guides/openclaw-hooks)
- [**how do i install openclaw plugins safely?** see what runs before you install.](https://dusk.bot/guides/openclaw-plugins)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
