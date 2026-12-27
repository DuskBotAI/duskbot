---
title: "How to connect Google Drive to Claude and get the latest copy"
description: "Connect Google Drive on Claude's $0 plan. Read the latest version of a Google Doc, draft a review from notes and see which files Claude can move."
url: https://dusk.bot/integrations/google-drive
---

# how do i connect google drive to claude?

claude's $0 plan includes the google drive connector. [4] [5] open [connectors](https://claude.ai/connectors), choose **Google Drive** and click **Connect**. [6]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/google-drive#how-made)

sign in with the google account that has the file. in chat, click **+**, choose **Add from Google Drive** and paste the google doc link. [4] on the web, claude keeps a copy that doesn't update. ask claude to read the latest version from drive. [4]

## what a bot can do in Google Drive

**claude can read docs, sheets, slides and pdfs in google drive.** the drive connector can move, share or trash only files claude created. [4] if you uploaded the file yourself, make that change in drive.

dusk bot is a desktop app for running ai bots. give a filing bot read-only access to drive. [1] ask it to list each signed agreement, its current folder and where it belongs under your filing rules. you can allow moves later and keep deletion off.

before following the steps below, set **Sending on your behalf** to **Ask every time**. a new bot with permission to comment can otherwise post without asking. [3]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Find file | read | [find a file](https://dusk.bot/integrations/google-drive/find-file) by folder, name, type or date in my drive or a shared drive |
| Get File Metadata | read | compare folders and last edit dates without downloading the files |
| List Permissions | read | see who can open the handover file. on a shared drive, the first page lists at most 100 permissions. [8] |
| List Comments | read | pull open questions from the brief. deleted comments no longer include their text |
| List File Revisions | read | compare revision dates. drive may omit older revisions, and the last entry may not be current |
| Download a file from Google Drive | read | download an existing pdf as it is, or choose a format for a google doc |
| Export Google Workspace file | change | export a doc, sheet or slide deck as a pdf. google limits the result to 10 MB. [10] |
| Create a folder | change | paste the link to the existing parent folder. if several folders have the same name, a name alone picks the first |
| Upload File | change | upload a new file up to 5 MB. a missing or invalid folder can send it to the top of my drive without warning |
| Move File | change | move a signed agreement into its project folder. use a shortcut if it should appear in both places |
| Create Permission | change | grant a reviewer access by email address. if permission changes overlap on a file, only the last takes effect. [9] |

composio, the connection service behind dusk bot's apps, lists **105 Google Drive actions** (version 20261104_00, read 12 november 2026 [16]). dusk bot treats 44 as reads, 4 as sends and 57 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create comment.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [gmail](https://dusk.bot/integrations/gmail)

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

**choose the google account that holds the files.** in dusk bot, select **Connect apps** and link your own composio account. choose google drive and sign in with google. [1] label your accounts `work` and `personal`. include the label and folder link in your request.

leave spreadsheet edits off for a [file organiser](https://dusk.bot/use-cases/file-organizer). the drive connection includes actions that change cell values. for rows and formulas, use [google sheets](https://dusk.bot/integrations/google-sheets).

![The Connect apps window in dusk bot, listing Gmail, Google Calendar, Google Drive, Slack, GitHub, Notion and more, each with a Connect button.](https://dusk.bot/art/shots/apps.webp?v=e6d21e90)

in dusk bot, select **Connect** beside google drive. google docs and google sheets have separate entries.

## routines to copy

**these three routines need only read access to google drive.** replace the folder names and rules with yours. you can also save naming rules in the bot's memory notes.

send the message to your bot. to try it now, open the routine in the bot's side panel and choose **Run now**. [2]

### which packet should i take to monday's meeting?

```
every monday at 8 am, find this week's packet in the steering meeting folder in my work google drive. only filenames ending in -approved.pdf count, even if the notes are newer. list filenames, folders and last edit dates here. if there's no single match, show the choices and ask me. don't move or rename files.
```

mondays at 08:00 · the approved packet or a shortlist for you

### who still has access to the handover files?

```
every thursday at 11 am, read the access checklist google doc in the handover folder in my work google drive. for each other file, read every page of permissions. compare names and roles with the checklist. report extra or missing access here. list files you couldn't inspect separately. don't change permissions or create links.
```

thursdays at 11:00 · sharing differences and any gaps in the review

### where should the new files go?

```
every friday at 2 pm, list the files in the intake folder in my work google drive. the first word of each filename is a project code. match it to a folder with that code under projects. show proposed moves here. flag missing codes and any file with no match or several matches. don't create folders or move files.
```

fridays at 14:00 · a filing plan with unclear destinations left open

## what it asks you first

**choose Ask for approval to review moves and sharing changes.** on **Full access**, a bot with write permission can do both without asking. [3] for filing, allow only the lookups you need and **Move File**. add **Create a folder** if the job calls for it.

dusk bot counts **Create Permission** as a change. google emails people and groups by default when you grant access. [9] **Ask every time** alone won't stop that notification. tell the bot “ask me before you change anything.”

dusk bot counts comments and replies through connected apps as sends.

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

these sending rules don't cover a bot clicking **Send** or **Post** on a web page.

## what it cannot do

- **move, rename or share files through a read-only connection.** dusk bot blocks changes before they reach drive. broad write access can also let a bot delete files, empty the trash or make a file public.
- **use the Export Google Workspace file action on read-only access.** dusk bot treats that action as a change. to get a pdf of a google doc, try **Download a file** first. it counts as a read.
- **tell which copy you approved from the edit date.** give the bot an approved folder, a naming rule or a list of signed-off files.
- **run locally while your computer sleeps or the app is closed.** dusk bot catches up once if a run is less than 12 hours late. it skips older runs. dusk cloud wakes up for scheduled reviews. [2] [14]

## do i need a google drive mcp server to use claude?

**no. use claude's built-in drive connector to find files.** the google workspace extension puts claude in a sidebar inside docs, sheets and slides. [6] [7]

| what you want | what to open | monthly cost |
| --- | --- | --- |
| find a file from claude | google drive in [connectors](https://dusk.bot/guides/claude-connectors) | $0 on claude free [4] [5] |
| work inside google docs | install [claude](https://workspace.google.com/marketplace/app/claude/12459801340) from google workspace marketplace. choose **Extensions**, **Claude**, then **Open Claude** | from $20 on claude pro [5] [7] |
| limit a filing bot to selected drive actions | **Connect apps** in dusk bot on your computer | $0 for personal use or $12 for a work license, plus any ai costs [13] |

to edit a google file from a claude chat, click **+** and open **Connectors**. turn on google docs, sheets or slides, then paste the file link. [4]

dusk bot runs claude through claude code. [15] individual plans with claude code start at $20 a month for pro. [5]

see also: [canva](https://dusk.bot/integrations/canva)

## why can't claude find my google drive file?

**claude can only see files the connected google account can open.** [4] try the link in drive with that account first.

- **in chat**, open **+**, then **Connectors** and turn on google drive. try the doc link directly. [4]
- **in a private project**, choose **Files**, **+**, then **Drive**. you won't see that option in a shared project. google docs sync there, but changes in a large project can take hours. [4]
- **if claude asks you to reconnect**, select google drive in **Connectors**, then **Disconnect** and confirm. ask claude to use drive again to sign back in. [4]
- **at work**, a claude team or enterprise owner may need to enable drive. if google blocks the connection, ask your workspace administrator to review access for claude. [4]

## how do i turn notes in google drive into a product review?

**add your test notes to a claude chat and ask for the evidence behind each claim.** claude reads the text of a google doc through drive, but skips embedded images. [4] type out any result that appears only in a screenshot.

```
read the current version of this google doc from drive.
draft a short product review based on my own tests.
quote the note behind each claim below the draft.
list anything i still need to test. leave the rating to me.
```

## does a 20-minute ride back up an 8-hour battery claim?

**no. graham can report how the light worked on the ride.** the battery life is still a claim on the box.

graham's google doc

```
20 minutes in the rain.
light stayed on.
box says 8 hours per charge.
recharged before the next ride.
```

draft for graham

```
the light stayed on for my whole
20-minute ride in the rain.

from my notes
“20 minutes in the rain.
light stayed on.”

still to test
8 hours on a single charge.
```

an illustration with made-up names and numbers.

## questions

### can i connect both my work and personal google drives?

yes. in claude, open **Customize**, choose **Google Drive** and select **Add another account**. anthropic lists this as a beta on free, pro and max. [11] in dusk bot, you can label up to 5 google drive accounts and choose which bots may use drive. [1]

### can chatgpt find a file in my google drive?

yes, if your plan, location and workspace allow the google drive app. open **Plugins** or **Apps** in chatgpt, choose **Google Drive** and sign in with google. [12] in dusk bot, you can also choose chatgpt for a bot and give it a folder or filename to search for. [15]

### why did claude make a download instead of a google doc?

claude creates a local file if you ask for a document without naming google. ask for a **google doc** by name. to edit an existing one, paste its link and enable the google docs connector. [4]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: permissions and sends](https://dusk.bot/docs/computer)
4. [anthropic, using google drive in claude chats and projects](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors), checked 28 december 2026
5. [anthropic, claude plans and prices](https://claude.com/pricing), checked 28 december 2026
6. [anthropic, connecting an app to claude](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 28 december 2026
7. [anthropic, using claude inside google docs, sheets and slides](https://support.claude.com/en/articles/16951679-use-claude-in-google-docs-sheets-and-slides), checked 28 december 2026
8. [google drive, listing file permissions](https://developers.google.com/workspace/drive/api/reference/rest/v3/permissions/list), checked 28 december 2026
9. [google drive, granting access and notifying recipients](https://developers.google.com/workspace/drive/api/reference/rest/v3/permissions/create), checked 28 december 2026
10. [google drive, export size limit](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/export), checked 28 december 2026
11. [anthropic, connecting multiple google accounts](https://claude.com/changelog/connect-multiple-google-accounts), checked 28 december 2026
12. [openai, connecting google drive to chatgpt](https://help.openai.com/en/articles/10929079-google-drive-app-and-setup-in-chatgpt), checked 28 december 2026
13. [dusk bot plans and work licenses](https://dusk.bot/pricing)
14. [dusk bot docs, how dusk cloud works](https://dusk.bot/docs/dusk-cloud)
15. [dusk bot docs, choosing an ai](https://dusk.bot/docs/getting-started)
16. [composio, Google Drive toolkit (catalog version 20261104_00)](https://docs.composio.dev/toolkits/googledrive), checked 12 november 2026

## read next

- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)
- [**how do gemini scheduled actions work?** 10 in chat, up to 50 in task mode.](https://dusk.bot/guides/gemini-scheduled-actions)
- [**sort a dropbox inbox without guessing where files belong** see both paths before a file moves.](https://dusk.bot/routines/dropbox-inbox-folder-sort)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**a dropbox bot for files that arrive out of order** settle the destination before moving the file.](https://dusk.bot/integrations/dropbox)
- [**add new airtable rows without rewriting existing records** the sign-in sheet becomes attendance rows.](https://dusk.bot/integrations/airtable/create-records)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
