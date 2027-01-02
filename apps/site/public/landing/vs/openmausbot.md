---
title: "Is dusk bot a good OpenMausBot alternative?"
description: "Both desktop apps cost $0 for personal use. Compare MausBot and dusk bot on work licences, cloud costs and what happens to your bots’ memory if you switch."
url: https://dusk.bot/vs/openmausbot
---

# should i switch from openmausbot to dusk bot?

we make dusk bot, a source-available fork of openmausbot. [1] [8] the desktop app comes with free models, so you can run several bots without an ai account. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/openmausbot#how-made)

both apps cost $0 for personal use on your computer. [3] [9] for paid work, stick with openmausbot’s free open source edition. [2] a dusk bot work licence costs $12 a month. [9] hosting starts at $15 a month for mausbot and $20 for dusk cloud. [3] [6]

## the short version

### pick openmausbot if

- you want to change the code and sell a product built on it. [2]
- you want to mention a bot in a slack channel. you’ll need mausbot team for that. pro and max support direct messages only. [3]
- your android phone only allows apps from google play. [7]

### pick dusk bot if

- you want to bring over your bots’ saved memory without importing old conversations.
- you have root or sudo access to a fresh ubuntu server. paste one line from the app to connect it. [5]
- you’d rather pay for a cloud computer by the year. dusk cloud plus costs $200 for twelve months. [6]

## what changes if i switch from mausbot to dusk bot?

the licence changes even if you keep your bots on the same laptop. [2] [8] in both apps you can message a bot like a contact, call it or start a group chat. [12] [18] each bot can have its own memory, routines and computer. [12] [4]

