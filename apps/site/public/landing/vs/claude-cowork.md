---
title: "Claude Cowork vs Claude Code on the $20 Pro plan"
description: "Claude Pro covers both for $20 a month. Learn when to use each tool, how to move a Cowork task into Claude Code and which tasks need your laptop awake."
url: https://dusk.bot/vs/claude-cowork
---

# when should i use claude cowork vs claude code?

claude pro ($20 a month) includes cowork for documents and claude code for software. [4] we make dusk bot for people who want several ai bots on their computer. [18]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/claude-cowork#how-made)

use claude cowork to spot a changed deadline in a proposal. use claude code to fix the script that calculates that deadline. both count toward the same five-hour and weekly limits on pro. [15]

## the short version

### pick claude cowork if

- you need a table of changed terms with the section number for each. [1]
- you need an editable presentation or an excel spreadsheet with working formulas. [3]

### pick claude code if

- you want to fix a bug and add a test that catches it next time. [14]
- you want to review edits line by line. choose **Manual** in a local session to accept or reject each change. [16]

see also: [openclaw vs claude](https://dusk.bot/vs/openclaw-vs-claude), [manus vs claude](https://dusk.bot/vs/manus-vs-claude)

## which tasks keep running when i close my laptop?

cloud tasks in claude cowork and claude code can keep running. [2] [12] for a scheduled report, look at where you keep the files. [5]

|  | use it for | when your laptop sleeps | monthly cost |
| --- | --- | --- | --- |
| Claude Cowork with cloud files [3] [4] | a report from files saved to your claude account | claude keeps working on the report | $20 for claude pro |
| Claude Cowork with a local folder [2] [5] | reviewing drafts in a folder you connect | claude can’t reach the folder until the laptop wakes and claude desktop opens | same $20 pro plan [4] |
| Claude Code on your computer [16] [17] | editing a local project and running its tests | local work pauses. missed schedules can run when you return | same $20 pro plan [4] |
| Claude Code in the cloud [4] [12] | reviewing a new github pull request | the review keeps running | same $20 pro plan |
| dusk bot on your computer [6] [11] | bots with separate jobs and memories | routines need the computer awake and the app open [8] | $0 for personal use. a work license costs $12 |
| dusk cloud plus [9] [11] | running those bots while your computer is off | dusk cloud wakes up to run the routine | $20 for personal use. ai charges are separate |

see also: [claude vs claude code](https://dusk.bot/vs/claude-vs-claude-code)

## can i use claude code for non-coding work?

**yes. claude code can write release notes from changes in a project.** [14] for a report based on documents, start in cowork. cowork uses the same technology as claude code to work through a task without a terminal. [3]

to compare two versions of a proposal, give cowork copies of both.

```
leave both drafts untouched.
quote the old and new delivery terms side by side.
give the section heading for each quote.
what starts the delivery period in each version?
list any questions the drafts leave unanswered.
```

compare the quotes with the originals. did **after signing** become **after payment**? the deadline can move even when the number of days stays the same.

if a script generates the proposals, ask claude code to test it with different signing and payment dates. using the same date for both would hide the bug.

## how do i move a cowork task into claude code?

**claude code can use the context from a cowork task you download.** [2]

1. open the cowork task and select **Download task data**.
2. unzip the download. in claude desktop, open the **Code** tab and choose the extracted folder. [16]
3. run `/port-task-data` in the new session. [2]

before editing the proposal template, ask claude code which event starts the delivery period. compare its answer with the new clause.

## do claude cowork and claude code share usage limits?

**yes. switching from cowork to claude code won’t reset your limit.** on pro and max, both count toward the same five-hour and weekly limits. verified ultra accounts have a weekly limit without the five-hour cap. [15]

see what’s left under **Settings**, then **Usage** in claude. in the claude code terminal, run `/status` instead. [3] [15]

[claude pro](https://dusk.bot/guides/claude-cowork-pricing) costs $20 a month or $200 a year. [4] sign in to claude code with your pro account. if you’re paying through claude console, use `/login` to switch to your subscription. api charges are separate. [15]

## what happened to my old cowork schedules?

**anthropic automatically moved existing cowork schedules from your computer to the cloud on pro, max and ultra.** on team and enterprise, this happens when the organisation enables cowork in the cloud. [5]

a schedule that uses a local folder still needs your computer awake with claude desktop open. for organisations with computer access enabled, picking a folder turns on **Require this computer**. [5]

on any paid plan, you can [schedule a report](https://dusk.bot/guides/claude-scheduled-tasks) from files saved to your claude account. in the new claude interface, describe the report and when you want it in chat. review the timing and click **Schedule**. [5]

## when is dusk bot a better fit than cowork?

**choose dusk bot if you want claude to review a proposal and chatgpt to plan the work.** [18] cowork uses claude models. it can split large jobs into parallel tasks, and its plugins can include specialist subagents. [4] [1]

in the dusk bot desktop app, give each bot a name and a job. attach the drafts in chat. new files go in the bot’s folder or a project folder you choose. [6] [7]

the reviewer can pass the changed terms to the planner with an @mention in a [group chat](https://dusk.bot/ai-teammates). each bot keeps its own permissions. you can switch a bot’s ai without losing its chats, files or memory. [10] [6]

dusk bot is source-available. work use on your computer costs $12 a month plus any ai charges. [19] [11] check your provider’s current sign-in terms before using your plan.

see also: [chatgpt work vs dusk bot](https://dusk.bot/vs/chatgpt-agent), [find file in google drive](https://dusk.bot/integrations/google-drive/find-file)

![Dusk bot settings showing Claude and ChatGPT connected, with an option to add a local model.](https://dusk.bot/art/shots/models.webp?v=bb23963d)

the models screen in dusk bot. connect your accounts here, then pick the ai for each bot.

## what can a new dusk bot do without asking?

**a new bot starts on Full access and can edit files without asking.** choose **Ask for approval** to review commands and file changes. for a proposal review, give the bot read-only access to connected apps. [13] [7]

on **Full access** with no sending rule, emails through connected apps wait for your yes. messages, comments and posts through those apps can go out without asking, up to 25 a day.

set **Sending on your behalf** to **Ask every time** to review each send through a connected app. that setting doesn’t cover a send button the bot clicks on a website.

## how we checked

we compared anthropic’s guides and pricing with the dusk bot docs on 28 december 2026. prices are in us dollars. the proposal is an example. we didn’t test the apps against each other.

## questions

### is claude desktop the same as cowork?

no. claude desktop is the app. cowork is now part of claude. it handles tasks across folders and connected apps. [1] describe the result you want in chat. some organisations still have separate **Chat** and **Cowork** options. if you see both, choose **Cowork** first. [1] [2]

the **Code** tab opens [claude code without a terminal](https://dusk.bot/guides/claude-code-for-non-developers). you can also use claude code in an editor or a browser. [14]

### can i switch new cowork tasks back to my computer on claude pro?

no. new cowork tasks on pro, max and ultra run in the cloud. on 6 october 2026, anthropic removed **Only on your computer** for those plans. you can finish an individual session you started locally before that date. [2]

for new local work, open the **Code** tab in claude desktop. choose **Local** under **Runs on** if you see that menu. [16]

### can claude code start a review when i open a pull request?

yes. a claude code cloud task saves your instructions, repositories and connectors. it can start on a schedule, an api call or a github event. [12]

the shortest recurring interval is one hour. for a review on each new pull request, install the claude github app on the repository. in the task’s **Trigger** row, select **GitHub event**. choose your repository and `pull_request.opened` as the event. [12]

### what happens if my computer sleeps through a local task?

when you return, claude code desktop looks back 7 days. for each local schedule, it runs only the most recent missed job. [17] dusk bot runs a missed desktop routine once if it’s less than 12 hours late. [8]

say a weekly review was due on friday and you open the app on monday. claude code runs it then. dusk bot skips it.

## sources

1. [claude cowork product and status](https://claude.com/product/cowork), checked 28 december 2026
2. [anthropic on cowork sessions and moving a task to claude code](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), checked 28 december 2026
3. [anthropic’s guide to getting started with cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 28 december 2026
4. [claude pricing](https://claude.com/pricing), checked 28 december 2026
5. [anthropic on cowork schedules and local folders](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 28 december 2026
6. [dusk bot jobs and ai choices](https://dusk.bot/docs/bots)
7. [dusk bot files and app permissions](https://dusk.bot/docs/files-and-apps)
8. [when dusk bot runs a routine](https://dusk.bot/docs/routines)
9. [dusk bot hosted computers](https://dusk.bot/docs/dusk-cloud)
10. [dusk bot shared threads](https://dusk.bot/docs/group-chats)
11. [dusk bot personal and work use](https://dusk.bot/docs/account-and-billing)
12. [anthropic on claude code cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 28 december 2026
13. [dusk bot command and file approvals](https://dusk.bot/docs/computer)
14. [anthropic’s claude code overview](https://code.claude.com/docs/en/overview), checked 28 december 2026
15. [anthropic on shared plan limits and api billing](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 28 december 2026
16. [claude code in the desktop app](https://code.claude.com/docs/en/desktop), checked 28 december 2026
17. [claude code local schedules and missed runs](https://code.claude.com/docs/en/desktop-scheduled-tasks), checked 28 december 2026
18. [dusk bot desktop setup and ai sign-in](https://dusk.bot/docs/getting-started)
19. [dusk bot license](https://dusk.bot/docs/faq)

## read next

- [**claude fable vs opus: when is fable worth twice the price?** when to spend the extra fifty cents.](https://dusk.bot/vs/claude-fable-vs-opus)
- [**claude opus 5 vs opus 4.8** same rates, different ways to spend tokens.](https://dusk.bot/vs/claude-opus-5-vs-opus-4-8)
- [**claude sonnet vs opus** what would a wrong answer cost you?](https://dusk.bot/vs/claude-sonnet-vs-opus)
- [**claude vs gemini** both can read a photo. one can make it.](https://dusk.bot/vs/claude-vs-gemini)
- [**deepseek vs claude for coding and chat** one bug fix, down to the last cache read.](https://dusk.bot/vs/deepseek-vs-claude)
- [**gpt-5.6 sol vs claude fable 5** one code review, four api bills.](https://dusk.bot/vs/gpt-5-6-sol-vs-fable-5)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
