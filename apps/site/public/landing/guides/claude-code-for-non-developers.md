---
title: "Claude Code for non-developers: start without a terminal"
description: "Compare a draft with your notes in Claude Desktop. Try two sample files, copy the prompts and catch an unconfirmed date before it goes into an invitation."
url: https://dusk.bot/guides/claude-code-for-non-developers
---

# claude code for non-developers

**you can use claude code to compare documents without programming or opening a terminal.** [9] claude pro includes it for $20 a month. [10]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-for-non-developers#how-made)

put copies of your meeting notes and a draft invitation in one folder. open it in claude desktop’s **Code** tab. ask, “which details in the invitation did we agree on? quote the notes.”

## how do i start claude code without a terminal?

**install [claude desktop](https://code.claude.com/docs/en/desktop-quickstart) and sign in.** claude code comes with the app. [9]

1. make a new folder. put copies of two short, non-sensitive text files in it, or use the example below.
2. open **Code** at the top of the sidebar. under the message box, choose **Local**. use **Open folder** to select your new folder. [9]
3. select a model. in the **+** menu, choose **Permission mode**, then **Manual**. [11]

**Manual** lets you review edits before claude changes your notes. claude code can read files in the folder without asking, even ones you didn’t name. [11] [12]

see also: [claude vs claude code](https://dusk.bot/vs/claude-vs-claude-code)

## what should i type for my first non-coding task?

**ask claude code to separate decisions from suggestions.** try it with these two sample files.

| file | text to put in it |
| --- | --- |
| `notes.txt` | we agreed to a book swap. everyone will bring one book. ida will call the library by friday to see if the room is free on saturday. |
| `invite.txt` | join us at the library on saturday for a book swap. bring one book. |

paste this into the message box. the `@` before each filename tells claude code which file to bring into the conversation. [11]

```
read @notes.txt and @invite.txt.
tell me which files you could read.
compare each claim in the invitation with the notes.
quote the words that support each claim and name the file.
list open questions at the end.
reply here. leave both files unchanged.
```

if claude misses a file, type `@` and select it by name before you ask again. [11]

## how do i know if claude got it right?

**a good reply leaves the date and venue open.** everyone agreed to bring one book. friday is ida’s deadline to call the library. the words “to see if” tell you saturday is still a question.

if claude treats saturday as a booking, point to the exact words it missed.

```
look again at “to see if the room is free” in notes.txt.
move the date and venue to open questions.
rewrite the invitation here in two short sentences.
keep the one-book rule. don’t change the files.
```

compare the result with the [sample reply](https://dusk.bot/guides/claude-code-for-non-developers#what-does-the-corrected-invitation-look-like). when it reads well, ask claude to save the invitation in a new file called `revised.txt`.

in **Manual**, read the proposed edit and the filename. if claude wants to replace your original invitation, decline. [9]

## what else can i use claude code for besides coding?

**claude code can group interview notes, compare proposals or suggest clearer filenames.** it’s an [ai agent](https://dusk.bot/guides/what-is-an-ai-agent) that can search a folder and edit files. [18] start with a job you can judge by reading the originals.

- **research notes** “group these interview notes by topic. give me a quote and a filename for each theme. flag anyone who disagrees.”
- **a revised proposal** “compare the two versions. list changes to prices and deadlines. ignore spelling fixes.”
- **a cluttered folder** “show the current and suggested names side by side. flag any duplicates. leave the files where they are and don’t rename them yet.”

## when should i use claude chat or cowork instead?

**if all you need is a second opinion on a few lines, paste them into claude chat.** use cowork when you want a finished document. [2] [10]

| what you want to do | where to start | monthly cost |
| --- | --- | --- |
| compare text you paste | claude chat | $0 on the free plan [10] |
| review proposed edits to files on your computer | claude code in **Manual** | $20 on pro [9] [10] |
| turn notes into a finished slide deck | claude cowork | $20 on pro [2] [10] |

as of 28 december 2026, one pro subscription covers both claude code and [claude cowork](https://dusk.bot/guides/claude-cowork-pricing). neither comes with the $0 plan. [2] [10]

all paid plans include cowork. claude brings it into chat automatically for file work. some organisations still see a separate **Cowork** option. keep claude desktop open if cowork needs a folder on your computer. [2] [3]

## how do i try the same task in dusk bot?

**choose claude code for a bot and drop both files into its chat.** for one invitation, i’d stay in claude desktop.

we make dusk bot, a desktop app for running ai bots. use it if you want a regular editor with its own name, chats and choice of ai. [1] [4]

dusk bot costs $0 for personal use on your computer. a work licence costs $12 a month. your ai provider bills you separately. [16] [17]

1. select **New bot**. pick a name, shape and colour. give it a job like “compare my drafts with my notes”. choose claude code and sign in yourself. [4] [8]
2. switch from **Full access** to **Ask for approval** for commands and file edits. leave your inbox, messaging and payment apps disconnected. [6]
3. drop copies into chat or use **Attach files** for documents, spreadsheets, pictures and screenshots. send the same request without the `@` signs. [5]

you can steer the bot as the reply comes in. each tool gets a line in chat. answer approval cards with **Allow** or **Deny**. press ⌘. on mac or Ctrl. on windows or linux to stop it. [4]

new bots start on **Full access**. with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. [6]

set **Sending on your behalf** to **Ask every time** to review each one. this setting covers connected apps only. it won’t stop a bot clicking **Send** on a web page. [6]

see also: [cowork on windows and linux](https://dusk.bot/guides/claude-cowork-windows)

![The dusk bot permissions panel shows Ask for approval under Before it acts and Ask every time for emails, messages and posts.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

the dusk bot settings for reviewing file edits and sends through connected apps.

## what does the corrected invitation look like?

**the revised invitation asks about saturday without promising a room.** the first reply mistakes a mention of saturday for confirmation.

example reply with a mistake

```
i read notes.txt and invite.txt.

confirmed
• one book each (“everyone will bring one book”, notes.txt)
• saturday at the library

open questions
• none
```

example after your correction

```
confirmed in notes.txt
• “we agreed to a book swap”
• “everyone will bring one book”

open question
• can we get the library room on saturday?

draft
if the library room is free, can you join us on saturday for a book swap? please bring one book.
```

an illustration with made-up names and numbers.

## questions

### why can’t i find manual mode in claude code?

claude code’s cloud sessions don’t offer **Manual**. start a **Local** session instead. open **+**, then **Permission mode**. [11] if you don’t understand a command, decline it and ask what it would do.

### does local mean my notes stay on my computer?

no. **Local** means claude code runs on your computer. your prompts and the text claude reads still go to the model over the internet. [13] [15] remove private details from the copies before you start.

### do i need an api key to use claude code in dusk bot?

no. as of 28 december 2026, you can sign in to the unmodified claude code app with your own eligible claude plan. read anthropic’s current terms first. [14]

dusk bot runs anthropic’s own command-line app on the computer where your bot lives. you text the bot. [8] dusk bot has no model of its own. you can also use an api key or choose a local model for a different setup. [1]

### where does dusk bot save my work?

files the bot makes appear in chat. on your computer they live in the bot’s folder or a project folder you choose. [5]

dusk bot can remember your preferences. read or edit the notes in **Memory**, or turn memory off. [7] keep a deadline in the project notes. save recurring instructions like “quote the source for every date” in a [skill](https://dusk.bot/guides/claude-skills).

## sources

1. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
2. [anthropic: get started with cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 28 december 2026
3. [anthropic: cowork and claude](https://claude.com/product/cowork), checked 28 december 2026
4. [dusk bot docs: bots](https://dusk.bot/docs/bots)
5. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
6. [dusk bot docs: a bot computer and approvals](https://dusk.bot/docs/computer)
7. [dusk bot docs: memory](https://dusk.bot/docs/memory)
8. [dusk bot docs: official ai apps and sign-in](https://dusk.bot/docs/your-own-server)
9. [anthropic’s guide to starting claude code on desktop](https://code.claude.com/docs/en/desktop-quickstart), checked 28 december 2026
10. [anthropic’s claude plans and prices](https://claude.com/pricing), checked 28 december 2026
11. [anthropic on files and permission modes in claude desktop](https://code.claude.com/docs/en/desktop), checked 28 december 2026
12. [anthropic on what claude code can read and change](https://code.claude.com/docs/en/permissions), checked 28 december 2026
13. [anthropic on how claude code uses data](https://code.claude.com/docs/en/data-usage), checked 28 december 2026
14. [anthropic’s rules for signing in to claude code](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026
15. [anthropic on what claude sees in a session](https://code.claude.com/docs/en/context-window), checked 28 december 2026
16. [dusk bot account and billing](https://dusk.bot/docs/account-and-billing)
17. [dusk bot pricing](https://dusk.bot/pricing)
18. [anthropic on how claude code works with files](https://code.claude.com/docs/en/how-claude-code-works), checked 28 december 2026

## read next

- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**what is a computer-use agent?** see what happened after the click.](https://dusk.bot/glossary/computer-use-agent)
- [**a dropbox bot for files that arrive out of order** settle the destination before moving the file.](https://dusk.bot/integrations/dropbox)
- [**how do i connect google drive to claude?** ask for the current copy in drive.](https://dusk.bot/integrations/google-drive)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
