---
title: "Gemini scheduled actions: the 10-task limit and how to set up"
description: "Gemini allows 10 active schedules, and Google's help page asks for no paid plan. How to set one up, why it's missing, and why news can be an hour old."
url: https://dusk.bot/guides/gemini-scheduled-actions
---

# gemini scheduled actions: how to set one up, and the limit of 10

you can have 10 active schedules in gemini at once.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/gemini-scheduled-actions#how-made)

to make one, type what you want and how often, like "every weekday at 8am, sum up the news on solar panels", and gemini replies with a summary of the schedule. google's help page doesn't ask for a paid plan. it does say the feature is still reaching personal accounts bit by bit, so you may not have it yet.

## the rules in one place

google's help page, read on 28 december 2026.

| question | answer |
| --- | --- |
| how many? [1] | 10 active at a time. pause or delete one to add another |
| how often? [1] | daily, weekly or monthly |
| who has it? [1] | personal google accounts, gradually, and work or school accounts on a qualifying workspace edition |
| what must be on? [1] | **history** in gemini. with it off, schedules aren't available |
| when is it written? [1] | in the hour before your delivery time |
| where does it show up? [1] | marked unread in the web sidebar, and a notification in the mobile app |

## set one up

1. go to gemini.google.com and sign in.
2. make sure history is on.
3. type the job with a time and a rhythm: "every monday at 9am, give me new events in leeds this week, with links."
4. read the summary gemini sends back. wrong day or time? tell it in the same chat, or click **more**, then **edit**.
5. find all of them later under **scheduled** in the sidebar. [1]

if the job uses gmail, calendar or another app, connect that app to gemini first. [1]

## why the news can be an hour old

gemini writes your answer early so it's ready on time. google says it prepares the content within the hour before delivery, and warns that fast-moving numbers like share prices won't be current. [1]

so use it for digests, not alerts. adding "put the date and time beside each source" shows you how fresh each item is.

## it's missing, or it stopped

- **no scheduled page:** the rollout may not have reached your account. on a work or school account, your edition has to qualify. google's page names no paid personal plan, so i wouldn't upgrade just for this.
- **it used to work:** google turns schedules off after a stretch of inactivity. open **scheduled**, hover over it, click **more**, then **resume**.
- **wrong town in the weather:** gemini keeps using the place where you made the schedule. name the city in the prompt.
- **no alert on your phone:** look at the gemini app's notification setting on the device. [1]

see also: [claude scheduled tasks](https://dusk.bot/guides/claude-scheduled-tasks)

## eight schedules that suit it

each of these is fine being up to an hour old.

- every morning at 7, today's calendar and anything unread that asks me a question. (connect calendar and gmail)
- every weekday, five headlines on [your field] with links and dates.
- every friday, new restaurants or shows in [city] for this weekend.
- every sunday, a week of dinners using [what's in the freezer], plus a shopping list.
- every day, five quiz questions on [subject]. mark yesterday's answers.
- every monday, tour dates announced last week for [three bands].
- first of the month, one skill to practise and a plan of ten minutes a day.
- every evening, a two-minute summary of what happened in [league].

## scheduling gemini outside the app

if you write scripts, schedule google's command-line tool instead. it's called antigravity cli now, and `agy -p "your prompt"` runs it once with no window. google's faq says running it unmodified this way is allowed, including when another tool calls it. pulling its sign-in out for use in other software isn't. [2]

## when to use something else

gemini is the easy choice if you live in google's apps and want a daily or weekly read.

pick [chatgpt tasks](https://dusk.bot/guides/chatgpt-scheduled-tasks) if you want hourly runs or a job that starts when an email lands. free accounts there get three. pick [grok bot](https://dusk.bot/guides/grok-tasks) if the job needs a browser. the [scheduler comparison](https://dusk.bot/scheduled-ai-tasks) puts all of them in one table.

a dusk bot routine is for a job with a memory, run by a bot you can correct in chat. it runs on your computer while that's awake, or on [dusk cloud](https://dusk.bot/pricing). [3]

see also: [apps that use your subscription](https://dusk.bot/guides/apps-that-use-your-ai-subscription)

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

a bot's routines sit beside its chat, each with its own switch. demo data.

## questions

### how many scheduled actions can i have in gemini?

ten active ones. paused schedules don't run, and you can resume or delete them from the scheduled page. [1]

### do gemini scheduled actions need google ai pro?

google's help page doesn't list a paid plan for personal accounts. it asks for a personal or qualifying work account with history on, and says the rollout is gradual. [1]

### can gemini run a task every hour?

google describes daily, weekly and monthly schedules. for hourly runs, a paid chatgpt plan or a grok bot routine fits better. [1]

### why did my gemini schedule stop?

it was probably turned off for inactivity. open scheduled in the sidebar and resume it. [1]

## sources

1. [google help: schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 28 december 2026
2. [google antigravity faq: headless mode and other tools](https://antigravity.google/docs/faq), checked 28 december 2026
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)

## read next

- [**a gmail assistant that sorts, drafts and briefs you** what a bot can really do in your inbox.](https://dusk.bot/integrations/gmail)
- [**a google drive assistant that finds the right file** find the file, then decide what moves.](https://dusk.bot/integrations/google-drive)
- [**a google sheets bot that flags low stock by row** name the tab. bound the change.](https://dusk.bot/integrations/google-sheets)
- [**where do ai agents run when your laptop is closed?** four places a bot can live, and what each costs.](https://dusk.bot/agents-when-laptop-closed)
- [**an ai agent that controls your computer: what it can do and how to start** what it can click, and what you should.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**an ai chief of staff for the loose ends** bring the decisions back to you.](https://dusk.bot/ai-chief-of-staff)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
