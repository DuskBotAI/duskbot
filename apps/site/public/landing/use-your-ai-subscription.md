---
title: "Which AI agent apps run on your ChatGPT or Claude plan?"
description: "Use ChatGPT Plus or Claude Pro for a bot without an API key. See which login spends your plan, when credits kick in and what it costs to run overnight."
url: https://dusk.bot/use-your-ai-subscription
---

# run ai agents on the chatgpt or claude plan you already pay for

dusk bot, the desktop app we make, runs ai agents on your chatgpt plus or claude pro plan through codex or claude code. [8] [17]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/use-your-ai-subscription#how-made)

personal use on your computer costs $0 extra for the app, and you can sign in without an api key. [15] your provider's limits and terms apply. some requests can spend credits. [10] [25] for a weekly cap on an app's chatgpt usage, consider hermes agent or openclaw. [3] [19]

## which sign-in uses my ai subscription?

**look at the app that asks you to sign in.** a chatgpt login can mean you’ve proved who you are, with no permission to spend your plan. [3] here’s what each provider allows as of 30 december 2026. monthly prices are in us dollars.

| ai plan | how to use it | what to watch for |
| --- | --- | --- |
| claude pro ($20) or max [1] [10] | sign in yourself to anthropic’s unmodified claude code, even on a host that meets its conditions | third-party developers can’t offer a claude.ai login of their own. some tools can cost usage credits. [26] |
| chatgpt plus ($20) [2] [3] [20] | choose chatgpt in codex cli. for a supported third-party app, look for permission to use your plan | a codex api key uses separate billing. an app’s weekly cap adds no extra usage. |
| google ai pro or ultra [4] [5] [11] | use antigravity cli. google ended gemini cli access for these plans on 18 june 2026 | another app can call the unmodified cli through a supported interface. it can’t reuse the login directly. |
| grok [6] [7] | grok build opens a browser for interactive sign-in. its docs point scripts to an api key. | keep the account to yourself. grok’s consumer terms forbid sharing credentials or giving someone else access. |

