---
title: "Gemini scheduled actions: how to set up 10 or 50 schedules"
description: "Set up a recurring prompt in Gemini, fix missing alerts and see why an 8 am brief can miss a 7:45 email. The limit is 10 in chat and up to 50 in Task mode."
url: https://dusk.bot/guides/gemini-scheduled-actions
---

# how do gemini scheduled actions work?

turn on gemini history, then tell gemini what to do and when to repeat it.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/gemini-scheduled-actions#how-made)

chat allows 10 active schedules, while task mode allows 10 on google ai plus or without a subscription and 50 on pro or ultra. [1] [4] google is rolling out chat schedules to personal accounts. work and school accounts need a qualifying workspace edition. [1]

## what's the difference between scheduled actions and tasks in gemini?

as of 30 december 2026, chat lets you pick a delivery time. task mode on pro and ultra raises the limit and can also watch for events. [1] [4]

| where you start | active schedules | when it runs |
| --- | --- | --- |
| gemini chat [1] | 10 | daily, weekly or monthly at a delivery time you choose. |
| task mode without a subscription or with google ai plus [4] | 10 | up to once a day per task. choose overnight, daytime or evening. |
| task mode with google ai pro or ultra [4] | 50 | once, hourly, daily, weekly, monthly or yearly. you can also monitor gmail or a topic. |

