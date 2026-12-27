---
title: "Automate with the AI you already sign in to"
description: "How dusk bot runs official AI apps, what each provider says about sign-in, and when an API key or a local model fits better."
url: https://dusk.bot/use-your-ai-subscription
---

# using the ai you already sign in to for automation

**put the ai you already pay for to work on a job you keep repeating.** dusk runs vendors’ official command-line apps, with your own sign-in, an api key or a local model.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/use-your-ai-subscription#how-made)

your provider’s rules decide which route fits. as of 12 november 2026, those conditions differ. read the current terms for your setup before scheduling the work.

## what the vendor pages say about sign-in

**choose the provider route that permits your job.** these vendor statements are as of 12 november 2026. read the conditions for the exact app and access method you intend to use.

| provider | sign-in route | important boundary |
| --- | --- | --- |
| anthropic [1] | end users signing in to the unmodified claude code binary, including on a hosted platform | the legal page sets hosting conditions and bars developers from offering claude.ai login or routing requests through users' plan credentials |
| openai [2] [3] | codex cli supports chatgpt sign-in and api-key sign-in | supported third-party apps share existing plan limits; connecting an app adds no allowance |
| google [4] [5] | consumer gemini cli access ended on 18 june 2026; google announced a move to antigravity cli | antigravity's faq says wrapping agy in third-party agents or applications is not supported under consumer plans |
| xai [6] [7] | grok build documents browser authentication, scripts, bots and acp use in other apps | consumer terms prohibit sharing credentials or making the account available to anyone else |

