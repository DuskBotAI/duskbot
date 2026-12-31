---
title: "Antigravity vs Codex when you already pay for one"
description: "Compare what your Google AI or ChatGPT plan covers, how each agent tests a website, and when a second coding subscription earns its keep."
url: https://dusk.bot/vs/antigravity-vs-codex
---

# antigravity vs codex

start with the plan you have. antigravity includes cloud runs on free personal google accounts and claude on paid google ai pro and ultra. [3] [5]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/antigravity-vs-codex#how-made)

codex includes github reviews on chatgpt plus and pro. [2] chatgpt free limits codex to desktop. [15] antigravity remote agents run commands without asking by default. [3] under **settings > permissions > remote**, choose **request review** (sometimes labeled **default**). [3]

## the short version

### pick google antigravity if

- you want to test a website from your terminal. `/browser` shares your running chrome profile's cookies and sign-ins. [7] use a test account and allow only the sites you want it to visit.
- you want claude to plan a fix and gemini to make the edits. on paid google ai pro or ultra, orchestrator can pair claude opus 5.5 with gemini helium. [5]

### pick openai codex if

- you already review changes on github. chatgpt plus includes automatic code review. [2]
- your project lives on gitlab. codex cloud can work on repositories available through your connected gitlab account. [11]

see also: [claude code vs gemini cli](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

## what changes when you switch coding agents?

|  | Antigravity | Codex |
| --- | --- | --- |
| where to start without paying [1] [2] | a personal google account with gemini helium and hydrogen | chatgpt free, with gpt-6 luna at standard speed in the desktop app as access rolls out |
| model choices [5] [2] | gemini, plus claude on ultra or a paid google ai pro plan. the pro trial leaves claude out | openai's gpt models by default. plus and pro offer gpt-6.2 sol and gpt-6 luna, with gpt-6.3 astra rolling out. [2] the terminal also works with other providers, including local models. [21] |
| where you can use it [2] | desktop app, terminal, editors, web, phone app. [22] | the chatgpt desktop app, as access rolls out on free and go. plus and higher add the terminal, editor extension, web and ios |
| where the code runs [3] [16] | your machine, or google's cloud with remote agents | your machine, or openai's cloud |
| browser testing from a local terminal [7] [8] | the agent shares your chrome sign-ins. use a test profile and allow only the sites under test. requires chrome 144 or later, node.js and npx | open the chatgpt desktop app for the built-in browser |
| what runs without asking [3] [9] [10] | locally, the terminal starts in auto where available. [9] the desktop app starts in request review. [10] remote agents have separate permissions and default to always proceed (turbo), which runs every command without asking | auto allows edits and commands inside the workspace. [23] beyond it, the terminal asks you unless settings or policy override that. [24] the desktop app uses automatic review by default unless a previous choice or workspace policy applies. [25] |
| command isolation [9] [10] | a sandbox for shell commands. on personal accounts it's on by default in the desktop app where the system supports it. [10] in the terminal, `auto` mode turns it on. [9] | yes, on by default, with network access off. [23] |
| working on separate changes [11] | git worktrees on your machine if you choose **new worktree mode** when you start a conversation. [26] | git worktrees on your machine. [27] in codex cloud, each task gets its own workspace. [11] |
| getting changes into git [2] [11] | yes, commit your changes from the review view. [28] | commit or open a pull request from a cloud task. [11] plus adds automatic code review on github. [2] |
| project instructions [17] [18] | agents.md, plus gemini.md and .agents/rules | agents.md |
| phone access [19] [16] | yes, android and ios apps with remote control | yes, from the chatgpt phone app |
| a limit to know about [12] [20] | the phone app is not available in the eea, the uk or switzerland | cloud tasks do not let you change the default model |

see also: [codex vs chatgpt](https://dusk.bot/vs/codex-vs-chatgpt)

## is the other subscription worth adding?

**give the other agent a job your current setup struggles with before you pay twice.**

already on google ai pro? [chatgpt plus](https://dusk.bot/ai-plans/codex) costs $20 a month. [15] it adds codex in the terminal and editor, plus automatic code review. [2] i'd consider it if reviewing pull requests takes up your afternoons.

already on chatgpt plus? [google ai pro](https://dusk.bot/ai-plans/antigravity) costs $19.99 a month. [29] try antigravity's personal free tier for browser testing first. every personal plan includes browser use. [1]

watch your credit balance. eligible codex requests can automatically spend existing credits after you hit your plus or pro limit. [2] on paid google ai pro and ultra, antigravity can do the same with overages enabled. [1] to wait for a reset instead, turn off **enable ai credit overages** under **settings > usage > model credits**. [1]

## what do the free tiers actually include?

**antigravity gives you more ways to try a real project before subscribing.**

- **google free** · antigravity, weekly quota. [30] you get gemini helium and hydrogen in the desktop app, terminal and editor extensions. [1] remote agents and remote control work on every personal plan. [1]
- **chatgpt free** · codex, in the desktop app only, limited. [15] openai calls codex access on both free and go a limited trial. [4] go costs $8 a month. [15] you get gpt-6 luna at standard speed as desktop access rolls out. [2] free excludes built-in image generation in codex. [2]

neither publishes a fixed number of free coding prompts. [1] [4] a complicated task consumes more of your allowance than a small edit. [1] [2] in a terminal, run `agy usage` for antigravity. [1] during a codex terminal session, use `/status` to see your [remaining allowance](https://dusk.bot/guides/codex-usage). [31]

## which models can you choose?

**if you already pay for google ai pro, look for claude before buying another subscription.**

paid google ai pro and ultra add gemini neon, gemini carbon, claude sonnet 5.5 and claude opus 5.5. [5] the pro trial excludes claude. [5] open the model selector below the message box to see your choices. [5]

on chatgpt plus and pro, codex offers gpt-6.2 sol and gpt-6 luna, with gpt-6.3 astra rolling out. [2] use `/model` in the terminal to choose a model and how much time it spends reasoning. [6] codex cloud tasks keep their default model. [20]

if you want to use claude in its own coding tool, compare [antigravity and claude code](https://dusk.bot/vs/antigravity-vs-claude-code).

## antigravity cli vs codex for browser testing

**pick antigravity if you want to watch a browser test without leaving your terminal workflow.**

its local command-line tool (cli) uses your running chrome profile, including your signed-in accounts. [7] use a test account. the desktop app's built-in browser keeps a separate profile. [7]

the built-in browser isn't available in the codex terminal or editor extension. [8] in the chatgpt desktop app, use `@Browser` to select it. [8] for an existing signed-in tab, set up the [chrome extension](https://dusk.bot/guides/codex-chrome-extension). [8]

try the same cart bug in both. ask the agent to tap the quantity button twice quickly, then reload. give it the expected result so it knows when to stop.

```
starting quantity      1
first tap              1 + 1 = 2
second tap             2 + 1 = 3
after reload           expect 3
```

if the badge shows three but the saved cart shows two, ask for a fix and a repeat of the test.

## what can each agent change without asking?

**save unfinished work before handing over the project folder.**

a sandbox limits which files and network connections a command can reach. [10] codex starts with network access off. [23] its auto preset allows edits and commands inside the workspace and requests approval beyond it. [23] write access can include deleting files. [32]

in the codex terminal, you review those requests by default unless a setting or policy overrides that. [24] the desktop app defaults to automatic review unless you previously chose otherwise or a workspace policy applies. [25] set `approvals_reviewer` to `user` to review requests yourself. [23]

choose **read only** under `/permissions` if you want to review edits first. [33]

antigravity's desktop app starts on **request review**. commands can run inside the sandbox, with network access off by default. [10]

the terminal starts in `auto` where a personal account and the system support it. [9] that mode can read files outside the project without asking. [9] it can also make edits it considers safe in other git repositories without asking. [9]

`auto` can run commands outside the sandbox without asking if it judges them safe and reversible. [9] risky or irreversible commands still prompt for approval. [9]

to review each proposed file change in antigravity cli, open `/config` and set **agent mode** to `default`. [9] on windows, the sandbox needs windows 11 24h2 or later with the august 2026 update or newer. [10]

## which one keeps working when the laptop sleeps?

**start a cloud task before you close the lid.**

antigravity remote agents run on google's computers. remote control needs your own machine powered on and online. [3] remote agents start in **always proceed (turbo)** and run commands without asking. [3] for sensitive work, choose **request review** under **settings > permissions > remote**. the desktop app may still label it **default**. [3]

one-off remote tasks work on every personal google plan, free included. [3] on desktop, switch **this computer** to **remote** in the message box. [3] recurring cloud automations on personal accounts require google ai pro or ultra. [3]

[codex cloud](https://dusk.bot/guides/codex-cloud) needs an eligible plus account, a pro tier or a supported workspace. [31] sign in with chatgpt and choose **work in > cloud** on desktop or web. [11] local and cloud work draw from the same allowance. [2]

if a cloud browser can't find your app, ask the agent to start the server there. `localhost` in a cloud task points to the cloud computer. [8]

## can you control either agent from your phone?

**check your country and phone version before counting on antigravity mobile.**

antigravity requires you to be at least 18 and have an account associated with a supported country. [12] the app needs android 14 or later, ios 26 or later, or ipados 26 or later. [12]

the phone app excludes the european economic area, the uk and switzerland. desktop, web and terminal access remain available there. [12]

codex runs inside the chatgpt phone app. [16] to control a mac or windows pc, open **settings > connections > control this mac or pc** on desktop. [34] scan the qr code with your phone. [16] keep the computer awake and online. [16]

## when should you keep both?

**keep both if one can catch mistakes the other leaves behind.**

for the cart example, let antigravity reproduce the bug and fix it. then ask codex to review the changed files with `/review`. [35] ask what happens if the second tap arrives before the first request finishes.

put shared instructions in `AGENTS.md` at the top of your project. codex reads instructions from the project root down to your current folder. [18] antigravity remote agents automatically load the file from attached repositories. [3]

```
# project rules

- reproduce the bug before editing.
- keep changes inside the affected feature.
- test rapid clicks and reload the page.
- report what passed and what you couldn't verify.
```

if codex misses a new rule, start a fresh terminal session. it reloads [project instructions](https://dusk.bot/guides/codex-agents-md) at startup. [18] a file closer to your working folder can override the root instructions. [18]

if you'd like each to have its own job in one place, we make dusk bot, a desktop app that runs both makers' command-line tools. each bot has its own job, chats and memory, and you pick its ai. [14] give one antigravity and another codex. each still uses its own plan, so neither limit goes up.

set both to **Ask for approval** before you give them your project. [13]

## how we checked

we compared personal account access, model choices and permission defaults on 29 december 2026. the cart example is illustrative. we couldn't verify personal account storage regions, google's personal model training default or a country list for codex phone control.

## questions

### why can't i see claude in antigravity on google ai pro?

claude requires a non-trial pro subscription or google ai ultra. [5] an active personal gemini api key also removes claude from local conversations. [5] local model requests then use separate api pricing. remote conversations still use your plan's model list. [5]

### does google workspace already include antigravity?

no. a standard workspace subscription doesn't include antigravity usage, even with gemini features. [12] your organization can choose a gemini team plan or have an administrator enable pay-as-you-go with prepaid credits. [12]

### does codex use up my chatgpt allowance?

yes, on pro and qualifying plus accounts. [31] chatgpt plus has a 5-hour limit and a weekly limit, shared with codex. [36] open **settings > usage** to see when each limit resets. [31] an api key uses separate billing. [37]

### can google or openai use my code for training?

chatgpt's training controls also apply to codex. [31] you can opt out of antigravity data collection in settings. [12] we couldn't verify either personal training default. google excludes company data from training by default on gemini team and workspace pay-as-you-go. [1] openai does the same on chatgpt business. [2]

## sources

1. [google antigravity plans and ai credits](https://antigravity.google/docs/plans/), checked 29 december 2026
2. [openai codex pricing and included usage](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
3. [google antigravity remote agents](https://antigravity.google/docs/remote-agents/), checked 28 december 2026
4. [openai codex individual plans](https://chatgpt.com/codex/pricing/), checked 29 december 2026
5. [google antigravity model choices](https://antigravity.google/docs/models/), checked 29 december 2026
6. [openai codex models and reasoning](https://learn.chatgpt.com/docs/models), checked 29 december 2026
7. [google antigravity browser use](https://antigravity.google/docs/browser/), checked 29 december 2026
8. [openai browser use in codex](https://learn.chatgpt.com/docs/browser), checked 29 december 2026
9. [google antigravity terminal execution modes](https://antigravity.google/docs/cli/modes/), checked 29 december 2026
10. [google antigravity terminal sandbox](https://antigravity.google/docs/sandbox/), checked 29 december 2026
11. [openai codex cloud tasks](https://learn.chatgpt.com/docs/cloud), checked 29 december 2026
12. [google antigravity account and country eligibility](https://antigravity.google/docs/faq/), checked 28 december 2026
13. [dusk bot docs: what a bot may do on your computer](https://dusk.bot/docs/computer)
14. [dusk bot docs: bots](https://dusk.bot/docs/bots)
15. [chatgpt pricing](https://chatgpt.com/pricing/), checked 31 december 2026
16. [codex docs: codex on mobile](https://learn.chatgpt.com/docs/mobile), checked 28 december 2026
17. [antigravity docs: rules](https://antigravity.google/docs/rules/), checked 28 december 2026
18. [codex docs: agents.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md), checked 28 december 2026
19. [antigravity docs: mobile](https://antigravity.google/docs/mobile/overview/), checked 28 december 2026
20. [codex docs: workspace model availability](https://learn.chatgpt.com/docs/enterprise/workspace-model-availability), checked 28 december 2026
21. [codex docs: advanced configuration](https://learn.chatgpt.com/docs/config-file/config-advanced), checked 28 december 2026
22. [antigravity docs: overview](https://antigravity.google/docs/overview/), checked 28 december 2026
23. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
24. [codex automatic review](https://learn.chatgpt.com/docs/sandboxing/auto-review), checked 29 december 2026
25. [codex permission modes](https://learn.chatgpt.com/docs/permission-modes), checked 29 december 2026
26. [antigravity docs: projects](https://antigravity.google/docs/projects/), checked 28 december 2026
27. [codex docs: worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees), checked 28 december 2026
28. [antigravity docs: review changes](https://antigravity.google/docs/review-changes/), checked 28 december 2026
29. [google ai plans](https://gemini.google/subscriptions/), checked 31 december 2026
30. [antigravity docs: plans and ai credits](https://antigravity.google/docs/plans), checked 31 december 2026
31. [openai help: 11369540 using codex with your chatgpt plan](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 28 december 2026
32. [codex permission profiles](https://learn.chatgpt.com/docs/permissions), checked 29 december 2026
33. [openai developer commands](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
34. [chatgpt remote connections](https://learn.chatgpt.com/docs/remote-connections), checked 29 december 2026
35. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
36. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 31 december 2026
37. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026

## read next

- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**chatgpt work vs codex** fix the file or the code that made it.](https://dusk.bot/vs/chatgpt-work-vs-codex)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