see also: [apps that use your subscription](https://dusk.bot/guides/apps-that-use-your-ai-subscription), [gemini pricing](https://dusk.bot/ai-plans/gemini)

## how do i schedule a weekly update in gemini chat?

**use regular chat for a friday list at a particular time.** in task mode, choosing an exact time requires google ai pro or ultra. [1] [4]

1. sign in at [gemini.google.com](https://gemini.google.com/). open **Settings**, then **Gemini History**. make sure history is on. [5] [1]
2. paste the request below into a regular chat. click **Submit**.
3. look for a schedule summary in the reply. open **Scheduled** in the sidebar to find the schedule later. [1]

```
every friday at 4 pm, find up to three free concerts in leeds this weekend. include the venue, start time and booking link. flag any that need a ticket even though entry is free.
```

want an extra day to book? ask in the same chat to send the list on thursdays instead, keeping the concerts to saturday and sunday. you can also click **More**, then **Edit**. [1]

## why did my 8 am briefing miss a 7:45 email?

**gemini prepares chat updates up to an hour before delivery.** if gemini reads your inbox at 7:20, a cancellation at 7:45 can miss the 8 am briefing. [1]

if you need mail through 8 am, ask for delivery at 9 am. give gemini a fixed time range so the cutoff stays the same each morning. for a last-minute cancellation, read the inbox directly.

connect gmail before scheduling. add google calendar if you want meetings too. [1] on a personal account, open **customize** in the sidebar, then **connectors**. find the app and click **add**. [6]

```
every day at 9 am, review my gmail from 8 am yesterday to 8 am today. list only messages that need a reply. show the sender, the question and a link to the message.
```

for news, ask for each article's publication date and time beside its link. stock prices can already be out of date when a briefing arrives. [1]

**why the cancellation misses the morning brief**

1. **7:20 am** gemini prepares the update from your inbox.
2. **7:45 am** the organiser cancels by email.
3. **8 am** the brief arrives with the original meeting time.

an example of the one-hour preparation window for chat schedules.

## why are my gemini scheduled actions not working?

**open scheduled in the web sidebar and look for the latest reply.** gemini also marks the chat as unread under **all**. if the reply is there, the schedule ran. look at your phone's notification settings next. [1]

- **scheduled is missing.** on a phone, open the gemini menu. if **scheduled** is missing there too, confirm history is on. google may still be rolling out access to your personal account. [1]
- **no reply.** gemini can turn off a chat schedule after inactivity. in **scheduled**, hover over it, click **more** and choose **resume**. [1] in the mobile app, press and hold the schedule, then tap **resume**. [7] [8]
- **no alert on android.** open **settings**, **notifications**, then **app notifications**. choose **google**, then **show unused categories** and **gemini**. turn on gemini notifications. [7]
- **no alert on iphone.** search settings for **gemini**, open **notifications** and turn on **allow notifications**. [8]
- **can't add another schedule.** once you reach 10 active chat schedules, hover over one in **scheduled**. click **more**, then **pause** or **delete**. a paused prompt won't run until you resume it. [1]

## can gemini run every hour or when an email arrives?

**yes, choose task mode with google ai pro or ultra.** you must be 18 or older and use a personal account with history on. google doesn't offer task mode in the european economic area, nigeria, switzerland or the uk. [4]

select **Task** below the prompt box. try “when a hotel confirmation arrives in gmail, pull out the check-in date and cancellation deadline.” a gmail monitor can match a filter. google warns that monitors can lag, so keep time-critical alerts with the sender. [4]

to test a timed task on the web, open **scheduled**, hover over the task and select **more**, then **run now**. [4]

start times are approximate. a late task can still run when traffic eases. if you hit your [gemini usage limit](https://dusk.bot/ai-plans/gemini-limits) or already have 15 tasks running, gemini skips that run. [4]

## why can’t i add a schedule if only one task is running?

**a saved schedule takes up a slot even between runs.** google’s limit of 15 tasks running at once is separate from the number of active schedules you can save. [4]

say your personal account has google ai plus and you already have 10 active task schedules. even if the only task running now is a travel brief, you need to free up a schedule slot. [4]

open **Scheduled** on the web. look under **Active** for a task you can pause. leave the ones under **Paused** and **Completed** alone. try creating your new schedule again. [4]

## when should i use another scheduler?

**stick with gemini for a daily gmail or calendar summary.** if task mode is unavailable on your account, [compare schedulers](https://dusk.bot/scheduled-ai-tasks) by what starts the job.

- [chatgpt tasks](https://dusk.bot/guides/chatgpt-scheduled-tasks) can run hourly on eligible paid plans. on eligible plus accounts, a new gmail message can start a task in chatgpt work. chatgpt free allows 3 active tasks. each can run once a day at most. [9]
- [grok bot](https://dusk.bot/guides/grok-tasks), xai's agent app, can run an hourly routine in a cloud browser. [10] [11]

we make dusk bot, a desktop app for running ai bots. a bot can remember your preferences across chats. for example, tell it to leave newsletters out of your morning brief. [12]

local routines need the app open and your computer awake. the [hosted plus plan](https://dusk.bot/pricing) runs them with your computer off. hosting for personal use starts at $20 billed monthly. [3] [13]

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

a bot's routines sit beside its chat, each with its own switch. demo data.

## questions

### do i need google ai pro for gemini scheduled actions?

no. google's plan table shows checkmarks for google ai plus, pro and ultra only. [14] the chat setup instructions list no paid requirement and say access is rolling out to all personal accounts. [1] try the prompt before upgrading.

### which google workspace plans include scheduled actions?

business standard, business plus, enterprise standard and enterprise plus include chat schedules. business starter doesn't. [15] for schools, google lists google ai pro for education. [16] your administrator controls gemini history. [5]

### why does gemini still give me the weather for my old city?

gemini chat uses the location where you created the schedule. edit the prompt to name the new city. [1] a timed task also keeps its original time zone when you travel. ask gemini to change the schedule to your new time zone. [4]

### can i schedule gemini from a script?

yes. run `agy -p "your prompt"` once per scheduled job. [2]

as of 30 december 2026, google allows calls to its unmodified antigravity cli. don’t reuse its credentials directly in another app, share an account or use it as a model proxy. read google’s terms first. [2]

## sources

1. [google help: schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 30 december 2026
2. [google antigravity faq: headless mode and other tools](https://antigravity.google/docs/faq), checked 30 december 2026
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [google help on schedules for tasks in gemini](https://support.google.com/gemini/answer/17094710?hl=en), checked 30 december 2026
5. [google help on gemini history](https://support.google.com/gemini/answer/13278892), checked 30 december 2026
6. [google help on connecting apps to gemini](https://support.google.com/gemini/answer/13695044), checked 30 december 2026
7. [google help on schedule notifications for android](https://support.google.com/gemini/answer/16316416?co=GENIE.Platform%3DAndroid&hl=en), checked 30 december 2026
8. [google help on schedule notifications for iphone and ipad](https://support.google.com/gemini/answer/16316416?co=GENIE.Platform%3DiOS&hl=en), checked 30 december 2026
9. [openai help on scheduled tasks in chatgpt](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 30 december 2026
10. [grok bot docs on routines and schedules](https://docs.x.ai/grok-bot/skills-routines-and-automations.md), checked 30 december 2026
11. [grok bot docs on browser access](https://docs.x.ai/grok-bot/computer-and-apps.md), checked 30 december 2026
12. [how dusk bot remembers your instructions](https://dusk.bot/docs/memory)
13. [dusk cloud plans and billing](https://dusk.bot/docs/account-and-billing)
14. [google's feature table by plan](https://support.google.com/gemini/answer/16275805), checked 30 december 2026
15. [google workspace business and enterprise features](https://support.google.com/gemini/answer/14620100), checked 30 december 2026
16. [google workspace for education features](https://support.google.com/gemini/answer/14620100?co=DASHER._Family%3DEducation), checked 30 december 2026

## read next

- [**what are google gemini gems and where did mine go?** find your gems and switch to skills.](https://dusk.bot/guides/gemini-gems)
- [**does notebooklm have an api?** create a notebook from your terminal.](https://dusk.bot/guides/notebooklm-api)
- [**how do i use notebooklm for studying?** turn wrong answers into flashcards.](https://dusk.bot/guides/notebooklm-for-studying)
- [**how do i set up notebooklm mcp in claude code?** add sources straight from claude code.](https://dusk.bot/guides/notebooklm-mcp)
- [**how much does notebooklm cost?** which limit is worth paying for.](https://dusk.bot/guides/notebooklm-pricing)
- [**how much does google antigravity cost?** what happens when your quota runs out.](https://dusk.bot/ai-plans/antigravity)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
