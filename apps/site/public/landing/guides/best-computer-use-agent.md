---
title: "Best computer use agents for desktop apps and websites"
description: "Which AI agents use your computer, and which have their own? Compare desktop and browser access, prices and the OSWorld scores for long tasks."
url: https://dusk.bot/guides/best-computer-use-agent
---

# what's the best computer use agent?

for your own mac or windows pc, pick claude pro at $20 a month. it asks before it uses each app.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/best-computer-use-agent#how-made)

gemini costs $0 on an apple silicon mac, so far in the us, india, japan and korea. if the work is all websites, chatgpt plus can use a browser on a separate computer. grok bot has its own cloud computer, from $30 a month. for open source, choose browser use for chrome or agent s for whole desktops.

## which computer use agent fits my job?

a [computer use agent](https://dusk.bot/glossary/computer-use-agent) reads a screen, clicks and types for you. our picks come from the makers' docs and prices on 28 december 2026. we chose by published prices, features and limits, and did not run them side by side. we make dusk bot.

| agent | whose computer? | what can it use? | price or licence | where it falls short |
| --- | --- | --- | --- | --- |
| claude cowork [1] [2] [30] | your windows pc or mac with macos 14+ | approved desktop apps, plus separate tools for websites | pro costs $20 a month | direct screen control leaves browser windows read-only |
| gemini for mac [3] [4] [5] | your apple silicon mac running macos 15+ | apps and websites on a virtual screen | $0 rollout in the us, india, japan and korea | english only, personal google account required (18+) |
| chatgpt [6] [7] [25] | a cloud computer or, with computer use, your mac or windows pc | websites in the cloud, local apps in supported regions | cloud browser on eligible plus accounts ($20 a month) | cloud sign-ins are separate. some sites block access |
| grok bot [8] [9] | one cloud computer per account, with shared files and logins | desktop apps and websites, with a separate screen per bot | premium costs $30 a month. extra usage needs prepaid credit | shares a weekly limit with grok build and the grok apps |
| browser use [10] [11] [12] | yours or a cloud computer | your open chrome session with remote debugging, or a cloud browser | mit licence. cloud costs $0.06 an hour plus traffic and model charges | browser tasks only |
| agent s [13] [14] | your mac, windows or linux computer, or a cloud computer | desktop apps and websites | apache 2.0 | installers require apple silicon with macos 14+ or windows 10/11 x64 |
| hermes agent [15] [16] | the gateway computer or a separate desktop via docker or ssh | mac, windows or linux apps | mit licence | scripts can move your pointer or switch windows |
| copilot studio [17] [18] [31] | your windows pc or, in preview, a cloud pc pool or hosted browser | desktop apps and websites. the hosted browser can't run custom desktop apps | 5 copilot credits per step, 15 with the experimental premium model | one screen only |
| dusk bot on dusk cloud [19] [20] [21] | a cloud computer | a desktop and browser per bot, with your choice of model | plus $20/month for personal use. models included, [paid ai usage](https://dusk.bot/docs/account-and-billing) billed separately | plus limits how many desktops can run at the same time |

see also: [ai assistant for linux](https://dusk.bot/guides/ai-assistant-for-linux), [ai assistant for windows](https://dusk.bot/guides/ai-assistant-for-windows), [ai assistant for mac](https://dusk.bot/guides/ai-assistant-for-mac)

## do i need a browser agent or a desktop ai agent?

start with the last step. chatgpt's cloud browser can look up a parcel on a supported courier site. [6] if the delivery date goes into a dispatch app installed only on your pc, the agent needs access to that pc too.

claude can type the date into an approved desktop app. direct screen control gives it read-only access to browser windows. [1] to enter a tracking number on the courier's site, cowork can use its built-in browser. [30]

you must be at least 18 and in a supported country or territory to use claude cowork on pro. [35]

cowork on pro saves sessions and task files in anthropic's cloud. whether chats train its models follows your privacy setting. [33]

## how good are computer use agents at long tasks?

claude opus 5 at maximum reasoning led the official osworld 2.1 full-set results. it scored 44.33% for full completion. [24] super powers ai with gemini neon led the self-reported results on that measure at 55.34%. it passed 57 of the 103 tasks scored. [24]

claude fable 5's 86.0% came from a different test. its 31 july 2026 run covered 358 tasks and led the general models on the osworld-verified leaderboard. an agentic framework, intelligence-indeed agent, scored higher at 90.2%. [22] osworld 2.0 introduced 108 long tasks with a median human completion time of about 1.6 hours each. [23]

these scores describe specific runs. they don't rate the desktop apps. for a month's worth of parcels, ask for a date or a blank beside each tracking number. a total won't tell you which parcel the agent missed.

## can an ai use my computer while i work?

on macos 15+, claude normally leaves your mouse and keyboard free. it works in background windows. the first time it needs the full screen each session, it asks. [1]

**gemini** moves apps to a virtual screen on your mac. you can watch a preview while you work. [5]

on windows, **chatgpt computer use** takes over the active desktop. [25] its cloud browser leaves your pc alone. access depends on your region, rollout and workspace settings. [6]

## what do computer use agents refuse to do?

using screen control, claude can click in terminals and code editors but can't type. many investment apps are view only. claude asks before using each app. it can change original files through apps you approve. [1]

once you approve an app, claude can use screen control to delete files outside connected folders without a separate deletion prompt. [1]

chatgpt computer use can't operate a terminal or approve security prompts. [25] gemini pauses for sign-ins and payments. [3] in grok bot, you choose whether sending, spending, deleting or publishing needs your approval. [26]

new dusk bots start on full access, which lets them change files and edit records in connected apps without asking. on a web page, a bot can also click send or post without asking. it stops before the last step of a purchase unless you already told it to go ahead. [19]

## can an agent stay signed in without knowing my password?

yes. chatgpt's cloud browser and grok bot offer secure sign-in forms. both can use the session without seeing your password. [6] [8] sign in to a shop on grok bot and your other bots can use that account too. [8]

openai's cloud browser keeps its own cookies, and your chatgpt data-control settings decide how openai handles website data from your tasks. [6]

on dusk cloud, each bot gets its own desktop. [take control to sign in](https://dusk.bot/ai-agent-that-controls-your-computer), then hand it back. the bot stays signed in without seeing your password. [19]

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

in dusk bot, “ask every time” covers sends through connected apps. a bot can still click send on a website.

## can i build an agent that uses my chrome logins?

yes. turn on remote debugging in chrome first. browser use can then work in your open window with your existing sign-ins. [10]

a list of allowed sites offers less protection in an open chrome session. the agent's python code can still contact other sites. run untrusted tasks in a container or virtual machine. [10]

browser use bills cloud browser time by the minute, with a one-minute minimum. traffic costs $0.20 per gb with the proxy off or $5 per gb with a home ip proxy. model charges are separate. [12]

## questions

### which computer use agents work on windows?

claude cowork supports windows. [1] so does chatgpt computer use in supported regions. [25] copilot studio can drive windows apps. a billed step can group several clicks. the experimental premium model needs an admin to enable external models. [17]

standard desktop control is unavailable in agents published to microsoft copilot, including in teams. [18] a separate teams preview covers public websites. [32] cloud pc pools add azure usage charges after 50 free hours per tenant for published agents running on their own. [34]

### which open source desktop agents work on linux?

agent s supports linux through its open source framework. simular's ollama setup is for the mac app. [13] hermes controls the gateway computer locally or a separate display in a supported sandbox. on linux, hermes needs a working display. wayland needs xwayland for screen capture. [15]

### what happened to chatgpt agent mode?

openai retired agent mode. if you see separate tabs, choose work first, then describe the task in chat. [27] chatgpt can use a connected app, a plugin or the cloud browser. free and go exclude the cloud browser. [6]

### are bytebot and ui-tars desktop still maintained?

both repositories are read-only. bytebot's owner archived it on 7 march 2026. [28] bytedance archived ui-tars desktop on 9 november 2026. [29]

## sources

1. [anthropic on cowork's app permissions and screen control](https://support.claude.com/en/articles/14128542-let-claude-use-your-computer-in-cowork), checked 28 december 2026
2. [claude plans and monthly prices](https://claude.com/pricing), checked 28 december 2026
3. [google on gemini computer use eligibility and payment pauses](https://gemini.google/release-notes/), checked 28 december 2026
4. [google on mac hardware and software requirements](https://blog.google/innovation-and-ai/products/gemini-app/computer-use-mac/), checked 28 december 2026
5. [google on gemini's virtual screen and live preview](https://support.google.com/gemini/answer/18956635), checked 28 december 2026
6. [openai on chatgpt's cloud browser and eligible plans](https://help.openai.com/articles/20001280), checked 28 december 2026
7. [chatgpt plan prices](https://chatgpt.com/pricing/), checked 28 december 2026
8. [xai on grok bot plans, cloud computers and logins](https://docs.x.ai/grok-bot/faq), checked 28 december 2026
9. [xai premium pricing](https://x.ai/pricing), checked 28 december 2026
10. [browser use on chrome sessions and isolating untrusted tasks](https://raw.githubusercontent.com/browser-use/browser-use/main/README.md), checked 28 december 2026
11. [browser use mit licence](https://raw.githubusercontent.com/browser-use/browser-use/main/LICENSE), checked 28 december 2026
12. [browser use cloud pricing](https://browser-use.com/pricing), checked 28 december 2026
13. [simular on agent s platforms, installers and local models](https://raw.githubusercontent.com/simular-ai/Agent-S/main/README.md), checked 28 december 2026
14. [agent s apache licence](https://raw.githubusercontent.com/simular-ai/Agent-S/main/LICENSE), checked 28 december 2026
15. [nous research on the desktop hermes agent controls](https://hermes-agent.nousresearch.com/docs/user-guide/features/computer-use), checked 28 december 2026
16. [hermes agent mit licence](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/LICENSE), checked 28 december 2026
17. [microsoft on copilot studio computer use and credits per step](https://learn.microsoft.com/en-us/microsoft-copilot-studio/computer-use), checked 28 december 2026
18. [microsoft on copilot studio display and publishing limits](https://learn.microsoft.com/en-us/microsoft-copilot-studio/troubleshooting-computer-use), checked 28 december 2026
19. [dusk bot screen control and sign-ins](https://dusk.bot/docs/computer)
20. [dusk cloud plans and prices](https://dusk.bot/docs/dusk-cloud)
21. [choosing the ai for a dusk bot](https://dusk.bot/docs/bots)
22. [osworld human baseline and verified leaderboard](https://os-world.github.io/), checked 28 december 2026
23. [osworld 2.0 tasks and human completion times](https://osworld-v2.xlang.ai/), checked 28 december 2026
24. [osworld 2.1 official and self-reported scores](https://osworld-v2.xlang.ai/static/data/leaderboard/official-results.json), checked 28 december 2026
25. [openai on chatgpt computer use in the desktop app](https://learn.chatgpt.com/docs/computer-use), checked 28 december 2026
26. [xai on choosing which grok bot actions need approval](https://x.ai/bot), checked 28 december 2026
27. [openai on the end of chatgpt agent mode](https://help.openai.com/en/articles/11752874-chatgpt-agent), checked 28 december 2026
28. [bytebot repository archive notice](https://github.com/bytebot-ai/bytebot), checked 28 december 2026
29. [ui-tars desktop repository archive notice](https://github.com/bytedance/UI-TARS-desktop), checked 28 december 2026
30. [anthropic on filling forms in cowork's built-in browser](https://support.claude.com/en/articles/16607400), checked 28 december 2026
31. [microsoft on windows machines, cloud pc pools and hosted browsers](https://learn.microsoft.com/en-us/microsoft-copilot-studio/configure-where-computer-use-runs), checked 28 december 2026
32. [microsoft on the copilot preview for public websites in teams](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/computer-use-overview), checked 28 december 2026
33. [claude cowork: data and privacy](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), checked 28 december 2026
34. [copilot studio: charges and limits](https://learn.microsoft.com/en-us/microsoft-copilot-studio/use-cloud-pc-pool), checked 28 december 2026
35. [claude cowork: who can use it](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 28 december 2026

## read next

- [**what is the best open source ai assistant?** read the licence before the feature list.](https://dusk.bot/guides/open-source-ai-assistant)
- [**what is a browser agent?** look at the filters behind the answer.](https://dusk.bot/glossary/browser-agent)
- [**what's the best private ai assistant?** who sees your words before you get a reply.](https://dusk.bot/guides/best-private-ai)
- [**what is a personal ai agent, and which app should i use?** what runs before you open your laptop.](https://dusk.bot/personal-ai-agent)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**can ai fill out a web form from a spreadsheet?** see the answers before the bot types.](https://dusk.bot/use-cases/form-filling)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