|  | dusk bot | OpenMausBot |
| --- | --- | --- |
| licence [8] [2] | source-available under polyform noncommercial | open source under apache 2.0 except for the enterprise folder |
| work on your own computer [9] [2] | $12 a month for one person | $0 for the open source edition |
| ai on desktop and cloud [8] [3] | free models included, or use your own plan or api key | bring your own plan or api key. opencode's no-login models work too. the monthly fee excludes model usage |
| lowest cloud price [6] [3] | plus, $20 a month. 2 vcpu, 4 gb ram, 20 gb disk. work licence sold separately | starter, $15 a month. 100 computer-hours, up to 30 gb. starter limits how many bots can stay awake |
| pro cloud plan [6] [3] | $50 a month. 4 vcpu, 8 gb ram, 60 gb disk. includes a work licence for one person | $49 a month. 300 computer-hours, up to 100 gb |
| between jobs [6] [16] | dusk cloud sleeps when idle and wakes in seconds | the cloud workspace stays online |
| two people at work [9] [3] | $30 a month for the team licence on your own machines. $119 with a dedicated cloud computer | $0 for the open source edition on your own machines. $40 a month for team, including the cloud computer |
| your own server [5] [10] | ubuntu 22.04 or 24.04 with at least 2 gb of memory. no ports to open or domain to buy | the desktop app installs over ssh with your key on linux or macos. no root, docker, open ports or domain needed |
| gmail and other apps [15] [3] | many apps need your own composio account. gmail also accepts an app password | cloud plans include connections to gmail, github and notion |
| android [11] [7] | [get the .apk from dusk.bot](https://dusk.bot/download) | install from google play |
| linux desktop [4] [12] | ubuntu 24.04 beta, .deb or appimage | ubuntu .deb or appimage, plus a community-supported .rpm for fedora |

see also: [the ai you already sign in to](https://dusk.bot/use-your-ai-subscription), [openbot vs dusk bot](https://dusk.bot/vs/openbot), [rakazo vs dusk bot](https://dusk.bot/vs/rakazo)

## how do i keep my bots’ memory when i leave openmausbot?

**use dusk bot’s importer on the same computer.** the package you get from openmausbot’s **Share** menu leaves out memory. [12]

in dusk bot, open **Settings**, then **General**. choose **Start import** to open **Bring in from other apps**.

the importer reads each bot’s settings, instructions, saved memory, skills and list of routines. it skips logins, keys, sessions and chat transcripts. it leaves the openmausbot folder alone.

## what can an imported bot send without asking?

**messages, comments and posts can go out through connected apps without asking, up to 25 a day.** that’s the default for new and imported bots, which start on **Full access**. emails through connected apps still wait for your yes.

under **Sending on your behalf**, choose **Ask every time** to review each send through a connected app. [14] that setting doesn’t cover a bot clicking **Send** or **Post** on a web page.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

here the bot asks before changing files and before each send through a connected app. you choose both settings.

## how long do mausbot’s 100 computer-hours last?

**mausbot estimates about three hours a day on starter.** all your bots draw from the same monthly allowance when they use cloud computers. the workspace stays online between jobs. [3] [16]

suppose a browser job takes four hours every afternoon. an hour on a small computer uses half a computer-hour from your allowance. [3]

```
30 afternoons × 4 hours = 120 hours
full rate      120 × 1   = 120 computer-hours
small computer 120 × 0.5 =  60 computer-hours
```

the same job fits the $15 plan on a small computer and exceeds it at the full rate. the allowance resets on the first of each month (utc). [3]

dusk cloud charges by machine size. if you need more than 100 computer-hours, see whether the job fits on plus. you get 4 gb of memory and 20 gb of storage for $20 a month. [6] for work, add the $12 monthly licence. [9]

## is dusk bot open source like openmausbot?

**no. dusk bot is source-available.** we started with code by milind soni and the openmausbot contributors. that original code keeps its apache 2.0 licence. [1]

you can change and share dusk bot for noncommercial use if you include the licence and required notice. [13] if you plan to sell your own version, start with openmausbot’s apache 2.0 code and use your own name. its enterprise folder has separate terms and needs a key in production. [2]

## how we checked

we compared both apps’ published prices, licences, downloads and server guides on 28 december 2026. openmausbot released updates on each of the previous three days. [17] the browser example uses mausbot’s published rates and assumes four hours of use per day. [3]

## questions

### are mausbot and openmausbot the same app?

yes. mausbot is the name on the website and cloud plans. the project on github is openmausbot, formerly opengrokbot. [12] dusk bot is a separate fork. [1]

### can i keep using my chatgpt or claude plan?

yes. both apps work with your existing chatgpt or claude plan. [3] [4] your provider bills you for that usage. the dusk bot desktop app and dusk cloud also come with free models. on your own dusk bot server, you bring the ai yourself. [8] [9]

### does the phone app work when my laptop is closed?

yes, if your bots run in the cloud. if they run on your laptop, keep it awake with the desktop app open. [7] [11]

## sources

1. [about dusk bot](https://dusk.bot/about)
2. [openmausbot licensing](https://github.com/milind-soni/OpenMausBot/blob/main/LICENSING.md), checked 28 december 2026
3. [mausbot pricing](https://mausbot.com/pricing), checked 28 december 2026
4. [dusk bot: getting started](https://dusk.bot/docs/getting-started)
5. [dusk bot: your own server](https://dusk.bot/docs/your-own-server)
6. [dusk bot: dusk cloud](https://dusk.bot/docs/dusk-cloud)
7. [mausbot downloads](https://mausbot.com/download), checked 28 december 2026
8. [dusk bot: faq](https://dusk.bot/docs/faq)
9. [dusk bot: billing and licenses](https://dusk.bot/docs/account-and-billing)
10. [openmausbot self-hosting](https://github.com/milind-soni/OpenMausBot/blob/main/docs/self-hosting.md), checked 28 december 2026
11. [dusk bot: phone](https://dusk.bot/docs/phone)
12. [openmausbot repository](https://github.com/milind-soni/OpenMausBot), checked 28 december 2026
13. [dusk bot licence and required notice](https://dusk.bot/license)
14. [dusk bot computer permissions](https://dusk.bot/docs/computer)
15. [dusk bot connected apps](https://dusk.bot/docs/files-and-apps)
16. [mausbot cloud computers and allowances](https://mausbot.com/pro), checked 28 december 2026
17. [openmausbot releases](https://github.com/milind-soni/OpenMausBot/releases), checked 28 december 2026
18. [dusk bot group chats](https://dusk.bot/docs/group-chats)

## read next

- [**what are the best free and paid grok bot alternatives?** what it costs and which chats come with you.](https://dusk.bot/alternatives/grok-bot)
- [**what's the best ai subscription if you only buy one?** one plan can cover more than one job.](https://dusk.bot/ai-plans/best-ai-subscription)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
