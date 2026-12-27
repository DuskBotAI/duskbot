---
title: "Claude skills: what they are and how to add one"
description: "Learn what Claude skills contain, where to add a custom skill, and how to tell a reusable method apart from an app connection or a schedule."
url: https://dusk.bot/guides/claude-skills
---

# claude skills for people who do not write code

**stop explaining your review method every time you open a chat.**

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/guides/claude-skills#how-made)

a claude skill keeps the instructions, scripts and reference material in a folder that loads when needed. it gives claude a repeatable way to work. as of 12 november 2026, anthropic lists skills across all plans, including free, with code execution enabled. [1]

## put a usable method in the folder

**save the correction you are tired of making.** a skill gives claude a repeatable method for a particular task, using instructions, scripts and resources in a folder. [1]

for a document review, that might mean:

- your writing rules
- an approved reference document
- a list of things the finished document must contain

write steps you could follow yourself. "compare dates in the draft with the brief" gives it a job. "make it excellent" leaves it guessing.

see also: [read a task in asana](https://dusk.bot/integrations/asana/get-a-task)

## give claude the folder once

**your method goes in a zip; you do not need to build an app.** on individual plans, the setup as of 12 november 2026 is: [2]

1. open settings, then capabilities
2. enable code execution and file creation
3. open customize, then skills
4. upload a zip of the skill folder

read its instructions and any scripts before enabling it, especially if someone else made the zip. start with a folder you understand.

## work out which piece is missing

**choose the piece that saves you repeating yourself.**

- **skill:** how to do the work, with its format and reference material
- **connector:** the app data or actions the job needs
- **schedule:** when to repeat it

anthropic’s connectors retrieve data and take actions in apps. [3] [claude connectors](https://dusk.bot/guides/claude-connectors) covers access; [mcp](https://dusk.bot/guides/what-is-mcp) explains the connection standard. the skill teaches the method; the connector gets it to the material.

## make the first trial catch an error

**give it a document with a mistake you already know about.** a conflicting date, blank field or missing section makes a useful trial. ask for reasons beside each suggested change.

compare the answer with the document. did it flag the gap or fill it with a guess? that tells you more than asking the ai to grade itself.

use a short document without private material while you learn its habits. keep the method only if it catches the correction you built it for.

## do not build a skill for a one-off problem

**for a one-off request, just write the prompt.** if the audience and purpose change every time, fresh instructions may take less work than maintaining a skill.

build the folder when the same rules and references keep coming back. it will not fix a vague brief or reach an unavailable account. keep the smaller approach when it works.

want a desktop helper instead? start with the [non-developer guide](https://dusk.bot/guides/claude-code-for-non-developers). reusable instructions earn their keep when the work repeats.

see also: [n8n alternatives](https://dusk.bot/alternatives/n8n)

## try it in 2 minutes

1. write three corrections you repeat on the same kind of document
2. compare them with a skill folder you already have
3. read that folder’s instructions and any scripts
4. try its checklist on a short document you know well

## what do you actually need?

| the missing piece | start with |
| --- | --- |
| the same review method every time | a skill |
| files or actions in another app | a connector |
| the job should repeat at a set time | a schedule |
| one unusual request with enough context | a prompt for that job |

## questions

### do i need a paid plan for skills?

**no, free is on anthropic’s list.** as of 12 november 2026, it lists free, pro, max, ultra, team and enterprise. enable code execution first. [1]

### are skills and connectors the same?

**no, one teaches a method; the other provides access.** skills carry instructions and resources. connectors reach supported apps and actions. [1] [3]

### can i upload a skill without writing scripts?

**yes, a script is not required.** skills can contain instructions and resources too. upload a zip of the skill folder, using contents you understand. [1] [2]

## sources

1. [anthropic: what are skills](https://support.claude.com/en/articles/12512176-what-are-skills), checked 12 november 2026
2. [anthropic: using skills in claude](https://support.claude.com/en/articles/12512180-using-skills-in-claude), checked 12 november 2026
3. [anthropic: connectors](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 12 november 2026

## read next

- [**scheduled ai tasks: which app, how many, and what it costs** four schedulers and their real limits.](https://dusk.bot/scheduled-ai-tasks)
- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**what can i use instead of claude duet?** the meeting was cancelled at 7:05.](https://dusk.bot/alternatives/claude-duet)
- [**claude cowork vs dusk bot: files, schedules and bot teams** claude tasks or separate bot teammates.](https://dusk.bot/vs/claude-cowork)
- [**is grok bot worth $10 more a month than claude pro?** what the extra $10 a month buys.](https://dusk.bot/vs/grok-bot-vs-claude)
- [**which apps can use your chatgpt, claude, gemini or grok subscription?** what each plan allows, with the date.](https://dusk.bot/guides/apps-that-use-your-ai-subscription)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
