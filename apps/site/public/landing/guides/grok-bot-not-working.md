---
title: "Grok Bot not working? Fix login loops and failed replies"
description: "Find the fix for a Grok Bot login loop, a failed reply or an unreachable computer. See when to wait and what a reset can cost you."
url: https://dusk.bot/guides/grok-bot-not-working
---

# why is grok bot not working?

fully quit grok bot and reopen it. on a mac, choose **Quit** from the menu bar. [1] if `status.cursor.com` shows a **Grok Bot** incident, wait.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/grok-bot-not-working#how-made)

don't reset the computer or reinstall. [1] otherwise, retry a failed message after a moment. for a login loop, update the app and sign back in. if the computer says **Reconnecting**, wait, then choose **Retry**. [1]

## what should i try first?

grok bot doesn't show outages in the app. check `status.cursor.com` or our grok bot status page before changing the cloud computer. [1] during an incident, wait until it clears to resend. a reset can lose unsaved changes. [1]

| what you see | first step | what comes next |
| --- | --- | --- |
| **You're offline** [1] | reconnect your device to the internet | chat refreshes automatically. work can continue while you see **Showing saved messages** |
| back at **Sign in** [1] [7] | leave grok bot open during browser sign-in | switch back to the app when the browser confirms success |
| **Bot failed to respond** or **Model provider is overloaded** [1] | if the computer is connected, wait a moment and resend | still silent? fully quit and reopen the app |
| **Needs attention** [3] [6] | open the chat | answer any question or approval card before sending another message |
| **Unreachable** while chat works [1] [5] | try a phone hotspot | if it works, tell your network admin which network failed |
| **Reconnecting** or **Couldn't reach Grok Bot's computer** [1] [4] | give it a few minutes, then choose **Retry** | if that fails, quit and reopen the app. look for an update |
| **Update still running** or **Taking longer than usual** [1] [4] | choose **Keep waiting** while progress changes | if it stalls, look for recovery on desktop. keep waiting if unavailable |

