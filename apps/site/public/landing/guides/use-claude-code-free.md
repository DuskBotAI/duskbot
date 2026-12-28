---
title: "Is Claude Code free? How to try it without paying"
description: "Claude Code costs nothing to install. See how to get a guest pass, run a local model with Ollama and spot offers that can leave you with a bill."
url: https://dusk.bot/guides/use-claude-code-free
---

# is claude code free?

claude code is a coding tool you can download for free. [1] anthropic charges for model use and leaves claude code out of its free plan. [2] [24]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/use-claude-code-free#how-made)

a friend's guest pass can give you a week of pro. [3] cancel before the last day to avoid renewal. [4] for ongoing use without a model bill, run a different model locally with ollama. [28] [12]

## what can i get without paying for claude code?

claude code edits your files and runs commands. [29] the model decides what to change.

| option | what you get | what to watch for |
| --- | --- | --- |
| claude code download [1] [2] | the tool at no charge | claude's free plan doesn't include claude code |
| guest pass [3] [4] | usually 7 days of claude pro | payment method required. cancel before the last day to avoid renewal |
| claude for open source [6] [7] | 6 months of ultra for selected contributors | apply first. use beyond the plan's limits can be billed. any previous paid plan resumes unless you cancel |
| gift subscription [8] [11] | someone else pays for your claude plan | redeem on the web. the gift covers a fixed period |
| work or university account [9] [22] | your organization can cover claude code | ask who has access and which projects qualify |
| aws activate credits [10] [2] | eligible startups can use claude on amazon bedrock | aws bills you for usage beyond the credits |
| existing pro, max or ultra plan [11] | claude code within your paid allowance | chat and coding share a limit. extra usage costs more |
| claude code with ollama [12] [14] | a different model on your computer, no fee per request | you need enough memory. cloud models cost money |
| claude code with openrouter [15] [16] | no charge for requests to a free model | compatibility varies. paid fallback models can spend your credits |
| opencode instead [17] | a different coding tool with a choice of free models | offers can end. some providers keep data to improve their models |
| claude chat on the free plan [18] [24] | limited coding help in chat | no claude code. you apply the fix to your files |
| shared logins or keys [19] | access to someone else's account | skip these offers. anthropic bars credential sharing |

