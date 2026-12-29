---
title: "What does human in the loop mean for an AI agent?"
description: "See where a person can stop a bad deletion, what an approval request should show and which AI settings let file changes go ahead without you."
url: https://dusk.bot/glossary/human-in-the-loop
---

# what does human in the loop mean?

**human in the loop (hitl) means a person can change what an ai agent does before it acts.**

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/glossary/human-in-the-loop#how-made)

the agent might flag two files as duplicates and wait for you to approve or reject the deletion. [4] a report sent after the files disappear comes too late.

## in one line

a human decision sits between the agent’s proposal and its effect on your files.

see also: [browser agent](https://dusk.bot/glossary/browser-agent)

![A bot called Quill in dusk bot shows a drafted holiday email and asks which of three subject lines should go out.](https://dusk.bot/art/shots/question.webp?v=06bc03a4)

a bot stops and asks when the choice is yours. demo data.

## an example

**would you delete the shorter recording of a concert?** imagine dennis finds the same title twice in his archive. an agent suggests keeping the longer recording.

dennis asks for the recording dates and running times. the shorter file comes from the previous evening. he listens to the opening and hears the conductor stop the orchestra. it’s the rehearsal. he keeps both.

## what should an ai agent show me before i approve a change?

**ask for the exact change and the evidence against it.** “tidy the archive?” gives dennis no way to spot a mistake. here’s a request he can reuse.

```
list possible duplicates. for each pair, show both full filenames, recording dates and running times. flag any missing details.

say which file you would keep and why. tell me what suggests these are different recordings. leave every file where it is and wait for my decision.
```

let the person who knows the collection decide. if they can’t listen to a doubtful pair, leave both recordings in place.

**who handles each part of the archive review?**

**agent compares**

- list matching titles
- flag different dates

**person decides**

- listen to the openings
- identify the rehearsal

**leave both alone**

- missing evidence
- no answer from the reviewer

use this as an archive policy. set the bot’s permissions before giving it access.

## how do i make the agent ask before changing a file?

**select Ask for approval before handing over the folder.** in dusk bot, the desktop app we make for running ai bots, a new bot starts on **Full access**. [1] [5] it can change a file without your approval. [1]

| approval level | who decides about a file change? |
| --- | --- |
| **Ask for approval** | you. the bot also asks before running commands. reading alone needs no approval. [1] |
| **Auto-accept edits** | the bot can change files without asking you. [1] |
| **Approve for me** | the ai reviews routine actions. other decisions come to you. [1] |
| **Full access** | the bot can act on its own. it still comes to you for missing sign-ins or questions. [1] |

choose **Allow** or **Deny** on the approval card. [1] if you can’t tell which file would change, deny the request. send another message to steer the bot. [2]

see also: [prompt injection](https://dusk.bot/glossary/prompt-injection)

## what if i only want the agent to suggest changes?

**give it a copy of the file list and keep the originals out of reach.** for this archive, a list with filenames, recording dates and running times is enough for a first pass. review the recordings yourself.

for a catalogue connected through composio, give the bot read-only access. [3] [7] it can propose edits in chat while you update the catalogue. [3]

that permission covers the connection. a bot using [your screen](https://dusk.bot/glossary/computer-use-agent) can still click a button on the site. keep the site out of its reach if you need the final say. [1] [3]

## how do i stop work that’s already underway?

**press `Cmd + .` on a mac or `Ctrl + .` on windows or linux to stop the bot.** [2] look at what changed before you restart. compare the folder with a backup if a file is missing.

before a new job, [review what the bot can reach](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer). give it a disposable copy until you’re comfortable with its decisions.

## questions

### does reading the report afterward count as approval?

no. a later review can help you correct the next run. to prevent a deletion today, put the decision before the file disappears.

### does a human have to do every step?

no. an agent can collect filenames and flag possible matches. save your attention for choices where the same evidence could lead to different outcomes.

### can i approve an action from my phone?

yes. you can answer an approval card in the phone app. if you paired the phone with your own computer, that computer must stay awake with the desktop app running. [1] [6]

## sources

1. [dusk bot docs: approval levels](https://dusk.bot/docs/computer)
2. [dusk bot docs: steering a bot](https://dusk.bot/docs/bots)
3. [dusk bot docs: app permissions](https://dusk.bot/docs/files-and-apps)
4. [langchain on human decisions before an agent acts](https://docs.langchain.com/oss/python/langchain/human-in-the-loop), checked 30 december 2026
5. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
6. [dusk bot docs: the phone app](https://dusk.bot/docs/phone)
7. [dusk bot docs: how connected apps work](https://dusk.bot/docs/privacy-and-data)

## read next

- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what are the best ai agents for business?** what will 25 people cost each month?](https://dusk.bot/guides/ai-agents-for-business)
- [**what are the best chatgpt apps to connect?** which apps can read, edit or send?](https://dusk.bot/guides/best-chatgpt-apps)
- [**what does --dangerously-skip-permissions do in claude code?** what still prompts in bypass mode.](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**which claude code rules can stop an edit?** a deny rule can stop a direct edit.](https://dusk.bot/guides/claude-code-rules)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
