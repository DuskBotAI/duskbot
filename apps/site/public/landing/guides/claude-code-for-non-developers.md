---
title: "Claude Code for non-developers | 5 tasks without a terminal"
description: "Try five non-coding tasks in Claude Desktop. Start with two sample files, catch an unconfirmed date and save a corrected invitation without losing the original."
url: https://dusk.bot/guides/claude-code-for-non-developers
---

# claude code for non-developers

**you can use claude code to compare documents, organise files and write reports without programming or opening a terminal.** [9] [18]

by [the dusk bot team](https://dusk.bot/about) · edited 31 dec 2026 · sources read 31 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-for-non-developers#how-made)

open the **Code** tab in claude desktop, choose a folder and describe the job in plain english. select **Manual** to review edits before they happen. [11] as of 31 december 2026, claude pro includes it for $20 a month. [10]

## what non-coding tasks can i use claude code for?

**start with a job where the answer is spread across several files.** claude code is an [ai agent](https://dusk.bot/guides/what-is-an-ai-agent) that can search a folder, read the files it finds and save the result there. [18]

| what’s in your folder | what to ask claude code |
| --- | --- |
| meeting notes and a draft invitation | which details in the invitation did we agree on? quote the notes. |
| interview transcripts | group comments by topic. give me a quote and filename for each theme. flag anyone who disagrees. |
| two versions of a supplier’s proposal | show old and new prices and deadlines side by side. include anything the supplier removed. |
| monthly sales reports saved as csv files | make one table of sales by month. list refunds separately and flag missing months. |
| files with names like `scan-final-final.pdf` | suggest a name for each file based on its contents. flag duplicate names. don’t rename anything yet. |

i’d try the invitation first. you can tell in a few lines if claude got it wrong.

see also: [claude code for product managers](https://dusk.bot/guides/claude-code-for-product-managers)

## how do i start claude code without a terminal?

**install [claude desktop](https://code.claude.com/docs/en/desktop-quickstart) and sign in with your paid claude account.** the **Code** tab comes with the app. you don’t need a code editor or a separate command-line installation. [9]

1. make a new folder. put copies of two short, non-sensitive text files in it, or use the example below.
2. open **Code** at the top of the sidebar. under the message box, choose **Local**, then **Open folder**. select your new folder. [9]
3. if the message box sits in the middle of the window, choose **Open a folder** first. under **Runs on**, select **Local**. [11]
4. pick a model. choose **Manual** from the mode selector or open **+**, then **Permission mode**. [11]

look at the mode before your first message. the app remembers your choice for that folder. **Auto** and **Accept edits** can change files without waiting for you. [11]

## what should i type for my first task?

**ask claude to find anything the invitation promises that the notes don’t confirm.** save these two examples as plain text files in your new folder.

| file | text to put in it |
| --- | --- |
| `notes.txt` | we agreed to a book swap. everyone will bring one book. ida will call the library by friday to see if the room is free on saturday. |
| `invite.txt` | join us at the library on saturday for a book swap. bring one book. |

paste this into the **Code** tab.

```
read @notes.txt and @invite.txt.
tell me which files you could read.
use only the notes as evidence.
for each claim in the invitation, quote the words that confirm it.
put anything you can’t confirm under open questions.
reply here. leave both files unchanged.
```

the `@` tells claude which file to bring into the conversation. if it misses one, type `@` and select the filename before asking again. [11]

## how do i know if claude got it right?

**the book swap is confirmed. saturday at the library is still a question.** friday is ida’s deadline to make a call. the words “to see if” tell you she hasn’t confirmed the room.

if claude treats saturday as a booking, give it this correction.

```
look again at “to see if the room is free” in notes.txt.
move the date and venue to open questions.
rewrite the invitation here in two short sentences.
keep the one-book rule. don’t change the files.
```

compare the result with the [sample reply](https://dusk.bot/guides/claude-code-for-non-developers#what-does-the-corrected-invitation-look-like). once you’re happy with it, send one more message.

```
save the revised invitation as a new file called revised.txt.
leave notes.txt and invite.txt alone.
```

in **Manual**, read the proposed change and its filename. decline if claude wants to replace `invite.txt`. after you approve the new file, click its path in the reply to read it. [9] [11]

## can claude code change or delete my files?

**yes. keep the originals somewhere else and work on copies.** even in **Manual**, claude can read files in the folder without asking, including ones you never mentioned. [12]

**Manual** asks before ordinary file edits and most commands. if you don’t understand a command, decline it and ask what it would change. click the stop button to interrupt a running task. [9] [12] [23]

claude code keeps snapshots of files it edits. a file changed only by a shell command can fall outside that history. don’t count on getting a deleted file back. [21]

## how do i get claude code to remember my instructions?

**save the rules you use every time in a plain text file called `CLAUDE.md`.** put it in the project folder. claude code reads it when you start a new session there. [20]

for the book swap, i’d put this in it.

```
quote the notes for every date and venue.
keep proposed dates separate from confirmed bookings.
save revised invitations in new files.
```

keep saturday’s booking status in `notes.txt`. it might change tomorrow. the rule about confirming dates can stay.

[project instructions](https://dusk.bot/guides/claude-code-memory) guide claude’s work. keep **Manual** on if you want to approve edits yourself. [20]

## should i use claude chat, cowork or claude code?

**if you only want a second opinion on a paragraph, paste it into claude chat.** you can try the invitation exercise that way before paying for a plan. [10]

| what you want to do | where to start |
| --- | --- |
| compare two passages you paste | claude chat on the free plan [10] |
| review each proposed change to files on your computer | claude code in **Manual** [9] |
| turn a folder of notes into a finished slide deck | claude cowork [2] |

as of 31 december 2026, pro includes both claude code and [cowork](https://dusk.bot/guides/claude-cowork-pricing) for $20 a month. the free plan includes neither. chat and claude code count towards the same [usage limits](https://dusk.bot/ai-plans/claude-limits). [2] [10] [19]

claude brings cowork into chat automatically for file work. some organisations still see a separate **Cowork** option. keep claude desktop open if cowork needs files on your computer. [2] [3]

see also: [claude cowork vs claude code](https://dusk.bot/vs/claude-cowork)

## when would i use dusk bot for this?

**for a single invitation, stay in claude desktop.** we make dusk bot for people who want to text a regular editor with its own chats, memory and choice of ai. [1] [4] [7]

1. choose **New bot**. give it a name and a job like “compare my drafts with my notes”. pick claude code and sign in yourself. [4] [8]
2. choose **Ask for approval** for commands and file changes. leave your inbox and other apps disconnected for this exercise. [6]
3. drop both copies into chat or choose **Attach files**. send the same prompt without the `@` signs. [5]

you can steer the bot while it works. answer approval cards with **Allow** or **Deny**. press ⌘. on mac or Ctrl. on windows or linux to stop it. [4]

as of 28 december 2026, personal use on your computer costs $0. a work licence costs $12 a month. your ai provider bills you separately. [16] [17]

if you connect apps later, the defaults matter. a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [6]

those rules cover composio connections and email. they don’t cover pasted app tokens or a **Send** button in a browser. outlook’s send draft, reply all and forward can also skip the email review card. [6]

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

### do i need to install git or learn programming to use claude code?

no. for the text files in this exercise, use the **Code** tab in claude desktop and describe the result you want. if an older windows version asks for git when you open a local folder, update the app. [9] [11]

### why can’t i find manual mode in claude code?

cloud sessions don’t offer **Manual**. start a **Local** session. look under the message box for the mode selector, or open **+**, then **Permission mode**. your organisation can restrict the available modes. [11]

### does local mean my notes stay on my computer?

no. **Local** means claude code runs on your computer. your prompts and the contents it reads go to the model over the internet. claude code also saves a transcript on your computer. [13] [15]

as of 31 december 2026, anthropic lists model training as opt-out on personal plans. open **Settings**, then **Privacy**, and turn off **Help Improve our AI models** to opt out. team and enterprise exclude training by default. [10] [13] [22]

### do i need an api key to use claude code in dusk bot?

no. as of 31 december 2026, anthropic allows you to sign in to its unmodified claude code app with your own eligible subscription. read anthropic’s current terms before signing in. [14]

dusk bot runs that official app on the computer where your bot lives. [8] dusk bot has no model of its own. you can also use an api key or choose a local model for your bot. [1]

files it makes appear in chat. on your computer they live in the bot’s folder or a project folder you choose. [5] you can read or edit the bot’s notes in **Memory**. turning off **Let this bot use memory** leaves those notes on disk. [7]

## sources

1. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
2. [anthropic: get started with cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 31 december 2026
3. [anthropic: cowork and claude](https://claude.com/product/cowork), checked 31 december 2026
4. [dusk bot docs: bots](https://dusk.bot/docs/bots)
5. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
6. [dusk bot docs: a bot computer and approvals](https://dusk.bot/docs/computer)
7. [dusk bot docs: memory](https://dusk.bot/docs/memory)
8. [dusk bot docs: official ai apps and sign-in](https://dusk.bot/docs/your-own-server)
9. [anthropic’s guide to starting claude code on desktop](https://code.claude.com/docs/en/desktop-quickstart), checked 31 december 2026
10. [anthropic’s claude plans and prices](https://claude.com/pricing), checked 31 december 2026
11. [anthropic on files and permission modes in claude desktop](https://code.claude.com/docs/en/desktop), checked 31 december 2026
12. [anthropic on what claude code can read and change](https://code.claude.com/docs/en/permissions), checked 31 december 2026
13. [anthropic on how claude code uses data](https://code.claude.com/docs/en/data-usage), checked 31 december 2026
14. [anthropic’s rules for signing in to claude code](https://code.claude.com/docs/en/legal-and-compliance), checked 31 december 2026
15. [anthropic on what claude sees in a session](https://code.claude.com/docs/en/context-window), checked 31 december 2026
16. [dusk bot account and billing](https://dusk.bot/docs/account-and-billing)
17. [dusk bot pricing](https://dusk.bot/pricing)
18. [anthropic on how claude code works with files](https://code.claude.com/docs/en/how-claude-code-works), checked 31 december 2026
19. [anthropic on usage limits across claude apps](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work), checked 31 december 2026
20. [anthropic on project instructions and CLAUDE.md](https://code.claude.com/docs/en/memory), checked 31 december 2026
21. [anthropic on which file changes claude code can undo](https://code.claude.com/docs/en/checkpointing), checked 31 december 2026
22. [anthropic’s model improvement privacy settings](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 31 december 2026
23. [anthropic on choosing a permission mode](https://code.claude.com/docs/en/permission-modes), checked 31 december 2026

## read next

- [**where do i download claude desktop?** one mac download, two windows installers.](https://dusk.bot/guides/claude-desktop-download)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**12 claude prompts you can copy and use for work** twelve prompts. one line to change.](https://dusk.bot/guides/claude-prompts)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
