---
title: "Codex vs ChatGPT for coding on one subscription"
description: "See which chat to open for six common jobs, what each can change on your computer and how switching affects your bill, usage and history."
url: https://dusk.bot/vs/codex-vs-chatgpt
---

# codex vs chatgpt

codex is openai's coding agent, included in your chatgpt plan. [7] [1] one account gives you two ways to work. [1] talk through an error in regular chatgpt.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/codex-vs-chatgpt#how-made)

choose **codex** in the desktop product selector. [5] it can edit project files and show you the changed lines. [8] [2] codex also runs in your terminal or editor. [7] it keeps its own chat history. [1]

## the short version

### pick chatgpt if

- you'd be done if someone explained why that line fails. [2]
- you want a short function you can read, adapt and paste into your code.

### pick codex if

- you know what broke and need help finding every place in the project that needs fixing. [3] [5]
- you want to inspect a diff, a view of the lines a change adds or removes. [2]

## which one should i open for this job?

|  | ChatGPT chat | Codex |
| --- | --- | --- |
| explain an error [2] [3] | start here. paste the error and the few lines around it | use it when finding the cause means following the code into other files |
| write a snippet [2] | ask for a short function with an example of how to use it. chatgpt can also run code when the tool is available | choose this if you want the function added to an existing project |
| fix a bug across files [2] [3] [5] | talk it through, or attach the project folder on desktop and chatgpt can read and change those files too | start here. open the project, ask for the fix and have codex run the relevant tests |
| review a pull request [2] [4] | paste the proposed code changes and ask what could break | use the pull requests pane when enabled. github reviews require a chatgpt sign-in on plus or higher. free, go and api-key sign-ins don't include them |
| build a small app without a repo [1] [2] [3] | try sites if you want an app you can share and it's available on your plan. if chatgpt and codex share an allowance, building or editing a site draws from it | start a standalone chat if you want to work on the code without setting up a project |
| write a document [2] [3] | start with your notes, revise the draft in chat and download the file | use the project files to write a guide to the software you're building |

