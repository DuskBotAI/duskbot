---
title: "How to export your Grok Bot setup as a JSON file"
description: "Send one message per Grok Bot to back up its skills, memory and routines as JSON. See what to save separately and how to import the files into dusk bot."
url: https://dusk.bot/guides/move-from-grok-bot
---

# how do i export my grok bot setup?

grok bot, xai's agent app, has no export button. [send each bot this message](https://dusk.bot/guides/move-from-grok-bot#what-do-i-send-grok-bot) to save its instructions, skills, memory and routines as json. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/move-from-grok-bot#how-made)

keep the file as a private backup or put it in downloads to import into dusk bot. save chats and work files separately. [3] a grok bot routine can have up to 8 triggers. compare the file with **when to run** before you switch. [6] [7]

## what transfers from grok bot to dusk bot?

dusk bot imports the setup each bot could read. an 8 am routine comes over paused. if a slack mention starts the job, the routine doesn't come over. ask the bot to look for new mentions on a schedule instead. [3]

| in grok bot | after import into dusk bot |
| --- | --- |
| name, title and instructions [3] | yes, as a new bot |
| skills [3] | yes. any skill the scan flags stays off |
| memories and facts about you [3] | yes, as notes you can read and edit |
| scheduled routines [3] | yes, **paused** until you turn them on |
| slack, github, email or other event triggers [3] | no. the bot saves the trigger and instructions in memory so you can recreate the routine |
| apps with a remote mcp address (https) [3] | yes, **switched off** |
| other apps and all sign-ins [3] | no. reconnect each app you need |
| ai model [3] | no. choose a model for each bot |
| chat history [3] | no. copy the conversations you need |
| files on grok bot's computer [3] | no. download them separately |

## what do i send grok bot?

in grok bot, paste this message into each bot's private chat. leave the example fields for the bot to fill in. [3]

```
I'm moving to another assistant and need a complete, machine-readable copy of your setup. Do not change, pause or delete anything.

Write one JSON document with exactly this shape, then save it as grok-bot-export-<your name>.json (your name in lowercase, spaces as hyphens): in my Downloads folder if you can write to my computer, otherwise in your workspace, and attach it to your reply. If you cannot attach files, put the whole document in a single ```json code block instead.

{
  "format": "grok-bot-export",
  "version": 1,
  "bots": [
    {
      "name": "your name",
      "title": "your label/job title, or empty",
      "instructions": "your full role, job description and lasting rules, verbatim where you can",
      "memories": ["each thing you remember about the work, one string per fact"],
      "user_facts": ["each fact you know about me (name, time zone, preferences), one per string"],
      "skills": [
        {"name": "skill name", "description": "when to use it",
         "instructions": "the COMPLETE skill text, every step, rule and output format, verbatim"}
      ],
      "routines": [
        {"name": "routine name",
         "instruction": "the COMPLETE instruction the routine runs, verbatim",
         "trigger": "schedule | slack | github | linear | sentry | pagerduty | email | webhook | other",
         "schedule_cron": "5-field cron expression in the routine's time zone, e.g. 0 8 * * 1-5 (empty when not on a schedule)",
         "schedule_text": "When to run, in words, as the app shows it",
         "timezone": "IANA time zone, e.g. America/New_York",
         "paused": false,
         "skills": ["names of skills this routine uses"],
         "trigger_details": "for event triggers: channel, repository, phrase, senders, etc."}
      ],
      "apps": [{"name": "connected app or MCP server name", "mcp_url": "remote MCP URL if any, else empty"}]
    }
  ]
}

