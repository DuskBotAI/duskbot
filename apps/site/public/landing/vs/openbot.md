---
title: "OpenBot vs dusk bot on price, Linux and approvals"
description: "Compare CopilotKit’s OpenBot with dusk bot. See what five people pay, which app runs on Ubuntu and when a bot can send a message without asking."
url: https://dusk.bot/vs/openbot
---

# when is dusk bot a good openbot alternative?

we make dusk bot for people who want to run several bots on their chatgpt or claude plan. [4] [5] personal use on your computer costs $0 and requires no dusk account. [8]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/openbot#how-made)

for cheaper hosting, choose copilotkit’s openbot. one person gets 500 completed cloud runs free, then pays $5 a month. [3] dusk cloud starts at $20 a month. [7]

## the short version

### pick openbot by copilotkit if

- you want to review posts before the bot publishes them in its browser. openbot asks by default. [3]
- your team needs shared bots and an audit trail. [1] the annual plan adds single sign-on, role-based access and custom contracts. [2]
- you already have a langchain or mastra agent. connect it through ag-ui to use it alongside openbot’s own bots. [1]

### pick dusk bot if

- you want a desktop app on ubuntu 24.04 and you’re comfortable with a beta. [4]
- you want to try a bot before you sign up for an ai plan. the desktop app comes with free models. [9]
- you have an ubuntu server and want each bot to have its own desktop there. [6] [12] each keeps its own model and memory. [5]

## is open.bot the same as openbot.run?

no. the openbot at open.bot is copilotkit’s workspace. that’s the one in the table. [3] synthetify labs makes a different app at openbot.run with a linux installer. [13]

