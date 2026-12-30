---
title: "Create Outlook email drafts with AI for new conversations"
description: "Turn a brief into a standalone Outlook draft with a subject, body and optional files. Review recipients yourself and use a different action for replies."
url: https://dusk.bot/integrations/outlook/create-email-draft
---

# start a new outlook email as a draft

**get the new email written before choosing who gets it.** the bot can save an outlook draft with a subject, body and optional files. recipients can stay blank.

by [the dusk bot team](https://dusk.bot/about) · edited 27 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/outlook/create-email-draft#how-made)

it starts a new conversation rather than replying in an old thread. saving needs read and write access, but this action does not send the email.

## where it helps

- prepare an introduction from your brief with the recipient left for you
- save an event invitation with the venue brief attached
- turn a project outline into an unsent announcement for an approved list

## the short version

**get the introduction written while you decide who needs it.** give the bot the purpose and facts it can use. subject and body are required. to, cc, bcc and attachments are optional; addresses can stay empty.

answering an existing conversation? use create draft reply instead. that keeps the thread, but dusk counts that separate action as a send, so it follows your sending setting.

the draft waits in outlook until you send it yourself. want a bot to answer someone directly instead? that is [reply to email](https://dusk.bot/integrations/outlook/create-email-draft), and a brand new message is [send email](https://dusk.bot/integrations/outlook/create-email-draft). both follow your sending setting.

see also: [email triage](https://dusk.bot/use-cases/email-triage)

## step by step

1. connect outlook with **read and write** for draft creation
2. say this is a new conversation; give the brief and recipient choice
3. ask for the subject and body here before saving if you want a preview
4. open the saved draft, read the addresses and open its attachments; pause when outreach ends

## send this to your bot

paste this into a chat with your bot

```
each thursday at 09:50, read new outreach briefs added this week to the linked 'ready for introduction' drive folder for hazelspoke interiors. propose a fresh outlook email for each brief here. show its subject and body. wait for my agreement before saving a standalone draft with recipients blank. attach only the brochure named in that brief. skip briefs with an existing matching draft. never send or reply to old emails.
```

**when**

thursdays at 09:50

**needs**

google drive read only; outlook read and write to create drafts and find existing ones

what comes back looks like this (an example)

```
new draft proposal
subject: introducing hazelspoke interiors
body: a short introduction from vera’s studio brief
recipient: blank
ready for you to agree before it goes into drafts.
```

see also: [chatgpt email](https://dusk.bot/guides/chatgpt-email)

## what can go wrong

- **this does not reply inside an old thread.** use the separate draft-reply action for that.
- **formatting needs the right option.** tell the bot to enable html for html content, or use plain text.
- **read only cannot save drafts.** restrict allowed actions to this one if no other outlook changes are needed.

see also: [status of outlook.com, the personal mailbox](https://dusk.bot/status/outlook)

## permissions and asking first

dusk bot counts **Create email draft** as a change: it alters something in Outlook, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Outlook asks for to run it: `Mail.ReadWrite`.

## more a bot can do in Outlook

- [find meeting times](https://dusk.bot/integrations/outlook/find-meeting-times)

[everything a bot can do in Outlook](https://dusk.bot/integrations/outlook)

## what it looks like

before

```
hollis wants a launch note for the fernhill studio team.
he has not decided who should get it yet.
```

after the bot

```
draft saved in outlook
subject: fernhill studio opens on the 3rd
body: short paragraphs from his brief
to and cc: empty
nothing sent.
```

an illustration with made-up names and numbers.

## mistakes people make

**using a new draft to answer an old message**

choose draft reply when keeping the conversation matters.

**treating weekly outreach as a repeated introduction**

read new briefs from a folder and skip ones already drafted.

**pasting styled text without the html option**

turn on html for formatted drafts. otherwise the tags show up as plain text.

## questions

### can i save a draft without a recipient?

**yes, leave the recipient blank.** only subject and body are required. add addresses when you know who should receive it.

### does this send the email or reply in the old thread?

**you get a fresh draft in outlook.** it starts a new conversation. sending it and drafting a reply in an old thread use separate actions.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Outlook toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/outlook), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how do i connect claude to gmail?** save the draft. decide who can send it.](https://dusk.bot/integrations/gmail)
- [**what is a meeting brief and how do i write one?** one meeting brief in six lines.](https://dusk.bot/routines/meeting-prep-brief)
- [**a sunday evening preview of next week's calendar** clashes and crunch days, flagged every sunday.](https://dusk.bot/routines/weekly-calendar-preview)
- [**how do i use claude for outlook without letting it send mail?** claude drafts the reply. you click send.](https://dusk.bot/guides/claude-for-outlook)
- [**repurpose an article without losing the advice** shorter copy can still keep the caveat.](https://dusk.bot/use-cases/content-repurposing)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
