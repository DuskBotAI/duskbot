---
title: "Can I use my ChatGPT subscription with OpenClaw and other apps?"
description: "Yes. See which OpenClaw login lets you cap ChatGPT usage, when Claude costs extra and which apps can use a Google AI Ultra or Grok plan."
url: https://dusk.bot/guides/apps-that-use-your-ai-subscription
---

# can i use my chatgpt subscription with openclaw?

yes, openclaw can use chatgpt plus ($20 a month) without an api key. [10] [11] eligible go, pro and business plans work too. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/apps-that-use-your-ai-subscription#how-made)

openclaw draws on your existing allowance. choose **sign in with chatgpt** to set a weekly cap for openclaw. [1] [10] **codex login** also uses your plan, but has no per-app cap. [10]

## how do i connect chatgpt to openclaw?

**start in openclaw's model settings.** openai asks separately for permission to use your plan. [1] [10]

1. in openclaw, open **settings**, then **models**. select your agent and choose **connect provider**, then **openai**. [10]
2. select **sign in with chatgpt**. on openai's site, allow **use your chatgpt plan**. [1] never paste a session token into an app.
3. back in openclaw, [pick a model](https://dusk.bot/guides/best-model-for-openclaw) and choose **test & use**. type `/status` in the chat to see which login it uses. [10]

for terminal setup, run this on the same computer as openclaw. without `--method siwc`, openclaw defaults to codex login. [10]

```
openclaw models auth login --provider openai --method siwc
```

| openclaw login | billing | what it covers |
| --- | --- | --- |
| sign in with chatgpt [1] [10] | your chatgpt plan | chat with a weekly app limit. generating images and transcribing audio require another login. |
| codex login [10] | codex usage on your chatgpt plan | chat, plus image generation and transcription if your account includes them. no per-app cap. |
| openai api key [10] [11] | separate api bill | models and tools your api project can access. plus doesn't cover these charges. |

## how do i stop openclaw from using up my chatgpt plan?

**in chatgpt, open settings, then usage.** under **app limits**, find openclaw, choose a weekly percentage and select **save**. [1]

a cap doesn't reserve part of your plan. suppose you set openclaw's limit to 20% and use codex until only 5% remains. openclaw can use at most that last 5%. [1]

**go, plus and pro.** a cap below 100% also prevents the app from spending credits. at 100%, you still have to allow credit use separately. [12] on plus, look at both reset times. a five-hour reset won't refill your weekly allowance. [11]

**business.** your admin decides which apps can use the plan. on standard and premium seats, your cap applies to the share your admin allows. a 50% app cap can be less than half your plan. [12]

```
share for all apps       20%
openclaw's cap           50% of that share
maximum for openclaw     20% × 50% = 10% of your allowance
```

## which other apps can use my chatgpt subscription?

**notion can use your chatgpt allowance.** canva can only sign you in. look for the separate **use your chatgpt plan** permission after you choose **continue with chatgpt**. [1]

as of 28 december 2026, five apps accept both chatgpt and google ai ultra plans. [1] [4]

| app | chatgpt plan | google ai ultra pilot |
| --- | --- | --- |
| amp code (amp), hermes agent, openclaw, opencode, pi | yes | yes |
| conductor, dactyl, devin, hyperagent, kilo code, notion, t3, vercel, vorflux, warp | yes | no |
| airtable, canva, gitlab, hubspot, supabase | sign-in only | no |
| fx, omp | not on openai's list | yes |

an app can still charge for features or hosting. look for it on your provider's current list before you connect. [1] [4]

## can i use my claude subscription with openclaw?

**openclaw can use claude code on the same computer.** anthropic may bill you for usage credits even if you have plan usage left. [3] [9]

choose **claude cli** in openclaw setup. try a short request, then open **settings** and **usage** in claude to see what it cost. [9]

a claude plan is meant for anthropic's own apps. pro ($20 a month), max and ultra cover ordinary use of claude and claude code. [2] [15] you can sign in to the unmodified claude code app yourself, even when another company hosts it under anthropic's conditions. [2]

developers can't put a claude.ai login in their own apps or send requests through your plan for you. [2] for third-party tools, open source ones included, anthropic prefers an api key. it may allow certain tools if you enable usage credits, and can charge the credits instead of your plan. [3]

**hermes agent** requires claude max and purchased credits for claude sign-in. it spends only those credits, leaving your included max allowance untouched. claude pro doesn't qualify. [14]

## which app runs bots on my claude pro or max plan?

**dusk bot does, through anthropic's own claude code app.** we make it. you keep several bots in one desktop app and pick the ai for each. a claude bot runs claude code on your computer, signed in by you. [17] personal use of dusk bot costs $0, and the work counts against your claude plan. [21]

anthropic's terms decide what a sign-in may be used for, so read them before you rely on it. [2] openbot by copilotkit and rakazo take a claude pro or max plan too. [22] [23] if you only want one coding session, claude code by itself is enough.

## can i use google ai ultra with openclaw?

**yes, google ai ultra works in openclaw through 9 january 2027.** all seven apps in the pilot share a separate monthly allowance. using it leaves your gemini app, ai studio and antigravity limits untouched. [4]

1. in openclaw, open **models**, then **add a provider**. choose **google**, then **sign in with google (ai ultra)**. other apps may call it **google ai ultra plan**. [4] [16]
2. sign in with the personal gmail account that pays for ultra. only the plan manager qualifies on a family plan. work accounts don't qualify. [4]
3. confirm that google's consent screen names openclaw. reconnect every 7 days. if you have google ai pro or plus, use a gemini api key instead. [4] [16]

**keep private work out of the pilot.** google may log prompts, code, tool calls and responses and use them to improve its products. [4]

google's coding tool, **antigravity**, has a separate rule. another app can run the unmodified tool through a supported interface. it can't use antigravity's credentials to call the model directly. [7]

## does my x subscription cover grok in other apps?

**yes, through grok build.** sign in through your browser the first time you run it. grok build works in scripts, bots and other apps. [5]

grok and grok build share a weekly allowance for grok models. [6] on the x subscription's premium, super and ultra plans, claude and gpt in grok build use prepaid credits from the first request. that's true even if you haven't touched your weekly allowance. plus doesn't offer those models. [6] [20]

## when should i use an api key instead?

**use a key for jobs that run unattended all day or serve a team.** openclaw recommends an anthropic api key for shared production work. [9] for apps you build for others, anthropic also suggests a supported cloud provider or linked billing. [2] [3]

for your own chats, drafts or occasional routines, start with a plan if the provider allows it. [compare claude plan and api costs](https://dusk.bot/guides/claude-subscription-vs-api) before you schedule more. set a monthly spending limit where available.

## how does dusk bot use my subscription?

**dusk bot runs the provider's own command-line app.** you sign in to openai's codex for chatgpt, claude code for claude or grok's own app for grok. your sign-in stays on the machine running your bots. [17] [18]

we make dusk bot, a desktop app for running several ai bots on your computer. personal use costs $0. a work license costs $12 a month. your ai provider bills you separately. [21]

if you want a weekly chatgpt cap for the app, choose openclaw. dusk bot isn't on openai's list. [1] [10] this describes how it works. your provider's current terms decide what your plan covers. anthropic sets conditions for products that run claude code. [2] when you reach a limit, wait for the reset or switch models. [19]

dusk bot has no model of its own. the desktop app comes with free models through opencode. [8] you can also add a key under **settings**, then **api keys**. for a local model, start ollama or lm studio and choose **use a local model**. [8]

see also: [the ai you already sign in to](https://dusk.bot/use-your-ai-subscription), [claude code around the clock](https://dusk.bot/run-claude-code-24-7)

![The Models screen in dusk bot's settings, with ChatGPT, Claude, Grok, Cursor and GitHub Copilot connected, and Gemini, OpenRouter and a local model still to connect.](https://dusk.bot/art/shots/models.webp?v=bb23963d)

a bot keeps its chats, files and memory when you switch models.

## questions

### will i pay extra to use chatgpt plus with openclaw?

if you already pay $20 a month for plus, eligible replies within your allowance cost $0 extra. [11] openclaw has no subscription fee. you still pay for any server you rent, api usage or extra credits. [12] [13]

### can openclaw read my chatgpt conversations?

no. letting openclaw use your chatgpt plan doesn't give it access to your conversations or memories. review any other permissions separately. [1]

### how do i disconnect openclaw from chatgpt?

in chatgpt, open **settings**, then **security and login**. under **login connections**, choose **sign in with chatgpt**. select openclaw, then **manage connection**. choose **disconnect** and confirm. signing out of the app alone leaves its access in place. [1] [12]

### can i lose access for using my subscription in another app?

yes. google can permanently withdraw pilot access if you use an unlisted app. [4] it can also suspend antigravity access for misuse, with an option to appeal. [7] anthropic can enforce its sign-in rules without notice. [2]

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
10. [openclaw docs: chatgpt sign-in, codex login and api keys](https://docs.openclaw.ai/providers/openai/authentication), checked 28 december 2026
11. [openai: chatgpt plus pricing and usage limits](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 28 december 2026
12. [openai: app limits, credits and disconnecting an app](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites), checked 28 december 2026
13. [openclaw docs: hosting and fees](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
14. [hermes agent docs: plan sign-in and billing](https://hermesagent.com/docs/integrations/providers), checked 28 december 2026
15. [anthropic: claude plans and prices](https://claude.com/pricing), checked 28 december 2026
16. [openclaw docs: google ai ultra setup](https://docs.openclaw.ai/providers/google-ai-ultra-plan), checked 28 december 2026
17. [dusk bot docs: running the provider's own app](https://dusk.bot/docs/your-own-server)
18. [dusk bot docs: where sign-ins stay](https://dusk.bot/docs/privacy-and-data)
19. [dusk bot docs: switching models](https://dusk.bot/docs/bots)
20. [grok build: third-party models and prepaid credits](https://docs.grok.com/x-subscription/overview), checked 28 december 2026
21. [dusk bot docs: personal use, work licenses and ai billing](https://dusk.bot/docs/account-and-billing)
22. [openbot: use your chatgpt or claude plan](https://open.bot/guides/use-chatgpt-or-claude-plan-ai-agent), checked 29 december 2026
23. [rakazo: model subscriptions](https://rakazo.com/docs/model-subscriptions), checked 29 december 2026

## read next

- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
