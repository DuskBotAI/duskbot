---
title: "Is dusk bot a good Rakazo alternative for self-hosting?"
description: "Rakazo can keep working after you quit the desktop app. See when Docker matters, which licence covers work and what each $20 cloud plan includes."
url: https://dusk.bot/vs/rakazo
---

# should i run rakazo or dusk bot on my computer?

dusk bot, which we make, runs several bots on your computer without docker. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/rakazo#how-made)

choose rakazo if you want to chat on whatsapp or need an open-source licence for work. [2] [1] both apps can use your chatgpt or claude plan. [4] [9] both cost $0 for personal use on your computer. hosted plans start at $20 a month. [6] [3]

## the short version

### pick rakazo if

- you want a bot in a slack channel or a private whatsapp chat. [2]
- you want to work in a browser without installing anything. hosted rakazo includes ai on the same bill. [1] [3]
- you need the android app from google play. [16]

### pick dusk bot if

- you're on windows and want bots to run on your own computer without docker. [4]
- you don't have an ai plan. the desktop app comes with free models and needs no account or card. [4] [8]
- you have an ubuntu server but no domain. paste one line from the app to connect over an encrypted relay. you don't need to open any ports. [5]

## how do rakazo and dusk bot compare?

both give each bot its own job and memory. [1] [4] for work on your own computer, rakazo's licence costs $0. a dusk bot work licence costs $12 a month. [1] [7]

