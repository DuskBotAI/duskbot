---
title: "What does human in the loop mean for an AI agent?"
description: "See where to put a human decision in an AI task, what the reviewer needs to see, and how to keep control when an agent proposes a change."
url: https://dusk.bot/glossary/human-in-the-loop
---

# what does human in the loop mean?

**human in the loop means a person makes a decision that can change what the ai does next.** the agent can gather the evidence and propose an action.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · [how we made this](https://dusk.bot/glossary/human-in-the-loop#how-made)

you can accept it, correct it or stop there. put that decision before a mistake would become someone else's problem.

## in one line

a human is in the loop when their judgment helps decide the outcome of an ai task.

![A bot called Quill in dusk bot shows a drafted holiday email and asks which of three subject lines should go out.](https://dusk.bot/art/shots/question.webp?v=06bc03a4)

a bot stops and asks when the choice is yours. demo data.

## an example

**dennis finds two recordings with the same concert title.** in this example, an agent proposes removing the shorter one. dennis asks for the running times and the recording dates. the short one is a rehearsal he wants to keep. he rejects the deletion while both recordings still exist.

see also: [ai agent sandbox](https://dusk.bot/glossary/ai-agent-sandbox), [computer-use agent](https://dusk.bot/glossary/computer-use-agent)

## give the reviewer a real decision

**a useful request shows exactly what a yes would change.** for the recordings, show both filenames, the dates and the reason for choosing one. “tidy the archive?” gives dennis too little to decide.

put the decision with someone who knows why a rehearsal might matter. watching a progress bar gives them no chance to save it.

## where to put the pause in dusk bot

**choose ask for approval for a bot handling risky file operations.** when an approval card arrives, use allow or deny. you can steer a working bot with another message. [1] [2]

connected apps have their own permissions. for a review of records, give the bot read only access. it can propose a change in chat while you make the edit yourself. [3]

see also: [prompt injection](https://dusk.bot/glossary/prompt-injection)

## when personal review breaks down

**keep the job with a person if a reviewer cannot judge the evidence.** dusk bot is a poor fit for discarding original recordings on title alone. even a careful reviewer needs a way to listen to the doubtful pair.

## questions

### does reading the report afterward count as an approval?

a later review can improve the next run. if you need to prevent a deletion today, put your decision before the file disappears.

### does a human have to do every step?

no. the agent can gather filenames and dates on its own. reserve your attention for choices where the same evidence could reasonably lead to different outcomes.

## sources

1. [dusk bot docs: approval levels](https://dusk.bot/docs/computer)
2. [dusk bot docs: steering a bot](https://dusk.bot/docs/bots)
3. [dusk bot docs: app permissions](https://dusk.bot/docs/files-and-apps)

## read next

- [**is it safe to let ai control your computer?** a signed-in browser can still send mail.](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)
- [**claude code --dangerously-skip-permissions: what it does, and safer ways** what still prompts in bypass mode.](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**what is mcp, and why would a bot need it?** connect the bot to where the work lives.](https://dusk.bot/guides/what-is-mcp)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
