---
title: "Claude Dispatch is retired. Save your chats and memory"
description: "Find your Claude Dispatch chats, save your memory before the export window closes and see which tasks you can still run from your phone."
url: https://dusk.bot/guides/claude-dispatch
---

# what happened to claude dispatch?

**claude dispatch is retired for everyone.** [1] anthropic confirmed the shutdown on 11 december 2026. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-dispatch#how-made)

use cowork in the cloud or projects (beta) from your phone on eligible paid plans. [2] the free plan has no phone replacement. [3] [4] save your chats and memory now under **settings → desktop app** in claude desktop. [2] you have at least 30 days from your retirement notice. [2]

## what can i use instead of claude dispatch?

use cowork for individual tasks or projects to keep related work in one conversation. [2] [4] as of 29 december 2026, neither covers everything dispatch did. [2]

| what you used dispatch for | what to use now | what needs to be on |
| --- | --- | --- |
| start a report from my phone and close my laptop [2] [3] | cowork in the cloud | pro, max or ultra, team in beta, or enterprise if an owner enables it. [3] organizations with the hipaa configuration can’t use cloud cowork. [2] connect the apps the report needs. your computer can be off if the files are available in the cloud. [2] |
| work on files on my computer from my phone [2] [3] [9] | cowork in claude mobile | where chat and cowork have merged, **auto** is rolling out as the default on pro, max, ultra and team. [9] claude can edit files without asking each time. [3] [9] by default, permanent deletions in connected folders need approval. [9] that excludes computer use and tasks’ own files. [9] keep your computer awake and claude desktop open. [2] team and enterprise also need **computer access** enabled. [2] |
| keep several jobs going in one conversation [4] [7] | projects (beta) | rolling out on pro, max and ultra, with a waitlist. owners control access on team and enterprise. [4] local threads use auto mode when available, so claude can run commands and edit files without asking each time. [7] connect a folder and keep the computer awake with remote control on. [2] [7] on team and enterprise, an owner must enable remote control for the organization. [7] |
| get a recurring morning briefing [5] | cowork scheduled tasks | a pro, max, ultra, team or enterprise plan and the connectors your briefing uses. [5] on team and enterprise, an admin must turn on cowork, with cowork in the cloud for runs with every device off. [5] |
| continue a coding session from my phone [6] | claude code remote control [2] | keep claude code running on an awake computer. team and enterprise need an owner to enable remote control for claude code. [6] |

