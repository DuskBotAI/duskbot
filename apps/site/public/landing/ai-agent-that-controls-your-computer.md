---
title: "AI agent that controls your computer: how to start safely"
description: "An AI agent can click, type and browse for you on Mac, Windows or Linux. What it's good at, where it fails, and a first task that takes ten minutes."
url: https://dusk.bot/ai-agent-that-controls-your-computer
---

# an ai agent that controls your computer: what it can do and how to start

**yes, and it doesn't have to take over your screen.** an ai agent looks at a screen, moves a mouse, types and opens pages.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · [how we made this](https://dusk.bot/ai-agent-that-controls-your-computer#how-made)

in dusk bot, a desktop app for mac, windows and linux, a bot can use a browser of its own, a separate desktop you watch live, or your own screen if you allow it. pick the separate desktop: you keep your mouse, and a mistake stays off your files.

## three ways to let an ai click for you

these are the choices in dusk bot. other tools split it the same way.

|  | what it touches | good for | watch out for |
| --- | --- | --- | --- |
| a browser of its own [1] | web pages only | looking things up, forms, dashboards | sites that block bots |
| a desktop of its own, hosted or on your server [1] [2] | a separate computer | anything that takes a while. you can watch it | you sign in to each site once |
| your own screen [1] | everything you can see | apps that exist only on your computer | your open tabs, files and passwords |

see also: [form filling](https://dusk.bot/use-cases/form-filling), [perplexity comet alternatives](https://dusk.bot/alternatives/perplexity-comet), [browser agent](https://dusk.bot/glossary/browser-agent)

![The Computer screen in dusk bot's settings, under the heading where your bots live: this computer is online and current, with a second row to add a cloud or your own server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

settings, computer: bots can live on this computer, a dusk cloud or a server of your own.

## what it's good at, and what it isn't

**good:** reading a dashboard with no export button. filling a long form from a document. comparing a price on six sites. downloading twenty invoices from a supplier's portal.

**bad:** anything fast, like games. captchas, which are there to stop it. sites that change layout every week. fine work, like photo editing. and anything where one wrong click costs money.

if the app has a proper connection, use that instead. asking a bot to click through gmail is slower and shakier than [connecting gmail](https://dusk.bot/integrations/gmail).

## a first task, start to finish

1. make a bot. give it one job: "you look things up on websites for me."
2. set it to **Ask for approval** while you learn how it behaves. a new bot starts on **Full access**.
3. send it something you can verify:

```
open the contact page of [a company you know].
write its phone number, opening hours and address here.
don't fill in any form and don't sign in anywhere.
if something isn't on the page, say so.
```

1. open **Screen** and watch. you'll see what it finds easy and where it hesitates.
2. compare the answer with the page. wrong? tell it what it missed and run it again.

next, try a form with made-up details on a site you own or a test page, stopping before submit.

## sign-ins, captchas and codes

when it hits a login, choose **take control**, type the password yourself, then **hand control back**. the bot stays signed in and never sees what you typed. captchas and two-step codes work the same way. [1]

it's worth making a separate account for the bot where a site allows it, with fewer rights than yours.

**getting past a login without handing over the password**

1. **it meets a login** or a captcha, or a two-step code.
2. **you take control** and type the password yourself.
3. **you hand it back** the bot stays signed in and never sees what you typed.

## how much it may do alone

| level | what happens |
| --- | --- |
| **Ask for approval** | stops before commands, file changes and sends through connected apps |
| **Auto-accept edits** | changes files by itself; asks for the rest |
| **Approve for me** | the ai reviews routine steps; the rest come to you |
| **Full access** | everything runs. purchases wait for you, and so do emails sent through a connected app. a send button it clicks on a web page doesn't |

the first level is slower and right for week one. on **Full access**, messages and posts in connected apps can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to stop that. the [safety guide](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) goes through the risks.

see also: [competitor pricing changes](https://dusk.bot/routines/competitor-pricing-page-check)

**on Full access, where a new bot starts**

**goes ahead**

- clicks, commands and file changes
- messages, comments and posts, up to 25 a day

**waits for you**

- emails through a connected app
- purchases, bookings and payments

to see every send first, set **Sending on your behalf** to **Ask every time**.

## which computers it works on

dusk bot runs on macos 12 or later, windows 10 and 11, and ubuntu 24.04 in beta. [3] it can use your own screen on a mac or windows, and on ubuntu in an xorg session, also in beta. [1]

on a mac you allow **accessibility** and **screen recording** in system settings first. on windows there's no such system prompt, so choose the bot's computer in its settings before you give it a job.

a bot on [dusk cloud](https://dusk.bot/pricing) gets a hosted desktop and carries on with your laptop shut. on your own computer it stops when the computer sleeps.

## when another tool is the better pick

- you want one web task done now and don't need a bot to keep: use the agent inside the ai app you already pay for.
- you do the same clicks in the same order every day: a macro or a workflow tool like n8n is quicker and never improvises.
- you need open source: [openclaw and hermes agent](https://dusk.bot/guides/self-hosted-ai-agent) are mit licensed.
- your company forbids it. some sites do too. read their terms before you automate them.

## questions

### can ai control my windows pc?

yes. dusk bot can use your own windows screen, or a separate desktop on dusk cloud or your server. it supports windows 10 and 11, 64-bit. [1] [3]

### can ai control my mac?

yes, on macos 12 or later. you allow accessibility and screen recording first. [1] [3]

### what is a computer use agent?

an ai that works a computer through the screen, the way a person does: it looks at a picture of the screen, then clicks or types. a browser agent is the same thing limited to web pages.

### can it get past a captcha?

it shouldn't, and in dusk bot you do that part. take control, solve it, and hand control back. [1]

### can an ai use a computer without taking over my screen?

yes, if it has its own. on dusk cloud or your own server a bot gets a separate desktop, so you keep working on yours. on your own screen, you'd be sharing one mouse. [1]

## sources

1. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
2. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
3. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)

## read next

- [**ask a bot to read web pages into a table** chosen fields, with the source beside them.](https://dusk.bot/use-cases/web-scraping)
- [**which ai agents keep working when your laptop is closed?** what keeps running, on which plan, at what price.](https://dusk.bot/agents-when-laptop-closed)
- [**what is a computer-use agent?** see what happened after the click.](https://dusk.bot/glossary/computer-use-agent)
- [**claude code for non-developers: start with one folder** start with a result you can inspect.](https://dusk.bot/guides/claude-code-for-non-developers)
- [**does claude cowork work on windows and linux?** try the computer you already have.](https://dusk.bot/guides/claude-cowork-windows)
- [**openclaw setup without the terminal** the installer is only the start.](https://dusk.bot/alternatives/openclaw-no-setup)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
