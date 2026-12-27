---
title: "What is a computer-use agent, and when should you use one?"
description: "See how a computer-use agent works through a screen, how to tell if it clicked the right item, and when doing the job yourself makes more sense."
url: https://dusk.bot/glossary/computer-use-agent
---

# what is a computer-use agent?

**a computer-use agent operates software by looking at a screen, clicking and typing.** you give it a result to aim for.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · [how we made this](https://dusk.bot/glossary/computer-use-agent#how-made)

after each action, it looks again to decide what comes next. that helps with fiddly desktop work where you know what you need but the steps vary.

## in one line

a computer-use agent is an ai that uses the visible controls on a computer to carry out a task.

see also: [browser agent](https://dusk.bot/glossary/browser-agent), [a bot's computer](https://dusk.bot/ai-agent-that-controls-your-computer), [ai agent sandbox](https://dusk.bot/glossary/ai-agent-sandbox), [agent memory](https://dusk.bot/glossary/agent-memory)

## an example

**corinne needs to see whether the ticket price will get cut off in print.** in this example, she asks an agent to open the matinee flyer, choose half-sheet paper and inspect the print preview. it should tell her which words fall outside the margin, then close the preview without printing.

## what counts as a finished job?

**ask for something the agent can see after its last click.** opening print preview says little about the flyer. the useful detail is whether the whole price fits on the selected paper.

if it inspects the evening flyer instead, even a perfect description answers the wrong question. include the filename and the paper size in the request.

## when a window interrupts

**tell it where to stop guessing.** a missing font notice can change the layout. ask the agent to report the notice and pause. dismissing it and carrying on could leave you with a convincing answer about the wrong typeface.

## who has the mouse in dusk bot?

**you can watch the bot's desktop live in screen.** choose take control to click or type yourself. hand control back when the right window is open. a dusk bot can have a desktop separate from your own. [1]

if the preview is already on your screen and you can read the price, look at it yourself. setting up dusk bot for that single glance costs more attention than it saves.

## questions

### does a computer-use agent need my personal screen?

no. dusk cloud gives the bot its own desktop. on a mac or windows computer, you can deliberately point it at your screen instead. [1]

### can i give it a screenshot?

a screenshot can answer a question about a visible detail. to open a menu or compare two print settings, the agent needs control of a running app.

## sources

1. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)

## read next

- [**is it safe to let ai control your computer?** what can go wrong, and the limits that help.](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)
- [**openclaw setup without the terminal** the installer is only the start.](https://dusk.bot/alternatives/openclaw-no-setup)
- [**claude code for non-developers: start with one folder** start with a result you can inspect.](https://dusk.bot/guides/claude-code-for-non-developers)
- [**does claude cowork work on windows and linux?** try the computer you already have.](https://dusk.bot/guides/claude-cowork-windows)
- [**what is an ai routine?** give the repeat job a finish line.](https://dusk.bot/glossary/ai-routine)
- [**what is an always-on ai agent, and how do you keep one running?** five ways to keep one running.](https://dusk.bot/glossary/always-on-ai-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
