---
title: "a bot's computer / dusk bot docs"
description: "a bot can have its own browser and desktop. watch it work, take the mouse whenever you like, and decide what it asks first."
url: https://dusk.bot/docs/computer
---

# a bot's computer

a bot can have its own browser and desktop. watch it work, take the mouse whenever you like, and decide what it asks first.

some jobs need a screen: holding a fare, filling in a form, checking a dashboard with no api. so a bot can have a computer of its own, separate from yours.

## where it is

on [dusk cloud](https://dusk.bot/docs/dusk-cloud) each bot gets a desktop on your cloud (plus keeps a good amount of them awake; pro is for heavy workloads and wakes them first). on [your own server](https://dusk.bot/docs/your-own-server) it's a private desktop there. on a mac or windows you can also point a bot at your own screen, on purpose (on ubuntu too, in beta, in an xorg session).

a computer nobody is using goes to sleep and wakes when a bot needs it.

## watch and take over

open the bot's panel and choose **Screen** to watch live. choose **take control** to click and type yourself, then **hand control back**.

this is how you get a bot past things only you should do: a sign-in, a captcha, a two-step code. the bot stays signed in afterwards and never sees the password.

## asking first

a bot stops and shows a card before anything risky. you choose **allow** or **Deny**, from the app, your phone or a call.

how much it may do without asking is up to you, per bot:

| level | what the bot does on its own |
| --- | --- |
| **ask for approval** | nothing risky. asks before commands and file changes. |
| **auto-accept edits** | changes files. other things still ask. |
| **approve for me** | the ai's own review approves routine actions; the rest come to you. |
| **full access** | everything. real questions and missing sign-ins still come to you. |

sending in your name (emails, posts, payments) is separate: **Ask every time**, or **Allow a daily amount**.

for what can go wrong and the checks worth making with any tool like this, see [is it safe to let ai control your computer?](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)

you're responsible for what you approve. read the card before you tap **allow**, especially when it sends, buys or deletes. ⌘. stops a bot at any moment.

stuck? write to [hello@dusk.bot](mailto:hello@dusk.bot) and a person answers.
