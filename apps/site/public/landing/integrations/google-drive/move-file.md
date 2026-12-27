---
title: "Move Google Drive files with AI to a chosen folder"
description: "Move a Google Drive file into the right folder after checking both links. See shared-drive limits and how to request a review before moving it."
url: https://dusk.bot/integrations/google-drive/move-file
---

# move the exact drive file into its agreed folder

**put the signed agreement where the team will look for it.** give the bot the google drive file and destination folder.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-drive/move-file#how-made)

it removes the old folder placement and adds the new one, leaving one copy. moves skip sending approval, so tell it to show the proposed move and ask before acting.

## what it does

**give it the file link and the folder link. that's the whole handoff.** if you only know the name, ask for candidates first. the action finds the current folder itself.

a drive file lives in one folder at a time. use a shortcut for another placement. shared-drive roles and rules can block a move, even with the right file and destination.

## when you would use it

- file a signed agreement in its chosen project folder
- move a finished photography brief out of intake
- return a misfiled document to the folder its owner confirmed
- move a shared-drive file after checking your role and destination

## try it

paste this into a chat with your bot

```
at 11:30 on the last wednesday of each month, inspect my google drive contract intake folder. find signed agreement files added this month. match each to an existing project folder using the project name in its filename. show each file, current folder and proposed destination here.

ask me before you change anything. move only the files i approve, then return their new folder links. leave unclear matches alone. never rename, delete or copy files. stop if shared-drive rules block a move.
```

**when**

last wednesday of the month at 11:30

**needs**

google drive with read and write; allow file lookups and moves only

what comes back looks like this (an example)

```
move proposal
- lucy, windlass studio: signed agreement
- from: contract intake
- to: windlass studio signed agreements
move this agreement to the project folder?
```

see also: [create a spreadsheet in google sheets](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)

## set it up

1. connect google drive. allow read and write for moves and the lookups they need.
2. give the file and destination links. ask the bot to show the current folder.
3. review the proposed move before agreeing. sending settings do not cover folder moves.
4. open the new folder after your first move. **Pause** the routine when destination names need work.

see also: [dropbox inbox folder sort](https://dusk.bot/routines/dropbox-inbox-folder-sort)

## how dusk bot handles it

dusk bot counts **Move File** as a change: it alters something in Google Drive, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Drive asks for to run it: `drive`, `drive.file`, `drive.appdata`, `drive.metadata`.

## where it stops

- **a move leaves one folder placement.** use a shortcut if people need to find the file in two folders.
- **shared drives have their own rules.** your role there decides which moves you can make.
- **keep own-drive folders out of shared-drive moves.** drive cannot move a folder from your own drive into a shared drive. stop rather than retry.

## more a bot can do in Google Drive

- [find file](https://dusk.bot/integrations/google-drive/find-file)
- [create a folder](https://dusk.bot/integrations/google-drive/create-a-folder)
- [export workspace file](https://dusk.bot/integrations/google-drive/export-google-workspace-file)
- [upload file](https://dusk.bot/integrations/google-drive/upload-file)
- [create permission](https://dusk.bot/integrations/google-drive/create-permission)

[everything a bot can do in Google Drive](https://dusk.bot/integrations/google-drive)

## quick checklist

- the file link points to the signed copy
- the project folder already exists and matches
- the move has your agreement
- the saved location matches the proposal

## mistakes people make

**moving the first file with a matching name**

compare the file link and current folder before choosing.

**expecting a move to leave a copy behind**

ask for a shortcut when two folders need an entry.

## questions

### do i have to tell it which folder to remove the file from?

**no.** give the destination. the action checks and removes the old folder placement itself.

### can it keep the same file in both folders?

**use a shortcut for that.** a drive file has one parent folder. moving replaces that placement.

### will the move wait for an approval card?

**put the ask-first step in your instruction.** file moves sit outside sending approval. the routine above asks before moving.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Google Drive toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/googledrive), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how do i use an ai file organizer on my computer?** two receipts, one proposed filename.](https://dusk.bot/use-cases/file-organizer)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**an asana assistant for the work between tasks** find the work holding up the handoff.](https://dusk.bot/integrations/asana)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)
- [**a canva bot for finding assets and preparing exports** find the design. check the export.](https://dusk.bot/integrations/canva)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