see also: [grok tasks and automations](https://dusk.bot/guides/grok-tasks), [dusk bot vs grok bot](https://dusk.bot/vs/grok-bot)

![The Models screen in dusk bot's settings, with ChatGPT, Claude, Grok, Cursor and GitHub Copilot connected, and Gemini, OpenRouter and a local model still to connect.](https://dusk.bot/art/shots/models.webp?v=bb23963d)

settings, models: connect the ai accounts you already have.

## what runs when you send a message

**dusk brings the bot’s job and your chosen ai together.** it has no model of its own. each bot keeps its chats and memory while using the ai you choose.

it runs official command-line apps such as claude code and codex cli on the machine where your bots live. sign in yourself in the app. [8]

your message goes from that machine straight to your ai provider. it does not pass through dusk. your provider bills usage on your plan. [15]

do not paste copied login secrets into an unknown app because a tutorial says it works. running a vendor’s program and handling its login yourself are different arrangements.

dusk is independent. anthropic, openai, google and xai do not own, fund or affiliate with it. [14]

## anthropic distinguishes its own program from borrowed logins

**you can use your own claude code sign-in under anthropic’s conditions.** as of 12 november 2026, anthropic allows an end user’s own subscription sign-in to unmodified claude code, including on a hosted platform. [1]

that wording appeared between 16 and 30 august 2026. [16] it comes with conditions:

- run claude code as anthropic publishes it
- do not remove or restrict its built-in sign-in methods
- agree to commercial terms when hosting it
- each person signs in with their own credentials
- the platform cannot pay for, resell or intermediate their usage

the same legal page bars developers from offering claude.ai login in their own apps. they also cannot collect, store or handle those login secrets, or route requests through users’ plan credentials. [1]

a support article updated 7 october 2026 says signed-in agent sdk and `claude -p` still use plan limits. [9] separate login guidance lets anthropic charge certain other tools to usage credits. [10]

read all three together before putting the job on a schedule.

## google and xai have different boundaries

**protect your google account before wrapping its cli in another app.** as of 12 november 2026, antigravity’s terms call third-party software access a breach. google says it can suspend or terminate affected accounts. [11]

its faq also says wrapping `agy` inside other coding agents or apps is unsupported under consumer plans. [5] take that seriously when choosing gemini access. an api key or local model offers another route.

xai’s grok build docs describe scripts, bots and acp use in other apps. [6] its consumer terms forbid sharing account credentials. [7] that does not settle every desktop app’s use of a sign-in.

since 12 october 2026, new customers get supergrok through the x subscription. existing standalone subscribers can keep their plan. [12]

the [provider sign-in log](https://dusk.bot/guides/apps-that-use-your-ai-subscription) dates the changes, so you can place an old forum answer.

## choose an api key or local model when it fits

**you do not have to make every job depend on a subscription login.** dusk accepts api keys under settings, api keys. it supports anthropic, xai, openrouter, groq and services using the openai api. [8]

for local ai, run ollama or lm studio and choose use a local model. an api key still has a provider bill and terms. local setup has its own practical work too.

choose around the task and the access your provider allows. [claude plans versus api](https://dusk.bot/guides/claude-subscription-vs-api) walks through costs. [scheduled ai tasks](https://dusk.bot/scheduled-ai-tasks) helps decide where repeating jobs should live.

## try it in 2 minutes

1. choose the ai you want for one bot
2. read the provider boundary in the table
3. choose its sign-in route, an api key or local model
4. try a small job and find which plan pays for it

## which one fits

| your situation | route to examine |
| --- | --- |
| your provider permits the intended sign-in use | its own official app and current conditions |
| you need usage-based billing | an api key and its provider terms |
| you want the model to run locally | ollama or lm studio |
| you keep reaching plan limits | another ai choice or an api key |

## questions

### can i sign in to chatgpt from openclaw or codex?

**openai supports chatgpt sign-in in codex cli as of 12 november 2026.** it also lists openclaw, opencode, pi and t3 as apps using your plan. dusk is not on that list; it runs official codex cli. requests still use existing plan limits. [2] [3]

### what happens if my ai plan runs out?

**the bot tells you.** wait for the reset or switch ai. chats, files and memory stay. a dusk cloud payment adds no ai usage. [8] [13] [15]

### does a working sign-in mean the provider allows my setup?

**no.** it proves the login works. read current provider terms for the app and access method. the rules described here were checked on 12 november 2026.

## sources

1. [anthropic: claude code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 12 november 2026
2. [openai: codex authentication](https://learn.chatgpt.com/docs/auth), checked 12 november 2026
3. [openai: sign in with chatgpt](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 12 november 2026
4. [google: gemini cli transition](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/), checked 12 november 2026
5. [google: antigravity faq](https://antigravity.google/docs/faq), checked 12 november 2026
6. [xai: grok build overview](https://docs.x.ai/build/overview), checked 12 november 2026
7. [xai: consumer terms](https://x.ai/legal/terms-of-service), checked 12 november 2026
8. [dusk bot: getting started](https://dusk.bot/docs/getting-started)
9. [anthropic: agent sdk plan usage](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan), checked 12 november 2026
10. [anthropic: account login](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 12 november 2026
11. [google: antigravity terms](https://antigravity.google/terms), checked 12 november 2026
12. [xai: the x subscription](https://x.ai/news/x-subscription), checked 12 november 2026
13. [dusk bot: bots](https://dusk.bot/docs/bots)
14. [dusk bot: about](https://dusk.bot/about)
15. [dusk bot: account and billing](https://dusk.bot/docs/account-and-billing)
16. [anthropic: archived legal page, 30 august 2026](https://web.archive.org/web/20260830094710/https://code.claude.com/docs/en/legal-and-compliance), checked 12 november 2026

## read next

- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**hermes agent alternatives when upkeep is the question** open code and hosting are separate choices.](https://dusk.bot/alternatives/hermes-agent)
- [**chatgpt scheduled tasks: how many can you run on each plan?** pick a useful task within your limit.](https://dusk.bot/guides/chatgpt-scheduled-tasks)
- [**claude code for email: clean up one slice first** find the mail you will need next month.](https://dusk.bot/guides/claude-code-for-email)
- [**claude code for marketing that gets past the blank brief** catch the promise your brief never made.](https://dusk.bot/guides/claude-code-for-marketing)
- [**claude code for non-developers: start with one folder** start with a result you can inspect.](https://dusk.bot/guides/claude-code-for-non-developers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
