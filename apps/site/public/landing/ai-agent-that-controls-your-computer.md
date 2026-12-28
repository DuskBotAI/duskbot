---
title: "How to use an AI agent that controls your computer"
description: "An AI agent can click and type on your Mac, Windows PC or Ubuntu desktop. Try a task without signing in and learn which clicks can skip approval."
url: https://dusk.bot/ai-agent-that-controls-your-computer
---

# can an ai agent control my computer?

yes, an ai agent can read your screen, move the mouse and type in your apps. our desktop app, dusk bot, costs $0 for personal use on your computer. [1] [4]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/ai-agent-that-controls-your-computer#how-made)

for web tasks, let the bot use its own browser so you keep your mouse. share your screen only if it needs an app installed there. a separate desktop on dusk cloud plus costs $20 a month and works while your laptop sleeps. [2]

## can i keep using my computer while the ai works?

**yes, if the agent has its own browser or desktop.** on your screen, you share the mouse. [1]

a browser agent works only on web pages. it can download an invoice from a supplier’s site. a computer use agent can also open a desktop app to enter the total. it reads a screenshot to decide where to click or type.

| where dusk bot works | when to choose it | what to watch for |
| --- | --- | --- |
| its own browser [1] | you need invoices from a supplier’s website | some sites block bots. you handle sign-ins and captchas |
| your screen [1] | the accounting app runs only on your pc | close private files and tabs. on windows, **Auto** can put a bot with **Full access** on your screen without a prompt |
| a separate desktop on dusk cloud [1] [2] | you want to download invoices while your laptop sleeps, or keep a mistake away from your own files | plus costs $20 a month for personal use. pro costs $50 a month and includes a work license [4] |
| a private desktop on your server [1] [7] | you already have a server and want to run the job there | you maintain the server and bring your own ai |

