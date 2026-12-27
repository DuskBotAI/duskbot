---
title: "AI file organizer for sorting documents into folders"
description: "Sort one project folder with an AI file organizer. Get proposed filenames, destinations and reasons, then choose which moves to make after backing up."
url: https://dusk.bot/use-cases/file-organizer
---

# ai file organizer for sorting one project folder

**an ai file organizer can sort documents by their contents and show you where each one belongs.** give a local dusk bot one project folder.

by [the dusk bot team](https://dusk.bot/about) · checked 20 november 2026 · [how we made this](https://dusk.bot/use-cases/file-organizer#how-made)

ask for the old path, proposed path and reason for each move. open your backup, then approve specific moves. leave anything the bot can't identify where it is.

## the routine

**get a move list you can read before anything moves.** make a separate copy yourself and open a few files from it. then give a local bot the project folder, on ask for approval.

paste this into a chat with your bot

```
every friday at 5pm, inspect only the project folder i gave you. propose a tidy-up here.

- list the current path, proposed path and reason for each move
- group receipts under receipts, reference material under references and unfinished work under working
- suggest clearer names only when the contents justify them
- keep file extensions unchanged

leave ambiguous files, shortcuts, hidden files and app-managed folders alone. flag name collisions. never delete, deduplicate or move anything. finish with the proposed plan.
```

**when**

fridays at 17:00 for inspection; specific approved moves follow separately

**needs**

a local bot, one project folder and a separately tested backup; no connected app

what comes back looks like this (an example, not a real inbox)

```
cedar project: proposed moves
receipt-talvo.pdf -> receipts/receipt-talvo.pdf | contents show a receipt
cedar-style-notes.txt -> references/cedar-style-notes.txt | reference notes
unfinished-copy.txt -> working/unfinished-copy.txt | marked unfinished

left alone: final-final.pdf; purpose unclear
collision: references/cedar-logo.png already exists

no files moved. confirm the backup and choose which moves to apply.
```

## give it one folder with rules you understand

**give every destination a job.** name a project folder and explain what belongs under receipts, references and working. an old draft might still be a useful reference. "make it neat" leaves those choices to the bot.

point the bot at the project folder itself, not its own workspace. [1] the [computer-use overview](https://dusk.bot/ai-agent-that-controls-your-computer) explains the setup; a folder plan needs no screen control.

## keep a way back to the originals

**keep a separate copy you have actually opened.** the move list tells you what changed; the backup gives you the original files. use a separate folder or your normal backup method, rather than relying on automatic undo.

begin on ask for approval. auto-accept edits permits file changes; use that only once you trust the scope. [2] the [computer safety guide](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) explains the settings.

## get the awkward files back as questions

**let the bot sort the clear cases and bring you the rest.** files called invoice can belong to different customers. have it flag uncertainty rather than force a category.

shortcuts can point outside the folder, and renaming can break links in another document or app. leave app-managed material outside the job and compare completed changes with the plan.

for collected web material, [web scraping](https://dusk.bot/use-cases/web-scraping) explains keeping the source information with the files.

## the guard rails

- **keep a working backup.** open a few files in a separate copy before approving moves or renames.
- **make the schedule inspection only.** on ask for approval, let the bot propose named operations for you to choose.
- **keep originals safe at the destination.** stop if a path changed or a file already exists. never overwrite, delete or deduplicate.

## try it in 2 minutes

1. make a separate copy of one folder and open a few files in it
2. give a local bot that project folder
3. ask for a move plan with no changes
4. compare one proposed move with the actual file
5. copy the exact moves you approve from the plan into a reply. the bot works from that reply and lists only completed moves.

ask for the current path, new path and reason. you should be able to follow the move without guessing.

## what it looks like

invented example: celia reviews a folder plan.

before

```
a receipt, reference notes and an unfinished draft sit loose. final-final.pdf gives no clear clue about its purpose.
```

after the bot

```
the plan gives the three clear files destinations. final-final.pdf stays put. an existing logo would collide, so that move is flagged. celia gets a short list of moves she can choose.
```

an illustration with made-up names and numbers.

## mistakes people make

**starting with the whole home folder**

choose one project you understand and define its destination folders.

**deleting files because the names look duplicated**

keep them. deciding whether they are duplicates is a separate job.

**approving a plan after the files changed**

compare the paths again and stop at any mismatch.

## before allowing a move

- the backup opens correctly
- the current and destination paths match the plan
- the destination does not already hold a file
- unclear and app-managed files remain outside the move list

## questions

### can it organise one folder without touching everything?

**give it that project folder and name the boundary.** exclude other folders, ask for an inspection-only plan and compare the proposed paths with the files before approving.

### can it rename files from their contents?

**ask for proposed names first.** keep extensions and leave unclear files unchanged. the bot may not be able to read every file type.

### is there an undo button for a bad tidy-up?

**keep the backup as your way back.** do not rely on an undo button. the completed operation list tells you which originals to recover.

### can i find a document again after the bot sorts it?

**ask for the final paths in chat.** once the moves are done, search your chats for a filename with `cmd k` or `ctrl k`. that finds the bot's filing note. use your computer's file search if you need to search the whole desktop. [4]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: a bot’s computer](https://dusk.bot/docs/computer)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [dusk bot docs: searching chats](https://dusk.bot/docs/bots)

## read next

- [**an ai agent that controls a computer for you** a first task on a bot's own desktop.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**is it safe to let ai control your computer?** what can go wrong, and the limits that help.](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)
- [**ask a bot to read web pages into a table** chosen fields, with the source beside them.](https://dusk.bot/use-cases/web-scraping)
- [**claude code for non-developers: start with one folder** start with a result you can inspect.](https://dusk.bot/guides/claude-code-for-non-developers)
- [**a dropbox bot for files that arrive out of order** settle the destination before moving the file.](https://dusk.bot/integrations/dropbox)
- [**a google drive assistant that finds the right file** find the file, then decide what moves.](https://dusk.bot/integrations/google-drive)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
