---
title: "Create Google Drive folders with AI in the right parent"
description: "Put each new project in the right Google Drive folder. Give a bot the parent link, preview the name and get the new folder link back."
url: https://dusk.bot/integrations/google-drive/create-a-folder
---

# put a new google drive folder in the right place

**put the new project where you'll actually find it.** your bot can create a google drive folder inside an existing parent.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-drive/create-a-folder#how-made)

paste the parent link when names repeat; a name alone picks the first match. missing parents need separate creation. ask for a name and location preview before this write, then get the new folder link back.

## where it helps

- **start a client project.** prepare an empty destination under the confirmed client folder.
- **keep deliveries apart.** add a dated folder beneath the production folder you already use.
- **make room for approved photos.** create the child folder while leaving originals alone.

## the short version

**start the filing structure from the top.** give the folder a name and an existing parent by exact name or link. the bot finds the parent, then creates the child inside it.

a nested structure takes separate steps: locate or create each parent before its child. missing parents won't appear automatically. the new folder starts empty; moving documents and changing sharing are separate jobs.

## step by step

1. **keep the action list small.** connect drive with read and write for finding and creating folders.
2. **give the parent link.** ask the bot to show where it leads before creation.
3. **preview spelling and location.** name each child and say to wait before creating it.
4. **open the child in drive.** look at its parent folder. pause the routine when project intake ends.

## send this to your bot

paste this into a chat with your bot

```
on the first monday of each month at 9, read new project briefs added last month to the shorelark commissions intake folder. use only confirmed projects that don't yet list a project folder.

open the commissions parent from its saved link. show proposed child names here and ask me before creating them. return links to the folders you make. if a brief already lists a folder, skip it. never choose a parent by name alone, move files or change sharing.
```

**when**

first monday of the month at 9:00

**needs**

access to project briefs; google drive read and write for finding and creating folders

what comes back looks like this (an example)

```
shorelark commissions
parent: commissions, found from its link
proposed child: matilde garden commission

folder preview ready for review.
```

see also: [file organizer](https://dusk.bot/use-cases/file-organizer), [create a spreadsheet in google sheets](https://dusk.bot/integrations/google-sheets/create-a-google-sheet)

## what can go wrong

- **repeated names choose the first match.** use a parent link when the location matters.
- **parents must exist first.** a nested path takes separate lookups or creation, top level first.
- **a new destination stays empty.** leave moves and sharing outside this setup bot's actions.

## permissions and asking first

dusk bot counts **Create a folder** as a change: it alters something in Google Drive, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Drive asks for to run it: `drive`, `drive.file`.

## more a bot can do in Google Drive

- [move a file](https://dusk.bot/integrations/google-drive/move-file)
- [create permission](https://dusk.bot/integrations/google-drive/create-permission)
- [export workspace file](https://dusk.bot/integrations/google-drive/export-google-workspace-file)
- [find file](https://dusk.bot/integrations/google-drive/find-file)
- [upload file](https://dusk.bot/integrations/google-drive/upload-file)

[everything a bot can do in Google Drive](https://dusk.bot/integrations/google-drive)

## mistakes people make

**trusting the name "projects"**

many folders share that name. a link tells the bot which parent you mean.

**asking for a deep path in one jump**

create the top parent first, then its child. missing parents stop the job.

send the parent link with the folder name. two small details prevent a long hunt later.

## questions

### can it create a whole nested folder path at once?

**not in one go.** each parent must exist before its child. the bot works down the structure one level at a time.

### what if two folders have the same parent name?

**a name alone picks the first match.** paste the right parent link and ask the bot to show that location before creation.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: computer permissions](https://dusk.bot/docs/computer)
4. [composio, Google Drive toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/googledrive), checked 12 november 2026

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**make a separate google calendar for one project** give the project its own calendar.](https://dusk.bot/integrations/google-calendar/create-a-new-calendar)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**an asana assistant for the work between tasks** find the work holding up the handoff.](https://dusk.bot/integrations/asana)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)
- [**a canva bot for finding assets and preparing exports** find the design. check the export.](https://dusk.bot/integrations/canva)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
