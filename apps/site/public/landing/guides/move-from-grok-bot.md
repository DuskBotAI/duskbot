---
title: "Export your Grok Bot: move skills, memory and routines"
description: "Grok Bot has no export button. Send it this message and it writes its skills, memory and routines to a file. What comes over, what doesn't, and how to switch."
url: https://dusk.bot/guides/move-from-grok-bot
---

# how to export your grok bot, with the message to send it

grok bot has no export button, so you ask the bot to write its own setup down.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/move-from-grok-bot#how-made)

send it the message below and it saves a file with its instructions, skills, memories and routines. keep that file as a backup, or import it into dusk bot from settings, general, start import. chats, app sign-ins and the model never come over.

## what comes over and what doesn't

| in grok bot | in dusk bot |
| --- | --- |
| name, title and instructions [3] | yes, as a new bot |
| skills [3] | yes. one that looks risky to the skill scan stays off |
| memories and facts about you [3] | yes, as notes you can read and edit |
| routines on a schedule [3] | yes, **paused**, so nothing runs twice |
| routines started by slack, github, email or another event [3] | no. the details are saved in the bot's memory so you can set them up again |
| connected apps [3] | no. sign in to each one again |
| chat history [3] | no |
| files on the grok bot computer [3] | no. download them first |

![The Bring in from other apps screen in dusk bot's settings, with three steps: copy the prompt, paste it into Grok Bot, ChatGPT, Claude or Gemini, and save the file it makes.](https://dusk.bot/art/shots/import.webp?v=edd1eb38)

settings, general, start import: copy a prompt, paste it into your old app, bring back one file.

## send each bot this message

open a chat with the bot in grok bot and paste this. do it once per bot, so each file belongs to one of them. you'll also find a copy button for it in dusk bot's import screen.

```
I'm moving to another assistant and need a complete, machine-readable copy of your setup. Do not change, pause or delete anything.

Write one JSON document with exactly this shape, then save it as grok-bot-export-<your name>.json (your name in lowercase, spaces as hyphens): in my Downloads folder if you can write to my computer, otherwise in your workspace, and attach it to your reply. If you cannot attach files, put the whole document in a single json code block instead.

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

see also: [grok bot alternatives](https://dusk.bot/alternatives/grok-bot), [grok bot pricing](https://dusk.bot/guides/grok-bot-pricing)

## then bring the files in

1. save each file in your downloads folder. the name has to begin with `grok-bot-export`.
2. in the dusk bot desktop app, open **settings**, **general** and choose **start import**.
3. find the grok bot row. it counts the bots it found and names any that haven't written a file yet.
4. choose **bring in**. your bots land in their own section of the sidebar, and the first one tells you what came over. [3]
5. pick an ai for each bot, and connect the apps it needs.

if the bot refuses or says the file is too long, ask it to send the rest as a second file in the same shape. both are read together.

**the move, one bot at a time**

1. **ask the bot** it writes its own setup to a file.
2. **start import** in the desktop app's settings, under general.
3. **switch the routines** off in grok bot, then on in dusk bot.

## switch routines over one at a time

turn a routine off in grok bot, then on in dusk bot. never both, or a client gets two emails.

start with something harmless you'd notice, like a morning summary. watch it run twice. on your own computer, dusk bot has to be open and awake at that time. [2] [dusk cloud](https://dusk.bot/pricing) runs it on time with the laptop shut.

## just want a backup?

the same file works. keep it somewhere safe, one per bot, and make a new one after big changes. ask the bot what it remembers about you, too. there's no memory screen for a personal bot, so chat is the only way to see it. [1]

the grok bot menu **share**, **create a copy** makes a public template with the identity, skills and routines. it isn't a private backup, because anyone with the link can open it, and memory stays out. [1]

deleting a bot deletes its memory, routines and chats for good. if you're unsure, use **hide from sidebar**. [1]

## cancelling grok bot without losing your account

there's no grok bot subscription to cancel. it's part of an x subscription or an older grok build plan, so you change or cancel that plan. [4]

don't use **delete account** to stop paying. deleting grok bot deletes your grok build account with it, and everything is gone within 30 days. an app store or google play subscription keeps billing until you cancel it with apple or google. [4]

## should you move at all?

stay if you want the ai included in one bill, or if your work depends on slack and github events starting a routine by themselves. grok bot does that better today.

move if you want to choose the ai, already pay for claude or chatgpt, or want your bots and their memory on your own disk. [grok bot next to dusk bot](https://dusk.bot/vs/grok-bot) has the details.

## questions

### can i export my grok bot chats?

not in one go. grok bot's docs describe no full chat export, and the message above doesn't ask for history. copy out the conversations you need before you delete anything. [1]

### does exporting change or stop my grok bot?

no. the message tells the bot not to change, pause or delete anything. your routines keep running there until you pause them.

### is it safe to put my grok bot export in another app?

read it first. the message tells the bot to leave out passwords and keys, and dusk bot refuses a file that has fields that look like credentials. [3]

### do i need to pay to move to dusk bot?

no. the desktop app is free for personal use with every feature, and it comes with free models. work use needs a license. [5]

## sources

1. [grok bot docs: create, share and delete bots, and memory](https://docs.x.ai/grok-bot/bots.md), checked 28 december 2026
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot source: how the grok bot import works](https://github.com/DuskBotAI/duskbot/blob/main/docs/team-sharing.md), checked 28 december 2026
4. [grok bot faq: plans, deleting and cancelling](https://docs.x.ai/grok-bot/faq.md), checked 28 december 2026
5. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)

## read next

- [**is grok bot worth $10 more a month than claude pro?** what the extra $10 a month buys.](https://dusk.bot/vs/grok-bot-vs-claude)
- [**should i use grok bot, meta's muse or openai's dots?** grok bot and muse can both call to book.](https://dusk.bot/vs/grok-bot-vs-muse)
- [**claude code for marketing that gets past the blank brief** catch the promise your brief never made.](https://dusk.bot/guides/claude-code-for-marketing)
- [**claude code routines are now called scheduled tasks** three ways to repeat, with different homes.](https://dusk.bot/guides/claude-code-routines)
- [**which ai agents keep working when your laptop is closed?** what keeps running, on which plan, at what price.](https://dusk.bot/agents-when-laptop-closed)
- [**an ai agent that controls your computer: what it can do and how to start** what it can click, and what you should.](https://dusk.bot/ai-agent-that-controls-your-computer)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
