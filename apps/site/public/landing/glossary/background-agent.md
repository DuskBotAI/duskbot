---
title: "What is a background agent? Will it run with the lid shut?"
description: "See which AI tasks keep running while your laptop sleeps, when a cloud agent needs local files and how to spot a half-finished report."
url: https://dusk.bot/glossary/background-agent
---

# what is a background agent?

**a background agent is ai that works on a task while you do something else.** closing your laptop can stop a local agent.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/glossary/background-agent#how-made)

a cloud agent can keep going if it has the files and access it needs. [1] [3] for example, claude cowork can work in the cloud while you’re offline, but opening a new file on your laptop still requires the desktop app. [3]

## in one line

background describes how much attention a task needs. where the agent runs determines whether you can turn off your computer.

## an example

**gordon needs a list of missing costume sizes before rehearsal.** in this example, he leaves an agent comparing the cast list with the fitting sheets while he sets out chairs. one sheet won’t open.

| what the agent can see | what belongs in the report | who needs to act |
| --- | --- | --- |
| the lead’s size appears on the fitting sheet | size on file | nobody |
| the understudy’s row has an empty size field | missing size | ask the understudy |
| the chorus sheet won’t open | sizes unknown | ask wardrobe for a readable copy |

sending the entire chorus back for measurements would waste rehearsal time. the first question is whether anyone can open the file.

## what should i ask for before walking away?

**ask the agent to account for the files it couldn’t read.** here’s a request you can adapt. use role names when the job doesn’t need personal details.

```
compare the cast list with the fitting sheets.
list the sheets you opened and any you couldn’t read.
count the roles with a size, a blank or an unreadable record.
list each role once. if two sheets disagree, flag that role
separately and show which sheets disagree.

leave the report here. don’t change files or message the cast.
if a file won’t open, finish the rest and tell me which copy
to replace.
```

compare the total across all groups with the cast list. if a role appears in two groups, the report needs another pass. stay with the task if every missing size means an immediate fitting.

## what keeps working when i close my laptop?

**look at where the agent runs and where the next file lives.** we make dusk bot, a desktop app for running ai bots. you can run the bot locally or use [our cloud computer](https://dusk.bot/docs/dusk-cloud). [1] [4]

| where the work runs | while the laptop sleeps | what can still go wrong |
| --- | --- | --- |
| the app on your laptop | local work stops | a scheduled run may start too late for rehearsal [1] |
| our cloud computer | a routine can start on time | the read-only copy of a shared folder updates only while the laptop is on [4] |
| claude cowork in the cloud | work can continue on anthropic’s servers | to fetch a new file from a connected local folder, claude needs the desktop app open [3] |

before you shut the lid, ask the agent to read the revision date printed on the chorus sheet. if it reports yesterday’s date, resolve that first. a timely report based on the wrong copy won’t help the wardrobe team.

see also: [ai agent sandbox](https://dusk.bot/glossary/ai-agent-sandbox), [always-on ai agent](https://dusk.bot/glossary/always-on-ai-agent)

**can the 5 pm run start before a 6 pm rehearsal?**

**on the laptop**

1. **4 pm** the laptop sleeps
2. **5 pm** the routine misses its start
3. **7 pm** you reopen the app. it catches up too late

**on our cloud computer**

1. **4 pm** the laptop sleeps
2. **5 pm** the routine starts on the last shared copy
3. **7 pm** look for the result in chat

this example uses the default catch-up setting. starting on time gives the agent an hour to finish. [1] [4]

## can i text the agent from the venue?

**yes, if the machine running it is reachable.** with our cloud option, sign in on your phone using the same email. the phone links automatically and works with the laptop off. pairing directly with the laptop requires it to stay on with the app running. [2]

on the way to rehearsal, ask which fitting sheet the bot still needs. if it says “chorus”, ask the wardrobe team for just that replacement. the phone app can also notify you when a bot has a question. [2]

## does a background task repeat on its own?

**no. you can start a background job once and leave it at that.** a [routine](https://dusk.bot/glossary/ai-routine) adds a time or trigger. for a week of rehearsals, try asking for the report each afternoon and pause the routine after closing night.

in our app, the routine card shows the next runs. open the routine in the bot’s side panel for recent runs or choose **Run now**. the report lands in chat. [1] if you want tomorrow’s run to start without you, [compare the ways to keep a bot available](https://dusk.bot/agents-when-laptop-closed).

## questions

### how long can a missed routine wait?

in our desktop app, the default as of december 2026 is one catch-up run if you return less than 12 hours late. older runs are skipped. you can set a different cutoff for each routine or tell it never to catch up. [1] [5]

### can a cloud agent see a fitting sheet i just edited?

only if it can reach the new copy. leave your laptop on while our cloud computer updates its read-only copy of a shared folder. ask for a detail that appears only in the latest version before you rely on it. [4]

### how can i tell if an agent finished or got stuck?

look for a report that names every source and any gaps. in our desktop app, the chat shows each tool the bot uses as it works. if it asks a question, answer there or stop the run. [6]

## sources

1. [dusk bot docs: routines and missed runs](https://dusk.bot/docs/routines)
2. [dusk bot docs: phone pairing](https://dusk.bot/docs/phone)
3. [Anthropic, Claude Cowork in the cloud and access to local folders](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), checked 30 december 2026
4. [dusk bot docs, cloud computers and shared folder copies](https://dusk.bot/docs/dusk-cloud)
5. [dusk bot release notes, per-routine limits on late starts](https://dusk.bot/changelog)
6. [dusk bot docs, watching and stopping a task](https://dusk.bot/docs/bots)

## read next

- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how do i schedule a claude code routine?** what runs while the laptop sleeps?](https://dusk.bot/guides/claude-code-routines)
- [**how do i use codex mobile on iphone or android?** choose where the code runs before you leave.](https://dusk.bot/guides/codex-mobile)
- [**how do i schedule a task in grok bot?** estimate weekly usage before you schedule.](https://dusk.bot/guides/grok-tasks)
- [**what is an ai agent?** what it finds changes what it does next.](https://dusk.bot/guides/what-is-an-ai-agent)
- [**how do i triage github issues with ai?** two similar reports, one useful question.](https://dusk.bot/routines/github-issue-triage)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
