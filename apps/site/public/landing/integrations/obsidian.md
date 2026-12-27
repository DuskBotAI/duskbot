---
title: "Obsidian AI assistant for a local markdown vault"
description: "Give a local bot in dusk bot your Obsidian vault as its project folder. Review markdown notes, plan changes and open the bot’s own memory in Obsidian."
url: https://dusk.bot/integrations/obsidian
---

# an obsidian helper that works with your note files

**your unanswered questions are scattered across notes you keep reopening.**

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · [how we made this](https://dusk.bot/integrations/obsidian#how-made)

give a local dusk bot the obsidian vault as its project folder and ask it to bring those questions together, with filenames. it works with markdown files, so there is no obsidian sign-in. the bot’s own memory opens in obsidian too, separately from your project vault.

## what a bot can do with Obsidian

**get the thread running through your notes without reopening them all.**

obsidian work here uses markdown files on your computer. give a local bot the project folder and name the notes it may read. ask for recurring questions, written commitments or filing proposals in chat. no obsidian sign-in is needed.

the bot also keeps its own markdown memory. open that from its memory settings in obsidian; it is separate from the vault you choose for project work.

see also: [agent memory](https://dusk.bot/glossary/agent-memory)

## connect Obsidian

**point it at the folder where the notes live.**

run the bot on that computer, choose the project folder and name the reading area. ask for filenames beside its findings so you can go back to the original note.

the bot’s own memory lives under `.duskbot/workspaces/<bot>/`. read and edit it in memory settings. those notes stay separate from your project vault.

## routines to copy

**let the notes come back as questions worth answering.** each routine reads a named area and brings its findings to chat. start with the part of the vault you keep meaning to revisit.

### reading note review

```
every saturday at 10, read markdown notes in this project’s reading folder. group unanswered questions by topic and name the file behind each one. return the list here. never edit notes or search outside that folder.
```

saturdays at 10:00 · open reading questions grouped by topic, with filenames

### weekly journal thread

```
every sunday at 7 in the evening, read this week’s files in the journal folder. list commitments separately from ideas i was only considering. keep the review here. never change the journal files.
```

sundays at 19:00 · a review of written commitments and tentative ideas

### filing proposals

```
on the first day of each month at 4, inspect loose markdown notes at the root of this vault. suggest a folder for each, using only existing folder names. explain uncertain choices here. ask me before you change anything. do not move or rename files yet.
```

first day of the month at 16:00 · a filing plan with uncertain choices left open

## what it asks you first

**get the findings in chat before changing the vault.** local file edits use the computer approval setting. start on **ask for approval**; auto-accept edits permits file changes. there is no obsidian connected-app grant to set read only.

the filing routine above asks the bot to wait before moves or rewrites. keep that instruction when you adapt it.

## what it cannot do

- **there is no obsidian sign-in or action list here.** the bot works with files.
- **local routines need an awake computer.** they stop when it sleeps or dusk closes. a paired phone also needs that computer running.
- **a cloud-shared folder is not a writable local vault.** sharing gives cloud bots a read-only copy, updated while your computer is on. use a local project folder for edits.

## the vault and memory have different jobs

**your project notes and the bot’s memory can sit side by side.** the vault holds material you chose for the task. memory holds the bot’s own notes; opening it in obsidian keeps those jobs separate.

inspect and edit memory in its settings. turning off let this bot use memory stops the bot using it and leaves the files on disk.

## questions are a better first job than moving files

**find the idea you kept coming back to.** for [study notes](https://dusk.bot/for/students), ask which questions recur and have it name the files behind them.

for [file organisation](https://dusk.bot/use-cases/file-organizer), ask for a move plan. if the notes live in [notion](https://dusk.bot/integrations/notion), use its connected-app permissions and actions instead.

## what it looks like

invented example: naomi reviews reading notes.

before

```
questions sit at the ends of several markdown notes. naomi keeps reopening files to remember what remains unresolved.
```

after the bot

```
naomi gets the open questions grouped by topic, each with its source file. she can pick up the reading without reopening every note.
```

an illustration with made-up names and numbers.

## mistakes people make

**asking it to "tidy everything"**

name one folder and request a plan before edits.

**assuming local files mean local ai**

look at the bot’s model choice. local files can still send text to an ai provider.

## questions

### can claude read my obsidian vault?

**yes, through files you choose.** a dusk bot using your chosen ai can read a local project vault. name the notes and request no changes for a reading job.

### do i need an obsidian mcp server?

**the local-file setup needs no mcp server.** dusk also supports trusted mcp servers, but we have not evaluated a particular obsidian server or plugin.

### do the notes stay only on my disk?

**the files are local; the ai may not be.** text used for the job goes to your chosen ai provider. choose a local model if you want that route. see [privacy and data](https://dusk.bot/docs/privacy-and-data).

## sources

1. [dusk bot docs: files and project folders](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: memory files](https://dusk.bot/docs/memory)
3. [dusk bot docs: file approval levels](https://dusk.bot/docs/computer)
4. [dusk bot docs: routines](https://dusk.bot/docs/routines)
5. [dusk bot docs: privacy](https://dusk.bot/docs/privacy-and-data)
6. [dusk bot docs: local models](https://dusk.bot/docs/getting-started)
7. [dusk bot docs: shared cloud folders](https://dusk.bot/docs/dusk-cloud)

## read next

- [**can chatgpt, claude and gemini talk to each other in one group chat?** three rooms, with a reason to talk.](https://dusk.bot/ai-group-chat)
- [**how do i get ai meeting notes without recording?** who agreed to what, in their own words.](https://dusk.bot/use-cases/meeting-notes)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
