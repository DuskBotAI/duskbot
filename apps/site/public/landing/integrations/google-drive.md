---
title: "Google Drive AI assistant for file finding and tidy reviews"
description: "Find files, inspect sharing and plan folder moves with dusk bot and Google Drive. Copy three routines that keep the first review read only."
url: https://dusk.bot/integrations/google-drive
---

# a google drive assistant that finds the right file

**walk into the meeting with the approved packet, not the newer notes beside it.** a google drive bot finds files, reads their details and inspects sharing.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-drive#how-made)

connect drive, choose its ai and start read only. it can hand you candidates and filing proposals. folder creation and moves need write access and an ask-first instruction if you want review.

## what a bot can do in Google Drive

**find the copy your team actually approved.** give the bot a folder or file description and your approval rule. ask for the name, folder and last-changed date beside each candidate. a newer notes file can sit right next to the signed-off packet.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Find file | read | find this week's meeting packet in the folder you name |
| Get File Metadata | read | put the folder and last-changed date beside each matching copy |
| List Permissions | read | show who has access to the handover file |
| List Comments | read | pull the open questions from comments on the brief |
| List File Revisions | read | trace the revisions when you have competing copies |
| Download a file from Google Drive | read | download the file your connected account can access |
| Create a folder | change | make a destination folder after you agree on its purpose |
| Move File | change | put the signed agreement in its project folder under your filing rules |

composio, the connection service behind dusk bot's apps, lists **105 Google Drive actions** (version 20261104_00, read 12 november 2026 [4]). dusk bot treats 44 as reads, 4 as sends and 57 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [dropbox](https://dusk.bot/integrations/dropbox)

## more things a bot can do in Google Drive

- [create a folder](https://dusk.bot/integrations/google-drive/create-a-folder)
- [create permission](https://dusk.bot/integrations/google-drive/create-permission)
- [export workspace file](https://dusk.bot/integrations/google-drive/export-google-workspace-file)
- [find file](https://dusk.bot/integrations/google-drive/find-file)
- [move a file](https://dusk.bot/integrations/google-drive/move-file)
- [upload file](https://dusk.bot/integrations/google-drive/upload-file)

## connect Google Drive

1. open **Connected apps** in the sidebar.
2. pick Google Drive and sign in on Google Drive's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Google Drive.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**keep the search in the right account.**

connect the google account holding the files. name the folder or file to start from, and begin with read-only permission.

label work and personal accounts separately. you can connect up to five accounts per app. use the label in your request.

## routines to copy

**give the search a home and a rule.** name the folder and explain how you mark approved files. each run should find current work, not rearrange drive behind your back.

### find the meeting packet

```
every monday at 8, search my steering meeting folder in google drive for this week's packet. list candidate names and available last-changed dates here. use the approved-file naming rule in your memory notes. if several fit, show the choices. never move or rename files.
```

mondays at 8:00 · this week's packet candidates, with unclear versions flagged

### sharing review for handover

```
each thursday at 11, inspect files currently in my google drive handover folder. read the access checklist file in that folder and compare it with the permissions returned for each file. list differences and failed lookups here. never change permissions or create sharing links.
```

thursdays at 11:00 · sharing differences for the handover owner to review

### folder move proposal

```
every friday at 2, inspect files currently in our google drive intake folder. match them to destination folders using the naming rules in your memory notes. show a filing proposal here and hold unclear matches for me. never create folders or move files.
```

fridays at 14:00 · a filing proposal, with ambiguous destinations left open

## what it asks you first

**plan the tidy-up with read-only access.** dusk blocks folder creation, moves and sharing changes before they reach drive. a filing proposal needs none of them.

if you later allow moves, write "ask me before you change anything". moves and sharing changes skip sending approval. [3]

- allow only the lookups, move file and create folder actions the job needs
- broad write access can also allow deletion, emptying trash and public sharing without asking
- comments and replies count as sends

a new bot starts on **Full access**, where comments and replies can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first.

## what it cannot do

- **move files while read only.** the same limit blocks renaming and sharing changes. a filing proposal needs none of them.
- **export a google doc, sheet or slide while read only.** dusk counts that export as a change. allow only that action if needed.
- **choose the approved copy without your rule.** give a naming rule or reference list. if several files fit, the bot should show the choices.
- **run while its local host sleeps.** dusk cloud keeps scheduled reviews running when your computer is off.

## get the list right before organising

**moving the wrong file makes a tidy mess.** start with candidates and proposed destinations. use plain rules, such as where signed documents belong. unclear cases stay for review. [file organisation](https://dusk.bot/use-cases/file-organizer) has a broader routine.

for rows and formulas, use [google sheets](https://dusk.bot/integrations/google-sheets). drive also has spreadsheet-value actions. keep them outside a filing bot's allowance.

## tell it how your team marks approval

**the packet you need can be older than yesterday's notes.** tell the bot what marks a file ready: an approved folder, a naming rule or a reference list.

use revisions and last-changed dates to trace the candidates. choose by your team's approval rule, then take the packet into the meeting.

## what it looks like

an invented example, with made-up names.

before

```
graham needs the meeting packet.
packet-approved.pdf sits beside packet-notes.pdf.
the notes have the newer date.
```

after the bot

```
packet for graham
- packet-approved.pdf: matches the approved-file rule
- packet-notes.pdf: newer, still notes
use the approved packet for the meeting.
```

an illustration with made-up names and numbers.

## mistakes people make

**calling the newest file the approved copy**

use the team's actual approval rule.

**giving a filing bot every write action**

allow only the lookups and specific folder actions the job needs.

see also: [canva](https://dusk.bot/integrations/canva)

## questions

### can chatgpt find a file in my google drive?

**yes, after you connect drive.** choose your bot's ai and give it a folder, subject or naming rule. ask for candidates when the match is unclear.

### will it reorganise drive without asking?

**keep it read only for proposals.** with write access, moves need no automatic approval. include the ask-first step when you allow them.

### can i keep work and personal drive separate?

**yes. label each account and name the label in the routine.** dusk supports up to five usable accounts per app. choose app access separately for each bot.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: permissions and sends](https://dusk.bot/docs/computer)
4. [composio, Google Drive toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/googledrive), checked 12 november 2026

## read next

- [**a gmail assistant that sorts, drafts and briefs you** what a bot can really do in your inbox.](https://dusk.bot/integrations/gmail)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**claude code for non-developers: start with one folder** start with a result you can inspect.](https://dusk.bot/guides/claude-code-for-non-developers)
- [**gemini scheduled actions: how to set one up, and the limit of 10** 10 schedules, ready up to an hour early.](https://dusk.bot/guides/gemini-scheduled-actions)
- [**sort a dropbox inbox without guessing where files belong** see both paths before a file moves.](https://dusk.bot/routines/dropbox-inbox-folder-sort)
- [**claude cowork vs dusk bot: files, schedules and bot teams** claude tasks or separate bot teammates.](https://dusk.bot/vs/claude-cowork)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
