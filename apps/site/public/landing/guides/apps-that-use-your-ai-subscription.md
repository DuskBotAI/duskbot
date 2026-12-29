---
title: "Can I use my ChatGPT subscription with OpenClaw and other apps?"
description: "Yes. See which OpenClaw login lets you cap ChatGPT usage, when Claude costs extra and which apps can use a Google AI Ultra or Grok plan."
url: https://dusk.bot/guides/apps-that-use-your-ai-subscription
---

# can i use my chatgpt subscription with openclaw?

yes. openclaw can use your chatgpt subscription without an api key. [10] choose **sign in with chatgpt** to set a weekly limit for openclaw.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/apps-that-use-your-ai-subscription#how-made)

**codex login** draws on your codex allowance without a separate app limit. [10] if you already pay for plus, both use your existing allowance. an openai api key adds a separate bill. [11] [12]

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
| codex login [10] | codex usage on your chatgpt plan | chat and, if eligible, transcription. image generation needs a codex profile in openclaw. no per-app cap. |
| openai api key [10] [11] | separate api bill | models and tools your api project can access. plus doesn't cover these charges. |

## how do i stop openclaw from using up my chatgpt plan?

**in chatgpt, open settings, then usage.** under **app limits**, find openclaw, choose a weekly percentage and select **save**. [1]

