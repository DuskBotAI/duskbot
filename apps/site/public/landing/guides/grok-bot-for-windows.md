---
title: "How to install Grok Bot for Windows on x64 and ARM64 PCs"
description: "Find the x64 or ARM64 Windows installer, see what desktop adds over the phone app and decide which commands Grok Bot can run on your PC."
url: https://dusk.bot/guides/grok-bot-for-windows
---

# can i use grok bot on windows?

yes. grok bot runs on windows x64 and arm64. [16] get the matching setup `.exe` from `cursor.com/download/bot` and open it. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/grok-bot-for-windows#how-made)

choose **Sign in** and finish in your browser. [2] your bot works on a separate cloud computer. [3] by default, it asks before each command it runs on your pc. [16]

## which grok bot download do i need?

**match the desktop download to your processor.** grok lists minimum system versions for phones and tablets. its platform list gives no minimum windows, macos or linux version. [3] [4]

| device | supported chips | minimum system | installer or store |
| --- | --- | --- | --- |
| windows [1] [3] | x64 or arm64 | not listed | setup `.exe` |
| mac [1] [3] | apple silicon or intel | not listed | `.dmg` |
| linux [1] [3] | x64 or arm64 | not listed | `.deb`, `.rpm` or AppImage |
| iphone [4] | not listed | ios 18 | app store |
| ipad [3] [4] | not listed | ipados 18 | ios app from the app store |
| android phone [4] | not listed | android 9 | google play |