see also: [browser agent](https://dusk.bot/glossary/browser-agent), [computer-use agent](https://dusk.bot/glossary/computer-use-agent), [price monitoring](https://dusk.bot/use-cases/price-monitoring)

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

the tick beside “current” shows where dusk bot runs. here it’s on your computer, so the bot stops when the computer sleeps. [2]

## how do i try an ai agent without giving it a password?

**choose a public contact page with a street address and phone number but no opening hours.** don’t tell the bot which detail is missing.

1. [download dusk bot](https://dusk.bot/download). the desktop app includes free models, so you won’t need an ai account. [3]
2. choose **New bot**. give it the job “look up contact details on websites”. [5]
3. use the bot’s own browser. switch from **Full access** to **Ask for approval** for the first few days. [1]
4. paste the page address and the request below into chat. open **Screen** to watch live. [1]

```
open the contact page at the address i gave you.
copy the phone number, street address and opening hours into this chat.
use only that page. write “not listed” for anything missing.
don’t sign in, follow links or fill in a form.
```

compare the phone number and address with the page. for opening hours, the right answer is “not listed”. if the bot found the hours elsewhere, it missed the instruction to stay on one page. point that out and try again.

## which ai agent has its own computer i can watch live?

**a dusk bot can have its own browser, and its own desktop on dusk cloud or your server.** we make dusk bot. you keep your mouse, and open **Screen** to watch it live. [1]

choose **Take control** to click and type yourself, for a sign-in or a captcha. then hand control back. [1] grok bot lets you watch and take over too, on one cloud computer that all your bots share. [15]

you can also point a dusk bot at your own screen on a mac, on windows, or on ubuntu in beta. on windows, look at which computer the bot is set to. on **Auto** with **Full access**, it can use your screen without asking. [1]

## how do i stop the ai or take back the mouse?

**to stop a dusk bot, press `Cmd .` on a mac or `Ctrl .` on windows and linux.** [5]

to sign in without stopping the job, open **Screen** and choose **Take control**. type the password yourself, then choose **Hand control back**. the bot stays signed in without seeing your password. handle two-step codes and captchas the same way. [1]

if the supplier allows it, use a separate account that can download invoices but can’t pay them.

## can the ai click send without asking me?

**yes. a dusk bot can click send or post on a web page without asking.** even **Ask every time** applies only to connected apps. if the bot runs on claude, a stricter approval level won’t stop that click either. when a bot uses the screen, only the last step of a purchase always waits for you.

for an inbox summary, [connect gmail](https://dusk.bot/integrations/gmail) and give the bot read-only access. [6] leave gmail signed out of the bot’s browser. the read-only setting can’t stop a click in a signed-in tab.

a new bot starts on **Full access**. here’s what each [approval level](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) does before you set a sending rule. [1]

| approval level | what happens in dusk bot |
| --- | --- |
| **Full access** | commands and file changes run straight away. purchases wait for you, and so do emails sent through a connected app. a send button the bot clicks on a web page doesn’t. |
| **Ask for approval** | reading needs no approval. commands and file changes wait for you. so do changes, sends and deletions through connected apps. |
| **Auto-accept edits** | the bot edits files on its own. it asks before running commands or sending through a connected app. |
| **Approve for me** | the ai reviews routine steps. you decide the rest, including sends through connected apps. |

on **Full access**, messages, comments and posts through connected apps can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. if you choose **Allow a daily amount**, even emails can go out without asking.

## what jobs are worth handing over?

**pick a task that’s quicker to check than to do.** try reading a dashboard with no export button or [comparing a price across six sites](https://dusk.bot/use-cases/web-scraping).

if you ask for 20 invoices, match the invoice numbers against the supplier’s list. you can have 20 files and still be missing an invoice.

to try [filling out a form](https://dusk.bot/use-cases/form-filling), use a test site you control. give the bot a document with made-up details to copy. ask it to stop before it submits.

keep the mouse for games, fine photo edits and anything where a wrong click costs money. a site that changes layout every week is a poor fit. skip automation if the site or your employer forbids it.

## when should i use a different tool?

**for a single web task, try claude cowork if you already pay for claude pro.** as of 28 december 2026, cowork is part of the $20 monthly plan. [8] [9] to use your browser or screen, keep claude desktop open and connected on your mac or windows pc. [8]

for a job that follows the same steps every time, use a macro or build a visual workflow in n8n. [10]

if you need open source, [openclaw and hermes agent](https://dusk.bot/guides/self-hosted-ai-agent) both use the mit license. [11] [12] dusk bot is source-available. a [work license](https://dusk.bot/pricing) on your computer costs $12 a month. [13] [4]

## questions

### can ai control my windows pc?

yes. dusk bot can use your screen on 64-bit windows 10 and 11. you don’t need administrator rights to install it. [1] [3] choose the bot’s computer before you give it a job. on **Full access**, **Auto** can use your screen without a windows prompt.

### can ai control my mac?

yes. dusk bot can use your screen on macos 12 or later. first allow **Accessibility** and **Screen Recording** in system settings. [1] [3]

### can an ai agent control a linux desktop?

yes. dusk bot supports ubuntu 24.04 in beta. to use your own screen, you need an xorg session. [1] [3]

### can i control the agent from my phone?

yes. you can text a dusk bot and answer approval requests from your phone. keep the paired computer awake with dusk bot open. if you pair your phone with dusk cloud, [your laptop can stay off](https://dusk.bot/agents-when-laptop-closed). [2] [14]

## sources

1. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
2. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
3. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
4. [dusk bot plans and prices](https://dusk.bot/pricing)
5. [dusk bot docs: creating and stopping a bot](https://dusk.bot/docs/bots)
6. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
7. [dusk bot docs: your own server](https://dusk.bot/docs/your-own-server)
8. [anthropic on claude cowork and computer use](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 28 december 2026
9. [claude plans and pricing](https://claude.com/pricing), checked 28 december 2026
10. [n8n’s visual workflow editor](https://github.com/n8n-io/n8n), checked 28 december 2026
11. [openclaw on github](https://github.com/openclaw/openclaw), checked 28 december 2026
12. [hermes agent license](https://hermesagent.com/), checked 28 december 2026
13. [dusk bot license](https://dusk.bot/license)
14. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
15. [grok bot docs: computer and apps](https://docs.x.ai/grok-bot/computer-and-apps.md), checked 29 december 2026

## read next

- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)
- [**does claude cowork work on windows and linux?** try the computer you already have.](https://dusk.bot/guides/claude-cowork-windows)
- [**what are the best ai agents for business?** what will 25 people cost each month?](https://dusk.bot/guides/ai-agents-for-business)
- [**can i use my chatgpt subscription with openclaw?** which login uses your plan and what costs extra.](https://dusk.bot/guides/apps-that-use-your-ai-subscription)
- [**which ai assistant is best for you?** what each does for $0 and where it stops.](https://dusk.bot/guides/best-ai-assistant)
- [**what is the best model for openclaw?** compare the cost of the same job on each model.](https://dusk.bot/guides/best-model-for-openclaw)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