the cap sets a ceiling. it reserves no usage for openclaw. [1] openclaw can show which login you chose with `/status`. to see how much you have left, open [chatgpt usage](https://chatgpt.com/settings/usage). [10]

**go, plus and pro.** a cap below 100% also prevents the app from spending credits. at 100%, you still have to allow credit use separately. [12] on plus, look at both reset times. a five-hour reset won't refill your weekly allowance. [11]

**business.** your admin decides which apps can use the plan. on standard and premium seats, your cap applies to the share your admin allows. if you have a usage-based seat, you need permission to spend workspace credits. [12]

```
share for all apps       20%
openclaw's cap           50% of that share
maximum for openclaw     20% × 50% = 10% of your allowance
```

**why a 20% weekly cap can leave only 5% for openclaw**

1. **monday** you set a 20% limit for openclaw. you haven't used it yet.
2. **tuesday** you work in codex until 95% of your weekly allowance is gone.
3. **wednesday** openclaw can use at most the 5% left before the weekly reset.

example on plus. even that 5% can be out of reach if you've hit your five-hour limit. [1] [11]

## which chatgpt account pays on a shared openclaw gateway?

**a chat keeps the account it started with.** if a colleague continues that chat, their next request uses the same account. changing your personal default affects new chats. [10]

to connect just your account, open **settings**, then **profile**, then **connected accounts**. or use this command on the gateway machine. [10]

```
openclaw models accounts login openai --method siwc
```

read the **gateway**, **person** and **scope** before signing in. the agent keeps its shared login. start a new chat, choose the account and confirm it with `/status` before you send any work. [10]

## which other apps can use my chatgpt subscription?

**notion can use your chatgpt allowance.** canva can only sign you in. look for the separate **use your chatgpt plan** permission after you choose **continue with chatgpt**. [1]

as of 30 december 2026, five apps accept both chatgpt and google ai ultra plans. [1] [4]

| app | chatgpt plan | google ai ultra pilot |
| --- | --- | --- |
| amp code (amp), hermes agent | yes | yes |
| openclaw, opencode, pi | listed integrations | yes |
| conductor, dactyl, devin, hyperagent, kilo code, notion, vercel, vorflux, warp | yes | no |
| airtable, canva, gitlab, hubspot, supabase | sign-in only | no |
| t3 | listed integration | no, uses antigravity instead |
| fx, omp | not on openai's list | yes |

**what if i'm on chatgpt free?** openai says all users can access its supported tools like openclaw. commercial apps need an eligible go, plus, pro or business plan to use your allowance. [1] [12] look at the permissions in the sign-in window before you pay for an upgrade.

## can i use my claude subscription with openclaw?

**openclaw can use claude code on the same computer.** anthropic may bill you for usage credits even if you have plan usage left. [3] [9]

choose **claude cli** in openclaw setup. try a short request, then open **settings** and **usage** in claude to see what it cost. [9]

a claude plan is meant for anthropic's own apps. pro ($20 a month), max and ultra cover ordinary use of claude and claude code. [2] [15] you can sign in to the unmodified claude code app yourself, even when another company hosts it under anthropic's conditions. [2]

developers can't put a claude.ai login in their own apps or send requests through your plan for you. [2] anthropic recommends an api key for third-party tools. it may allow certain tools if you enable usage credits, and can charge the credits instead of your plan. [3]

**hermes agent** requires claude max and purchased credits for claude sign-in. it spends only those credits, leaving your included max allowance untouched. claude pro doesn't qualify. [14]

## which app runs bots on my claude pro or max plan?

**dusk bot runs anthropic's own claude code app.** you sign in yourself on the computer that runs your bot. [17] anthropic's terms decide what that sign-in covers. [2] for a single coding session, claude code by itself is enough.

openbot by copilotkit and rakazo also list claude pro and max sign-in. [22] [23] before you schedule a job, try one request and look at the usage credits in your claude account. a successful login alone won't tell you which balance paid for it. [3] [9]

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

**dusk bot runs the provider's own command-line app.** you sign in to openai's codex for chatgpt, claude code for claude or google's antigravity cli for gemini. the sign-in stays on the machine running your bots. [17] [18]

we make dusk bot. for a weekly chatgpt cap, choose openclaw. dusk bot isn't on openai's app list. [1] [10] for a recurring job you want to manage by phone, you can text a dusk bot and change its model without losing the conversation. [19] [24]

say you already pay for chatgpt plus. you want a weekly summary of the notes you keep in a folder. try it once on your computer before paying for hosting.

1. sign in to codex, pick the bot's model and set the notes folder as its [project folder](https://dusk.bot/docs/files-and-apps). [8] [19]
2. ask “every friday at 4 pm, list the decisions in this week's notes. link each one to its file. keep the report in this chat.” [25]
3. choose **Run now** in the bot's side panel. compare the answer with a note you know. if your plan runs out, wait for the reset or switch models. [25] [19]

as of 30 december 2026, personal use on your computer costs $0 on top of plus. a work license costs $12 a month. your ai provider bills you separately. [21]

keep that computer awake for the routine. [dusk cloud](https://dusk.bot/agents-when-laptop-closed) can run it with the lid closed, but its copy of your folder updates only while your computer is on. [26]

you can also add a key under **settings**, then **api keys**. to run a local model, start ollama or lm studio and choose **use a local model**. [8]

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

1. [openai: sign in with chatgpt](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 30 december 2026
2. [claude code docs: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 30 december 2026
3. [claude help: logging in, and third-party tools](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 30 december 2026
4. [google: using an ai ultra plan in other apps](https://aistudio.google.com/docs/google-ai-plan-in-other-apps), checked 30 december 2026
5. [grok build docs: terminal, scripts and other apps](https://docs.x.ai/build/overview), checked 30 december 2026
6. [x subscription usage limits](https://docs.x.ai/x-subscription/usage-limits.md), checked 30 december 2026
7. [google antigravity faq](https://antigravity.google/docs/faq), checked 30 december 2026
8. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
9. [openclaw docs: anthropic billing](https://docs.openclaw.ai/providers/anthropic), checked 30 december 2026
10. [openclaw docs: chatgpt sign-in, codex login and api keys](https://docs.openclaw.ai/providers/openai/authentication), checked 30 december 2026
11. [openai: chatgpt plus pricing and usage limits](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 30 december 2026
12. [openai: app limits, credits and disconnecting an app](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites), checked 30 december 2026
13. [openclaw docs: hosting and fees](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 30 december 2026
14. [hermes agent docs: plan sign-in and billing](https://hermesagent.com/docs/integrations/providers), checked 30 december 2026
15. [anthropic: claude plans and prices](https://claude.com/pricing), checked 30 december 2026
16. [openclaw docs: google ai ultra setup](https://docs.openclaw.ai/providers/google-ai-ultra-plan), checked 30 december 2026
17. [dusk bot docs: running the provider's own app](https://dusk.bot/docs/your-own-server)
18. [dusk bot docs: where sign-ins stay](https://dusk.bot/docs/privacy-and-data)
19. [dusk bot docs: switching models](https://dusk.bot/docs/bots)
20. [grok build: third-party models and prepaid credits](https://docs.grok.com/x-subscription/overview), checked 30 december 2026
21. [dusk bot docs: personal use, work licenses and ai billing](https://dusk.bot/docs/account-and-billing)
22. [openbot: use your chatgpt or claude plan](https://open.bot/guides/use-chatgpt-or-claude-plan-ai-agent), checked 30 december 2026
23. [rakazo: model subscriptions](https://rakazo.com/docs/model-subscriptions), checked 30 december 2026
24. [dusk bot phone app](https://dusk.bot/docs/phone)
25. [dusk bot routines](https://dusk.bot/docs/routines)
26. [dusk cloud and shared folders](https://dusk.bot/docs/dusk-cloud)

## read next

- [**gpt-5.6 sol vs claude fable 5** one code review, four api bills.](https://dusk.bot/vs/gpt-5-6-sol-vs-fable-5)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
