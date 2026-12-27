---
title: "files and apps / dusk bot docs"
description: "give a bot files to work with, find what it made, and plug it into gmail, slack, notion and 60+ other apps."
url: https://dusk.bot/docs/files-and-apps
---

# files and apps

give a bot files to work with, find what it made, and plug it into gmail, slack, notion and 60+ other apps.

a bot works best with the real thing in front of it: the actual pdf, the actual inbox, the actual repo.

## send it files

drop a file onto the chat, or use **Attach files**. documents, spreadsheets, pictures and screenshots all work.

## what it makes

reports, spreadsheets and code show up in the chat, and you open them from there. on your computer they live in the bot's own folder (you can also give it a project folder). on [dusk cloud](https://dusk.bot/docs/dusk-cloud#files) a copy comes down to `Documents/Dusk Bot`.

## connected apps

connect an app once and a bot can work inside it.

1. open **Connected apps** in the sidebar.
2. pick the app and sign in on its own page, so your password goes to them, never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your slack.

gmail google calendar google drive google docs google sheets slack notion github linear figma stripe discord hubspot airtable asana trello dropbox outlook shopify sentry vercel supabase posthog zapier

then just ask:

- "what's on my calendar tomorrow, and is there time for lunch?"
- "find the latest invoice from acme in my email and file it in drive."
- "open an issue in linear for the checkout bug and assign it to me."

each app has its own page in [integrations](https://dusk.bot/integrations): what a bot can do there, what it asks first, and routines to copy. the ones people open most: [gmail](https://dusk.bot/integrations/gmail), [google calendar](https://dusk.bot/integrations/google-calendar), [outlook](https://dusk.bot/integrations/outlook), [slack](https://dusk.bot/integrations/slack), [notion](https://dusk.bot/integrations/notion), [github](https://dusk.bot/integrations/github), [google sheets](https://dusk.bot/integrations/google-sheets), [excel](https://dusk.bot/integrations/excel), [linear](https://dusk.bot/integrations/linear), [salesforce](https://dusk.bot/integrations/salesforce) and [whatsapp](https://dusk.bot/integrations/whatsapp).

reading and drafting happen freely. an email through a connected app waits for your yes, and so does any payment. a new bot can send other messages, comments and posts without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

## something not on the list?

if a tool offers an mcp server, add it under **plugins**, **MCP servers**: paste whatever the tool gave you and the app works out the rest. only add servers you trust.

stuck? write to [hello@dusk.bot](mailto:hello@dusk.bot) and a person answers.