see also: [install codex cli](https://dusk.bot/guides/install-codex-cli), [dusk bot vs grok bot](https://dusk.bot/vs/grok-bot)

![The Models screen in dusk bot's settings, with ChatGPT, Claude, Grok, Cursor and GitHub Copilot connected, and Gemini, OpenRouter and a local model still to connect.](https://dusk.bot/art/shots/models.webp?v=bb23963d)

settings, models: connect the ai accounts you already have.

## can i use claude code and codex in one app?

**yes. in dusk bot you choose the ai separately for each bot.** sign in to claude code for a writer and codex for a reviewer. the vendor’s own command-line app runs where that bot lives. [8] [13]

try a [group chat](https://dusk.bot/ai-group-chat) set to **Only when mentioned**. paste a public release note. ask the writer for a short announcement, then ask the reviewer to flag promises the release note doesn’t support. each bot keeps its own ai and permissions. [21]

if one plan runs out, switch the bot to another ai. its files, chats and memory stay. [13] if you only need a coding session, start in claude code or codex itself.

**who handles a review on your chatgpt plan?**

1. **your request** ask the reviewer to flag claims missing from the release note.
2. **codex cli** runs on the bot’s machine with your chatgpt sign-in.
3. **openai** counts the request against your plan. extra credits can apply.

## what does an overnight bot cost if i already pay for chatgpt plus?

**for personal use on your own computer, the extra app fee is $0.** the computer must stay awake with dusk bot open. [15] [24] if you want tomorrow’s brief [with the laptop closed](https://dusk.bot/agents-when-laptop-closed), dusk cloud plus costs $20 a month. [23]

compare the monthly cost of the same personal brief, as of 30 december 2026. assume you stay within your plan, with no extra credits or api calls. [20] [23]

| where the brief runs | ai subscription | extra monthly charge |
| --- | --- | --- |
| your computer | chatgpt plus $20 | $0 for dusk bot |
| dusk cloud plus | chatgpt plus $20 | $20 for hosting |

**hosting buys a computer.** it adds no ai allowance. [15] work use needs a license, $12 a month on its own. dusk cloud pro includes a work license for one person at $50 a month. [15] [23]

look at [codex usage and reset times](https://dusk.bot/guides/codex-usage-reset) before you schedule a long job. on plus and pro, eligible requests can start spending existing credits after you reach your included limit. [25]

## which other agent apps work with a chatgpt or claude plan?

**hermes agent and openclaw both support chatgpt plan usage.** eligible go, plus, pro and business subscribers can opt in. in chatgpt, open **settings**, then **usage**. under **app limits**, pick the app’s weekly percentage and save it. [3] [19]

choose [openclaw’s chatgpt sign-in](https://dusk.bot/guides/apps-that-use-your-ai-subscription) if you want that cap. its codex login draws on your codex allowance instead. [19] dusk bot runs codex cli and doesn’t appear on openai’s app list. [3] [8]

openclaw can also use a claude code login on the same computer. anthropic may charge usage credits for that work. [18] [10] the [openclaw comparison](https://dusk.bot/alternatives/openclaw) covers messaging apps and setup.

## can i use my claude pro or max plan in another app?

**you can sign in to unmodified claude code yourself.** as of 30 december 2026, anthropic permits this even on a hosted platform that meets its conditions. [1]

anthropic’s archived terms from 30 august 2026 also describe the sign-in rule. [16] unless anthropic agrees otherwise, a provider running claude code in its product must meet these conditions. [1]

- agree to anthropic’s commercial terms
- run claude code as published, with all its sign-in options intact
- have each person sign in with their own credentials
- leave billing to the provider, without buying or reselling the person’s usage

developers can’t offer claude.ai login in their own apps, collect or store login secrets, or route requests through customers’ plan credentials. [1]

**what gets billed depends on how you sign in.** anthropic’s 7 october 2026 update says the agent sdk and `claude -p` use plan limits when you sign in with your claude plan. [9] for third-party tools, anthropic prefers an api key or linked billing. some tools can draw on usage credits even with plan usage left. [10]

## what about gemini and grok plans?

**google allows another app to run the unmodified antigravity cli through its supported interfaces.** using its login directly in other software or turning it into a model proxy can get your antigravity access suspended. [5] [11]

grok build supports scripts and bots. its setup guide recommends an api key for scripts. its agent client protocol (acp) connects it to other apps. [6] keep your login private. the consumer terms forbid sharing accounts, and the command working doesn’t settle what each app may do. [7]

on 12 october 2026, the x subscription opened to new customers. existing supergrok subscribers can keep their standalone plan. [12]

## when should i use an api key or a local model?

**choose a key if you want separate usage billing.** in dusk bot, open **settings**, then **api keys**. you can use anthropic, xai, openrouter, groq or a service that speaks the openai api. [8] compare [claude plan and api costs](https://dusk.bot/guides/claude-subscription-vs-api) before adding [scheduled tasks](https://dusk.bot/scheduled-ai-tasks).

for a model that runs on your computer, start ollama or lm studio and choose **Use a local model**. [8] the desktop app also comes with free models through opencode. [17]

**what changes when you switch the same bot?**

- **a subscription** your provider sets the usage limit.
- **an api key** the provider meters your api calls separately.
- **a local model** your computer does the work.

the bot keeps its chats, files and memory.

## who gets my messages and sign-in?

**your message goes straight from the machine running the bot to your ai provider.** dusk bot has no model of its own. your chats, sign-ins and keys stay on that machine. your dusk account doesn’t receive them. [22]

don’t copy login secrets into another app. use the provider’s sign-in screen and read its current terms for the job you plan to run. dusk bot is independent of the ai companies. [14]

## try it in 2 minutes

1. choose one bot and a small job, like shortening a paragraph
2. pick the ai you already pay for
3. use the provider’s sign-in screen
4. send the paragraph and look at your plan usage before scheduling more

## which one fits

| if you need | start here |
| --- | --- |
| a weekly cap for an app | hermes agent or openclaw via chatgpt sign-in |
| a writer and reviewer on different plans | a dusk bot group chat |
| usage billed separately from your subscription | an api key |
| a model that runs on your computer | ollama or lm studio |

## questions

### can i run ai agents on chatgpt plus instead of paying for the api?

yes. choose chatgpt when you sign in to codex cli. a key uses separate api billing. [2] [20] for supported third-party apps, eligible chatgpt go, plus, pro and business users can grant plan access. requests use your existing allowance. [3]

### can i sign in to chatgpt from openclaw or codex?

yes. as of 30 december 2026, codex cli supports chatgpt sign-in. openai lists openclaw, opencode, pi and t3 as integrations. [2] [3] in openclaw, the chatgpt sign-in route gives you a weekly app cap. codex login doesn’t. [19]

### what happens if my ai plan runs out?

dusk bot tells you when your ai plan runs out. wait for the reset or switch ai. your chats, files and memory stay. [13] paying for dusk cloud adds no usage to your ai plan. [15]

### does a working sign-in mean the provider allows my setup?

no. a successful login proves you can sign in. your provider’s current terms decide whether you can use that login for a particular app and job. we read openai’s and anthropic’s guidance on 30 december 2026. [3] [1]

## sources

1. [anthropic: claude code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 30 december 2026
2. [openai: codex authentication](https://learn.chatgpt.com/docs/auth), checked 30 december 2026
3. [openai: sign in with chatgpt](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 30 december 2026
4. [google: gemini cli transition](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/), checked 30 december 2026
5. [google: antigravity faq](https://antigravity.google/docs/faq), checked 30 december 2026
6. [xai: grok build overview](https://docs.x.ai/build/overview), checked 30 december 2026
7. [xai: consumer terms](https://x.ai/legal/terms-of-service), checked 30 december 2026
8. [dusk bot: getting started](https://dusk.bot/docs/getting-started)
9. [anthropic: agent sdk plan usage](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan), checked 30 december 2026
10. [anthropic: account login](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 30 december 2026
11. [google: antigravity terms](https://antigravity.google/terms), checked 30 december 2026
12. [xai: the x subscription](https://x.ai/news/x-subscription), checked 30 december 2026
13. [dusk bot: bots](https://dusk.bot/docs/bots)
14. [dusk bot: about](https://dusk.bot/about)
15. [dusk bot: account and billing](https://dusk.bot/docs/account-and-billing)
16. [anthropic: archived legal page, 30 august 2026](https://web.archive.org/web/20260830094710/https://code.claude.com/docs/en/legal-and-compliance), checked 12 november 2026
17. [dusk bot docs: common questions](https://dusk.bot/docs/faq)
18. [openclaw on claude code sign-in and billing](https://docs.openclaw.ai/providers/anthropic), checked 30 december 2026
19. [openclaw on chatgpt app limits and codex login](https://docs.openclaw.ai/providers/openai/authentication), checked 30 december 2026
20. [openai on chatgpt plus and api billing](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 30 december 2026
21. [dusk bot group chats](https://dusk.bot/docs/group-chats)
22. [where dusk bot keeps your data](https://dusk.bot/docs/privacy-and-data)
23. [dusk cloud and your ai plan](https://dusk.bot/docs/dusk-cloud)
24. [dusk bot routines](https://dusk.bot/docs/routines)
25. [codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
26. [claude pricing](https://claude.com/pricing), checked 29 december 2026

## read next

- [**what’s the best model for hermes agent?** side jobs go on the bill too.](https://dusk.bot/guides/best-model-for-hermes-agent)
- [**what is the best model for openclaw?** compare the cost of the same job on each model.](https://dusk.bot/guides/best-model-for-openclaw)
- [**what's the best private ai assistant?** who sees your words before you get a reply.](https://dusk.bot/guides/best-private-ai)
- [**why is my chatgpt not working?** find the error. start with the smallest fix.](https://dusk.bot/guides/chatgpt-not-working)
- [**what is claude code router and do i need it?** see which provider got your request.](https://dusk.bot/guides/claude-code-router)
- [**when is grok 5 coming out?** no date yet. musk promised a 4.8 beta.](https://dusk.bot/guides/grok-5-release-date)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
