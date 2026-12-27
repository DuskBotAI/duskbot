---
title: "Export Google Docs, Sheets or Slides with AI"
description: "Get a PDF, Word or other portable copy of a Google Workspace file. Choose the source and format, with a 10 MB limit on exported content."
url: https://dusk.bot/integrations/google-drive/export-google-workspace-file
---

# get a portable copy of a google workspace file

**take a copy without sharing the live original.** a bot can export google docs, sheets, slides and other supported workspace files into a format you choose.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-drive/export-google-workspace-file#how-made)

give it the file link and say 'pdf' or 'word'. google caps exported content at 10 mb. dusk requires read and write access for this export.

## where it helps

- give an offline editor a docx copy of your google doc
- take a pdf presentation to a venue
- make an xlsx copy for someone who uses excel
- get a plain-text document copy for a separate reading task

## the short version

**give the editor a word file, or take a pdf to the venue.** paste the original's link or ask the bot to find it. name the format you need.

- docs can become docx or pdf
- sheets can become xlsx or csv
- slides can become pptx or pdf
- drawings also support export

start from workspace content. uploaded photos and pdfs need a different conversion route. open the result before handing it over.

## step by step

1. connect google drive with **read and write** for export
2. paste the workspace file link and name the format
3. ask to see the source title and format before each export if you want a preview
4. open the returned copy; pause the routine when rehearsals end

## send this to your bot

paste this into a chat with your bot

```
every sunday at 7, read the linked google document for northmere choir’s current rehearsal notes. export it as docx only if the notes changed since the last copy. ask me before exporting; show the source title and format. return the file here. report size failures clearly. never share the original, email the copy or change the notes.
```

**when**

sundays at 19:00

**needs**

google drive connected; read and write for workspace export

what comes back looks like this (an example)

```
northmere choir rehearsal notes
copy: rehearsal-notes.docx
ready to open here, then edit offline.
```

## what can go wrong

- **10 mb is the export ceiling.** a bigger result can fail rather than return a complete file.
- **formats depend on the source.** a slide deck cannot become a spreadsheet.
- **drive storage is broader than workspace export.** this action is not a converter for every uploaded file.

## permissions and asking first

dusk bot counts **Export Google Workspace file** as a change: it alters something in Google Drive, and the sending setting does not cover it. a bot you allow only to read can never call it.

the permissions Google Drive asks for to run it: `drive`, `drive.file`, `drive.meet.readonly`, `drive.readonly`.

## more a bot can do in Google Drive

- [find file](https://dusk.bot/integrations/google-drive/find-file)
- [move a file](https://dusk.bot/integrations/google-drive/move-file)
- [upload file](https://dusk.bot/integrations/google-drive/upload-file)
- [create a folder](https://dusk.bot/integrations/google-drive/create-a-folder)
- [create permission](https://dusk.bot/integrations/google-drive/create-permission)

[everything a bot can do in Google Drive](https://dusk.bot/integrations/google-drive)

## mistakes people make

**asking it to convert an uploaded pdf**

start from a supported google workspace original.

**sending the copy without opening it**

open the copy and look at its layout before passing it on.

say what the recipient needs to do: read a pdf, or edit a word file.

## questions

### why does it need write access just to make a copy?

**dusk treats export as a change.** read only cannot call it. allow this exact action rather than unrelated drive edits.

### does exporting give someone access to the original?

**you get a copy; the original stays private.** export returns file content without changing sharing permissions. sending that copy is a separate job.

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
