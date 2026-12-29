---
title: "What is a browser agent? Follow one through a booking site"
description: "See how a browser agent finds tennis lessons, catches a date that changed and handles a sign-in. Learn what to ask for before you trust an opening."
url: https://dusk.bot/glossary/browser-agent
---

# what is a browser agent?

**a browser agent is ai that uses websites to complete a task.** it can follow links, choose dates and read the results to decide what to do next. [2] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/glossary/browser-agent#how-made)

for example, a search can find a tennis club. a browser agent can look for beginner lessons on a saturday when you’re free.

## in one line

a browser agent works through the choices on a website for you, including the ones that change what appears next. [2]

see also: [agent memory](https://dusk.bot/glossary/agent-memory)

## an example

**cecil needs a saturday lesson and a loan racket.** in this example, a tennis club runs classes at two courts. each time cecil changes courts, the calendar jumps back to today.

| what the agent finds | does it meet the request? |
| --- | --- |
| park court, saturday, beginners, waitlist | no. there’s no confirmed opening. |
| hill court, monday, beginners, rackets included | wrong day. set saturday again. |
| hill court, saturday, beginners, places available | possible. the listing says nothing about rackets. |

**don’t carry the racket offer over from monday.** ask the coach if the same offer applies on saturday. a useful shortlist can have a blank in it.

## what should i ask a browser agent to bring back?

**ask for a link and the choices behind each result.** a link that reopens the club’s default calendar won’t get you back to the right lesson on its own.

```
use the club’s public timetable. ask me which saturday first.
look for beginner tennis lessons with a place available
and a racket i can borrow.

after changing courts, read the date above the results.
if it changed, choose my saturday again.

for each match, give me the link, court, date and start time.
quote the words about equipment. separate lessons where
racket hire is unclear. leave waitlists off the list.

stop at the listing. don’t sign in, fill out a form,
reserve a place or contact the club.
```

open the best match yourself before heading out. another player could have taken the last place since the agent looked.

**what if the link forgets the chosen date?**

**right listing**

- the court, date and time match the report
- read the equipment terms

**calendar reset**

- select the court first
- choose the date again and compare the time

**different class**

- only an advanced lesson remains
- leave it off the beginner list

## how does a browser agent read a website?

**some agents look at pictures of the tab. others read the page text and use the controls directly.** openai describes both approaches for developers building browser tools. [2]

claude in chrome takes screenshots of the tabs it works in. keep private information out of view. on a public timetable, you can often choose a lesson before opening your account at all. [3]

a website can also contain instructions meant to mislead an agent. that’s called [prompt injection](https://dusk.bot/glossary/prompt-injection). if an agent looking up tennis times suddenly asks for access to your email, stop the task. [3]

## can a browser agent use a site without my other tabs?

**yes. a bot can use a separate browser and desktop.** we make dusk bot, a desktop app for running ai bots. look at which computer the bot is using before you give it the club’s address. [1]

if you need a members-only listing, open **Screen** and choose **Take control**. enter the password and any sign-in code yourself, then choose **Hand control back**. the bot stays signed in without seeing the password. [1]

that means the bot can work inside your account. keep the task public if the timetable already has the information you need.

see also: [is it safe to let ai use your computer](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)

## will an agent always ask before it clicks?

**no. the tool and its permission settings matter.** in claude in chrome, **Manually approve** asks before each action. **Automatically approve** lets claude decide which actions need your attention. [4]

in our app, the sending rule for connected apps doesn’t stop a bot clicking **Send** on a website. the final step of a purchase does stop for you. [1] a free reservation may have no payment step. keep the booking form out of the task and [take over](https://dusk.bot/glossary/human-in-the-loop) if it opens.

## questions

### when is web search enough?

use search for the club address or a public timetable you can read at a glance. an agent earns its keep when you have to switch courts, choose dates and open separate class descriptions.

### how is a browser agent different from a desktop agent?

a browser agent works inside websites. if the club gives you a file that opens in a separate desktop program, a [computer-use agent](https://dusk.bot/glossary/computer-use-agent) with access to that program can go further. [2]

### what if the website asks for a captcha?

take over and complete the challenge yourself. in our app, use **Take control** in **Screen**. hand control back only when the expected listing or sign-in screen appears. [1]

## sources

1. [dusk bot docs: the bot's browser and desktop](https://dusk.bot/docs/computer)
2. [OpenAI, browser controls and screenshot-based computer use](https://developers.openai.com/api/docs/guides/tools-computer-use), checked 30 december 2026
3. [Anthropic, what Claude in Chrome can see and prompt injection risks](https://support.claude.com/en/articles/12902428-use-claude-in-chrome-safely), checked 30 december 2026
4. [Anthropic, manual and automatic approvals in Claude in Chrome](https://support.claude.com/en/articles/12902446-claude-in-chrome-permissions-guide), checked 30 december 2026

## read next

- [**what's the best computer use agent?** which agents leave your mouse alone.](https://dusk.bot/guides/best-computer-use-agent)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**what's the best ai assistant for linux?** match the package to your linux desktop.](https://dusk.bot/guides/ai-assistant-for-linux)
- [**what's the best ai assistant for my mac?** match your chip and macos version first.](https://dusk.bot/guides/ai-assistant-for-mac)
- [**what's the best ai assistant for windows?** which apps do the clicking for you.](https://dusk.bot/guides/ai-assistant-for-windows)
- [**can ai fill out a web form from a spreadsheet?** see the answers before the bot types.](https://dusk.bot/use-cases/form-filling)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