see also: [claude code router](https://dusk.bot/guides/claude-code-router), [kiro vs claude code](https://dusk.bot/vs/kiro-vs-claude-code)

## how do i try claude code without getting charged?

redeem a guest pass on the web and cancel right away. you keep the full week of the standard pro trial. [4] [3]

you usually qualify only if you've never had a paid claude plan or trial. past access through a team or enterprise plan can rule you out. you also need to be in a region where the plan is sold. [3] [4]

ask a friend who pays for claude to look for this command inside claude code. only eligible accounts see it. from the docs, read 28 december 2026. [5]

```
/passes
```

follow their link and make sure checkout shows a pro trial. if you pick a plan without a trial, you can lose the pass and pay on the spot. [3]

to cancel on the web, open **settings**, then **billing**. leave extra usage off. the trial doesn't cover those charges. [4]

## who can get longer access to claude code?

open source contributors can apply for 6 months of claude ultra through anthropic's open source program. [6]

you need a github account at least 2 years old and public contributions in the past 90 days. if your project falls short of the usual download counts, explain which other projects depend on it. anthropic considers those applications too. [7]

at work or school, ask which email to use for your organization's plan. a university email alone doesn't tell you whether you have access. [22] [9]

if your startup has aws activate credits, they can cover claude on amazon bedrock. [10] look in your aws billing console for the balance before starting a session. [2]

## how do i use claude code for free with ollama?

choose a local model that can use tools, such as `qwen3.5`. [26] [27] ollama can also send work to a paid cloud model, even through a local address like `localhost`. skip models marked `:cloud`. [28] [12]

install ollama, then open a terminal in your project folder. the launcher offers to install claude code if you need it. [13] both commands below come from the docs, read 28 december 2026. [28] [14]

```
ollama launch claude
```

once the model is running, open a second terminal to see what your computer has loaded. [14]

```
ollama ps
```

look for your model under `NAME`. the `CONTEXT` column shows how much of the project and conversation the model can see at once. [14]

ollama recommends a context window of at least 64k tokens for coding tools. it starts at 4k if you have less than 24 gib of video memory, so raise it in ollama's settings. a bigger window needs more memory. [28] [14]

anthropic doesn't support using other models in claude code. [23] ollama lists gaps in hosted web search and advanced tool controls. [28]

see also: [claude code with ollama](https://dusk.bot/guides/claude-code-ollama)

## what if my laptop can't run a model?

if you can switch coding tools, [opencode](https://dusk.bot/ai-plans/claude-code-vs-opencode) offers hosted models at no charge inside its own app. read the privacy notes for the model you pick. for instance, the provider behind big pickle can use your data to improve the model. [17]

openrouter offers 50 requests a day on free models. [30] a single bug fix can take several requests because claude code sends tool results back to the model. [2]

adding an openrouter key changes who bills you. it doesn't select a free model. [16] `openrouter/free` chooses among free models. leave paid models out of the fallback list or you can get a bill when the free models are busy. [15] openrouter only guarantees compatibility with claude code when anthropic serves the model directly. [16]

## how do i know which account will pay?

look at the active login before sending a task. inside claude code, enter these commands one at a time. from the docs, read 28 december 2026. [5]

```
/status
/usage
```

- **status** shows the model and which account is active. if you approve an `ANTHROPIC_API_KEY` in the terminal, requests switch to [separate api billing](https://dusk.bot/guides/claude-subscription-vs-api). your saved login can still appear on screen. [22]
- **usage** shows how much of your plan remains. on pro, max and ultra, the cost estimate puts a dollar value on the tokens you used. it doesn't mean you owe that amount. [2]

to stay within your plan, turn off usage credits in **settings** under **usage**. at the limit, decline the offer to switch to api credits and wait for the reset. [11]

## which offers should i stay away from?

skip anyone selling guest passes, shared accounts or keys. anthropic prohibits pass sales and sharing logins. [3] [19]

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
2. [how claude code counts requests and estimates costs](https://code.claude.com/docs/en/costs), checked 28 december 2026
3. [anthropic guest pass eligibility and renewal terms](https://www.anthropic.com/legal/guest-pass-terms), checked 28 december 2026
4. [anthropic trial billing and cancellation terms](https://www.anthropic.com/legal/promotion-terms), checked 28 december 2026
5. [claude code commands for guest passes, account status and usage](https://code.claude.com/docs/en/commands), checked 28 december 2026
6. [apply for claude for open source](https://claude.com/contact-sales/claude-for-oss), checked 28 december 2026
7. [claude for open source eligibility and terms](https://www.anthropic.com/claude-for-oss-terms), checked 28 december 2026
8. [how to redeem a claude gift subscription](https://support.claude.com/en/articles/12938695-how-to-redeem-a-claude-gift-subscription), checked 28 december 2026
9. [claude for education and university access policies](https://support.claude.com/en/articles/11139144-use-claude-for-education-at-your-university), checked 28 december 2026
10. [aws activate credits for third-party models on amazon bedrock](https://aws.amazon.com/blogs/startups/aws-activate-credits-now-accepted-for-third-party-models-on-amazon-bedrock/), checked 28 december 2026
11. [anthropic on using claude code within a paid plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 28 december 2026
12. [ollama local and cloud pricing](https://ollama.com/pricing), checked 28 december 2026
13. [ollama setup and local model selection](https://docs.ollama.com/quickstart), checked 28 december 2026
14. [ollama on context length and memory use](https://docs.ollama.com/context-length), checked 28 december 2026
15. [openrouter on free models and paid fallbacks](https://openrouter.ai/docs/cookbook/get-started/free-models-router-playground.md), checked 28 december 2026
16. [openrouter on claude code compatibility and billing](https://openrouter.ai/docs/cookbook/coding-agents/claude-code-integration.md), checked 28 december 2026
17. [opencode model availability and data retention](https://opencode.ai/docs/console/models), checked 28 december 2026
18. [where claude chat runs code](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude), checked 28 december 2026
19. [anthropic consumer terms on sharing accounts and keys](https://www.anthropic.com/legal/consumer-terms), checked 28 december 2026
20. [what monthly api credits cover on max, ultra and team](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans), checked 28 december 2026
21. [how anthropic bills a claude console account](https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage), checked 28 december 2026
22. [claude code sign-in options and which credentials take priority](https://code.claude.com/docs/en/authentication), checked 28 december 2026
23. [anthropic on gateway routing and subscription charges](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
24. [claude plans and pricing](https://claude.com/pricing), checked 28 december 2026
25. [how to see where claude code sends model requests](https://code.claude.com/docs/en/llm-gateway-connect), checked 28 december 2026
26. [ollama's claude code launch options](https://docs.ollama.com/cli), checked 28 december 2026
27. [qwen3.5 model downloads and tool support in ollama](https://ollama.com/library/qwen3.5), checked 28 december 2026
28. [ollama help: claude code](https://docs.ollama.com/integrations/claude-code), checked 28 december 2026
29. [claude code docs: overview](https://code.claude.com/docs/en/overview), checked 28 december 2026
30. [openrouter pricing](https://openrouter.ai/pricing), checked 28 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)
- [**is claude max worth $100 a month?** daily coding can still fit on pro.](https://dusk.bot/ai-plans/is-claude-max-worth-it)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