Rules: include EVERY routine you own (paused ones too) and EVERY skill enabled for you, with full text, not summaries. If you cannot read something (a routine's schedule, a skill's text), leave it out and tell me in your reply what you left out; never guess or fill it in from memory. Never include passwords, API keys, tokens, webhook keys, cookies or card numbers: leave those out entirely. Output valid JSON only (no comments).
If it is too long for one message or file, split it: send several documents, each complete and valid in this same shape with the same bot name, each holding the part the others do not. They are imported together.
```

if grok bot attaches a file, open the file card and save it to **downloads**. [8]

see also: [grok bot alternatives](https://dusk.bot/alternatives/grok-bot)

## what if grok bot sends text instead of a file?

save just the json as a plain text file in **downloads**. copy from the first `{` through the last `}`, leaving out the backticks. name the file `grok-bot-export-name.json` and replace `name` with the bot's name. [3]

if the bot says the file is too long or stops halfway, ask for smaller files. each needs complete json and the same bot name inside. keep the `grok-bot-export` prefix. end the filenames with `-1.json` and `-2.json` so the second part doesn't overwrite the first. [3]

## how do i know my grok bot backup is complete?

compare the file with the original setup, starting with anything the bot says it couldn't read.

- **routines.** click the bot's name at the top of the desktop chat and open **details**. grok bot allows up to 50 routines per bot. [6] count the paused ones too. open each routine and compare **instruction** and **when to run** with the file. [7]
- **triggers.** suppose the same job runs every morning and whenever someone mentions the bot in slack. look for both triggers in the file. write down any that are missing. [6]
- **skills.** look for the full steps of a skill you use often. a name and description alone won't tell you how to do the work.
- **memory.** ask “what do you remember about me?” and compare the answer with the file. personal bots have no memory screen. [1]
- **work files.** click the bot's name, then **library** → **files**. save what you need separately. look in the original chat for your uploads and files from cloud agents. the library leaves those out. [8]

keep the backup somewhere private. make a fresh copy after you change the bot's job or routines.

see also: [grok bot routines](https://dusk.bot/guides/grok-tasks)

## can i clone a grok bot without sharing it?

yes. on iphone, **duplicate** copies the bot's profile, settings, avatar, enabled skills and routines. the copy starts without learned memories, chats or attachments. [1]

on desktop, **share** → **create a copy** makes a template. if you choose **publish**, the link is public by default. anyone with it can see the bot's identity, description, skills and routines. the template leaves out chat history. grok bot's docs don't list memory among the parts it shares. [1]

deleting the original bot breaks its template link. it also erases the bot's memory, routines and chats for good. choose **hide from sidebar** if you might need them again. [1]

## how do i import the files into dusk bot?

put the files in **downloads** on the computer running dusk bot. the desktop app reads split files together. [3]

1. in dusk bot, open **settings** → **general** → **start import**. the grok bot import needs no sign-in. [3]
2. find **grok bot** under **bring in from other apps**. the row counts the bots it found. any still missing an export are named under the prompt for online ai apps. [3]
3. choose **bring in**. open the first bot's chat in the new **grok bot** section of the sidebar. compare the names and counts there with your backup. [3]
4. choose an ai for each bot. review its permissions before you reconnect any apps. [9] [10]

an imported bot starts on **Full access**. by default, emails through connected apps wait for your yes. messages, comments and posts can go out without asking, up to 25 a day.

set **Sending on your behalf** to **Ask every time** to review each send through a connected app. [14] that setting doesn't cover clicks on websites.

![The Bring in from other apps screen in dusk bot's settings, with three steps: copy the prompt, paste it into Grok Bot, ChatGPT, Claude or Gemini, and save the file it makes.](https://dusk.bot/art/shots/import.webp?v=edd1eb38)

the prompt you can copy here is a different one, for bringing in any ai app. for one file per bot, use the message in this guide. in grok bot, “start import” brings in memories from another assistant. [1]

## how do i keep a routine from running twice?

pause the routine in grok bot before you turn it on in dusk bot. [3] on desktop, click the bot's name in grok bot, open **details** and use the switch beside the routine. [7]

start with a morning summary that goes only to you. watch the first two runs in the dusk bot chat before switching the next routine. [2]

for a local routine to run on time, leave dusk bot open and your computer awake. [dusk cloud](https://dusk.bot/pricing) runs routines on time with your laptop closed. [2]

missed a run on your computer? dusk bot runs it once if it's less than 12 hours late. open the app at 7 pm and you still get your 8 am summary. open it at 9 pm and dusk bot skips that run. [2]

## should i keep grok bot?

keep grok bot if you want the ai on the same bill or rely on slack or github events to start routines. [4] [6] new installs of dusk bot don't receive those events directly. you can ask the bot to look for changes on a schedule.

we make [dusk bot](https://dusk.bot/vs/grok-bot), a desktop app for running ai bots. you choose the model for each bot, so you can use a claude or chatgpt plan you already pay for. [9] on the desktop, your bots and their memory live on your own disk. [11]

## how do i cancel grok bot without deleting my account?

change or cancel the [x subscription or legacy grok build plan](https://dusk.bot/guides/grok-bot-pricing) that includes grok bot. there's no separate grok bot subscription. [4] to find your plan, open **settings** → **usage & billing** → **my plan** in grok bot. [12]

**delete account** also deletes your grok build account. grok removes the account data within 30 days. app store and google play subscriptions keep billing until you cancel them with apple or google. [4]

## questions

### can i export all my grok bot chats?

grok bot doesn't list a bulk chat export in its help pages. the setup file leaves out chat history. [1] [3] press CmdK on mac or CtrlK on windows and linux to find messages. choose **search older** if you only see recent results. copy the conversations you want to keep. [13]

### does exporting stop my grok bot routines?

no. the message asks grok bot to leave existing routines alone. scheduled routines arrive paused in dusk bot. the originals keep running in grok bot until you pause them. [3]

### is it safe to share my grok bot export?

treat the file as private. it can include personal facts and work instructions. the message asks the bot to leave out passwords and keys. dusk bot rejects files with field names that look like credentials. read the file yourself before importing it. [3]

### how much does it cost to move to dusk bot?

personal use on your own computer costs $0 and includes every feature. a work license costs $12 a month. [5] the desktop app comes with free models. if you choose a paid model, your ai provider bills you separately. [5] [9]

## sources

1. [grok bot docs: create, share and delete bots, and memory](https://docs.x.ai/grok-bot/bots.md), checked 28 december 2026
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot source: how the grok bot import works](https://github.com/DuskBotAI/duskbot/blob/main/docs/team-sharing.md), checked 28 december 2026
4. [grok bot faq: plans, deleting and cancelling](https://docs.x.ai/grok-bot/faq.md), checked 28 december 2026
5. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
6. [grok bot routine triggers and limits](https://docs.grok.com/grok-bot/routine-triggers.md), checked 28 december 2026
7. [grok bot skills, routine settings and pause controls](https://docs.x.ai/grok-bot/skills-routines-and-automations.md), checked 28 december 2026
8. [grok bot files, results and library](https://docs.grok.com/grok-bot/files-and-results.md), checked 28 december 2026
9. [dusk bot docs on choosing an ai](https://dusk.bot/docs/getting-started)
10. [dusk bot docs on files and connected apps](https://dusk.bot/docs/files-and-apps)
11. [dusk bot docs on where your data lives](https://dusk.bot/docs/privacy-and-data)
12. [grok bot settings and billing](https://docs.grok.com/grok-bot/settings-and-notifications.md), checked 28 december 2026
13. [grok bot chat search and keyboard shortcuts](https://docs.x.ai/grok-bot/chat-and-collaboration.md), checked 28 december 2026
14. [dusk bot docs on a bot's computer and permissions](https://dusk.bot/docs/computer)

## read next

- [**is grok bot worth $10 more a month than claude pro?** what the extra $10 a month buys.](https://dusk.bot/vs/grok-bot-vs-claude)
- [**should i use grok bot, meta's muse or openai's dots?** grok bot and muse can both call to book.](https://dusk.bot/vs/grok-bot-vs-muse)
- [**claude code for marketing that gets past the blank brief** catch the promise your brief never made.](https://dusk.bot/guides/claude-code-for-marketing)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
