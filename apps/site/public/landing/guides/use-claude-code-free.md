---
title: "Is Claude Code free? Guest passes, local models and billing"
description: "Try Claude Code with a Pro guest pass or run a local model with Ollama. Read the billing screen before a saved API key turns a trial into a paid session."
url: https://dusk.bot/guides/use-claude-code-free
---

# is claude code free?

claude code is free to download, but claude's free plan leaves it out. [1] [24]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/use-claude-code-free#how-made)

claude pro includes claude code for $20 a month in the us, and an eligible guest pass usually covers 7 days of pro. [24] [3] cancel before the last day to avoid renewal. [4] to keep using the tool without a model bill, run a different model locally with ollama. [31] [12]

## what can i get without paying for claude code?

claude code edits your files and runs commands. [32] the model answering your requests determines who can charge you. access and us prices as of 30 december 2026. [2]

| option | what you get | what to watch for |
| --- | --- | --- |
| claude code download [1] [24] | the tool at no charge | claude's free plan doesn't include claude code |
| guest pass [3] [4] | usually 7 days of claude pro | payment method required. cancel before the last day to avoid renewal |
| claude for open source [6] [7] | 6 months of ultra for selected contributors | apply first. extra usage can cost money. if the program paused a paid plan, that plan resumes unless you cancel |
| gift subscription [8] [11] | someone else pays for your claude plan | redeem on the web within 365 days of purchase. an existing plan can restart after the gift |
| work or university account [9] [22] | some organizations pay for access through team or enterprise | ask which account to use. a university email alone doesn't guarantee access |
| aws activate credits [10] [2] | eligible startups can use claude on amazon bedrock | aws bills you for usage beyond the credits |
| existing pro, max or ultra plan [11] [24] | the $20 monthly pro plan or a higher individual plan includes claude code | chat and coding share a limit. extra usage costs more |
| claude code with ollama [12] [14] [26] | a different model on your computer, no fee per request | you need enough memory. cloud models cost money |
| claude code with openrouter [15] [16] | no charge for requests to a free model | compatibility varies. paid fallback models can spend your credits |
| opencode instead [17] | a different coding tool with a choice of free models | offers can end. some providers keep data to improve their models |
| claude chat on the free plan [18] [24] | limited coding help in chat | no claude code. you apply the fix to your files |
| shared logins or keys [19] | access to someone else's account | skip these offers. anthropic bars credential sharing |

