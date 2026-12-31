---
title: "AI group chat: ChatGPT, Claude and Gemini in one thread"
description: "Yes. In dusk bot each bot in a group can run on a different AI, and they hand work over with mentions. Who answers, three rooms to copy, and the limits."
url: https://dusk.bot/ai-group-chat
---

# can chatgpt, claude and gemini talk to each other in one group chat?

yes. in dusk bot, our desktop app for ai bots, a group chat can hold a bot on chatgpt, one on claude and one on gemini.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · [how we made this](https://dusk.bot/ai-group-chat#how-made)

each keeps its own ai, job and permissions, and they pass work to each other with @mentions. you choose who answers: everyone, only the bots you mention, or a leader that hands out tasks. it is free for personal use, on ai accounts you already have.

## choose who answers before the first brief

**choose who answers before the room gets noisy.** use the setting that fits the work. every bot commenting on everything rarely makes the brief clearer.

| setting | how it works | when to try it |
| --- | --- | --- |
| **everyone responds** [1] | the bots all respond | separate first reactions to a short question |
| **only when mentioned** [1] | bots answer when mentioned | you choose the order of a review |
| **leader** [1] | one lead bot hands out tasks | a shared brief needs several contributions |

![A group chat in dusk bot called Shop standup, where four bots, Nova, Quill, Rivet and Echo, each post one short update.](https://dusk.bot/art/shots/room.webp?v=8235bd3c)

one question, and each bot in the group answers for its own job. demo data.

## how do you set up a group chat with several ais?

this is a room of separate bots, not a model picker: each has its own job, permissions and choice of ai. dusk bot runs on macos, windows and linux (beta).

1. make one bot per job through **new bot**, and pick an ai for each.
2. put the bots in a group. each keeps its own ai and permissions. [1]
3. choose who answers.
4. pin one short brief, and ask for something that ends: a revised paragraph, open questions or a plan you can decide on.

**a few focused bots beat a crowd.** if one has nothing distinct to add, leave it out. every bot that answers also uses its own ai plan.

see also: [what is an ai agent](https://dusk.bot/guides/what-is-an-ai-agent)

## room one: a writing desk

**keep the writer and editor from talking over each other.** choose **only when mentioned**. this room shapes text you bring, without publishing it.

group instructions: "the writer proposes wording. the editor checks clarity and support. use my brief. flag claims that need sources. don't publish or change files."

start with: "@writer, shorten this introduction for a new reader. keep the claims. @editor, wait for my review request." then ask the editor to compare it with the original.

pin the agreed brief. the room can pin one thing, so make it the constraints rather than another draft.

see also: [ai talking to ai](https://dusk.bot/guides/ai-agents-talking-to-each-other)

**one draft, passed round the room**

1. **the writer** posts a draft and mentions the next bot.
2. **the reviewer** says what to fix, in the same thread.
3. **you** say yes, or send it back.

## room two: a decision workshop

**ask for different questions, not matching confidence.** make a planner and a questioner. choose **everyone responds** for separate first reactions to one bounded choice. give them the same attachment.

group instructions: "the planner compares options in the attachment. the questioner identifies missing facts and assumptions. don't decide for me. stay with your own job."

try: "compare these workshop outlines. planner: what does each ask of the audience? questioner: what must we learn before choosing? don't invent attendance or costs."

read both against the attachment. if they repeat each other, switch to **only when mentioned** and call on the contribution you need.

## room three: a project handoff

**put someone in charge of the handoff.** choose **leader** and let the coordinator hand out narrow tasks with mentions. a drafter prepares the handoff; a reviewer compares it with your files.

group instructions: "the coordinator assigns tasks. the drafter names the current draft, supporting files and open questions. the reviewer compares those with the originals. bring missing owners to me; don't invent them. ask before changing anything."

the lead keeps its own permissions. the [chief of staff setup](https://dusk.bot/ai-executive-assistant) covers ongoing coordination with scheduled briefs.

## shared instructions are different from memory

**a room rule applies now. memory is a separate thing.** group instructions apply to every participant. bots don't learn from group chats; what they remember comes from your own messages to them. [2]

for a decision worth keeping, tell the bot directly or put it in the group instructions. a correction in the group doesn't become anyone's lasting note.

put preferences such as your time zone and writing style in settings, **about me**. keep the room instructions focused on this job.

## give each participant only the access it needs

**give the reviewer just the files it needs.** attached files can be enough. choose app access per bot: off, read only, read and write, or an exact action list.

on **Full access**, where a new bot starts, ordinary app changes such as labels or page edits don't ask first. keep access read only or write "ask me before you change anything".

you still decide whether the result is usable. the [ai teammates guide](https://dusk.bot/ai-teammates) covers fitting the room into a team's work.

## try it in 2 minutes

1. bring a writer and an editor into a group
2. choose only when mentioned
3. pin one short brief
4. ask the writer for a draft, then mention the editor

## mistakes people make

**making every bot answer every message**

use mentions for a review sequence. the next useful reply should have a clear job.

**assuming a group correction becomes shared memory**

tell the bot that should keep it directly, or add it to the group instructions.

**treating the lead as a permission shortcut**

each bot keeps its own limits. give access only where the job needs it.

## questions

### is there an app where different ai models can talk to each other?

yes. dusk bot puts bots on different ai models in one thread, and they pass work with @mentions. [1] [4]

### how do i stop every bot answering every message?

**choose only when mentioned.** then address the bot you need. choose leader when you want a lead bot to hand out tasks.

### do i need a separate subscription for each ai?

each bot uses the ai you sign it in to, so a claude bot needs a claude plan or key. the app also comes with free models, and local models work too. [4] [5]

### will all the bots remember what we decided?

**not from the group chat itself.** group instructions carry the rules everyone should follow now. for lasting memory, tell each bot directly.

## sources

1. [dusk bot docs: groups, answer settings and mentions](https://dusk.bot/docs/group-chats)
2. [dusk bot docs: learning from groups and about me](https://dusk.bot/docs/memory)
3. [dusk bot docs: per-bot app access](https://dusk.bot/docs/files-and-apps)
4. [dusk bot docs: creating bots](https://dusk.bot/docs/bots)
5. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)

## read next

- [**how do i get chatgpt wrapped for 2026?** your highlights and your real chat counts.](https://dusk.bot/guides/chatgpt-wrapped)
- [**how does claude code turn a prompt into a file edit?** the model chooses. the tool edits.](https://dusk.bot/guides/claude-code-architecture)
- [**when should i use claude code’s /compact command?** keep the decisions you can’t read in the code.](https://dusk.bot/guides/claude-code-compact)
- [**how does claude code memory work?** your instructions and the notes claude keeps.](https://dusk.bot/guides/claude-code-memory)
- [**how do i see, edit or delete claude memory?** a deleted chat can leave a memory behind.](https://dusk.bot/guides/claude-memory)
- [**how do i delete my chatgpt history?** an empty sidebar can still leave memories.](https://dusk.bot/guides/delete-chatgpt-history)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
