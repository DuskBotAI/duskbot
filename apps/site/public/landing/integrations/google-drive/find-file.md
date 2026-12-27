---
title: "Find Google Drive files with AI by folder, type or date"
description: "Ask a bot to locate Google Drive files by folder, file type, dates or search terms. Get useful file references while keeping the search read only."
url: https://dusk.bot/integrations/google-drive/find-file
---

# find a drive file from more than its filename

**stop opening five files called final.** a bot searches drive by name, type, date or folder and returns names, dates and links.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-drive/find-file#how-made)

it can cover my drive and shared drives your connected account can open. give it the clues you remember and get a shortlist, with the files left where they are.

## where it helps

- **find equipment certificates.** limit the search to pdfs in the equipment folder.
- **recover a folder.** use the part of its name you remember.
- **collect revised decks.** look for presentations changed since the review date.
- **locate a contract copy.** name the shared drive that should hold it.

## the short version

**a pdf, a folder link and a rough date can be enough.** the bot searches my drive and shared drives your account can open. results include names, types, dates and viewing links.

it can fetch further matches too. once you have the shortlist, open the contents before choosing the latest contract or treating a certificate as valid.

## step by step

1. **leave files untouched.** connect drive with read only for this bot.
2. **point at the folder.** paste its link and name a file type or date clue.
3. **try the folder once.** open a returned link and confirm it points into the folder you meant.
4. **keep up with revisions.** change the routine when the folder or reporting dates change.

## send this to your bot

paste this into a chat with your bot

```
on the second friday of each month at 4:30, search the fablecrest equipment folder in drive. find pdfs modified since the previous search.

- finish reading all results
- return each name, modification date and viewing link here
- flag similar certificate names instead of choosing one

never move files or change sharing. do not call a certificate valid without reading it.
```

**when**

second friday of the month at 16:30

**needs**

google drive connected with read only; access to the fablecrest equipment folder

what comes back looks like this (an example)

```
fablecrest equipment pdfs
workshop-press-certificate.pdf: changed thursday; viewing link
workshop-press-certificate-copy.pdf: changed friday; viewing link
two candidates to open for a validity review.
```

see also: [create a spreadsheet in google sheets](https://dusk.bot/integrations/google-sheets/create-a-google-sheet), [grok bot vs claude](https://dusk.bot/vs/grok-bot-vs-claude)

## what can go wrong

- **choose a version by what is inside it.** a filename alone cannot tell you which contract is current or approved.
- **want full-text matches in date order?** the bot has to sort them after the search.
- **more matches can follow.** finish reading them before saying a file is missing.

## permissions and asking first

dusk bot counts **Find file** as a read: it looks and changes nothing. a bot you allow only to read can use it.

the permissions Google Drive asks for to run it: `drive`, `drive.appdata`, `drive.file`, `drive.meet.readonly`.

## more a bot can do in Google Drive

- [export workspace file](https://dusk.bot/integrations/google-drive/export-google-workspace-file)
- [move a file](https://dusk.bot/integrations/google-drive/move-file)
- [upload file](https://dusk.bot/integrations/google-drive/upload-file)
- [create a folder](https://dusk.bot/integrations/google-drive/create-a-folder)
- [create permission](https://dusk.bot/integrations/google-drive/create-permission)

[everything a bot can do in Google Drive](https://dusk.bot/integrations/google-drive)

## mistakes people make

**searching all drive for "contract"**

start with the client folder and file type.

**choosing the newest filename**

use the modification date and the contents. filenames can mislead.

paste the folder link when two folders share a name. it saves a round of guessing.

## questions

### can it search one shared drive?

**yes, name the shared drive.** a link helps the bot choose the right one.

### what if i have forgotten the filename?

**use the clues you have.** a folder, file type or date can narrow the list. ask it to flag uncertain matches.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Drive toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/googledrive), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**an asana assistant for the work between tasks** find the work holding up the handoff.](https://dusk.bot/integrations/asana)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)
- [**a canva bot for finding assets and preparing exports** find the design. check the export.](https://dusk.bot/integrations/canva)
- [**a clickup bot that catches the timer still running** find the open timer before you total the week.](https://dusk.bot/integrations/clickup)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