see also: [chatgpt work vs chat](https://dusk.bot/vs/chatgpt-work-vs-chat)

## is codex a different model?

**codex is a coding agent. it can use the same model as chatgpt.** [7] [4]

for example, on plus and pro you can use gpt-6.2 sol in both. your workspace settings can affect which models you see. [4]

in chatgpt, open the model control in the message box. in the codex terminal app, enter `/model` to see your choices. [2] [9] the starting model in the terminal or code editor depends on your version and settings. [1]

regular chat can also run code and inspect files, depending on your plan, platform, region, rollout and workspace settings. [2] if chatgpt switches to higher reasoning, that step counts toward a shared allowance. [4]

the useful difference shows up when you review the work. codex puts the changed lines in front of you. [2]

see also: [claude code vs codex](https://dusk.bot/ai-plans/claude-code-vs-codex)

## three requests for the same broken scorecard

**ask chatgpt to explain the rule. hand the fix to codex when you want it applied across the app.** [2] [5]

say you're building a scorecard for game night. a blank means the player hasn't taken a turn. zero means they played and missed.

**send this to chatgpt** with the function that handles scores. [2]

```
why does this function say “score required” when i enter 0?
walk me through what happens with zero and with a blank.
```

**send this to codex** with the project folder open. [5]

```
accept zero on the score form and when saving a score.
keep rejecting blanks. add tests for both cases and run them.
show me which files changed.
```

**send this to codex for a pull request review** once you have a proposed change. for a review on github, sign in with chatgpt on plus or higher. [4]

```
review this change without editing it. can someone still save
a blank score by editing an old game? point to the relevant
lines and tell me which test would catch it.
```

## what can each change on my computer?

**both can change local files when the desktop app has permission to use the folder.** [3] [8]

on the web, a chatgpt project uses files you upload or connect. it has no direct access to the folder they came from. [3]

in a managed workspace, your admin controls where tasks run. if you have work cloud, your admin must enable **work cloud > allow local computer access** before chatgpt can use files on your computer. [2]

on desktop, open the project's menu and choose **edit project > add folder**. chatgpt can read and change files in every folder you attach. [3] keep the app open and the computer online while it needs those files. [6]

by default, local codex can edit files and run commands inside its workspace without asking each time. [8] its sandbox, which restricts what commands can access, starts with network access off. [8]

going beyond the workspace requires approval by default. [8] in the terminal, codex asks you unless your settings or workspace policy say otherwise. [10] on desktop, codex defaults to automatic review unless a previous choice or workspace policy applies. [11]

with **approve for me**, an automatic reviewer can approve eligible requests and codex can proceed without asking you. [1] to review each request yourself, open the approvals menu in the desktop message box and turn **approve for me** off. [1] or open **settings > configuration > open config.toml** and set `approvals_reviewer` to `user`. [12] [8]

if all you need is an explanation, paste the relevant lines and leave the folder out.

## can i build an app without a github repo?

**yes. you can start before you have a repository, the place where you keep the project's code and its history.** [3]

sites is in public beta. building or editing a site in codex uses your codex allowance, shared with chatgpt on eligible accounts. [4] [1] hosting is free through 31 january 2027. from 1 february 2027, openai plans to charge plus, pro and business customers for hosting above their monthly allowance. [4]

for a little scorecard you can share, describe it in regular chat and try **sites** if it's available. access depends on your plan, region and workspace settings. [2] [4]

for a coding task on desktop, select **codex**, then **new chat** beside **recents**. you can start without a project or folder. [3]

[codex cloud](https://dusk.bot/guides/codex-cloud) requires an eligible plus account, pro or a supported workspace. free and go don't include it. [1] to keep working while your laptop sleeps, choose **work in > cloud** on desktop or web. [5] [13] the default environment lets you start without choosing a repo when available. [13]

## will i get a second bill for codex?

**every chatgpt plan includes codex. the way you sign in matters.** [1]

for free and go, openai lists gpt-6 luna at standard speed in the desktop app as it rolls out. [4] its plan comparison lists codex on the web, in a terminal or code editor, and on ios starting with plus. [4]

openai bills sessions that use an api key separately. [4] on plus and pro, if you keep using codex after reaching your included limit, eligible requests can automatically spend credits you already have. [4] you can also buy more credits without changing plans. [4]

to use [the codex access on your plan](https://dusk.bot/ai-plans/codex), choose **sign in with chatgpt**. [1] if you already use codex in a terminal, this command tells you which sign-in method is active. [14]

```
codex login status
```

if the command shows an api key and you meant to use your subscription, `codex logout` clears the saved login. [14] run `codex login` to open the browser sign-in flow and use your chatgpt account. [14] [1]

## do chatgpt and codex share a limit?

**yes, on pro, on plus accounts with shared usage, and on business standard or premium seats in eligible self-serve workspaces.** [1]

a text reply on **instant** leaves that allowance alone. if chatgpt switches to higher reasoning, that step counts. so does generating an image. [4]

on plus with shared usage, you have a 5-hour limit and a weekly limit, shared with codex. [15] business standard follows the same schedule. on pro and business premium, only the weekly limit applies. [1] the shorter reset doesn't refill your weekly allowance. [15]

open **settings > usage** to see what's left and when it resets. [1] read the label beside the percentage. it can show either used or remaining allowance. [16]

```
example weekly meter
80% used       100% - 80% = 20% left
80% remaining               80% left
```

for the shorter window on plus, openai estimates 17 to 180 local codex messages with gpt-6.2 sol. [4] a typical codex task with that model may use 2 to 15 credits. [4]

the message count isn't fixed. the model, files and tools all affect [how much a task uses](https://dusk.bot/guides/codex-usage). [4] in codex, generating an image uses 3 to 5 times the allowance of a similar turn without an image on average. [4]

## where did my chat go when i switched?

**chatgpt and codex keep separate conversation histories.** [3]

return to the side where you started. on desktop, open **search chats** in the sidebar and try a phrase you remember, such as “score required”. if you archived the chat, look under **settings > archived chats**. [3]

when you move from an explanation in chatgpt to a fix in codex, bring the error and the rule you settled on. syncing a conversation doesn't copy the whole project folder to another computer. [3]

in the terminal, [resume the latest codex chat](https://dusk.bot/guides/codex-resume) from the same folder with this command. [9]

```
codex resume --last
```

you get the earlier conversation back. codex reads the files as they are now, so tell it about any edits you've made since then. [3]

## how we checked

we used openai's desktop comparison and project guides for the six job recommendations. for billing and shared usage, we followed the account and seat distinctions in openai's codex help article. [1] the scorecard and usage meter are examples.

## questions

### is codex the same as chatgpt?

codex is the coding agent included in your chatgpt plan. it has its own tab and chat history in the desktop app. [1] regular chatgpt can also write and review code. codex gives you dedicated views for inspecting changes. [2]

### can i still use chatgpt after hitting my codex limit?

open **settings > usage** to see which limit you hit and what's left. [1] after a shared limit on plus, pro or an eligible business seat, you can still start a text chat on **instant**. [1] that won't restart a codex task. [1] for model or feature limits, follow the reset time in the notice. [1]

### does openai train on the code i give codex?

local tasks run on your device, cloud tasks on openai's computers. [1] codex uses openai models by default. [17] chatgpt training settings apply either way. [1] openai may train on plus and pro chats unless you opt out in **data controls**. [1] on free or go, check there. business, enterprise and edu data is excluded by default. [1]

### do i need codex to turn my notes into a document?

no. regular chatgpt can draft a document from your notes and let you revise it before downloading. [2] if you're choosing where to make a finished file, see [chatgpt work vs codex](https://dusk.bot/vs/chatgpt-work-vs-codex).

## sources

1. [openai help on using codex with your chatgpt plan](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 29 december 2026
2. [openai on chatgpt and codex on desktop](https://learn.chatgpt.com/docs/get-started-with-chatgpt), checked 29 december 2026
3. [openai on projects and chat history](https://learn.chatgpt.com/docs/projects), checked 29 december 2026
4. [openai on pricing and included usage](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
5. [openai chatgpt quickstart](https://learn.chatgpt.com/docs/quickstart), checked 29 december 2026
6. [openai on using chatgpt for work](https://learn.chatgpt.com/docs/use-chatgpt-for-work), checked 29 december 2026
7. [codex repository: readme](https://raw.githubusercontent.com/openai/codex/main/README.md), checked 28 december 2026
8. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
9. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
10. [codex automatic review](https://learn.chatgpt.com/docs/sandboxing/auto-review), checked 29 december 2026
11. [codex permission modes](https://learn.chatgpt.com/docs/permission-modes), checked 29 december 2026
12. [openai best practices for codex](https://learn.chatgpt.com/guides/best-practices), checked 29 december 2026
13. [codex cloud](https://learn.chatgpt.com/docs/cloud), checked 29 december 2026
14. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
15. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 30 december 2026
16. [managing shared usage](https://help.openai.com/en/articles/20001516-managing-usage-with-gpt-6-astra-in-chatgpt-and-codex), checked 29 december 2026
17. [codex docs: advanced configuration](https://learn.chatgpt.com/docs/config-file/config-advanced), checked 28 december 2026

## read next

- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)
- [**should i use codex or opencode with chatgpt plus?** switching tools won't reset your limit.](https://dusk.bot/ai-plans/codex-vs-opencode)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