see also: [claude code channels](https://dusk.bot/guides/claude-code-channels)

## how do i save my dispatch chats and memory?

**download the zip first if you care about older messages.** for long chats, both exports keep the newest messages, up to 64 mib in the download or 20 mib in a project. [2]

1. on the computer you used for dispatch, sign in to claude desktop with your original account. [2]
2. open **settings** → **desktop app**. look for the **dispatch is going away** card. [2]
3. select **download files**. look in your downloads folder for the zip. [2]

on **free, team and enterprise**, downloading is the only option. the same goes for accounts with zero data retention or other compliance restrictions. [2] organizations with the hipaa configuration get neither option. [2]

on **pro, max and ultra**, you can also choose **copy to project**. this uploads your data to a private project named **claude dispatch** in your claude account. [2]

both options save your memory, chats and a list of scheduled tasks. [2] neither changes the originals. if you do nothing, your chats and memory stay in dispatch. [2]

## what if the export buttons are already gone?

**your dispatch files stay on the original computer even after claude desktop stops offering the export.** [2]

look for the folder below on the computer you used with dispatch. [2]

- macos: `~/Library/Application Support/Claude/local-agent-mode-sessions`
- linux: `~/.config/Claude/local-agent-mode-sessions`
- windows: search for `local-agent-mode-sessions`

inside, open the folder named after your account id, then your organization id, then `agent`. [2]

**copy the files out and leave the originals in place.** `memory` holds your notes. folders beginning with `local_ditto_` contain raw chat logs. the scheduled task list usually isn’t there. [2]

## why is claude dispatch not working on my phone?

**anthropic ended the beta that let you message claude from your phone and send work to your computer.** [2] [1]

dispatch no longer takes messages, pairs new phones or sends notifications. [2] the tab has disappeared from desktop and web. if you have a chat history, you can still read it on mobile for now. [2]

the phone pairing steps in older guides won’t bring it back.

## did my dispatch scheduled tasks stop running?

**tasks still on your computer stopped. tasks that had moved to the cloud keep running.** look for an upcoming run before you recreate anything. [2]

open **scheduled** in the left sidebar to see past and upcoming runs. [5] if it’s missing, open **library** → **scheduled**. [5]

the exported task list gives you the instructions, timing and folders for each recurring job. it leaves out one-time tasks. opening the file won’t restart anything. [2]

if a job is missing and chat and cowork have merged, describe the task and how often it should run in any conversation. review the proposed instructions and timing, then click **schedule**. [5]

if you still have a separate cowork option, use **scheduled** → **new task** → **set up manually** in cowork. copy across the instructions and frequency, review the approval mode, then select **save**. [5]

choosing a local folder turns on **require this computer** where available. [5] that brings back the need for an awake computer with claude desktop open. [5] for a [scheduled briefing](https://dusk.bot/guides/claude-scheduled-tasks) that runs overnight, use files saved to your claude account or a connected service instead.

## how do i pick up an old dispatch conversation in projects?

**if you used copy to project on pro, max or ultra, open the claude dispatch project and ask claude to read the chat history in its library.** [2] the history arrives as a file claude can consult. [2]

```
read my dispatch chat history in the library. find our last conversation about [topic]. tell me what i approved, what was still a draft and what i needed to do next. quote the messages behind each answer. flag anything missing. don't change files or send anything.
```

if you downloaded the zip instead, unzip it and find the conversation in your chat history. copy the relevant messages into a new chat.

memory notes go into both project memory and the library. a note over 100 kb goes into the library alone. [2]

there’s another catch if you work locally. a thread running on your computer starts with the project instructions but doesn’t load its memory files. put essential preferences in the instructions before you send work there. [7]

## how do i use cowork from my phone now?

**open claude mobile and choose cowork in the message box.** if [chat and cowork have merged](https://dusk.bot/vs/claude-chat-vs-cowork) on your account, describe the task in any conversation. [3] [9]

mobile cowork is available on pro, max and ultra, in beta on team, and on enterprise when an owner enables it. [3]

cloud sessions run on anthropic’s servers. claude saves the sessions and files to your account and fetches copies of local files it needs. [3] model training is opt-out on free, pro, max and ultra. team and enterprise exclude training by default. [8] find **help improve our ai models** under **settings** → **privacy**. [3]

for work on your computer, claude can read and write in connected folders. [3] in the combined chat and cowork experience, **auto** is rolling out as the default on pro, max, ultra and team. **manual** is the default on enterprise except in the cowork side panel in chrome. [9]

in auto mode it can act without asking about each step. choose **manual** if you want to review actions first. [9]

by default, claude asks before it permanently deletes a file in a connected folder. [9] that safeguard doesn’t apply to **computer use** or a task’s own files, even if they’re on your computer. [9]

keep claude desktop open and your computer awake. on your phone, select the computer under **devices**. claude asks before using a folder. [2]

see also: [claude cowork alternatives](https://dusk.bot/alternatives/claude-cowork)

## can i still control a local claude code session from my phone?

**yes. claude code remote control survived the dispatch shutdown.** [2] it works on pro, max, ultra, team and enterprise with a claude account sign-in. [6] on team and enterprise, an owner must first turn on remote control in claude code admin settings. [6] an api key won’t work. [6]

organizations with zero data retention can’t enable remote control. [6] under the hipaa configuration, it’s off by default. an owner can enable it once the unified hipaa configuration is in place. [6]

the session uses your computer’s files and tools. messages travel through anthropic’s api. [6]

new interactive terminal sessions default to **auto** when available. claude can run commands and edit files without asking you first. [10] a classifier blocks actions it considers risky. [10] to review most commands and edits first, press `shift+tab` until the terminal shows **manual**. [10]

in the existing claude code session, enter this command. [6]

```
/remote-control
```

accept the connection prompt, then open **code** in claude mobile and select the session by name. [6] leave claude code running on your computer. [6] see [claude code from your phone](https://dusk.bot/claude-code-from-your-phone) for the full setup.

if you want to text a bot that works on your own computer, [dusk bot](https://dusk.bot/docs/getting-started) is another option. we make it. your paired computer must stay on and awake, and usage counts toward your ai plan. a new bot can run commands and change files without asking. you can set it to ask for approval.

## questions

### do i need to join the projects beta before copying dispatch?

no. on eligible pro, max and ultra accounts, **copy to project** turns on the new projects experience if you don’t have it yet. [2] allow a few minutes for it to appear. [2]

### can i run a cowork task without adding to my memory?

yes. before starting the task, open the **+** menu and turn off **memory**. the task won’t draw on your memory or add to it. [3]

### why did my new scheduled briefing skip my inbox?

a connector set to **always ask** can leave a scheduled task waiting for approval or cause it to finish without using that connector. your organization can also require approval on every run. [5]

### why is a project thread still waiting after i said yes?

open the thread that needs approval and answer the request there. a reply in the main project conversation doesn’t approve an action inside a thread. [7]

## sources

1. [anthropic’s 11 december 2026 announcement retiring dispatch for everyone](https://claude.com/changelog/dispatch-is-now-retired), checked 29 december 2026
2. [anthropic on saving dispatch data and what stopped working](https://support.claude.com/en/articles/13947068-what-happened-to-dispatch-in-claude-cowork), checked 29 december 2026
3. [anthropic on cowork across mobile, desktop and web](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), checked 29 december 2026
4. [anthropic on projects beta access and conversation threads](https://support.claude.com/en/articles/9517075-what-are-projects), checked 29 december 2026
5. [anthropic on creating and managing recurring cowork tasks](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), checked 29 december 2026
6. [claude code remote control requirements and phone setup](https://code.claude.com/docs/en/remote-control), checked 29 december 2026
7. [anthropic on running project threads locally, memory and approvals](https://code.claude.com/docs/en/claude-projects), checked 29 december 2026
8. [anthropic’s model training defaults by claude plan](https://claude.com/pricing), checked 29 december 2026
9. [anthropic on the combined chat and cowork experience and permission modes](https://support.claude.com/en/articles/16761823-claude-cowork-and-chat-are-one-claude), checked 29 december 2026
10. [anthropic on claude code’s default terminal permissions and switching to manual mode](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026

## read next

- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**how much does claude cowork cost?** pro includes cowork for $20 a month.](https://dusk.bot/guides/claude-cowork-pricing)
- [**what is claude for small business and what do pro and team cost?** start with one overdue invoice.](https://dusk.bot/guides/claude-for-small-business)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
