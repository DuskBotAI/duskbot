---
title: "Dropbox AI assistant for sorting a client delivery folder"
description: "Sort a Dropbox intake folder by destination, find revisions of a disputed delivery, and spot file requests that close before the handoff."
url: https://dusk.bot/integrations/dropbox
---

# a dropbox bot for files that arrive out of order

**a folder full of final files still leaves someone guessing which one to deliver.** point a dusk bot at your dropbox intake folder.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/dropbox#how-made)

give it the client folder names and ask for proposed moves in chat. it can also look up a file's revisions or pull the deadline from an open file request.

## what a bot can do in Dropbox

**use the whole path to identify the file.** two clients can submit a file with the same name. listing the folder gives you each location. reading revisions answers a different question about what happened to one file.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| List files in folder | read | inventory the files immediately inside the intake folder |
| List folder continue | read | finish the inventory when dropbox returns another page |
| Get file or folder metadata | read | confirm that a proposed destination path points to a folder |
| List file revisions | read | inspect earlier versions under one delivery path |
| List file requests | read | find requests owned by the connected account |
| Get file request details | read | read the status and deadline on one request |
| Move file or folder | change | move the chosen file to the exact approved destination |

composio, the connection service behind dusk bot's apps, lists **178 Dropbox actions** (version 20261116_00, read 20 november 2026 [3]). dusk bot treats 93 as reads, 2 as sends and 83 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like send team member welcome email.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [dropbox outages, day by day](https://dusk.bot/status/dropbox)

## connect Dropbox

1. open **Connected apps** in the sidebar.
2. pick Dropbox and sign in on Dropbox's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Dropbox.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**give it a real folder path and a filing rule.** name the intake folder, destination folders and how your filenames identify a client. start with the listing actions. review one proposed move against the actual file before enabling moves.

see also: [client onboarding](https://dusk.bot/use-cases/client-onboarding)

## routines to copy

**decide what counts as evidence for filing.** a client code at the start of a filename can be enough. a familiar first name usually isn't. for the revision routine, give the bot a specific delivery path.

### sort the intake tray

```
every weekday at noon, list the files directly inside my intake folder. continue to the end of the listing. match the client prefix to my destination list. give me source and destination paths in chat. set aside unknown prefixes and existing destination names. ask me before you change anything.
```

weekdays at 12:00 · a move list with ambiguous files held aside

### which revision did we deliver

```
every friday at 3, read the revision history for <delivery file path>. list revisions from this week with their ids and times. mark the newest one returned. if there were no changes, give me one line. don't restore any files.
```

fridays at 15:00 · a dated record for one delivery file

### requests near their deadline

```
each monday at 9, list my open dropbox file requests. look up the deadlines. bring me the requests due this week, earliest first, with the destination folder. put requests without a deadline in a separate count. leave every request open.
```

mondays at 09:00 · an intake calendar for the person collecting assets

see also: [dropbox inbox folder sort](https://dusk.bot/routines/dropbox-inbox-folder-sort)

## what it asks you first

**approve the path pair before allowing a move.** dropbox moves change files without a sending prompt. a read-only bot can prepare the filing plan. if you enable moves, keep the ask-first line and review each collision. renaming a file to make it fit can hide a second submission.

## what it cannot do

- **see the entire intake from the first results alone.** when dropbox offers a continuation cursor, more entries remain.
- **identify the chosen design from a revision timestamp.** the history tells you which file changed last. your approval record tells you which version the client accepted.
- **list another person's requests as yours.** the request listing covers the connected user's own requests. choose the account that collected the files.

## when the filenames give you nothing

**sort unmarked submissions with the person who received them.** if the same artwork appears under several names, the bot needs a delivery rule or an approval record. for a single disputed proof, opening the artwork with the client is the shorter job.

## what it looks like

an example from a studio intake.

before

```
veronica receives maple-cover.pdf and cover-final.pdf in the same intake folder. only the first has a known client prefix.
```

after the bot

```
maple-cover.pdf → maple/artwork/maple-cover.pdf
cover-final.pdf → hold. which client sent this cover?
```

an illustration with made-up names and numbers.

## questions

### can the bot sort dropbox without moving anything?

**yes. let it list folders and read metadata.** get a proposed source and destination for each file. unknown clients stay in the intake report.

### can i ask for previous versions of a whole folder?

**choose the file first.** the revision action takes a file path. list the folder to find its contents, then inspect the specific delivery.

## sources

1. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [composio, Dropbox toolkit (catalog version 20261116_00)](https://docs.composio.dev/toolkits/dropbox), checked 20 november 2026

## read next

- [**how do i connect google drive to claude?** ask for the current copy in drive.](https://dusk.bot/integrations/google-drive)
- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)
- [**how do i use an ai file organizer on my computer?** two receipts, one proposed filename.](https://dusk.bot/use-cases/file-organizer)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
