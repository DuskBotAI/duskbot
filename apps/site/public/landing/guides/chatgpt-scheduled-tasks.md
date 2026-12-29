---
title: "ChatGPT scheduled tasks | Setup, limits by plan and 25 prompts"
description: "Set a reminder, schedule a daily briefing or get an alert when something changes. Find ChatGPT’s task manager, compare plan limits and try 25 prompts."
url: https://dusk.bot/guides/chatgpt-scheduled-tasks
---

# how do i set up and manage chatgpt scheduled tasks?

**to schedule a task in chatgpt, say what to do and when in a text chat, or open Scheduled → New task on the web.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/chatgpt-scheduled-tasks#how-made)

use **Scheduled** to read results, edit the schedule or pause a task. [1] as of 30 december 2026, you get 3 active tasks on free or go, 5 on plus, 10 on business or edu and 15 on pro or enterprise. [1]

## how many scheduled tasks can i have in chatgpt?

**a weekday briefing uses one slot, even though it runs five times a week.** these limits count active tasks. [1] openai confirms that go includes tasks, but doesn’t say whether go gets hourly runs or a choice of start time. [1] [4]

| plan | active tasks | schedule | app triggers |
| --- | --- | --- | --- |
| free [1] | 3 | once a day at most, in a window such as morning | no |
| go [1] [4] | 3 | timing options not stated | no |
| plus [1] | 5 | up to hourly, at a chosen time if eligible | yes |
| business [1] | 10 | up to hourly, at a chosen time if eligible | yes |
| edu [1] | 10 | up to hourly, at a chosen time if eligible | if an admin enables them |
| pro [1] | 15 | up to hourly, at a chosen time if eligible | yes |
| enterprise [1] | 15 | up to hourly, at a chosen time if eligible | if an admin enables them |

## how do i schedule a task in chatgpt?

**for a one-time reminder, type “tomorrow morning, remind me to renew my railcard” in a text chat.** look for chatgpt’s confirmation that it created the task. [1]

for a recurring task, try the job once before you put it on a schedule. [12]

1. open a chat and ask for the first briefing. “find three reports about electric buses published this week. skip opinion pieces. give me the publication date and original link for each.”
2. once you like the result, send the message below in the same chat. [3]

```
every weekday morning, repeat this search. include up to three stories published since the last briefing, including weekend news on mondays. if there’s nothing new, say so in one line.
```

1. open **Scheduled** in the sidebar. select the task and make sure the days and time match what you asked for. [1]
2. go to **Settings** → **Notifications**. choose **Push**, **Email** or both. for phone alerts, create a task in the mobile app and allow notifications when prompted. [1]

want each report to start fresh? choose **New task** in **Scheduled** and put the full instructions there. a task inside an existing chat can use the conversation so far. [3]

## where is the chatgpt task manager?

**chatgpt calls its task manager Scheduled.** open it in the web sidebar if you can’t find it in the desktop app. [1]

| where you are | how to find your tasks |
| --- | --- |
| web sidebar | select **Scheduled** |
| settings | open **Notifications** → **Manage tasks** |
| a task panel in chat | open **•••** → **See scheduled tasks** |

select a task to see recent results or change its schedule. click its title in the original chat to edit the instructions, pause it or delete it. [1] [3]

deleting the task leaves the chat intact. deleting the chat pauses the task. if you’ve shared a link to it, remove that link separately. [1]

## which chatgpt tasks work when my laptop is closed?

**set up an inbox summary on the web so it can run with your laptop off.** a desktop task that reads a local folder needs your computer on, the app running and the folder available. [3] [5]

try a one-time task before you make it daily. ask for the subject and time of the latest email from the ferry operator. shut the laptop and compare the answer with the message in your inbox when you return. if the times differ, look at which account you connected under **Settings** → **Plugins**. [1]

