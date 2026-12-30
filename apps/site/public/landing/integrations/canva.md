---
title: "Canva AI assistant for design files, assets and exports"
description: "Find the right Canva design, see its export formats and follow the finished file. Copy routines for handoffs and asset naming with dusk bot."
url: https://dusk.bot/integrations/canva
---

# a canva bot for finding assets and preparing exports

**let the bot find the files before you open ten canva tabs.** it can inspect designs, organise assets and start exports using your chosen ai.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/canva#how-made)

that helps with a handoff, not individual canvas edits. give it one folder or design and a clear result. you still decide whether the artwork is ready to leave.

## what a bot can do in Canva

**find the file that goes to the printer before opening ten tabs.** get design titles, available formats and the assets behind the handoff. the actions below also cover uploads and asset updates within the limits you choose.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List User Designs | read | list the launch designs so you can pick the right version |
| List folder items by type with sorting | read | see what is actually in the handoff folder |
| Fetch design metadata and access information | read | read the design’s name and access details before export |
| Get design export formats | read | find whether this design can become the file the printer needs |
| Start design export job | send: emails wait for your yes, the rest can go out alone | start the export you chose |
| Get design export job result | read | wait for the export result to say the file is ready |
| Retrieve asset metadata by id | read | read an asset’s details before renaming it |
| Update asset s name and tags by id | change | rename and tag assets using your agreed naming rules |
| Create Asset Upload Job | change | upload the asset you want in the campaign |
| Fetch asset upload job status | read | wait for the upload to finish before using the asset |

composio, the connection service behind dusk bot's apps, lists **53 Canva actions** (version 20261101_00, read 12 november 2026 [4]). dusk bot treats 27 as reads, 8 as sends and 18 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like post designs designid comments.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [claude connectors](https://dusk.bot/guides/claude-connectors)

## connect Canva

1. open **Connected apps** in the sidebar.
2. pick Canva and sign in on Canva's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Canva.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**get the inventory right before handing over the file.** connect canva in **connected apps** and sign in on canva’s page. give the design-operations bot a folder or design reference.

start with an inventory. once the titles match, allow the export or asset actions the handoff needs.

see also: [ai design agents](https://dusk.bot/guides/ai-design-agent)

## routines to copy

**repeat the handoff without repeating the hunt.** list the folder, resolve unclear versions and get the chosen exports ready. creative approval stays with you.

### campaign design index

```
every tuesday at 2, list designs in my launch folder in canva. give their titles here and links only when canva returns them. keep fetching results until none remain. flag titles that leave the intended version unclear. never rename or move items.
```

tuesdays at 14:00 · design titles with unclear versions flagged

### export readiness

```
each thursday at 11, inspect designs in my ready for handoff folder in canva. list their available export formats and propose files to export here. ask me before you start an export. use only post exports for starting jobs. wait for each agreed export result to say it finished before calling the file ready. do not post comments or publish anything.
```

thursdays at 11:00 · available formats, then finished export results after your agreement

### asset naming proposals

```
on the first friday each month at 1, inspect assets in my campaign assets folder in canva. compare their names and tags with the naming guide in my project folder. propose renames here, showing current and proposed names. never update tags, move assets or delete anything.
```

first friday of the month at 13:00 · a rename proposal against your written naming guide

## what it asks you first

**one of canva's two export actions counts as a send. the other doesn't.** limit the bot to post exports, or keep "ask me before you start an export" in the routine. a daily sending amount skips individual approvals. canva comments use sending controls too. [3]

a new bot starts on **Full access**, where comments can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

asset renames, moves and upload jobs do not automatically ask. keep an inventory bot on inspection actions; tell a writer to ask before making those changes. preparing an export leaves commenting, sharing and publishing as separate jobs.

see also: [canva outages, day by day](https://dusk.bot/status/canva)

## what it cannot do

- **edit any canvas element you point at.** this action list covers designs, jobs, assets, folders and comments. it has no general action for rewriting individual elements.
- **promise every export format.** read the design’s available formats before choosing a file.
- **start from a canva change event.** canva has no events here. use a schedule and an awake computer, or dusk cloud.

## follow the export through to the finished file

**wait for the export result to say the file is ready.** starting the job and getting its result take separate actions. ask for both. follow uploads through to completion too.

if the handoff belongs in [google drive](https://dusk.bot/integrations/google-drive), connect drive separately and name the folder. the printer should get a file, not another search job.

## keep creative approval beside the brief

**bring the chosen design back to the brief.** the bot can find files and suggest names. you still decide whether the artwork says the right thing.

[figma handoffs](https://dusk.bot/integrations/figma) use different actions. read that list before planning the same job there. start [social posting](https://dusk.bot/use-cases/social-media-posting) after choosing what is ready.

## what it looks like

an invented handoff example

before

```
tavish has three designs named launch final. nobody knows which file should go to the printer.
```

after the bot

```
the bot lists all three titles and their available formats before starting the chosen export. tavish picks the one that goes to the printer in ten seconds, not ten tabs.
```

an illustration with made-up names and numbers.

## mistakes people make

**calling an export ready when it starts**

read the separate export result before promising the file.

**using “final” as the only version rule**

name a ready-for-handoff folder and keep uncertain versions out.

## questions

### can chatgpt or claude work with my canva designs?

**yes, through the listed canva actions.** choose the bot’s ai and connect canva. it cannot do everything available in the canvas editor.

### can it automatically export a set of designs?

**it can start exports and follow their results.** name the designs and choose from their available formats. the send-type export waits for you once the bot is on **Ask every time**. the other export action never does, so say "ask me first". [3]

### do canva routines keep running when my laptop closes?

**local routines stop when it sleeps or dusk closes.** dusk cloud keeps the bot on a running machine while your computer is off.

## sources

1. [dusk bot docs: apps and files](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routine schedules](https://dusk.bot/docs/routines)
3. [dusk bot docs: permissions and sending](https://dusk.bot/docs/computer)
4. [composio, Canva toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/canva), checked 12 november 2026

## read next

- [**can claude generate images?** from svg code to a png you can use.](https://dusk.bot/guides/can-claude-generate-images)
- [**how do i make a flyer with chatgpt?** make the flyer. proof it on paper.](https://dusk.bot/guides/chatgpt-flyer)
- [**do i need claude design or a claude design skill?** a canvas to edit or rules to reuse.](https://dusk.bot/guides/claude-design-skill)
- [**how can ai triage a customer support inbox in zendesk?** see which reply is due first.](https://dusk.bot/use-cases/customer-support-inbox)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
