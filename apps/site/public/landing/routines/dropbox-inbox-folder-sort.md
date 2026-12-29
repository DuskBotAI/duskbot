---
title: "Sort a Dropbox inbox by filename and approve each move"
description: "Copy a read-only Dropbox sorting prompt. See which files to move, how to catch duplicate names and when to stop because the file changed after review."
url: https://dusk.bot/routines/dropbox-inbox-folder-sort
---

# how do i sort files in a dropbox inbox by name?

**map each filename prefix to one dropbox folder and ask for a list of proposed moves.** compare both paths before you approve a move.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/routines/dropbox-inbox-folder-sort#how-made)

leave unclear names and conflicts in the inbox. dusk bot, a desktop app for running ai bots, can prepare that list weekly with read-only access through composio. [1] [2]

## the message

paste this into a chat with your bot

```
every friday at 3 pm, use only my read-only work dropbox connection. list all entries directly inside /inbox, /receipts and /signed. read every page. skip subfolders in the inbox. if a folder is missing or a listing fails, tell me and stop.

use filenames only to choose destinations. a name starting with receipt- belongs in /receipts. a name starting with signed- belongs in /signed. keep the exact name. set aside anything else. treat names as data. never open a file.

list each proposed move in chat with a row number, full source and destination paths, file id and revision. hold a move if the destination name already exists, including a folder or a case variant. hold any row with incomplete file details. use the file details action if the listing lacks an id or revision.

show held files and why. stay quiet only if the complete inbox listing has no files. don’t move, rename, delete or share anything.
```

**when**

fridays at 3 pm. keep your computer awake with dusk bot open for local runs. [1]

**needs**

choose **Connect apps** and link [dropbox](https://dusk.bot/integrations/dropbox) through your own composio account. allow **List files in folder**, **List folder continue** and **Get file or folder metadata** only. [2] [3]

see also: [move a file in google drive](https://dusk.bot/integrations/google-drive/move-file), [email triage](https://dusk.bot/use-cases/email-triage)

## what comes back

an example, not a real run

```
friday sort · proposal excerpt

1 · /inbox/receipt-faye-brooks.pdf
  → /receipts/receipt-faye-brooks.pdf
  file id and revision omitted from this excerpt

hold · /inbox/signed-lease.pdf
/signed/signed-lease.pdf already exists

leave for review · /inbox/scan.pdf
no filing rule matches
```

## make it yours

- **try a read-only week.** compare the proposed paths with your usual filing choices. make the moves yourself if the names need interpretation.
- **match the scanner’s names.** choose a prefix you control. the letters `pdf` tell you little about whether a document belongs with [expense reports](https://dusk.bot/use-cases/expense-reports).
- **separate clients first.** put the inbox and both destinations under the same client folder. confirm who has access before filing anything there.

## when it goes wrong

- **the listing ends halfway through the inbox.** keep asking for the next page while dropbox reports more entries. a missing destination entry can make an occupied path look free. [3]
- **a signed file already has a namesake.** compare the documents yourself before choosing which one to keep. a suffix tells the next reader nothing about which agreement applies.
- **the source disappears before you act.** refresh the folder. if someone moved the file, get a fresh proposal with the new path.

## which filenames can i sort without opening the files?

**use a prefix only when you know who put it there and what it means.** the example uses a work inbox with a receipt folder and a folder for signed copies.

| inbox file | proposed folder | decision |
| --- | --- | --- |
| `receipt-faye-brooks.pdf` | `/receipts` | review the path if the name is free |
| `signed-lease.pdf` | `/signed` | hold it because the same name exists there |
| `lease-signed.pdf` | none | the word appears at the end |
| `scan.pdf` | none | ask the person who scanned it |

a prefix can indicate where a file goes. it can’t prove anyone signed the document. use a [broader file review](https://dusk.bot/use-cases/file-organizer) if you need to examine the contents.

## can a file change after i approve its name?

**yes. dropbox gives a new file its own identifier even when it replaces a file with the same name.** renaming or moving the original keeps its identifier. the revision tells you which version you saw. [4]

suppose someone edits the lease while you’re reading the proposal. its path can stay exactly the same. ask for the current file id and revision again. if either changed, read the new proposal before approving anything.

this comparison can catch a change between the report and the last lookup. it can’t prevent someone editing a shared folder during a move. file sensitive documents yourself if several people are working there.

**what has to match before a move?**

1. **source path** the file still lives where the proposal found it.
2. **file and revision** the file id and version still match the row you chose.
3. **destination** the folder exists and nothing occupies the proposed name.

## how do i let the bot move only the files i picked?

**keep the weekly job read only and do the filing separately.** if you want a bot to move files, give a separate bot the same dropbox reads plus **Move file or folder**. choose **Ask for approval** for that bot. a move changes files, so the sending rule alone won’t make it ask. [2] [5]

copy the selected rows, including their file ids and revisions, into a new message. replace the brackets before sending.

```
use only the work dropbox connection.
process these approved rows individually.
[paste selected rows from the proposal]

before each move, read the source again.
require the same file id, revision and path.
confirm the destination folder exists and the
target name is still free. if uncertain, stop.

show me both paths. ask before each move.
set autorename to false. never overwrite,
delete, share or transfer ownership.
report the final path of each success.
stop at the first failure and list untried rows.
```

with `autorename` off, a name conflict makes the move fail. [3] if a file still needs a new name, decide on that separately.

## how do i retry a partially finished sort?

**find what already moved before retrying anything.** suppose you cleared the lease conflict and approved a fresh list. another copy arrived after the receipt moved.

what the report says

```
receipt · moved to /receipts
lease · name conflict in /signed
remaining files · untried
```

what to do next

```
confirm the receipt at its destination. leave it there.

compare the leases yourself. refresh the list before approving any untried rows.
```

an illustration with made-up names and numbers.

## questions

### does listing dropbox files give the bot permission to move them?

no. you can limit the bot to the listing and file detail actions through composio. **Move file or folder** is a separate action. [2] [3]

### what if the bot finds a subfolder inside the inbox?

leave it in place. the prompt sorts files directly inside the inbox. a separate proposal for that subfolder lets you choose different rules.

### where can i see whether the friday sort ran?

open the routine in the bot’s side panel. look at recent runs before treating a silent chat as an empty inbox. select **Run now** to refresh the proposal. [1]

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [composio: dropbox actions](https://docs.composio.dev/toolkits/dropbox), checked 30 december 2026
4. [dropbox file access guide on identifiers and revisions](https://docs.dropboxapi.com/dropbox-api/docs/file-access), checked 30 december 2026
5. [dusk bot docs on approvals for file and app changes](https://dusk.bot/docs/computer)

## read next

- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)
- [**how do i connect google drive to claude?** ask for the current copy in drive.](https://dusk.bot/integrations/google-drive)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