see also: [claude code router](https://dusk.bot/guides/claude-code-router)

## how do i try claude code without getting charged?

**choose a guest pass that shows a free pro trial at checkout.** cancel as soon as you redeem it. the usual offer gives you all 7 days even if you cancel immediately. [3] [4]

ask a friend who's had pro or max for at least 31 days to try this inside claude code. only eligible accounts see the command. individual offers can set different conditions. [3] [5]

```
/passes
```

before you enter your payment details, look at three things.

1. **your account.** a previous paid plan or trial usually rules you out, even through team or enterprise. the plan must be available in your region. [3] [4]
2. **the amount due.** a trial requires a payment method and can put a temporary hold on it. choosing a plan without a trial can use the pass and charge you immediately. [3] [4]
3. **the renewal date.** the standard trial converts to a paid subscription. cancel before the last day. if you signed up on the web, use **settings**, then **billing**. for an app store subscription, cancel through that store. [4]

leave extra usage off. a trial covers the plan fee. you still pay for extra usage you turn on. [4]

## how do i know which account will pay?

**run `/status` before your first prompt.** a trial can be active while an api key pays for your coding work. if both a key and a login are present, `/status` marks the one claude code isn't using. [22]

inside claude code, enter these commands one at a time. from the docs, read 30 december 2026. [5]

```
/status
/usage
```

suppose you redeemed a guest pass on your laptop. last week you used the same terminal for an api project. look for these lines in **status** before asking claude code to fix anything. [25]

| what you see | what it means for this job |
| --- | --- |
| `API key` names `ANTHROPIC_API_KEY` | if that key is the active credential, requests use [separate api billing](https://dusk.bot/guides/claude-subscription-vs-api). [22] [11] |
| `Login method` names your claude account | your plan limits apply when that login is the active credential. [23] [25] |
| `Anthropic base URL` names a server you don't know | stop before sharing code. this line identifies a gateway, even if your own login is active. [25] |

if you accepted the key by mistake, open `/config`. the **use custom api key** switch appears while `ANTHROPIC_API_KEY` is set. turn it off and confirm your active login with `/status` before sending the task. [22]

**does estimated cost mean i owe money?** on pro, max and ultra, `/usage` puts a dollar value on the tokens in the conversation. the estimate alone doesn't tell you what you'll pay. look at the plan usage bars and your usage credits. [2]

to stay within the plan, turn off usage credits under **settings**, **usage**. when you hit the limit, wait for the reset instead of switching to api billing. [2] [11]

**can a guest pass and an api bill overlap?**

**trial subscription**

- redeem the pro trial
- use your claude login
- stay inside the allowance

**separate api bill**

- same laptop and active trial
- approve the api key in the terminal
- requests draw on the console account

cancelling the trial stops its renewal. the api key has its own billing arrangement. [4] [21]

## how do i use claude code for free with ollama?

**choose a model that can run locally and use tools.** for example, [ollama lists qwen3.5](https://ollama.com/library/qwen3.5) with tool support. skip models marked `:cloud`. [26] [27] even a local server at `localhost` can forward work to a paid cloud model. [31] [13]

install ollama, then open a terminal in a project folder. the launcher offers to install claude code if needed. [13] the first command opens the model picker. if you want qwen3.5, use the second command instead. [31] [26]

```
ollama launch claude
```

```
ollama launch claude --model qwen3.5
```

once the model is running, open a second terminal. [14]

```
ollama ps
```

look for the same model under `NAME` and cpu or gpu use under `PROCESSOR`. the `CONTEXT` column shows how much of the project and conversation the model can see at once. [14] [29]

ollama recommends at least 64k tokens for coding tools. its default is 4k with less than 24 gib of video memory. you can raise the context in ollama's settings. a larger window needs more memory. [31] [14]

for [local models only](https://dusk.bot/guides/claude-code-ollama), set `disable_ollama_cloud` to `true` in `~/.ollama/server.json` and restart ollama. this turns off ollama cloud models and ollama web search. [29]

ollama provides the integration. anthropic doesn't support using other models in claude code. [23] support for anthropic's hosted web search and some tool controls is partial. [31] [28]

see also: [openclaw with ollama](https://dusk.bot/guides/openclaw-ollama)

## who can get longer access to claude code?

**selected contributors can get 6 months of claude ultra through [claude for open source](https://claude.com/contact-sales/claude-for-oss).** applications are subject to review. [6] [7]

the program requires a github account at least 2 years old and public contributions in the past 90 days. you must be at least 18, or the local age of majority if higher, and live in a supported region. [7]

one way to qualify is to have authored at least 100 pull requests merged into public repositories you don't own in the previous 12 months. maintainers have other routes. for a small but critical project, explain which other projects depend on it. [read all eligibility rules](https://www.anthropic.com/claude-for-oss-terms) before applying. [7]

**already paying for claude?** if the program pauses your paid plan, billing resumes afterward unless you cancel. usage beyond the included allowance can still cost money during the 6 months. [7]

at work or school, ask which email to use for your organization's plan. student access depends on what your university provides. [22] [9]

if your startup has aws activate credits, they can cover claude on amazon bedrock. [10] find your remaining credits before starting. cloud providers bill model usage by the token. [2]

## what if my laptop can't run a model?

**if you can switch coding tools, [opencode](https://dusk.bot/ai-plans/claude-code-vs-opencode) offers hosted models at no charge.** some offers are temporary. [17]

opencode says its models run in the us and eu. read the exceptions to its data policy. during big pickle's free period, its provider can use collected data to improve the model. [17]

on a new account without purchased credits, [openrouter](https://dusk.bot/ai-plans/openrouter) offers 50 requests a day on free models. [33] after you buy at least 10 credits, the free model limit rises to 1,000 requests a day. [30] a single bug fix can take several requests because claude code sends tool results back to the model. [2]

[adding an openrouter key](https://dusk.bot/guides/claude-code-openrouter) changes who bills you. it doesn't select a free model. [16] `openrouter/free` chooses among free models. leave paid models out of the fallback list or you can get a bill when the free models are busy. [15] openrouter only guarantees compatibility with claude code when anthropic serves the model directly. [16]

**how can one coding prompt use several requests?**

1. **you** ask why the app uses the wrong language.
2. **claude code** read the language setting from a project file.
3. **model provider** receive another request with the result of that file read.

one possible exchange. count requests when budgeting a free model allowance. [2]

## which offers should i stay away from?

**skip anyone selling guest passes, shared accounts or keys.** anthropic prohibits pass sales and sharing logins. [3] [19]

if a download promises billions of tokens, look for the model name and who runs the server. `ANTHROPIC_BASE_URL` tells claude code where to send requests. those requests can include your source code. [23] [25]

changing only the address can leave your own subscription active. [23] if you don't recognize the server listed under **anthropic base url** in **status**, stop before sending code. [25]

## questions

### is claude code free in vs code?

no. the vs code extension needs the same access as the terminal. [1] [11] if you already have [claude pro](https://dusk.bot/ai-plans/claude), sign in with the same account. the $20 monthly plan covers both within a shared limit. [24] [11]

### can i use claude code without a subscription?

yes. you can pay by usage through claude console. an api key identifies your account. requests draw on your console balance or go on your organization's invoice. [21] [22]

### can i spend the api credits that come with max on claude code?

monthly api credits on max don't cover interactive claude code sessions. they can cover scripts you run yourself in print mode with an api key from your linked console organization. anthropic counts those as agent sdk usage. [20]

### can i use claude's free plan to debug code?

yes. remove secrets, then paste the error and the smallest piece of code that reproduces it into claude chat. claude runs code in a separate workspace. apply the fix and run your project's tests locally. [18]

## sources

1. [anthropic on installing claude code and signing in](https://code.claude.com/docs/en/setup), checked 28 december 2026
2. [how claude code counts requests and estimates costs](https://code.claude.com/docs/en/costs), checked 30 december 2026
3. [anthropic guest pass eligibility and renewal terms](https://www.anthropic.com/legal/guest-pass-terms), checked 30 december 2026
4. [anthropic trial billing and cancellation terms](https://www.anthropic.com/legal/promotion-terms), checked 30 december 2026
5. [claude code commands for guest passes, account status and usage](https://code.claude.com/docs/en/commands), checked 30 december 2026
6. [apply for claude for open source](https://claude.com/contact-sales/claude-for-oss), checked 30 december 2026
7. [claude for open source eligibility and terms](https://www.anthropic.com/claude-for-oss-terms), checked 30 december 2026
8. [how to redeem a claude gift subscription](https://support.claude.com/en/articles/12938695-how-to-redeem-a-claude-gift-subscription), checked 30 december 2026
9. [claude for education and university access policies](https://support.claude.com/en/articles/11139144-use-claude-for-education-at-your-university), checked 30 december 2026
10. [aws activate credits for third-party models on amazon bedrock](https://aws.amazon.com/blogs/startups/aws-activate-credits-now-accepted-for-third-party-models-on-amazon-bedrock/), checked 30 december 2026
11. [anthropic on using claude code within a paid plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 30 december 2026
12. [ollama local and cloud pricing](https://ollama.com/pricing), checked 30 december 2026
13. [ollama setup and local model selection](https://docs.ollama.com/quickstart), checked 30 december 2026
14. [ollama on context length and memory use](https://docs.ollama.com/context-length), checked 30 december 2026
15. [openrouter on free models and paid fallbacks](https://openrouter.ai/docs/cookbook/get-started/free-models-router-playground.md), checked 30 december 2026
16. [openrouter on claude code compatibility and billing](https://openrouter.ai/docs/cookbook/coding-agents/claude-code-integration.md), checked 28 december 2026
17. [opencode model availability and data retention](https://opencode.ai/docs/console/models), checked 28 december 2026
18. [where claude chat runs code](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude), checked 30 december 2026
19. [anthropic consumer terms on sharing accounts and keys](https://www.anthropic.com/legal/consumer-terms), checked 30 december 2026
20. [what monthly api credits cover on max, ultra and team](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans), checked 30 december 2026
21. [how anthropic bills a claude console account](https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage), checked 30 december 2026
22. [claude code sign-in options and which credentials take priority](https://code.claude.com/docs/en/authentication), checked 28 december 2026
23. [anthropic on gateway routing and subscription charges](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
24. [claude plans and pricing](https://claude.com/pricing), checked 29 december 2026
25. [how to see where claude code sends model requests](https://code.claude.com/docs/en/llm-gateway-connect), checked 30 december 2026
26. [ollama's claude code launch options](https://docs.ollama.com/cli), checked 30 december 2026
27. [qwen3.5 model downloads and tool support in ollama](https://ollama.com/library/qwen3.5), checked 30 december 2026
28. [ollama on web search and tool controls in its anthropic api](https://docs.ollama.com/api/anthropic-compatibility), checked 30 december 2026
29. [ollama on local-only mode and processor usage](https://docs.ollama.com/faq), checked 30 december 2026
30. [openrouter on free model limits after a credit purchase](https://openrouter.ai/docs/faq), checked 30 december 2026
31. [ollama help: claude code](https://docs.ollama.com/integrations/claude-code), checked 28 december 2026
32. [claude code docs: overview](https://code.claude.com/docs/en/overview), checked 28 december 2026
33. [openrouter pricing](https://openrouter.ai/pricing), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)
- [**is claude max worth $100 a month?** daily coding can still fit on pro.](https://dusk.bot/ai-plans/is-claude-max-worth-it)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
