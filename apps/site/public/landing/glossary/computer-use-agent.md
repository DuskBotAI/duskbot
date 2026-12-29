---
title: "What is a computer-use agent? How it sees and clicks"
description: "Follow an AI agent through a print preview. Learn why clicks miss, how to tell which desktop the agent controls and when to take the mouse back."
url: https://dusk.bot/glossary/computer-use-agent
---

# what is a computer-use agent?

**a computer-use agent is ai that operates software by reading the screen, clicking and typing.**

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/glossary/computer-use-agent#how-made)

it looks at what changed after a step or a short sequence of steps to decide what to do next. [2] [3] the screen can belong to a separate computer, so you can keep using yours. [1]

## in one line

give a computer-use agent a goal and it can use the controls you would use yourself. [2]

see also: [agent memory](https://dusk.bot/glossary/agent-memory)

## an example

**will the whole ticket price fit on the printed flyer?** in this example, corinne has a matinee flyer and an evening flyer. both look fine on her monitor. the box office wants the matinee version on half a sheet.

try this request with a copy of a file and a desktop app that has print preview.

```
open matinee.pdf and show the print preview.
choose half-sheet paper and leave the scale at actual size.
read the price at the bottom right. can you see every digit
inside the printable area? tell me the paper size and scale
you used. close the preview without saving or printing.

if a setting is missing, the app asks to replace a font or
you can’t see the printable edge, stop and tell me why.
```

## how does an ai know where to click?

**the app can give the model a screenshot to work from.** with anthropic’s computer use tool, the model can point to a spot in the image. the software running the agent turns that position into a click. [2]

a mismatch between image size and screen size can put every click a little to one side. a tiny target can also disappear in a shrunken image. anthropic recommends matching the coordinates to the display and letting the agent zoom in on small controls. [2]

look at the paper size field after the menu closes. if it still says full sheet, the agent hasn’t answered corinne’s question yet.

**what changes between the first look and the next?**

1. **read the screen** full sheet is selected. the price looks fine.
2. **change the paper** choose half sheet. keep the scale at actual size.
3. **inspect the corner** find the last digit again after the preview redraws.

## what would prove the price fits?

**ask for the visible result and the settings together.** even a perfectly legible price can give the wrong answer if the app quietly shrank the page.

| what the preview shows | what corinne knows |
| --- | --- |
| evening flyer, every digit visible | wrong file. reopen the matinee copy. |
| matinee, half sheet, fit to page | the price fits at a smaller scale. try actual size. |
| matinee, half sheet, actual size, last digit past the edge | move the price inward before printing. |
| the page ends before the preview shows the margin | the result is uncertain. inspect the edge yourself. |

a preview can show where the app puts the price. print a single proof if the exact cut matters before you order a stack.

## does the agent need my personal desktop?

**no. a bot can have its own desktop.** we make dusk bot, a desktop app for running ai bots. each bot can use a separate desktop on [our hosted computer](https://dusk.bot/docs/dusk-cloud) or your own server. [1]

before you start, look at [which computer the bot controls](https://dusk.bot/ai-agent-that-controls-your-computer). a new bot starts on **Full access**. on windows, **Auto** can let it use your own screen without another system permission prompt. macos asks you to allow **Accessibility** and **Screen Recording** first. [1]

if the print app and its fonts live only on your computer, a separate desktop may show a different layout. preview the flyer where you plan to print it.

see also: [human in the loop](https://dusk.bot/glossary/human-in-the-loop)

## how do i take the mouse back?

**open Screen and choose Take control.** you can dismiss an unexpected window yourself or select the right printer. choose **Hand control back** to let the bot continue. [1]

to stop the bot, press **Cmd + .** on mac or **Ctrl + .** on windows. [4] if the job involves sending anything, remember that [approval rules](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) for connected apps won’t catch a click on a website’s send button. [1]

## questions

### is a browser agent a computer-use agent?

it can be. a [browser agent](https://dusk.bot/glossary/browser-agent) works on websites. some use screenshots and clicks. others read page text and select controls directly. a computer-use agent with desktop access can also work in a print dialog outside the browser. [3]

### can i give the agent a screenshot instead?

yes, if the image already shows what you need. you can [attach a screenshot](https://dusk.bot/docs/files-and-apps) in chat. [5] to change the paper size or open another file, the agent needs access to the running app.

### when should i do this myself?

if the preview already shows the price and margin, a glance is faster. [compare computer-use agents](https://dusk.bot/guides/best-computer-use-agent) when you need to repeat the inspection across different files and settings.

## sources

1. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
2. [Anthropic, how computer use works and why clicks miss](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool), checked 30 december 2026
3. [OpenAI, computer use with screenshots and browser controls](https://developers.openai.com/api/docs/guides/tools-computer-use), checked 30 december 2026
4. [dusk bot docs, steering and stopping a bot](https://dusk.bot/docs/bots)
5. [dusk bot docs, attaching files and pictures](https://dusk.bot/docs/files-and-apps)

## read next

- [**what's the best ai assistant for windows?** which apps do the clicking for you.](https://dusk.bot/guides/ai-assistant-for-windows)
- [**what's the best ai assistant for linux?** match the package to your linux desktop.](https://dusk.bot/guides/ai-assistant-for-linux)
- [**what's the best ai assistant for my mac?** match your chip and macos version first.](https://dusk.bot/guides/ai-assistant-for-mac)
- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)
- [**how do i use claude cowork on windows or linux?** try the computer you already have.](https://dusk.bot/guides/claude-cowork-windows)
- [**can i use grok bot on windows?** each command on your pc needs a yes by default.](https://dusk.bot/guides/grok-bot-for-windows)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
