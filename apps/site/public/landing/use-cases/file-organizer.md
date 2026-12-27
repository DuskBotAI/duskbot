---
title: "AI file organizer for sorting and renaming documents by content"
description: "Copy a prompt to sort documents by content. See a folder before and after, including two receipts that would otherwise get the same filename."
url: https://dusk.bot/use-cases/file-organizer
---

# how do i use an ai file organizer on my computer?

an ai file organizer can suggest a filename and folder based on what a document says. the dusk bot desktop app costs $0 for personal use or $12 a month for work. [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/use-cases/file-organizer#how-made)

back up one folder first. switch to **Ask for approval**. [2] ask for the old path, proposed path and reason for each move before approving it.

## the routine

**make a backup outside the folder you plan to sort.** open a few files from that copy before you start.

a new bot starts on **Full access**, which allows file changes without asking. select **Ask for approval** before giving the bot your project folder. [1] [2] it can still read files, but it needs your permission to run commands or change files.

paste this into a chat with your bot

```
every friday at 5 pm, review only the loose files in this project folder. post a plan here without changing anything.

- receipts/ for proof of payment. use the payment date and seller to suggest a name like yyyy-mm-dd-seller.
- references/ for style guides and reference notes.
- working/ for unfinished drafts.

show each old path, proposed path and one detail from the file that explains the move. keep the extension.

flag destinations that already exist or appear twice in your plan. list unclear or unreadable files separately. skip shortcuts, hidden files and folders managed by apps. never move, rename, overwrite or delete files in this routine.
```

**when**

fridays at 5 pm. to try it now, choose **Run now** in the bot’s side panel. [3]

**needs**

a bot running on your computer. no connected app or [screen control](https://dusk.bot/ai-agent-that-controls-your-computer) needed.

what comes back looks like this (an example, not a real inbox)

```
cedar/  proposed moves

notes.txt → references/notes.txt
  lists approved fonts and colors
copy.txt → working/copy.txt
  starts with “first draft”

hold for review

scan-1.pdf and scan-2.pdf → receipts/2026-12-04-talvo.pdf
  both show a payment to talvo on 4 december 2026
  scan-1 says receipt 81, scan-2 says receipt 82
final-final.pdf
  unclear whether this is a draft or a reference

no files changed.
```

see also: [add table in excel](https://dusk.bot/integrations/excel/add-table), [search workbook files in excel](https://dusk.bot/integrations/excel/search-drive-files), [dropbox inbox folder sort](https://dusk.bot/routines/dropbox-inbox-folder-sort)

## what if two files get the same name?

**leave both files in place if the proposed folder and filename match.** in the example, the receipts folder is empty. you’d miss the conflict if you only looked there.

open the two talvo receipts. the seller and date match, but the receipt numbers differ. ask the bot to add each receipt number to its filename and show you the revised paths. a matching name alone is no reason to delete a file.

## how do i approve only the moves i want?

**send a separate reply with only the moves you want.** compare each proposed name with the document, then paste the rows you chose below these instructions.

```
apply the moves below once.
stop if a source has changed
or a destination exists.
never overwrite or delete.
list each completed move
here with both paths.
```

compare the [approval request](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) with your list before choosing **Allow**. **Auto-accept edits** lets the bot change files without asking. [2]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

the top setting controls file changes. here the bot needs approval to rename or move a file.

## which files can an ai document organizer read?

**dusk bot accepts documents, spreadsheets, pictures and screenshots through Attach files.** [1] some scans may be unreadable.

try one pdf first. ask for the seller, payment date and receipt number. compare the answer with the original. if the bot gives you a due date instead of a payment date, leave the file where it is.

## the guard rails

- **start with one project.** point the bot at that folder instead of its own workspace. [1] shortcuts can lead outside the folder, so leave them out.
- **preserve links.** moving or renaming a file can break a link from another document or app. keep the source address with [files saved from the web](https://dusk.bot/use-cases/web-scraping).
- **use the backup for recovery.** compare the completed moves with your plan. if one went wrong, use its old path to find the original in your backup. don’t count on automatic undo.

## what does the folder look like before and after?

**celia moves three files and leaves two in place.** another document links to `copy.txt`, so she skips that move. `final-final.pdf` can wait until she knows what it is.

cedar before review

```
cedar/
  scan-1.pdf
  scan-2.pdf
  notes.txt
  copy.txt
  final-final.pdf
  receipts/
  references/
  working/
```

after the three approved moves

```
cedar/
  receipts/
    2026-12-04-talvo-81.pdf
    2026-12-04-talvo-82.pdf
  references/
    notes.txt
  working/
  copy.txt
  final-final.pdf
```

an illustration with made-up names and numbers.

## which ai file organizer should i use?

**use dusk bot for a scheduled review in chat.** if you want new downloads filed as they arrive, choose namequick.

| app | when to use it | cost |
| --- | --- | --- |
| dusk bot [3] [5] | review a folder on your computer each friday and reply with the moves you want. | $0 for personal use or $12 a month for a work license. paid ai usage is separate. |
| ai file sorter [6] | preview a batch of moves with an undo option. on a mac you need apple silicon and macos 26 or later. | $0 with a local model. |
| namequick [7] | watch a folder on mac or windows and file new arrivals by rule while the app runs. | $12 a month for 500 renames on the managed plan. |

see also: [obsidian](https://dusk.bot/integrations/obsidian)

## questions

### will dusk bot organize files on my laptop while it sleeps?

**no. local routines need your laptop awake and dusk bot open.** if you’re less than 12 hours late, dusk bot runs the missed review once. if you return on monday after missing friday’s review, choose **Run now**. [3]

dusk cloud gets a read-only copy of a folder you share. it can’t move the originals on your laptop. [8]

### can i organize private files without sending them to an ai provider?

**yes. run ollama or lm studio and choose Use a local model in dusk bot.** [9] if you choose a cloud model, your messages and whatever the bot reads from your files go directly to your ai provider, even when the files live on your computer. [10]

### how do i find a file after ai renames it?

**search for the old filename in dusk bot with `cmd k` or `ctrl k`.** that searches your chats. [4] if the bot listed both paths, the same line tells you where to look. use your computer’s file search to look across the desktop.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: a bot’s computer](https://dusk.bot/docs/computer)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [dusk bot docs: searching chats](https://dusk.bot/docs/bots)
5. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
6. [AI File Sorter features and system requirements](https://filesorter.app/), checked 28 december 2026
7. [NameQuick watched folders, rules and pricing](https://www.namequick.app/ai-file-organizer), checked 28 december 2026
8. [dusk bot docs: sharing folders with dusk cloud](https://dusk.bot/docs/dusk-cloud)
9. [dusk bot docs: choosing a local model](https://dusk.bot/docs/getting-started)
10. [dusk bot docs: privacy and data](https://dusk.bot/docs/privacy-and-data)

## read next

- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)
- [**a dropbox bot for files that arrive out of order** settle the destination before moving the file.](https://dusk.bot/integrations/dropbox)
- [**how do i connect google drive to claude?** ask for the current copy in drive.](https://dusk.bot/integrations/google-drive)
- [**put a new google drive folder in the right place** a new folder with a known parent.](https://dusk.bot/integrations/google-drive/create-a-folder)
- [**move the exact drive file into its agreed folder** the right file, moved to the agreed folder.](https://dusk.bot/integrations/google-drive/move-file)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