see also: [grok bot vs chatgpt](https://dusk.bot/vs/grok-bot-vs-chatgpt)

## how do i tell the windows installers apart?

**look at the download address before you save the file.** both windows builds use `Grok_Bot_{version}_Setup.exe` as the filename for a given release. [17]

start at `grok.com/product/bot` and choose **Download**. [2] [15] `cursor.com/download/bot` lists every platform and installer format. [17]

match the processor in your pc's specs to the folder in the versioned download link. [1]

- **x64** links contain `/win32-x64/`
- **arm64** links contain `/win32-arm64/`

if you saved both and lost track, download the matching one again. run setup from the windows account you'll use. look under `%LOCALAPPDATA%\Programs` in that account's profile for the app. [17]

on a work pc, your admin can also send you a link from **Download Grok Bot** in the dashboard. [2]

## how do i get from sign-in to my first chat?

**keep grok bot open while you sign in through your browser.** [5]

1. choose **Sign in** on the welcome screen. use the same grok build account as on your phone. [2] [4]
2. once the browser confirms sign-in, return to the app. if the welcome screen stays put, choose **Sign in** again. [5]
3. allow a few minutes for **Setting up your Grok Bot…**. after the intro, a chat with **Grok Bot** opens. [5] [2]

the browser may show grok or spacexsi branding. signing in doesn't combine accounts or change your plan. [14]

if you hit a paywall, the x subscription includes grok bot on premium, super and ultra. free and plus leave it out. grok, grok build and grok bot share a weekly allowance. extra usage can spend prepaid credit. [3]

already paying for supergrok? on a legacy account, confirm you're in the right grok build account before choosing **Link Grok Account** on **Get Started with Grok Bot**. [2] the link is permanent. see [which subscriptions qualify](https://dusk.bot/guides/grok-bot-pricing) before you buy anything else. [3]

see also: [grok bot review](https://dusk.bot/guides/grok-bot-review)

## what does the windows app add over my phone?

**you need the desktop app to test a routine or recover the cloud computer.** [18] [18]

your phone can already show the same chats, take over the cloud computer and approve actions. use **Active** on a routine to pause or resume it. the same subscription covers both devices. [4]

on windows, click the bot's name at the top of the chat. choose **Details** and open the routine. a test can change files and call connected tools, so use safe inputs. [10]

choose **Test**. look for **Running…**, then the result in chat. if there's no button, ask the bot to do the job once in chat before you rely on the [schedule](https://dusk.bot/guides/grok-tasks). [10]

you can also demonstrate a browser task. open the computer view in a private chat and choose **Teach a task** if available. it records up to ten minutes of visible steps without microphone audio. keep secrets off screen. [10]

stop the recording and review the draft skill. if the button hasn't reached you yet, ask the bot to turn your written steps into a skill instead. [10]

if the cloud computer says **Reconnecting**, wait, then choose **Retry**. fully quit grok bot and reopen it. if an update is available, choose **Settings → Computer → Update Bot's computer**. a full computer update removes installed apps and packages. [5]

recovery and reset both interrupt work, remove installed apps and can lose recent changes. if the computer still won't reconnect, choose **Recover computer**. save **Reset Bot's computer** for last. [19] [6]

## does my windows pc need to stay on?

**cloud work continues with the lid shut.** [16]

the computer preview on the right of your chat shows a linux machine in the cloud. your bots share its files and signed-in browser sessions. [1] [6]

most cloud actions run without asking you. **Auto-review** is on by default and can pause risky actions for approval. [7] [8] the cloud computer can reach the public internet by default. [12]

if a site blocks cloud traffic, choose **Settings → Computer → Your computer** and turn on **Route traffic through this computer**. [3] [9] keep the desktop app open. sites see your pc's ip address on new connections. [19]

for a spreadsheet review, drag the file into chat. ask for a new spreadsheet with duplicate invoice numbers flagged. open the result card to review it. you can leave commands on your pc switched off. [11] [7]

that attachment leaves your pc. spacexsi stores chats and attachments on its servers in the us. with **Privacy Mode** on, grok bot data stays out of training. [12] [13]

if setup flags **Privacy Mode (Legacy)**, switch to **Privacy Mode** or ask your team admin to do it. grok bot needs cloud storage. [2]

see also: [cowork on windows and linux](https://dusk.bot/guides/claude-cowork-windows)

## how do i let grok bot run a command on my pc?

**read the exact command before you approve it.** a local command runs on your pc and can move files between windows and the cloud. [8] grok bot's cloud backup won't restore a file that existed only on your pc. [6]

from the account menu, choose **Settings → Computer → Your computer**. find **Execution on this computer** for the right pc. if no desktop appears yet, look for **Execution on local computer**. [9]

- **Ask every time** is the default. keep it if you need local commands. [7]
- **Never allow** blocks local commands while cloud work continues. [7]
- **Always allow** removes the per-command prompt for every bot on that pc. auto-review can still intervene. [7] [8]

the first request asks **Allow Grok Bot and all Bots to run commands on your local computer?** [7]

if you understand the command and it touches only the files you meant, choose **Allow once**. if you're unsure, choose **Deny once**. **Always allow** and **Never** change the setting for every bot on that desktop. [7] [20]

see also: [grok bot prompts](https://dusk.bot/guides/grok-bot-prompts)

## why does grok bot say local tools are off?

**the bot can report that local tools are off even when your setting is right.** [19]

first, confirm you're looking at the right desktop. a stricter team rule wins. the admin default of **Always allow** leaves the choice to you, so your pc still starts on **Ask every time**. [9] [8]

if you see this message with **Ask every time** already selected, grok build lists it as a known issue. [5]

```
Local tools are turned off. The user has set local tool access to Never.
```

leave the setting alone. restarting, reinstalling and changing the setting won't clear this error. [5]

from the account menu, choose **Support → About**, then **Copy version info**. right-click the message and choose **Copy request ID** if available. include the exact error text. [5]

report the problem from the account menu with **Support → Send Feedback**. for help from the support team, use the **Contact support form** at `grok.com/help?contact=1` while signed in to your grok bot account. [19]

## questions

### can i block commands on my pc from my phone?

yes. choose **Settings → Bot → Manage your devices**, select the pc and set **Execution on this device** to **Never allow**. [18] **Remove Computer** works only while that pc is offline. restarting grok bot on it adds it back. [4]

### why is my grok bot window blank or flickering?

if you can reach the account menu, choose **Settings → General**. under **System**, turn off **Use hardware acceleration** and choose **Restart now**. acceleration starts on for windows and macos and off for linux. [9] [21]

### can i use windows hello on the cloud computer?

no. choose **Take over** on the **Computer** card marked **Action needed**. sign in with a method your company allows, then choose **I'm done**. [5] on windows, you can plug in a hardware security key. **Settings → General → Security key → Use hardware security keys** is on by default. each use needs your approval. [20]

### how do i update grok bot on windows or linux?

on windows and linux AppImage, choose **Settings → Updates → Check for Updates**, then **Restart to Update**. [1] [9] **Automatic updates** starts on and can restart the app while you're away. [21] linux `.deb` and `.rpm` installs use your package manager. if **Update required** appears, follow its upgrade instructions and restart grok bot. [1]

## sources

1. [grok bot desktop installers, processor types and updates](https://docs.grok.com/grok-bot/deployment), checked 29 december 2026
2. [grok bot installation, sign-in and first chat](https://docs.grok.com/grok-bot/get-started), checked 29 december 2026
3. [grok bot supported systems, account access and usage](https://docs.grok.com/grok-bot/faq), checked 29 december 2026
4. [grok bot on iphone, ipad and android](https://docs.grok.com/grok-bot/mobile), checked 29 december 2026
5. [grok bot sign-in problems, windows hello and local command errors](https://docs.grok.com/grok-bot/troubleshooting), checked 29 december 2026
6. [grok bot cloud computer, shared files and recovery](https://docs.grok.com/grok-bot/computer-and-apps), checked 29 december 2026
7. [grok bot local computer permissions and approval buttons](https://docs.grok.com/grok-bot/approvals-security-and-privacy), checked 29 december 2026
8. [grok bot command review and team permission limits](https://docs.grok.com/grok-bot/security/approvals-and-auto-review), checked 29 december 2026
9. [grok bot desktop settings, graphics and device controls](https://docs.grok.com/grok-bot/settings-and-notifications), checked 29 december 2026
10. [grok bot routine tests and browser demonstrations](https://docs.grok.com/grok-bot/skills-routines-and-automations), checked 29 december 2026
11. [grok bot file attachments and result previews](https://docs.grok.com/grok-bot/files-and-results), checked 29 december 2026
12. [grok bot hosting, network access and storage](https://docs.grok.com/grok-bot/security), checked 29 december 2026
13. [grok bot attachment storage and training settings](https://docs.grok.com/grok-bot/security/data-and-privacy), checked 29 december 2026
14. [grok bot browser sign-in and account linking](https://docs.grok.com/x-subscription/grok-bot-sign-in), checked 29 december 2026
15. [official grok bot product and download page](https://grok.com/product/bot), checked 29 december 2026
16. [grok docs: faq](https://docs.grok.com/grok-bot/faq.md), checked 28 december 2026
17. [grok bot: windows installer addresses](https://docs.grok.com/grok-bot/deployment.md), checked 29 december 2026
18. [grok bot: routine testing on desktop](https://docs.grok.com/grok-bot/mobile.md), checked 29 december 2026
19. [grok docs: troubleshooting](https://docs.grok.com/grok-bot/troubleshooting.md), checked 28 december 2026
20. [grok bot: first local command approval](https://docs.grok.com/grok-bot/approvals-security-and-privacy.md), checked 29 december 2026
21. [grok bot: blank or flickering desktop window](https://docs.grok.com/grok-bot/settings-and-notifications.md), checked 29 december 2026

## read next

- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**what is a computer-use agent?** see what happened after the click.](https://dusk.bot/glossary/computer-use-agent)
- [**what's the difference between grok bot and grok?** grok bot can sign in and fetch the invoice.](https://dusk.bot/vs/grok-bot-vs-grok)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)
- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)
- [**which apps can i connect to grok bot?** your bots share the apps you connect.](https://dusk.bot/guides/grok-bot-connectors)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