|  | dusk bot | Rakazo |
| --- | --- | --- |
| licence [8] [1] | source-available under polyform noncommercial | open source under apache 2.0, including commercial use |
| desktop app [4] [1] | macos 12 or later, 64-bit windows 10 or 11, ubuntu 24.04 (beta) | macos, windows and linux. for local use without docker, you need apple silicon and macos 26 or later |
| your own server [5] [1] | ubuntu 22.04 or 24.04, 2 gb of ram or more, root or sudo access. bring your own ai | docker, 2 vcpu and 4 gb of ram. set up https for public access and secure the server |
| hosting, billed monthly [6] [3] | dusk cloud plus costs $20 for 2 vcpu, 4 gb of ram and 20 gb of disk | standard costs $20 with $20 of credits and 150 computer hours a month |
| hosting, billed yearly [6] [3] | plus costs $200 a year | standard costs $192 a year, equivalent to $16 a month |
| your ai plan [4] [9] | sign in to openai's codex cli or anthropic's claude code | sign in with chatgpt, claude pro or claude max |
| phone apps [10] [16] | iphone from the app store, android as an .apk from [dusk.bot](https://dusk.bot/download) | iphone from the app store, android from google play |
| other ways to chat [15] [2] | telegram, discord, email and sms on your own twilio number | slack, microsoft teams, telegram, whatsapp, imessage, sms and feishu/lark |
| imports [11] | grok bot, openclaw, hermes agent, openmausbot, claude code and gemini. use a prompt for chatgpt, claude, gemini or others | grok bot, openclaw and hermes agent. use a prompt for chatgpt, claude, gemini or others |

see also: [openbot vs dusk bot](https://dusk.bot/vs/openbot), [openmausbot vs dusk bot](https://dusk.bot/vs/openmausbot)

## will my routines still run if i quit the app?

**rakazo keeps local routines running in docker after you quit the app.** the computer still needs to stay awake. choose **Quit and Stop Bots** to stop the server too. [13] on a mac running rakazo without docker, quitting the app stops the server. [1]

dusk bot pauses local routines when you quit or your computer sleeps. a missed routine runs once when you return if it's less than 12 hours late. [14]

say you miss an 8 am inbox summary. reopen dusk bot at 7 pm and you'll get it. wait until 9 pm and it skips that morning's summary.

if you need it at 8 am [with your laptop closed](https://dusk.bot/agents-when-laptop-closed), run it on a server. dusk cloud sleeps between jobs and wakes in seconds when a routine is due. [6]

## what does $20 a month buy on each cloud plan?

**rakazo standard counts computer hours. dusk cloud plus charges by machine size.** [3] [6]

standard includes $20 of credits and a computer for 150 hours a month. hours count only while a bot uses its computer, and rakazo says most work doesn't need one. [3]

say your bot opens a supplier's website once a day to check a price. if nothing else uses the computer, here's how long each visit could take in a 30-day month.

```
150 hours ÷ 30 visits = 5 hours per visit
```

the credits may run out before the hours do, because ai and the computer both draw on them. [3] you can also connect your own chatgpt or claude plan. [3] **Settings → Billing** shows the computer hours you have left. [17]

dusk cloud plus comes with models you can use without a separate ai subscription. [8] if you connect your own paid plan or api key, your provider bills you separately. [7]

**what $20 a month buys**

- **rakazo** $20 of credits, and a computer for 150 hours a month.
- **dusk cloud** the computer, with starter models. or bring your own ai.

## can i keep my chatgpt or claude subscription?

**yes. both apps support chatgpt and claude subscriptions.** [4] [9]

dusk bot runs the providers' own command-line apps. you sign in to codex for chatgpt or claude code for claude. [5]

in rakazo, open **Settings → Models**. for chatgpt, choose **OpenAI Codex**, then **Sign in with ChatGPT**. for claude pro or max, choose **Anthropic**, then **Sign in with Claude**. [9]

as of 28 december 2026, anthropic allows you to sign in to unmodified claude code with your own plan. it bars third-party developers from offering claude.ai login inside their own apps. [12]

rakazo points to those terms and offers claude code if you run rakazo yourself from source. [9] check your provider's current terms before you sign in. either app can also use a separately billed api key. [4] [9]

![The Models screen in dusk bot's settings, with ChatGPT, Claude, Grok, Cursor and GitHub Copilot connected, and Gemini, OpenRouter and a local model still to connect.](https://dusk.bot/art/shots/models.webp?v=bb23963d)

the models screen in dusk bot shows which accounts you've connected.

## how do i move a bot from rakazo to dusk bot?

**dusk bot has no direct rakazo import.** copy the parts you want to keep by hand.

1. choose **Export** on your rakazo bot to save its instructions, memory and routines. [11]
2. in dusk bot, choose **New bot** and copy over the job. add the notes you want to keep in the bot's **Memory** settings. [18] [19]
3. before connecting apps, set **Sending on your behalf** to **Ask every time** if you want to review sends. this setting doesn't cover clicks on a website. [20]
4. pause the old routine before giving the new bot the same schedule. choose **Run now** in the side panel to see the result. [14]

a new bot starts on **Full access**. by default, emails through connected apps wait for your approval. messages, comments and posts through those apps can go out without asking, up to 25 a day. [20]

## how we checked

we compared rakazo's repository, docs and pricing with dusk bot's on 28 december 2026, and read its pricing again on 29 december. we didn't run rakazo's hosted plan. the example divides the hours rakazo lists by the number of visits. [3] [17]

## questions

### is rakazo free and open source?

yes. you can run rakazo under apache 2.0 for $0, including at work. [1] you provide the ai and pay for any server you rent. [3]

### how much does hosted rakazo cost?

rakazo lists standard at $20 a month, pro at $50, max at $100 and ultra at $200. [3]

### can i run rakazo without docker?

yes. on an apple silicon mac with macos 26 or later, choose **This computer** in a build that includes the server. [1] on windows, linux and other macs, rakazo offers to download docker. you can also use hosted rakazo in a browser. [13]

### can i use whatsapp or telegram with either app?

both support telegram. [15] [2] only rakazo supports whatsapp, and only in direct messages. its microsoft teams connection also excludes group chats and channels. [2]

## sources

1. [rakazo repository](https://github.com/elie222/rakazo), checked 28 december 2026
2. [rakazo chat apps](https://rakazo.com/docs/messaging-apps), checked 28 december 2026
3. [rakazo pricing](https://rakazo.com/pricing), checked 29 december 2026
4. [dusk bot: getting started](https://dusk.bot/docs/getting-started)
5. [dusk bot: your own server](https://dusk.bot/docs/your-own-server)
6. [dusk bot: dusk cloud](https://dusk.bot/docs/dusk-cloud)
7. [dusk bot: billing and licenses](https://dusk.bot/docs/account-and-billing)
8. [dusk bot: faq](https://dusk.bot/docs/faq)
9. [rakazo model subscriptions](https://rakazo.com/docs/model-subscriptions), checked 28 december 2026
10. [dusk bot: phone](https://dusk.bot/docs/phone)
11. [rakazo import](https://rakazo.com/docs/import-an-agent), checked 28 december 2026
12. [claude code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026
13. [rakazo desktop app](https://rakazo.com/docs/desktop-app), checked 28 december 2026
14. [dusk bot routines](https://dusk.bot/docs/routines)
15. [dusk bot messaging updates](https://dusk.bot/changelog)
16. [rakazo mobile app](https://rakazo.com/docs/mobile-app/), checked 28 december 2026
17. [rakazo account and billing](https://rakazo.com/docs/account/), checked 29 december 2026
18. [dusk bot setup and chats](https://dusk.bot/docs/bots)
19. [dusk bot memory](https://dusk.bot/docs/memory)
20. [dusk bot computer and permissions](https://dusk.bot/docs/computer)

## read next

- [**what are the best free and paid grok bot alternatives?** what it costs and which chats come with you.](https://dusk.bot/alternatives/grok-bot)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)
- [**what's the best ai subscription if you only buy one?** one plan can cover more than one job.](https://dusk.bot/ai-plans/best-ai-subscription)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
