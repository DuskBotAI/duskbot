---
title: "ChatGPT Work vs Codex in the same desktop app"
description: "Use ChatGPT Work for the spreadsheet and Codex for the code that made it. See when either works and which tasks count toward the same limit."
url: https://dusk.bot/vs/chatgpt-work-vs-codex
---

# chatgpt work vs codex

use chatgpt work to turn your files into a report or spreadsheet. use codex to change code in a repo, run tests and review the edits. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/chatgpt-work-vs-codex#how-made)

for research or a draft, stay in the chat that already has your sources. [1] both are in the chatgpt desktop app. they share one allowance on pro and eligible plus and business accounts. [2]

## the short version

### pick chatgpt work if

- your files are in a chatgpt project or a connected app. [1]
- you want to preview the finished file and ask for revisions before you download it. [1]

### pick codex if

- you want to leave a comment on the exact line that needs fixing. [4]
- you want codex to work in a separate copy of the repo while you keep editing yours. [6]

see also: [openclaw and codex](https://dusk.bot/guides/openclaw-codex)

## what changes when you switch to codex?

|  | ChatGPT Work | Codex |
| --- | --- | --- |
| where to start on desktop [3] [5] | in chatgpt, choose work if you see the tab. attach a file or open its folder | choose codex and open the repo on your computer or in codex cloud |
| what you review [1] [3] | the finished document, slides or spreadsheet | the lines that changed and the test results |
| when either works [1] | research a topic or draft slides from your notes | codex can do both with the files in your project |
| pull requests [1] [5] | review code in chat, without a pull requests pane | use the pull requests pane if enabled, or open a pull request from codex cloud |
| where the task runs [7] [8] | openai's cloud, or your machine through the desktop app | your machine, or openai's cloud |
| where to find the chat [3] | recents or the original chatgpt project | codex has its own history |
| who shares one allowance [2] [3] | pro, plus accounts with shared usage, and standard or premium seats in eligible self-serve business workspaces | the same accounts when you sign in with chatgpt. openai bills api keys separately |
| what uses that allowance [2] [3] | higher reasoning, image generation and voice, including voice in the desktop app. instant text replies don't count | codex tasks draw on the same allowance. codex chats don't offer instant |

## when should i switch from chatgpt work to codex?

switch when you need a change you can review and merge into a repo. [1] [5]

say your sales spreadsheet lists some orders twice. ask chatgpt work to flag the duplicates and give you a clean copy. ask codex to fix the export in your repo and add a test for duplicate orders.

chatgpt can review code, and codex can write reports. [1] they keep separate chat histories, though. [3] if you switch, bring the original file and a short note on what you've already decided.

## does chatgpt work use up my codex limit?

yes. on accounts with shared usage, higher reasoning in chatgpt leaves less for codex. [2] switching views won't refill your allowance.

text replies on instant don't count, even when you ask about an uploaded file. [2] chatgpt can switch to higher reasoning during the task. that step counts even if you started on instant. [9]

open **usage** in **settings** to see when your [chatgpt and codex limits](https://dusk.bot/ai-plans/chatgpt-limits) reset. on plus, look for a 5-hour limit and a weekly limit, shared with codex. [10] you need room in both. waiting for the shorter one to reset won't help if you've spent the week's allowance. pro has only the weekly limit. [2]

if you hit the limit, you can still start a new instant chat in chatgpt. that won't restart a paused codex task. [3]

see also: [chatgpt work vs chat](https://dusk.bot/vs/chatgpt-work-vs-chat)

## which one can edit the original file on my computer?

both can if you give the desktop app access to the folder. [3] an upload gives chatgpt a copy. to edit the original, open its folder and let chatgpt save changes there. [2]

for a local repo, open the folder in codex. if you attach several folders, codex uses the primary one for git and for finding the project's instructions. [11]

neither can reach a file that exists only on an offline laptop. keep the app open and the computer online for local work. [12] [8] to [keep working with the laptop closed](https://dusk.bot/agents-when-laptop-closed), give the cloud chat a copy or make the repo available to codex cloud. [1] [5]

## how do i see exactly what codex changed?

choose **last turn** in the desktop review pane to see the edits codex made in its latest reply. [4] the default view shows unstaged changes across the repo. that can include edits you made yourself before you opened codex. [4]

before you open a pull request, choose **branch** to compare your whole branch with the one you plan to merge into. [4]

## how we checked

we read openai's desktop comparison, code review guide and help articles on 28 december 2026. for shared usage, we used the account and seat details in openai's help centre. [2] the duplicate orders are an example.

## questions

### are chatgpt work and codex the same agent?

openai says work in the cloud uses the part of codex that runs tasks. the tools and permissions can differ. [7] on desktop, chatgpt puts the finished file first. codex shows more of the work behind it. [1]

### where did the work tab go?

openai has moved work's tools into regular chats on plus, pro and eligible self-serve business accounts. [3] if you still see the work tab, select it. otherwise, ask in your current chat. for cloud file edits, you can choose medium reasoning or higher yourself. [9]

### do i need a github repo to use codex?

no. you can start a desktop chat in codex without a project. [11] codex cloud can also start without a repo if you have the default environment. [5] the desktop review pane does need a git repo. [4]

### do i pay separately for codex?

no separate subscription is necessary. sign in with chatgpt to use [codex on your plan](https://dusk.bot/ai-plans/codex). [3] if you sign in with an openai api key, openai charges your api account for that work. [13]

## sources

1. [openai on how chatgpt and codex compare on desktop](https://learn.chatgpt.com/docs/get-started-with-chatgpt), checked 28 december 2026
2. [openai on bringing chat and work together and what counts toward usage](https://help.openai.com/en/articles/20001733-bringing-chat-and-work-together-in-chatgpt), checked 28 december 2026
3. [openai help on chatgpt work and codex](https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex), checked 28 december 2026
4. [openai on reviewing changes in codex](https://learn.chatgpt.com/docs/code-review), checked 28 december 2026
5. [openai on starting a task in codex cloud](https://learn.chatgpt.com/docs/cloud), checked 28 december 2026
6. [codex docs: worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees), checked 28 december 2026
7. [chatgpt docs: work cloud security](https://learn.chatgpt.com/docs/enterprise/chatgpt-work-cloud-security), checked 28 december 2026
8. [codex docs: codex on mobile](https://learn.chatgpt.com/docs/mobile), checked 28 december 2026
9. [chatgpt docs: chat and work](https://learn.chatgpt.com/docs/whats-new/chat-and-work), checked 28 december 2026
10. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 28 december 2026
11. [chatgpt docs: projects](https://learn.chatgpt.com/docs/projects), checked 28 december 2026
12. [chatgpt docs: use chatgpt for work](https://learn.chatgpt.com/docs/use-chatgpt-for-work), checked 28 december 2026
13. [codex docs: authentication](https://learn.chatgpt.com/docs/auth), checked 28 december 2026

## read next

- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**chatgpt plus vs pro: is it worth $80 more a month?** see which limit you hit before upgrading.](https://dusk.bot/ai-plans/chatgpt-plus-vs-pro)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
