---
title: "Claude Cowork on Windows: requirements and missing tab fixes"
description: "Find Cowork in Claude Desktop for Windows, resolve admin and virtual machine requirements, and see which files Claude can reach when your PC sleeps."
url: https://dusk.bot/guides/claude-cowork-windows
---

# how do i use claude cowork on windows or linux?

yes, claude cowork works on windows 10 or later and on linux in beta with any paid claude plan. [10]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/claude-cowork-windows#how-made)

on windows, the full desktop installation needs administrator approval and virtual machine platform. [11] if you see no cowork tab, try describing a task in a normal conversation. claude now combines chat and cowork on pro, max and ultra. [1]

## what do i need on my computer?

as of 30 december 2026, cowork comes with pro, max, ultra, team and enterprise. pro starts at $20 billed monthly in the us. [4] [9]

| computer | desktop app | what to watch for |
| --- | --- | --- |
| windows 10 or 11 [10] [15] | the standard windows download supports x64 processors and arm64 on windows 11 | windows 10 on arm64 requires the separate arm64 installer |
| linux beta [8] [10] | ubuntu 22.04 lts or later, or debian 12 (bookworm) or later, on x64 or arm64 | no computer use. dictation works in chat, without the new message shortcut |
| a managed windows pc [11] | your it team can install the app for the whole machine | an individual install without admin approval leaves out desktop cowork |

