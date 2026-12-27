---
title: "Apps that work with your ChatGPT or Claude subscription"
description: "ChatGPT plans work in OpenClaw, Hermes Agent, OpenCode and more. Claude mostly stays in Anthropic's own apps. The rules for each plan, read today."
url: https://dusk.bot/guides/apps-that-use-your-ai-subscription
---

# which apps can use your chatgpt, claude, gemini or grok subscription?

**chatgpt plans work in other apps. claude plans mostly don't.**

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/apps-that-use-your-ai-subscription#how-made)

openai lists openclaw, hermes agent, opencode, kilo code and notion among the apps a go, plus, pro or business plan can pay for. a claude plan is meant for anthropic's own apps, including the unmodified claude code. google ai ultra works in seven apps as a pilot until 9 january 2027. none of the chatgpt or claude routes adds usage.

## plan by plan

read from each company's own page on 28 december 2026. these rules change often. dusk bot, a desktop app for ai bots, is in the last two rows.

| your plan | works in other apps? | which ones | what pays |
| --- | --- | --- | --- |
| chatgpt go, plus, pro, business [1] | **yes**, in listed apps | amp code, conductor, dactyl, devin, hermes agent, hyperagent, kilo code, notion, openclaw, opencode, pi, t3, vercel, vorflux, warp | your normal chatgpt allowance |
| claude pro, max, ultra [2] [3] | **mostly no** | anthropic's own apps, including the unmodified claude code app wherever you run it | your plan; anthropic may charge usage credits for third-party use |
| google ai ultra [4] | **yes**, as a pilot to 9 january 2027 | amp, fx, hermes agent, omp, openclaw, opencode, pi | a separate monthly allowance |
| google ai pro and plus [4] | **no** | use a gemini api key | the api, by use |
| x premium, super, ultra [5] [6] | through grok build | grok build can run in scripts and inside other apps | your weekly pool |
| any of these, in dusk bot [8] | through the vendor's own app | claude code for claude, codex for chatgpt, grok's own app for grok; you sign in yourself | your plan, at its normal limits |
| no plan at all [8] | not needed | dusk bot comes with free models; ollama and lm studio run local ones | nothing, or your own hardware |

see also: [the ai you already sign in to](https://dusk.bot/use-your-ai-subscription), [claude code around the clock](https://dusk.bot/run-claude-code-24-7)

![The Models screen in dusk bot's settings, with ChatGPT, Claude, Grok, Cursor and GitHub Copilot connected, and Gemini, OpenRouter and a local model still to connect.](https://dusk.bot/art/shots/models.webp?v=bb23963d)

settings, models: connect the ai accounts you already have.

## how do you connect a chatgpt plan to an app?

1. in the app, choose **continue with chatgpt** and sign in.
2. a second screen asks whether it may **use your chatgpt plan**. that's a separate yes.
3. in chatgpt, open **settings**, **usage** and set a weekly cap for that app, as a share of your plan. [1]

the app can't read your chatgpt conversations or memories through this. it may charge its own fee on top. some apps, such as canva and airtable, only use it to sign you in and never touch your plan. [1]

## can you use a claude plan in other apps?

anthropic says plan sign-in is for people using claude code and its other own apps. it doesn't let other developers offer claude.ai login inside their products, or send requests through your plan for you. they should use api keys. [2]

one thing it does allow by name: you signing in to the unmodified claude code app with your own plan, including where another company's platform hosts it for you. [2]

there's a grey area. anthropic says it may let some third-party tools use a paid plan if you've turned on usage credits, and may charge the credits instead of the plan. [3] if a tool says it "supports claude max", look at your usage page after the first hour.

older posts contradict each other because the rule moved several times in 2026. trust the page, not the post.

## google: two different things

**ai ultra in other apps** is a pilot. pick "google ai ultra plan" in the app's settings and sign in with a personal gmail account. work accounts and family members don't qualify, and you reconnect every 7 days. google warns that using it in unlisted apps can lose you the feature for good.

it may also log prompts and responses from this pilot and use them to improve its products, so keep private work out. [4]

**antigravity**, google's coding tool, has its own rule. running the unmodified tool is fine, even when another app starts it. taking its sign-in and using that directly in other software isn't. [7]

## how dusk bot does it

dusk bot has no ai of its own. it runs the vendor's own command-line app, such as claude code or openai's codex, on the machine your bots live on. you sign in to that app yourself, and the sign-in stays on that machine. [8]

dusk bot isn't on openai's list above. for chatgpt plans it runs openai's own codex app.

that's a description of how it works, not a promise about your provider's terms. anthropic sets conditions for products that run or host claude code, and it can change them. [2] read the current page before you lean on it. dusk bot also takes api keys, local models, and comes with free models to start on. [8]

## plan or api key?

use the **plan** when a person is there and the work is ordinary: chats, drafts, a few routines a day. the cost is fixed and the limit is real.

use an **api key** when it runs unattended all day, when several people share it, or when your provider's terms point you there. set a monthly cap on the key before the first run. [the sums are here](https://dusk.bot/guides/claude-subscription-vs-api).

## before you connect a plan to anything

- is the app on the vendor's own list? a badge on the app's website isn't the same.
- does the sign-in page belong to the vendor? look at the address bar. never paste a session token into an app.
- can you cap it? chatgpt lets you, per app.
- do you know how to disconnect it? in chatgpt it's **settings**, **security and login**. [1]

## questions

### can i use my chatgpt subscription with openclaw?

yes. openai lists openclaw among the integrations that can use an eligible go, plus, pro or business plan. it counts toward your normal limits. [1]

### can i use my claude subscription with openclaw?

openclaw can run through the claude code app on your machine. anthropic may treat that as third-party use and charge usage credits, and it recommends an api key for third-party tools. [3] [9]

### can i use claude pro instead of paying for the api?

for your own work in claude and claude code, yes. for a product you build or an app that isn't anthropic's, it tells you to use an api key. [2]

### does using my plan in another app give me more usage?

no. it draws on the same allowance. google's ai ultra pilot is the exception, with a separate monthly amount. [1] [4]

### can i get banned for using my subscription in another app?

anthropic and google both say they can act on use that breaks their terms. google says it can suspend antigravity access, with a way to appeal. stick to listed apps and official sign-in pages. [2] [7]

## sources

1. [openai: sign in with chatgpt](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 28 december 2026
2. [claude code docs: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026
3. [claude help: logging in, and third-party tools](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 28 december 2026
4. [google: using an ai ultra plan in other apps](https://aistudio.google.com/docs/google-ai-plan-in-other-apps), checked 28 december 2026
5. [grok build docs: terminal, scripts and other apps](https://docs.x.ai/build/overview), checked 28 december 2026
6. [x subscription usage limits](https://docs.x.ai/x-subscription/usage-limits.md), checked 28 december 2026
7. [google antigravity faq](https://antigravity.google/docs/faq), checked 28 december 2026
8. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
9. [openclaw docs: anthropic billing](https://docs.openclaw.ai/providers/anthropic), checked 28 december 2026

## read next

- [**scheduled ai tasks: which app, how many, and what it costs** four schedulers and their real limits.](https://dusk.bot/scheduled-ai-tasks)
- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**hermes agent alternatives when upkeep is the question** open code and hosting are separate choices.](https://dusk.bot/alternatives/hermes-agent)
- [**claude cowork vs dusk bot: files, schedules and bot teams** claude tasks or separate bot teammates.](https://dusk.bot/vs/claude-cowork)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how much does claude cowork cost?** pro includes cowork for $20 a month.](https://dusk.bot/guides/claude-cowork-pricing)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
