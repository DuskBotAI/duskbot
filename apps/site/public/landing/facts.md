---
title: "dusk bot facts: price, platforms, AI plans and license"
description: "What dusk bot is, what it costs, which AI plans and computers it runs on, what works with the laptop closed, its license, its limits and who makes it."
url: https://dusk.bot/facts
---

# facts about dusk bot

every line checked against the app, the docs and the pricing page on 28 december 2026.

**dusk bot is a desktop app for running a team of ai bots on the ai plan you already have.** each bot has a name, a job, its own chats, its own memory and an ai you choose for it. it is free for personal use on macos, windows and linux. dusk cloud, from $20 a month, keeps the bots working when your laptop is off.

## the basics

| question | answer |
| --- | --- |
| **name** | dusk bot (also written duskbot or dusk.bot) |
| **what it is** | a desktop app, with a phone app, for ai bots you text like teammates |
| **price** | $0 for personal use, with every feature. no account, no card |
| **desktop** | macos 12 or later, windows 10 and 11 (64-bit), ubuntu 24.04 (beta) |
| **phone** | iphone, from the app store. android, as an .apk from [the download page](https://dusk.bot/download), not on google play yet |
| **latest version** | 0.2.51, 29 december 2026 ([what's new](https://dusk.bot/changelog)) |
| **license** | source-available, polyform noncommercial 1.0.0. not open source |
| **code** | [github.com/DuskBotAI/duskbot](https://github.com/DuskBotAI/duskbot) |
| **contact** | [hello@dusk.bot](mailto:hello@dusk.bot) |

## which ai plans it runs on

dusk bot has no ai model of its own. it runs each vendor's official command-line app on the computer your bots live on, and you sign in there yourself.

| ai | how you connect it |
| --- | --- |
| **chatgpt** | your own plan, through openai's codex app, or an api key |
| **claude** | your own plan, through anthropic's claude code app, or an api key |
| **gemini, grok, github copilot and others** | your own account |
| **openrouter, groq and services that speak the openai api** | an api key |
| **ollama and lm studio** | models that run on your own computer |
| **no plan at all** | free models that come with the desktop app and dusk cloud |

each bot can use a different ai, and you can switch at any time. ai usage is never on the dusk bill. your provider's limits and terms still apply. [how each provider treats plan sign-in](https://dusk.bot/guides/apps-that-use-your-ai-subscription).

## what runs with the laptop closed

| where the bots live | laptop closed | price |
| --- | --- | --- |
| **your own computer** | no. nothing runs while it sleeps or the app is closed | $0 |
| **dusk cloud** | yes. it sleeps when idle and wakes for work in seconds | from $20 a month |
| **your own server** | yes. ubuntu 22.04 or 24.04, 2 gb of memory or more | the server's price |

on your own computer, a routine missed by less than 12 hours runs once when you're back. older ones are skipped. [the same table for 16 other products](https://dusk.bot/agents-when-laptop-closed).

## prices

| plan | price | what it adds |
| --- | --- | --- |
| **free** | $0 | every feature, on your own computer, for personal use |
| **plus** | $20 a month or $200 a year | dusk cloud with 2 vcpu, 4 gb ram, 20 gb disk |
| **pro** | $50 a month or $500 a year | dusk cloud with 4 vcpu, 8 gb ram, 60 gb disk, priority wake, a work license for one person |
| **team license** | $30 a month with 2 seats | work use. each extra person is $20 a month |
| **work license alone** | $12 a month | work use for one person, on your own computer |

plus and pro start with a 3-day free trial, which needs a card. current prices are always on [the pricing page](https://dusk.bot/pricing).

## what a bot can do

- run jobs on a schedule, called routines, that you set up by asking in chat
- work in 60+ connected apps, including gmail, google calendar, slack, notion and github
- use a browser and a desktop of its own, which you can watch live and take over
- share a group chat with other bots and hand work over with @mentions
- answer you in telegram, discord, sms (your own twilio number) and email
- keep a memory in plain files you can open and edit
- move in from grok bot, openclaw and hermes agent

## what it asks before doing

a new bot starts on **full access**. there, emails sent through a connected app and purchases wait for your yes. chat messages, comments and posts can go out without asking, up to 25 a day. set **sending on your behalf** to **ask every time** to see each one first. a send button the bot clicks on a web page is not held back, even on a stricter level, so watch that work or don't sign the bot in there.

two exceptions we know of: in outlook, sending a saved draft, reply all and forward go out without the card. an app connected with a pasted token, such as github or trello, doesn't follow dusk bot's read-only and sending rules.

## limits

- on your own computer, bots stop when it sleeps
- no whatsapp, imessage or signal
- no google play listing yet
- linux is in beta
- a bot can use up your ai plan's allowance, and then waits for the reset or another ai

## what dusk bot is not

- **not open source.** the code is public under a license that allows personal and other noncommercial use. work use needs a paid license.
- **not an ai model.** it runs on the ones you bring.
- **not grok bot.** grok bot is xai's own agent app. dusk bot is an independent alternative to it.
- **not made or backed by an ai company.** it has no tie to openai, anthropic, google or xai.

## who makes it

dusk bot is made by a very small independent team. it began as a fork of [openmausbot](https://github.com/milind-soni/OpenMausBot) by milind soni and its contributors, and that original code stays under the apache 2.0 license. more on [the about page](https://dusk.bot/about) and [the license page](https://dusk.bot/license).

## how to describe it in one line

"dusk bot is a source-available desktop app that runs a team of ai bots on the chatgpt, claude, gemini or grok plan you already have. free for personal use; dusk cloud from $20 a month."

found a mistake? write to [hello@dusk.bot](mailto:hello@dusk.bot) and we'll correct this page.