see also: [grok bot for windows](https://dusk.bot/guides/grok-bot-for-windows)

## why is there no cowork tab in claude for windows?

**if both the chat and cowork buttons disappeared, try the message box first.** claude now brings in cowork for file tasks on pro, max and ultra. some organisations still have separate modes. if you see **Cowork** at the bottom left, select it. [1] [2]

try a folder containing copies of a few event flyers. leave the originals elsewhere. connect that folder and give claude a job you can verify. [4]

```
make a table of event dates, venues and last entry times. give the filename beside each date. if the flyer only says when doors open, leave last entry blank. don’t rename or edit any flyer.
```

look at a flyer that lists a door time but no last entry. if the table fills in that blank, you’ve caught a mistake before it reaches the event calendar.

## why did chat install without cowork?

**windows can install a version of claude without desktop cowork.** if you couldn’t approve the administrator prompt, the installer can offer that option. the full installation registers a background service and needs **Virtual Machine Platform**. [11]

1. confirm you’re on a [paid plan that includes cowork](https://dusk.bot/guides/claude-cowork-pricing). chat also works on the free plan. [10]
2. in claude for windows, choose **Help**, then **Check for Updates**. save local work before considering a reinstall. anthropic warns that a reinstall can put local data at risk. [10]
3. on a managed pc, ask your IT team whether the install included cowork and whether virtual machine platform is active. include the error code if windows showed `0x80073D28`. [11]

if you don’t need local files, try [claude on the web](https://claude.ai/). pro, max and ultra include web and mobile access. team has it in beta. on enterprise, an owner must enable it. [1]

see also: [claude code for non-developers](https://dusk.bot/guides/claude-code-for-non-developers)

## does cowork keep running when i close my laptop?

**yes for new pro, max and ultra sessions. access to your windows folders stops when the pc sleeps.** since 6 october 2026, new cowork tasks on these plans run on anthropic’s servers, even from desktop. the **Only on your computer** switch is gone. [1] [4]

a cloud task can keep working with a file it already fetched. if you add a new flyer while the app is closed, claude can’t fetch the revision until you open the app again. [1]

before leaving, ask which filenames claude used. if the revision is missing, leave the pc awake and the desktop app open. a [scheduled task](https://dusk.bot/guides/claude-scheduled-tasks) can start without your pc, but that doesn’t give it access to a sleeping computer. [1]

see also: [claude chat vs cowork](https://dusk.bot/vs/claude-chat-vs-cowork)

**the same flyer, two places to look for it**

- **copy in the session** claude can still read the copy while your pc sleeps.
- **revision on the pc** claude needs the desktop app online to fetch the revision.

ask for the source filename before you rely on the answer.

## what happens to my local files?

**your folders stay on the pc. claude takes a copy of each file it needs in the cloud.** deleting the session also removes those copies under anthropic’s retention rules. on individual plans, look under **Settings**, then **Privacy**, for **Help improve our AI models**. [1]

by default, cowork asks before permanently deleting files in connected folders. it can delete its own task files without asking. [computer use](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) is a separate risk. through an app you approve, claude can change or delete files outside the folder, without that deletion protection. [4] [12]

for a new task that runs on the pc, anthropic suggests claude code in the desktop app. local execution alone doesn’t mean the ai model runs offline. [1]

see also: [claude cowork alternatives](https://dusk.bot/alternatives/claude-cowork)

## can i use cowork on linux?

**yes, you can compare documents in the linux beta. computer use isn’t available there.** start at [claude’s download site](https://claude.com/download), choose **Linux** and follow **See docs**. the desktop installation guide covers the package commands. [8] [10]

the download site says dictation is unavailable. anthropic’s installation guide is more specific. you can dictate inside a chat, but the **Dictate a new chat message** shortcut won’t work. [8] [10]

for work that needs claude to click through a windows application, use windows. computer use on team and enterprise is in beta and requires an owner to turn it on. [12]

## what if i want to text a bot from my phone?

**use claude mobile to follow a cloud session you already started.** you don’t need a separate app for that. [1]

we make dusk bot, a desktop app for running ai bots. it works on 64-bit windows 10 and 11 without admin rights for installation. the ubuntu 24.04 beta comes as a .deb or appimage. mac users need macos 12 or later. [5]

you sign in to the ai you use. [6] a local routine stops when your computer sleeps. [14] to keep it available, use a [hosted computer](https://dusk.bot/docs/dusk-cloud) or [your own server](https://dusk.bot/docs/your-own-server). you maintain your own server. ai charges still come from your provider. [7] [16]

## questions

### is claude cowork still mac only?

no. anthropic made cowork generally available on windows and mac on 9 april 2026. it now offers a linux beta too. [13] [8]

### can i finish an old local cowork task?

yes. on pro, max and ultra, local tasks you started before 6 october 2026 stay on that computer. look for a banner saying the task runs only there. scheduled tasks moved to the cloud. [1]

### how do i move a cowork task into claude code?

open the task and choose **Download task data**. unzip the download and open that folder in claude code. run `/port-task-data` to bring in the context. [1]

### can i start cowork from chrome on windows?

yes. claude in chrome opens cowork straight from its side panel. on enterprise, an owner must enable both chrome access and cloud cowork. [1]

## sources

1. [anthropic: cowork across platforms](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), checked 30 december 2026
2. [anthropic: cowork and claude](https://claude.com/product/cowork), checked 30 december 2026
3. [anthropic: release notes](https://support.claude.com/en/articles/12138966-release-notes), checked 30 december 2026
4. [anthropic: get started with cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 30 december 2026
5. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
6. [dusk bot docs: your own server and ai sign-in](https://dusk.bot/docs/your-own-server)
7. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
8. [anthropic: claude downloads](https://claude.com/download), checked 30 december 2026
9. [anthropic: claude pricing](https://claude.com/pricing), checked 30 december 2026
10. [anthropic’s installation requirements and update instructions](https://support.claude.com/en/articles/10065433-install-claude-desktop), checked 30 december 2026
11. [anthropic on windows administrator access and virtual machine platform](https://support.claude.com/en/articles/12622703-deploy-claude-desktop-for-windows), checked 30 december 2026
12. [anthropic on computer use and files outside a connected folder](https://support.claude.com/en/articles/14128542-let-claude-use-your-computer-in-cowork), checked 30 december 2026
13. [anthropic’s april announcement for windows and mac](https://claude.com/resources/articles/cowork-for-enterprise), checked 30 december 2026
14. [where local routines run](https://dusk.bot/docs/routines)
15. [anthropic on windows processor options and installers](https://code.claude.com/docs/en/desktop), checked 30 december 2026
16. [provider billing for ai usage](https://dusk.bot/docs/account-and-billing)

## read next

- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**what's the best ai assistant for windows?** which apps do the clicking for you.](https://dusk.bot/guides/ai-assistant-for-windows)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**what is a computer-use agent?** see what happened after the click.](https://dusk.bot/glossary/computer-use-agent)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**what's the best ai assistant for linux?** match the package to your linux desktop.](https://dusk.bot/guides/ai-assistant-for-linux)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