see also: [grok not working](https://dusk.bot/guides/grok-not-working), [grok bot prompts](https://dusk.bot/guides/grok-bot-prompts)

## when should i resend after “bot failed to respond”?

**wait a moment, then resend if there's no incident and the computer is connected.** [1] the bot can't finish a reply while the computer says **Reconnecting**. [4]

read the last few lines of activity in chat first. cloud work can continue after a disconnect. [9] [1] if you asked for a report in google drive, look in the folder. each save creates a new file, even with the same name. [11]

in an enterprise group chat on mobile, read the next line. if it says **Blocked by your organization's policy**, change the request or contact your admin. [12]

## how do i get out of a grok bot login loop?

**return to grok bot when your browser confirms the grok build sign-in.** choose **Sign in** again on the welcome screen. inside the app, choose **Sign in with Grok Build** in **Settings**. [1]

use your work login for single sign-on. for a self-serve grok business seat, choose **Sign in with Grok** and use the account with the seat. [1] on the x subscription, only premium, super and ultra include grok bot. [2]

if the loop continues, update the desktop app under **Settings → Updates → Check for Updates**. choose **Restart to Update** if offered. automatic updates are on by default. [3]

**Update required** appears when your version is more than 14 days old and a newer one is out. choose **Update**, wait for the download, then choose **Restart to update**. [13]

on linux, update `.deb` and `.rpm` installs with your package manager, then restart grok bot. [1]

**debian or ubuntu** (`.deb`) [13]

```
sudo apt update && sudo apt install --only-upgrade grok-bot
```

**fedora or other rpm systems** (`.rpm`) [13]

```
sudo dnf upgrade --refresh grok-bot
```

1. sign out and back in. [1]
2. clear the cache and cookies for `cursor.com` and `x.ai` in your browser. retry in a private window. [1]
3. try `grok.com/product/bot` with the same grok build account. if your phone loops, sign in on desktop first. [1]
4. for a new error, wait 30 to 60 minutes and retry. [1]

if sign-in loops on your company network, ask IT to allow the sign-in domains, including `.spacexsi.com` and `.grok.com`. [10] grok build sign-in moved to `accounts.spacexsi.com` and the `authenticator.cursor.sh` fallback ended on 30 november 2026. [10]

reinstalling rarely helps. for a phone verification block, send support the exact error and a screenshot of the blocked screen. [1] [7]

## why is the computer unreachable when chat works?

**your work network can let chat through and block the cloud computer.** they use different addresses. [5]

the gateway needs both `.cursorvm.com` and `.*.cursorvm.com` for the computer. the first pattern alone misses the computer's full address. [5]

on the affected network, run this in your laptop's terminal. [5]

```
nslookup test.us9.cursorvm.com
```

expect addresses for the test hostname. if none appear, show your network admin the result. if addresses appear but setup hangs, ask if the gateway inspects encrypted traffic or delays streaming replies. [5]

## when should i use “recover computer”?

**use desktop recovery if the computer still won't reconnect after a retry, app restart and any available update.** you can also recover a stalled update if the app offers it. [1]

in **Settings → Computer**, read the text under **Update Bot's computer** before choosing it. a software update keeps everything. a full computer update keeps bots, files and logins but removes installed apps and packages. [4]

if the computer reconnects, resend your message. if saving failed or bots disappeared, contact support before rebuilding. [4]

recovery and reset both interrupt work and remove installed apps and packages. saved bots, files and logins return. recent changes can disappear if the computer couldn't save them. chats survive either way. [4]

grok bot doesn't save `node_modules` or python virtual environments. reinstall them after a full computer update, **Recover** or **Reset**. [13]

- **Recover computer** saves what it can before rebuilding. the confirmation says **Recover Grok Bot's computer**. give it a few minutes. [1]
- **Reset Bot's computer** rebuilds from the last save. it's a last resort. don't interrupt a restore with another reset. [4]

if either fails, choose **Retry Recovery** or **Retry Reset** once. if that fails, stop and contact support. [1]

## why did my approval request expire?

**a routine's approval expires after about 30 minutes. work you start in chat has no approval timer.** [2] [6]

a new message in that chat or a change to auto review settings closes the card. [6] **Expired** means the action didn't run. ask the bot to retry that step. [6]

auto review is on by default and can allow actions without asking you. [6] for alerts, tap the bot's name in chat on your phone. turn on **Notifications** and allow grok bot notifications in your phone settings too. [3] [8]

## why does a site load on my laptop but time out for the bot?

**some sites block grok build's shared network, the default for cloud traffic.** rebuilding won't help. [1] [5]

if you sign in on the cloud computer, your bots share that browser session. [4] choose **Take over**, sign in on the site, then choose **I'm done** and ask the bot to continue. keep codes and passwords out of chat. [6]

for a timeout, routing through your desktop shows sites your ip address. in **Settings → Computer → Your computer**, turn on **Route traffic through this computer**. keep the desktop app open and try a new connection. [1] [3]

an enterprise admin can lock the switch. private and vpn addresses stay blocked unless your organization allows them. [3]

## what if the same message keeps failing?

**if you're connected and the same request fails after restarting, send support the error title, full request id and a screenshot of the computer status.** [1]

right-click the message and choose **Copy request ID**. if it's missing, send the error text and screenshot instead. [1]

choose **Support → About** in the account menu, then **Copy version info**. use `grok.com/help?contact=1` from your grok bot account. include the account email, bot name, time, time zone and steps you tried. leave out passwords, codes and keys. [1]

## questions

### when can i use grok bot again after hitting my limit?

if available, choose **Use reset** under **Settings → Usage & billing → Resets**, then **Confirm**, or **Use Reset** on the limit banner. weekly usage drops to 0% immediately. [14] otherwise, wait until the time in **Usage limits**. enterprise members see spending limits. [3]

grok, grok build and grok bot share the x subscription's weekly allowance. [extra usage](https://dusk.bot/guides/grok-bot-pricing) spends prepaid credits. [2]

### how do i fix a blank or flickering window?

in **Settings → General**, under **System**, turn off **Use hardware acceleration** and choose **Restart now**. it's on by default on macos and windows and off on linux. [3]

### where did my bots and chats go?

reopen the app. look on another device using the same account. try **Hidden Bots** then **Show in sidebar** on desktop, or **Show Hidden Bots** then **Unhide** on mobile. still missing everywhere? send support the bot's name and a sidebar screenshot. skip recovery and reset. [1]

### why does grok bot say local tools are off when i allow them?

under **Settings → Computer → Your computer**, find **Execution on this computer**. if it shows **Ask every time** (the default) or **Always allow**, a known grok build error can still say local tools are off. changing permissions or reinstalling won't fix that error. [4] [1]

## sources

1. [grok bot troubleshooting and support](https://docs.grok.com/grok-bot/troubleshooting), checked 29 december 2026
2. [grok bot accounts, plans and weekly usage](https://docs.grok.com/grok-bot/faq), checked 29 december 2026
3. [grok bot settings, updates and notifications](https://docs.grok.com/grok-bot/settings-and-notifications), checked 29 december 2026
4. [what grok bot keeps after an update, recovery or reset](https://docs.grok.com/grok-bot/computer-and-apps), checked 29 december 2026
5. [grok bot network checks for hosted computers](https://docs.grok.com/grok-bot/proxies), checked 29 december 2026
6. [grok bot approval cards and website sign-in](https://docs.grok.com/grok-bot/approvals-security-and-privacy), checked 29 december 2026
7. [grok bot sign-in and phone verification](https://docs.grok.com/x-subscription/grok-bot-sign-in), checked 29 december 2026
8. [grok bot on iphone and android](https://docs.grok.com/grok-bot/mobile), checked 29 december 2026
9. [what the grok bot chat history shows](https://docs.grok.com/grok-bot/chat-and-collaboration), checked 29 december 2026
10. [grok build sign-in domains for company networks](https://docs.grok.com/x-subscription/sign-in-domains), checked 29 december 2026
11. [grok bot: saving files to google drive](https://docs.grok.com/grok-bot/files-and-results.md), checked 29 december 2026
12. [grok bot: enterprise policy blocks](https://docs.grok.com/grok-bot/inference-hooks.md), checked 29 december 2026
13. [grok bot troubleshooting and support](https://docs.grok.com/grok-bot/troubleshooting.md), checked 29 december 2026
14. [grok bot settings, updates and notifications](https://docs.grok.com/grok-bot/settings-and-notifications.md), checked 29 december 2026

## read next

- [**which apps can i connect to grok bot?** your bots share the apps you connect.](https://dusk.bot/guides/grok-bot-connectors)
- [**can i use grok bot on windows?** each command on your pc needs a yes by default.](https://dusk.bot/guides/grok-bot-for-windows)
- [**how do i schedule a task in grok bot?** estimate weekly usage before you schedule.](https://dusk.bot/guides/grok-tasks)
- [**why is my chatgpt not working?** find the error. start with the smallest fix.](https://dusk.bot/guides/chatgpt-not-working)
- [**run ai agents on the chatgpt or claude plan you already pay for** your bot, an ai you choose.](https://dusk.bot/use-your-ai-subscription)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
