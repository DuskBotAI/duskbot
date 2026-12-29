---
title: "What is agent memory? How to fix a stale AI preference"
description: "Compare what an AI agent remembers in one chat and across chats. Find a stale note, correct it and see whether the next packing list changes."
url: https://dusk.bot/glossary/agent-memory
---

# what is agent memory?

**agent memory is information an ai agent keeps from earlier interactions to use later.**

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/glossary/agent-memory#how-made)

short-term memory follows the current conversation, while long-term memory can carry your preferences into a new chat. [3] a fact can be true for one trip and wrong for the next.

## in one line

a saved preference lets an agent apply a decision you made earlier to a new task.

## an example

**daphne usually packs walking shoes.** in this example, she needs dress shoes for a wedding. a week later, dress shoes turn up on a packing list for a muddy campsite.

the agent got the shoes right and the occasion wrong. daphne needs a way to keep her usual preference while putting an end date on the exception.

## what should an ai agent remember between chats?

**save a detail if you’d still want it on an ordinary trip next month.** short lists might be a lasting preference. a dress code belongs with the invitation.

| what you tell the agent | where it belongs | what to do next time |
| --- | --- | --- |
| keep my packing lists short | a lasting preference | reuse it for another trip |
| take dress shoes to the wedding | a note that ends with this trip | leave them off the camping list |
| the campsite is muddy today | the current request | look up conditions again before you pack |
| i’m borrowing a tent | the plan for this trip | confirm you’ll have a tent before leaving it off a future list |

if you need a single packing list, put everything in the request. setting up [an agent](https://dusk.bot/guides/what-is-an-ai-agent) for that alone is more work than it saves.

see also: [openclaw memory](https://dusk.bot/guides/openclaw-memory)

## where can i find and correct a saved preference?

**start in the bot’s settings under Memory.** in dusk bot, the desktop app we make, each bot has its own notes. the same notes apply across that bot’s threads. [1] [2]

1. open **Memory** in the bot’s side panel to see what it just saved. use **Undo** on a recent mistake. [4]
2. in the bot’s **Memory** settings, edit a lasting preference or add an end date to a temporary note. [1]
3. look under **Settings** → **About me** → **added by your bots**. a bot can pick up facts from your own messages. every bot gets your **About me** details. [1]

save your time zone there. [1] the bot that drafts your emails has little use for a note about wedding shoes.

**which instruction belongs where?**

- **in the trip request** the campsite gate closes early. put the pass in my day bag.
- **in the bot’s notes** put anything i need on the trail near the top of my list.
- **in about me** use short sentences when you write to me.

the bot’s notes carry across its threads. every bot gets the preferences in About me. [1] [2]

## how do i know if the correction worked?

**start a fresh thread with the same bot.** give it a different destination and see what it packs. leave the disputed item out of your question so you don’t put the idea back into the chat.

```
make me a short packing list for a muddy campsite. i’ll be walking on wet trails. for each item, tell me which detail about this trip or my preferences made you include it.
```

compare the answer with the notes yourself. the bot can also search past chats by topic. [4] the appearance of dress shoes alone can’t tell you which detail prompted the suggestion.

## does turning off memory delete the files?

**no. the files stay on disk.** to stop the bot using saved notes, turn off **Let this bot use memory**. [1]

memory lives where the bot runs. that can be your computer, your cloud computer or your server. [5] the notes are markdown files. open the bot’s folder under `.duskbot/workspaces/` to edit them in a text editor. old notes move into an archive automatically. [1]

if you ask a bot to forget something, your other bots forget it too. [4] to correct a packing preference for one bot, edit that bot’s note directly. [1]

see also: [ai routine](https://dusk.bot/glossary/ai-routine)

## questions

### does switching the ai model clear an agent’s memory?

in our app, no. when you change a bot’s model, the bot keeps its chats, files and memory. edit the note itself to correct a mistake. [2]

### does my bot learn preferences from group chat?

no. the bots in our app learn from your own messages to them. they don’t learn from group chats. tell the bot directly if a detail should carry forward. [1]

### does a new thread give me a blank slate?

the same bot uses its memory across threads. if you’re starting a new thread to avoid a stale preference, correct the note first. [1] [2]

## sources

1. [dusk bot docs: memory](https://dusk.bot/docs/memory)
2. [dusk bot docs: bots and threads](https://dusk.bot/docs/bots)
3. [langchain on short-term and long-term agent memory](https://docs.langchain.com/oss/python/concepts/memory), checked 30 december 2026
4. [dusk bot release notes on undo, chat search and forgetting](https://dusk.bot/changelog)
5. [dusk bot docs: privacy and your data](https://dusk.bot/docs/privacy-and-data)

## read next

- [**what are ai employees and how much do they cost?** five jobs and the bill for a team of three.](https://dusk.bot/ai-employees)
- [**can chatgpt, claude and gemini talk to each other in one group chat?** three rooms, with a reason to talk.](https://dusk.bot/ai-group-chat)
- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**how do i get chatgpt wrapped for 2026?** your highlights and your real chat counts.](https://dusk.bot/guides/chatgpt-wrapped)
- [**when should i use claude code’s /compact command?** keep the decisions you can’t read in the code.](https://dusk.bot/guides/claude-code-compact)
- [**how does claude code memory work?** your instructions and the notes claude keeps.](https://dusk.bot/guides/claude-code-memory)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