|  | dusk bot | OpenBot by CopilotKit |
| --- | --- | --- |
| personal use on your computer [8] [3] | $0 without a dusk account or card | $0 for one person. sign in to a free copilotkit account during setup |
| desktop app [4] [10] | macos 12 or later, 64-bit windows 10 or 11, ubuntu 24.04 (beta) | mac and windows |
| personal cloud plan [7] [3] | plus costs $20 a month for 2 vcpu, 4 gb of memory and 20 gb of disk space | first 500 completed runs free, then $5 a month for one person |
| team pricing per month [8] [2] | $30 for a licence with two seats, then $20 per extra seat | $5 per active user for the first five, then up to $29 per additional user |
| your own server [6] [1] | ubuntu 22.04 or 24.04, at least 2 gb of memory and root or sudo access. paste one line from the app | one docker container, or kubernetes |
| licence [9] [1] | source-available under polyform noncommercial. work requires a paid licence | mit for the app. copilotkit intelligence has a separate licence |
| away from your desk [11] [10] | iphone app or [android download](https://dusk.bot/download) (.apk). pair with dusk cloud to use either with your computer off | web app, iphone and android. slack and microsoft teams are in early access for business. [1] |
| connected apps by default [12] [3] | emails and payments wait for approval. messages, comments and posts can go out without asking, up to 25 a day | asks before sending to others, sharing, posting, deleting or paying |

see also: [ai employees](https://dusk.bot/ai-employees)

## what if only two people on my team of five use it this month?

**openbot team costs $10 that month. keeping all five dusk bot seats costs $90.** [2] [8]

one interaction makes someone active for the month. openbot counts that person once, even if they use it every day. [2] if only two people need access, dusk bot’s $30 team licence covers them both. [8]

```
openbot, 2 active users   2 × $5 = $10
openbot, 5 active users   5 × $5 = $25
dusk bot, 5 seats         $30 + 3 × $20 = $90
```

openbot's price is the same in its cloud or yours. dusk bot's $90 covers the licence on your own machines. with a dedicated dusk cloud, five seats cost $179. your ai provider bills you separately. [2] [8] openbot adds 5% on the part of your organisation’s monthly ai bill above $5,000. [2]

## will the bot ask before it sends an email?

**through a connected app, both ask by default. in webmail, only openbot asks before clicking send in its browser.** [3] [12]

openbot also asks before sharing, posting, deleting or paying in either place. if you connect an agent you built, its own tools fall outside those rules. [3]

in dusk bot, a new bot starts on **Full access**. in connected apps, emails wait for your yes. without a sending rule, messages, comments and posts can go out without asking, up to 25 a day. [12]

to review each send through a connected app, set **Sending on your behalf** to **Ask every time**. a bot can still click **Send** on a web page without asking. [12]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

in this example, the bot’s owner chose ask every time for connected apps. new bots start on full access.

## if openbot is open source, why do i need a licence to self-host it?

**you can fork the app under mit, but its conversations and memory depend on copilotkit intelligence.** that component has its own licence. [1]

desktop setup handles the free local licence for you. on kubernetes, you can request a free trial for evaluation. production requires a paid licence, which openbot for business includes. [1]

dusk bot is source-available. a work licence for one person costs $12 a month, even on your own computer. [9] [8]

if you need an open-source alternative for work, [rakazo](https://dusk.bot/vs/rakazo) uses apache 2.0. [14] so does [openmausbot](https://dusk.bot/vs/openmausbot) outside its enterprise folder. those enterprise features need a key in production. [15]

see also: [grok bot alternatives](https://dusk.bot/alternatives/grok-bot)

## how we checked

on 28 december 2026 we compared copilotkit’s pricing, downloads, setup guide and repository with dusk bot’s docs and prices. we haven’t deployed openbot on a kubernetes cluster.

## questions

### is openbot still free after 500 runs on my computer?

yes. the 500-run allowance applies only to openbot cloud. [2] the desktop app stays free for one person on mac or windows. it excludes team features, and your ai provider bills you separately. [10]

### does openbot work with a chatgpt or claude subscription?

yes. copilotkit lists chatgpt plus, pro, team and enterprise. for claude it lists pro, max, team and enterprise. [3]

on **Connect your AI**, choose **OpenAI** for chatgpt or **Anthropic** for claude. under **Sign in with my plan**, pick the matching sign-in button and approve in your browser. [3]

in dusk bot you sign in to the provider’s own app, codex or claude code. [4] [6] check your [provider’s current terms](https://dusk.bot/guides/apps-that-use-your-ai-subscription) before connecting a plan.

### does openbot run on linux?

copilotkit offers no linux desktop app. on linux, use openbot cloud in a browser or host openbot yourself with docker or kubernetes. [3] [1] the separate app from synthetify labs at openbot.run offers an appimage for x64 and arm64 linux. [13]

### can i switch models in dusk bot without losing the chat?

yes. if you hit your plan limit, switch the bot to another model or wait for a reset. the bot keeps its chats, files and memory. [5] if you want a backup model to take over, the openbot from synthetify labs can switch providers and show the change in chat. [13]

## sources

1. [openbot repository](https://github.com/CopilotKit/OpenBot), checked 28 december 2026
2. [openbot pricing](https://open.bot/pricing), checked 28 december 2026
3. [openbot on chatgpt and claude plans](https://open.bot/guides/use-chatgpt-or-claude-plan-ai-agent), checked 28 december 2026
4. [dusk bot: getting started](https://dusk.bot/docs/getting-started)
5. [dusk bot: bots](https://dusk.bot/docs/bots)
6. [dusk bot: your own server](https://dusk.bot/docs/your-own-server)
7. [dusk bot: dusk cloud](https://dusk.bot/docs/dusk-cloud)
8. [dusk bot: billing and licenses](https://dusk.bot/docs/account-and-billing)
9. [dusk bot: faq](https://dusk.bot/docs/faq)
10. [openbot downloads](https://open.bot/download), checked 28 december 2026
11. [dusk bot: phone](https://dusk.bot/docs/phone)
12. [dusk bot: computer and permissions](https://dusk.bot/docs/computer)
13. [openbot by synthetify labs](https://openbot.run/), checked 28 december 2026
14. [rakazo repository and licence](https://github.com/elie222/rakazo), checked 28 december 2026
15. [openmausbot licensing](https://github.com/milind-soni/OpenMausBot/blob/main/LICENSING.md), checked 28 december 2026

## read next

- [**what's the best ai subscription if you only buy one?** one plan can cover more than one job.](https://dusk.bot/ai-plans/best-ai-subscription)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