see also: [when your laptop is closed](https://dusk.bot/agents-when-laptop-closed)

**three places to look for the same ferry notice**

- **connected inbox** schedule the search on the web. the laptop can sleep.
- **chatgpt project** the task can’t read the notice stored in the project.
- **downloads folder** the desktop task needs your computer and app running.

the web task needs access to the notice through a service such as gmail. [1] [3]

## will chatgpt have my report ready at exactly 7 am?

**no. on eligible paid plans, a task set for 7 am can start as early as 6:55.** chatgpt can schedule the start up to five minutes either side of the time you choose. the actual start can slip further, and delivery takes time too. [1]

say your ferry operator posts a sailing bulletin at 7 am. a task set for 7 could read yesterday’s bulletin. try this instead.

```
every weekday at 7:10 am london time, read [operator’s bulletin link].
quote the date and time on the bulletin. if it’s missing or older than 7 am today, tell me to look at the operator’s page and stop.
otherwise, list cancellations for [route] this morning. include the link either way.
```

on free, choose a morning window and keep the date rule. [1] if you have to leave at 7:15, go straight to the operator before you set off.

**what a 7:10 am schedule buys you**

1. **7:00 am** the ferry bulletin is due.
2. **7:05 to 7:15 am** the window chatgpt can pick for the start.
3. **when the task runs** read the bulletin’s timestamp before trusting the sailing list.

example on an eligible paid plan. the task can start after 7:15. [1]

## what if i need a sixth scheduled task on chatgpt plus?

**pause a task you can do without.** you can also delete one or wait for a one-time reminder to finish. [1]

if you read your weather and train reports together, pause the weather task. edit the train task to cover both.

```
every weekday at 7 am london time, look up brighton’s forecast and delays on trains to london victoria. tell me if i need a raincoat or an earlier train. link to any service notices.
```

keep them separate if you’d want to pause one without losing the other.

the number of slots and your [chatgpt usage allowance](https://dusk.bot/ai-plans/chatgpt-limits) are separate limits. a task in chat can use your allowance even when it finds nothing worth sending. run it less often to reduce usage. [1]

## can chatgpt alert me only when something changes?

**yes. ask chatgpt to monitor a source, say which change matters and tell it when to stop.** a monitoring task can use earlier results to spot a change. [1]

```
every morning, look at [venue’s box office link] for [show]. only alert me when i can buy tickets for [date]. include the booking link and stop after that alert. if you can’t read the page, tell me.
```

“tickets go on sale friday” and “buy tickets” are different reasons to wake up. if you need to be there the minute sales open, use the venue’s own alert if it offers one. a morning search can miss the opening.

## can gmail, slack or github start a chatgpt task?

**yes. chatgpt work can respond to incoming email, slack channel messages and github pull request activity.** as of 30 december 2026, eligible plus, pro, business, edu and enterprise accounts have access. [1] free and go don’t. enterprise and edu admins must enable event triggers. [1]

1. on the web or in a supported mobile app, open **Settings** → **Plugins** and connect the account. add `@ChatGPT` to each slack channel you want to watch. for github, grant access to the repository. [1] [3]
2. in **Work**, describe what should start the task and what you want back. for gmail, you can narrow it down by sender or subject.
3. review **Trigger**, **Condition** and **Prompt**. finish any authorisation steps. open **Scheduled** to manage the task. [1]

one task can watch several events. it can’t also run at a set time. a refund alert and a 5 pm refund summary need separate tasks. [3]

as of 30 december 2026, all your event-triggered tasks together can run **30 times an hour and 720 times a day**. chatgpt can group several events into one run. [1]

## why didn’t my chatgpt scheduled task send a notification?

**open Scheduled and look for the latest run.** if the result is there, start with **Settings** → **Notifications** and your browser or phone permissions. [1]

| what you see | what to do |
| --- | --- |
| the report is late | look for a result in **Scheduled** before you set up a second task. both the start and the notification can be late. [1] |
| the original chat has gone quiet | select the task, then **Open chat** if shown. when a conversation fills up, new reports move to another chat. [1] |
| the task is paused | look for an approval request or a disconnected app. archiving the chat or leaving the task inactive can also pause it. resume it in **Scheduled**. [1] |
| the report leaves out a project file | a task created in a chatgpt project can’t read files stored in that project. put the essential details in the task instructions. [1] |
| you can’t create the task | try a regular text chat. voice chats, custom gpts and locked chats don’t support scheduling. [1] |

if a monitoring task ran successfully, it may have found no change that matched your instructions. [1]

## what are 25 useful chatgpt scheduled task ideas?

**start with something you already look up every day.** replace the words in brackets and connect any apps the prompt needs. try the request once to see what chatgpt can reach. [3] [12]

**5 things to watch, including on free**

1. every monday morning, compare [pricing page] with last week. show old and new prices for the same billing period.
2. every friday morning, find new public tenders for [service] in [region]. include the links and closing dates.
3. every morning, flag disruptions on [rail route] for tonight. link to the operator’s notice.
4. every thursday, look for official recalls of [product and model]. include affected batch numbers.
5. every monday, find new jobs on [company careers page] matching [role and location]. link only to open applications.

**5 daily or weekly routines, including on free**

1. every sunday, plan five dinners using produce in season in [city]. combine the ingredients into one shopping list.
2. every weekday morning, teach me a [language] phrase for [work situation]. quiz me on the previous one.
3. every friday, find three new papers on [topic]. give one finding and one limitation per paper.
4. every saturday morning, find free events in [neighbourhood] for the coming week. include dates and booking links.
5. every monday morning, give me one practice problem on [subject]. wait for my answer before showing the solution.

**5 inbox and calendar prompts for eligible paid plans**

1. weekdays at 7 am, flag overlapping meetings on my calendar today. find the next free half hour.
2. weekdays at 8 am, list unanswered questions in gmail since last night. include the sender and any deadline.
3. fridays at 4 pm, find promises i made in sent mail this week. quote any that still need a follow-up.
4. mondays at 9 am, find invoices due this week in gmail. show amounts, due dates and email links.
5. at 5 pm daily, list tomorrow’s meetings. use our last email exchange to suggest one question for each person.

**5 timed reports for eligible paid plans**

1. hourly on [launch date], find new public complaints about [product]. group duplicates and link to one example per issue.
2. on the 25th of each month at 8 am, use emailed receipts to list next month’s renewals. flag estimated dates.
3. mondays at 9 am, read last week’s threads in [project channel]. list open questions and who last replied.
4. wednesdays at noon, find applicants in gmail who’ve waited five days for a reply. draft a follow-up here for each.
5. thursdays at 3 pm, turn unresolved items in [channel] into an agenda for friday. link each item to its thread.

**5 app triggers for eligible plus, pro, business, edu and enterprise accounts** [1] [3]

1. when gmail gets a message from [client], summarise the request and draft a reply here. don’t send it.
2. when an email subject contains [order number], extract the latest delivery date. flag any change.
3. when someone posts in #support, classify the message as a bug, question or refund request. quote the key sentence.
4. when a pull request opens in [repository], flag changes to payments or permissions. name the files to review first.
5. when a pull request labelled [release] merges in [repository], draft a release note here. leave out internal changes.

see also: [grok bot routines](https://dusk.bot/guides/grok-tasks)

## when should i use another scheduler?

**stay with chatgpt if your daily briefing fits your plan.** [compare schedulers](https://dusk.bot/scheduled-ai-tasks) if you need more slots or shorter intervals.

as of 30 december 2026, [gemini](https://dusk.bot/guides/gemini-scheduled-actions) allows 10 active schedules on eligible accounts with history on. it prepares results up to an hour early, so it can miss late changes. [6]

if you already pay for claude, [claude cowork](https://dusk.bot/guides/claude-scheduled-tasks) includes scheduling on every paid plan. [7]

if you need a regular 15-minute interval, a [routine](https://dusk.bot/docs/routines) in dusk bot, which we make, can look for new issues that often. each bot keeps its own memory. [2] [8] for a [folder on your laptop](https://dusk.bot/docs/files-and-apps), keep the computer awake and the app open. [2]

to run a routine with your laptop off, [use a hosted computer](https://dusk.bot/docs/dusk-cloud) with access to the source. [2] as of 30 december 2026, our plus plan costs $20 monthly for personal use. [9] if you sign in to codex with chatgpt, those runs still count towards your plan limits. [10] [11] your provider’s terms govern how you use that sign-in.

![The Routines panel beside a bot's chat in dusk bot: an inbox sweep every 2 hours from 7 AM to 11 PM, and one for each new support email, both switched on.](https://dusk.bot/art/shots/routines.webp?v=1401c246)

the top switch pauses the inbox sweep that runs every two hours. the shop and its orders are demo data.

## questions

### can chatgpt create a schedule and remind me to follow it?

yes. ask for a weekly study schedule first. then reply in the same chat, “every weekday morning, remind me what to study today and give me one practice question.” look for the task confirmation and its entry in **Scheduled**. [1] [3]

### can chatgpt run a task every 15 minutes?

a regular schedule can’t repeat every 15 minutes. as of 30 december 2026, the shortest interval is one hour on eligible paid plans. openai also describes shorter intervals for active follow-ups in a chat, such as watching a job until it finishes. [1] [3]

### can a scheduled task use files from a chatgpt project?

no. a task created in a project can’t read the files you uploaded or saved there. [1] for a fixed reference, put the details in the prompt. for a changing one, use a source the web chat can reach through a connected app. try the prompt once before scheduling it. [3]

### can i share a scheduled task in chatgpt?

yes. in **Scheduled**, open the **•••** menu for an eligible active or paused task. choose **Share**, review the instructions and select **Copy link**. anyone who can open the link can read the instructions. recipients schedule their own copies with their own app permissions. [1]

## sources

1. [openai help on scheduled tasks in chatgpt](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 30 december 2026
2. [dusk bot docs on routines](https://dusk.bot/docs/routines)
3. [openai on scheduled tasks on the web and desktop](https://learn.chatgpt.com/docs/automations), checked 30 december 2026
4. [openai on what chatgpt go includes](https://help.openai.com/en/articles/11989085-what-is-chatgpt-go), checked 30 december 2026
5. [openai on scheduling inbox reviews while your computer is off](https://learn.chatgpt.com/use-cases/manage-your-inbox), checked 30 december 2026
6. [google on schedules in gemini apps](https://support.google.com/gemini/answer/16316416?hl=en), checked 30 december 2026
7. [anthropic on recurring tasks in claude cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 30 december 2026
8. [dusk bot docs on bots](https://dusk.bot/docs/bots)
9. [dusk bot docs on plans and billing](https://dusk.bot/docs/account-and-billing)
10. [openai on chatgpt and codex usage limits](https://learn.chatgpt.com/docs/pricing), checked 30 december 2026
11. [openai on signing in to codex with chatgpt](https://learn.chatgpt.com/docs/auth), checked 30 december 2026
12. [openai’s walkthrough for turning a prompt into a recurring task](https://learn.chatgpt.com/training/walkthroughs/automate-tasks), checked 30 december 2026

## read next

- [**how many images can i generate with chatgpt free?** your reset time is in the limit notice.](https://dusk.bot/guides/chatgpt-image-limit)
- [**what are the best chatgpt apps to connect?** which apps can read, edit or send?](https://dusk.bot/guides/best-chatgpt-apps)
- [**can chatgpt analyze videos?** a timestamp doesn’t mean it heard the audio.](https://dusk.bot/guides/can-chatgpt-analyze-videos)
- [**can chatgpt edit photos?** change the background. keep the freckles.](https://dusk.bot/guides/can-chatgpt-edit-photos)
- [**can chatgpt make videos?** gifs in chat, realistic video by plugin.](https://dusk.bot/guides/can-chatgpt-make-videos)
- [**how do i write a cover letter with chatgpt that sounds like me?** one good story fits on half a page.](https://dusk.bot/guides/chatgpt-cover-letter)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
