---
title: "What is an AI agent, and how is it different from a chatbot?"
description: "An AI agent chooses what to do next based on what it finds. Compare it with a chatbot and test whether it can tell a proposal from a decision."
url: https://dusk.bot/guides/what-is-an-ai-agent
---

# what is an ai agent?

**an ai agent is software that uses tools to work toward a goal you set.** it chooses its next step based on what it finds. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/what-is-an-ai-agent#how-made)

give it 3 meeting notes and ask which launch date the team chose. if monday’s note says the vote moved to friday, the agent can open friday’s note to find the result.

## how is an ai agent different from a chatbot?

**a chatbot answers your messages. an ai agent can act without waiting for you to spell out each step.** the same app can be [both a chatbot and an agent](https://dusk.bot/guides/what-is-an-ai-agent). [5]

even with 200 files to rename, a simple rule might be enough. [4]

| use | when you want | what happens |
| --- | --- | --- |
| a chatbot | ideas for clearer names | you choose a naming scheme and apply it |
| a fixed rule | the same prefix on every file | a script adds the prefix |
| an ai agent | names based on the contents | the agent reads each file and can rename it with your permission |

if two names clash, an agent can look inside the files for dates to tell them apart. a script needs a rule for that case.

## how does an ai agent work?

**an ai agent works in a loop.** the ai model picks an action. a tool carries it out. the model reads the result and decides what to do next. it can keep going, ask for help or stop. [4]

to find the launch date in a folder, the agent needs tools to list files and read them. [mcp](https://dusk.bot/guides/what-is-mcp) is one way to connect an ai app to those tools. [4]

the agent can report the date in chat. it has no reason to edit your notes or open your inbox.

## how do i know if an ai agent found the right answer?

**ask for the line that proves it.** choose two short notes you can share. one should propose a date and the other should confirm a different one. attach copies of both and send this message.

```
use only the notes attached here.
leave the files unchanged.

make an index in this chat.
group the notes by subject.
name each file and sum it up
in one sentence.
list unrelated or unreadable
files separately.

which date did we agree on?
quote the line that confirms it.
name the file it comes from.
if you found only a proposal,
say so.
```

look for both filenames in the index. compare the quote with the original.

now repeat the request in a new chat with **only the proposal attached**. the agent should say it can’t confirm a date. even if it remembers the decision, the note you gave it this time can’t prove it.

see also: [ai group chat](https://dusk.bot/ai-group-chat)

## which ai agent can i use for my files?

**if you already pay for claude, try claude cowork first.** every paid claude plan includes it. keep claude desktop open and connected for work on local files. [5]

we make dusk bot, a desktop app for running ai bots. for projects you want to keep separate, give each bot its own job. you choose its name and ai. each bot keeps its own chats and memory. [1]

dusk bot has no model of its own. it runs each provider’s official command-line app on the computer where your bots live. [1] [6]

see also: [claude code for non-developers](https://dusk.bot/guides/claude-code-for-non-developers)

## can an ai agent change my files without asking?

**yes. in dusk bot, new bots start on Full access.** they can edit files without asking. choose **Ask for approval** to review commands and file changes first. [7]

drop copies into chat or choose **Attach files**. each tool the bot uses appears on a line in chat. [8] results appear there too. on your computer, new files go in the bot’s folder or your chosen project folder. [2]

on **Full access** with no sending rule, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day. [7]

set **Sending on your behalf** to **Ask every time** to review each send through a connected app. this won’t stop a bot from [clicking send on a web page](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer). [7]

![Dusk bot shows Ask for approval under Before it acts and Ask every time under Sending on your behalf.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

dusk bot after you change both settings. the first covers file changes and commands. the second covers sends through connected apps.

## what should the agent say if a file won’t open?

**the agent should name the file and say what’s still unknown.** nora has ten minutes before her meeting. she needs the launch date from these notes.

nora’s files

```
proposal.txt
can we launch on 8 may?

monday.txt
vote moved to friday.

friday.pdf
[file won’t open]
```

example reply

```
launch date unconfirmed

proposal.txt suggests 8 may.
monday.txt says the vote moved to friday.

i couldn’t open friday.pdf to see how the team voted.
```

an illustration with made-up names and numbers.

## questions

### what is agentic ai?

**agentic ai is a broad term for ai that takes actions toward a goal.** anthropic includes both agents that choose their steps and workflows that follow a preset sequence. [4]

### what are some examples of ai agents?

**a support agent can look up an order and issue a refund if it has permission.** a coding agent can use a failed test to decide what to fix next. [4] a project assistant can compare two drafts and look through new entries in a tracker to see why a deadline changed.

### is an ai agent the same as a bot?

**bot is a broader term.** a bot that always gives the same reply to a command follows a fixed rule. an ai agent can choose a different action based on what it finds. [4]

### does an ai agent have to run all day?

**no. an agent can finish a job and stop.** in dusk bot, a routine repeats a job on a schedule you describe once. local routines stop when the app closes or the computer sleeps. [3] see [scheduled ai tasks](https://dusk.bot/scheduled-ai-tasks) for hosting options.

## sources

1. [getting started with dusk bot and choosing an ai](https://dusk.bot/docs/getting-started)
2. [files and connected apps in dusk bot](https://dusk.bot/docs/files-and-apps)
3. [how dusk bot routines run](https://dusk.bot/docs/routines)
4. [anthropic on how agents use tools and how they differ from fixed workflows](https://www.anthropic.com/research/building-effective-agents), checked 28 december 2026
5. [anthropic on claude cowork, paid plans and local files](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 28 december 2026
6. [how dusk bot runs ai apps on your server](https://dusk.bot/docs/your-own-server)
7. [dusk bot computer access and approvals](https://dusk.bot/docs/computer)
8. [how to see which tools a dusk bot uses](https://dusk.bot/docs/bots)

## read next

- [**what is a background agent?** know what you will come back to.](https://dusk.bot/glossary/background-agent)
- [**how to connect claude code to telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**what are ai employees and how much do they cost?** five jobs and the bill for a team of three.](https://dusk.bot/ai-employees)
- [**what does an ai executive assistant do?** what do you owe before your first call?](https://dusk.bot/ai-executive-assistant)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
