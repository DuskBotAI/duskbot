---
title: "Claude API key | How to get one and what it costs"
description: "Create a Claude API key, claim Max, Ultra or Team API credits, set a spending limit and test with curl. See what Claude Pro covers and fix common errors."
url: https://dusk.bot/guides/claude-api-key
---

# how do i get a claude api key?

open `platform.claude.com/keys/api-keys` in the claude console and click **Create key**. [25] save your new claude api key in a secrets manager when it appears.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-api-key#how-made)

**you only see the full key once.** [25] anthropic bills api calls separately from claude pro. [26] the minimum credit purchase is $5. [1]

## can i use my claude plan instead of an api key?

yes for claude code on pro, max, ultra, team or enterprise. [2] if an app gives you only an **anthropic api key** field, it needs a developer key. [25] the way you connect determines [which bill gets the usage](https://dusk.bot/guides/claude-subscription-vs-api).

| what you’re using | how to connect | what pays |
| --- | --- | --- |
| interactive claude code [2] [3] [22] | sign in with your claude.ai account | your plan allowance on pro, max, ultra or team. on usage-based enterprise plans, the seat fee includes no usage. anthropic bills claude code per token at standard api rates. [22] monthly api credits don’t cover interactive sessions. |
| `claude -p` or the agent sdk [2] [3] [22] | sign in with your claude plan | your plan’s usage rules apply, and you don’t spend api credits. [3] if `ANTHROPIC_API_KEY` is set, `claude -p` uses that key instead. [2] |
| anthropic’s `ant` cli for local development [2] [23] | sign in to the console with `ant auth login`. [4] | your console balance, even though you didn’t create a key. [2] |
| an app or script calling the claude api [3] [7] | use a developer api key. [25] | the console organization that issued the key. [3] |

see also: [claude startups](https://dusk.bot/guides/claude-startup-program)

## where do i create my claude api key?

**create it in the claude console.** you can use the same email you use for claude, but you need a console account. [25] [3]

1. sign in or create an account at `platform.claude.com`. [25]
2. if the app doesn’t have its own workspace yet, an organization admin can open **Workspaces** → **Create workspace**, name it and choose a colour. [5]
3. open **API keys** → **Create key**. if you see a choice of ways to connect, pick **Somewhere else**. [25]
4. name the key after the app. under **Expires**, choose how long it should work. you can’t edit that date later. [25]
5. under **Linked account**, pick your name marked **(you)** for a personal key. [25]
6. under **Scope**, select the workspace for this project. choosing **Organization** means every request needs an `anthropic-workspace-id` header. [25]
7. finish creating the key. copy the full value from the confirmation screen into a secrets manager. if you close it without saving, create a replacement. [25]

before you paste it into another company’s app, find out where that company keeps it. anyone who gets the key can run up charges on your account. use a separate key for each app you trust. [6]

## is a claude api key free, and how do i claim my credits?

**new console accounts get no free trial balance.** as of 29 december 2026, the minimum purchase is $5. how far that goes depends on the [model’s input and output prices](https://dusk.bot/guides/claude-api-pricing). [1]

free, pro and enterprise don’t include monthly api credits. [3] **max includes $100 usd, ultra includes $200 usd and team includes up to $500 usd in pooled api credits each month.** [8] the team pool gets $20 per standard seat and $100 per premium seat, up to the shared cap. [3]

new subscribers can claim after 7 days on an eligible plan in good standing. you don’t need a card to use the included credits. [8] [3]

1. open claude.ai in a browser, even if you subscribed on your phone. go to **Settings** → **Billing**. on team, an owner or primary owner opens **Organization settings** → **Billing**. [3]
2. under **API credits**, choose **Link organization**. select or create the console organization where you’ll use the key. you need the owner, admin or billing role there. [3]
3. choose carefully. switching organizations later requires support. review the terms and select **Link organization** again. [3]
4. in the console, open **Billing** → **Promotional credits** to see the amount and expiry date. [8]

included credits go first. unused credit expires each billing cycle, or monthly on annual plans. [8] it won’t pay for [extra usage in claude chat](https://dusk.bot/guides/claude-usage-credits). [3]

paying yourself? purchased credits expire after a year and purchases are non-refundable. an admin or billing member can open **Billing** → **Buy credits**, enter an amount and confirm. [7]

## how do i put a spending limit on one app?

**give the app its own workspace and cap that workspace’s monthly spending.** [8] some playground and managed agents usage may not count towards the default workspace’s limit. your organization’s spend limit still applies. [5]

open **Spend limits** → **Workspace limits**. select the workspace, then choose **Set limit** or **Adjust limit** beside **Monthly spend limit**. [5]

leave auto-reload off for your first test. it can charge your card when your purchased balance drops below the threshold, even with included credits left. [7] [8]

your organization’s spend cap counts included credits too. it resets on the first of the calendar month. your credits follow your billing cycle. [8]

## where should i keep my api key on mac, linux or windows?

**keep the saved copy in a secrets manager.** for a terminal session, put it in `ANTHROPIC_API_KEY`. [25]

the following commands let you paste the key without putting its value in the command itself. [9] [10] on windows, use powershell 7.3 or newer (`pwsh`) to preserve the quotes in the json body for curl. [12] that version also supports `-MaskInput`, available since powershell 7.1. [11]

**mac or linux, in zsh or bash**

run this line, paste the key at the blank prompt and press enter. the characters stay hidden. [9] [10]

```
read -rs ANTHROPIC_API_KEY && export ANTHROPIC_API_KEY
```

**windows, in `pwsh`** [11]

```
$env:ANTHROPIC_API_KEY = Read-Host 'Paste your API key' -MaskInput
```

these commands set the variable for the current terminal session only. [25] [24] to set it for every new shell, see **API key** in anthropic’s cli authentication guide for zsh, bash and windows. [23]

run your script from the same terminal. for a local project that loads dotenv, add `.env` to `.gitignore` before creating the file in your project folder. put the following line inside, replacing `your-api-key-here` with your saved key. [6]

```
ANTHROPIC_API_KEY=your-api-key-here
```

on a hosting service, use its encrypted secrets settings. keep keys out of your code and public repositories. [6]

## how do i test my claude api key with curl?

**send one short message from the terminal where you set the variable.** a successful call uses credits. [4] [7]

if your console organization is new, enter your organization and use-case details, then buy credits. or link the organization to a max, ultra or team plan and claim its credits. [27] [3] without a balance, your first call returns a `credit balance too low` error. [8]

the prompt goes to anthropic. api processing can run globally by default, with workspace data stored in the us. anthropic excludes api inputs and outputs from model training by default. [14] [15]

these examples use a key scoped to one workspace. [25] curl reads the secret header from the pipe and shows the response headers so you can see any retry instructions. [4] [13]

**mac or linux**

```
printf 'x-api-key: %s\n' "$ANTHROPIC_API_KEY" | \
  curl -sSi https://api.anthropic.com/v1/messages \
  -H @- \
  -H 'content-type: application/json' \
  -H 'anthropic-version: 2026-10-21' \
  -d '{"model":"claude-opus-5-6","max_tokens":1000,"messages":[{"role":"user","content":"reply with the word ready"}]}'
```

**windows, in `pwsh`** [12]

```
$body = '{"model":"claude-opus-5-6","max_tokens":1000,"messages":[{"role":"user","content":"reply with the word ready"}]}'
"x-api-key: $env:ANTHROPIC_API_KEY" | curl.exe -sSi https://api.anthropic.com/v1/messages `
  -H '@-' `
  -H 'content-type: application/json' `
  -H 'anthropic-version: 2026-10-21' `
  -d $body
```

look for the assistant’s reply under `content` and the token counts under `usage`. [4] if curl succeeds and your app still fails, find out which environment variable the app reads and restart it with the key set.

see also: [claude certification](https://dusk.bot/guides/claude-certification)

## why am i getting a 401, 400 or 429?

read the error message alongside the number. **a 429 can mean you’ve hit your usage tier’s monthly spend cap**, even with money left in the account. [16] [17]

- **401, authentication error.** set the variable again in the terminal running the script. replace an expired or revoked key. make sure the app sends the key in `x-api-key`. [16] [4]
- **400, spending limit reached.** if the message names a workspace or organization limit, wait for the stated reset or review the limit in the console. if it names a request field, fix that field instead. [16] [17]
- **credit balance too low.** open the issuing organization’s billing page. buy credits or wait for your next included credits. a `402 billing_error` calls for reviewing your payment details. [3] [16]
- **429, rate limit.** wait the number of seconds in `retry-after`, then slow down the requests. [17]
- **429, monthly spend cap.** if the messages api returns `enforced_spend_limit_reached`, retries won’t help. the tier cap resets at midnight utc on the first of the next month. [17] to restore access sooner, open **Rate limits** → **Request tier increase** in the console. access resumes if you move to a higher tier. [17]

## what should i do if my api key leaks?

**revoke it immediately.** open the console → **API keys** → **•••** beside the exposed key → **Delete API key**. if it’s missing, look in your other workspaces and console organizations. [18]

if a service holding your key was breached, rotate any other secrets you kept there too. [18]

create a replacement and update every app that used the old key. review **Logs** and **Usage** for unfamiliar calls. contact anthropic support if suspicious activity continues. [6] [18]

anthropic automatically disables keys it detects in public github repositories and emails the owner. delete that key even if it’s already disabled. don’t turn it back on. [6]

## questions

### why is the create key button missing?

your console role might lack permission, or an organization admin might have switched off key creation. ask the admin to review both settings. [25]

### can i get a claude api key without a company?

yes. anthropic allows individual developers and hobbyists to use the api under its commercial terms. [19] access depends on your location and anthropic’s supported regions policy. [20] anthropic’s consumer terms require claude.ai users to be 18 or older. its statement gives no separate minimum age for api or console access. [21]

### why is claude code spending api credits when i have pro?

an approved `ANTHROPIC_API_KEY` takes priority over your subscription in interactive claude code. `claude -p` uses the key whenever it’s present. remove the variable from the shell you use for claude code, then run `/status` to see which account is active. [2]

### do failed claude api requests cost money?

anthropic doesn’t charge for failed requests. a timeout on your end is different. if the request was on track to succeed when your client disconnected, anthropic still charges for it. [7]

## sources

1. [anthropic on api pricing, the minimum credit purchase and trial availability](https://platform.claude.com/docs/en/about-claude/pricing), checked 29 december 2026
2. [anthropic on claude code sign-in and which credential takes priority](https://code.claude.com/docs/en/authentication), checked 29 december 2026
3. [anthropic on monthly api credits and which claude tools they cover](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans), checked 29 december 2026
4. [anthropic’s first api request and response examples](https://platform.claude.com/docs/en/get-started), checked 29 december 2026
5. [anthropic on creating workspaces and setting monthly spending limits](https://platform.claude.com/docs/en/manage-claude/workspaces), checked 29 december 2026
6. [anthropic on storing api keys and monitoring their use](https://support.claude.com/en/articles/9767949-api-key-best-practices-keep-your-keys-safe-and-secure), checked 29 december 2026
7. [anthropic on buying credits, auto-reload, expiry and failed requests](https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage), checked 29 december 2026
8. [anthropic on included credits, spending order and monthly resets](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), checked 29 december 2026
9. [bash manual on reading hidden terminal input](https://man7.org/linux/man-pages/man1/bash.1.html), checked 29 december 2026
10. [zsh manual on the read command and silent input](https://zsh.sourceforge.io/Doc/Release/Shell-Builtin-Commands.html), checked 29 december 2026
11. [microsoft on masked input in powershell](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/read-host?view=powershell-7.5), checked 29 december 2026
12. [microsoft on passing quoted arguments to native commands in powershell](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_parsing?view=powershell-7.5), checked 29 december 2026
13. [curl manual on reading request headers from standard input and displaying response headers](https://curl.se/docs/manpage.html), checked 29 december 2026
14. [anthropic on api processing locations and workspace storage](https://platform.claude.com/docs/en/manage-claude/data-residency), checked 29 december 2026
15. [anthropic privacy centre on model training with api data](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training), checked 29 december 2026
16. [anthropic’s reference for claude api error codes](https://platform.claude.com/docs/en/api/errors), checked 29 december 2026
17. [anthropic on rate limits, spending caps and retry instructions](https://platform.claude.com/docs/en/api/rate-limits), checked 29 december 2026
18. [anthropic on revoking a compromised api key](https://support.claude.com/en/articles/8384961-what-should-i-do-if-i-suspect-my-api-key-has-been-compromised), checked 29 december 2026
19. [anthropic on individual and hobbyist api access](https://support.claude.com/en/articles/8987200-can-i-use-the-claude-api-for-individual-use), checked 29 december 2026
20. [anthropic’s list of supported api countries and regions](https://platform.claude.com/docs/en/api/supported-regions), checked 29 december 2026
21. [anthropic on the minimum age for claude.ai accounts](https://www.anthropic.com/transparency/voluntary-commitments), checked 29 december 2026
22. [anthropic on enterprise seat fees and claude code usage billed per token](https://support.claude.com/en/articles/9797531-what-is-the-enterprise-plan), checked 29 december 2026
23. [anthropic’s cli authentication guide for setting an api key in new shells and on windows](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/authentication#api-key), checked 29 december 2026
24. [microsoft on environment variables and powershell session scope](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_environment_variables?view=powershell-7.5), checked 29 december 2026
25. [claude docs: get your api key](https://platform.claude.com/docs/en/get-api-key), checked 29 december 2026
26. [claude help: separate api billing](https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan), checked 29 december 2026
27. [claude help: starting api usage](https://support.claude.com/en/articles/8114531-i-created-a-claude-console-organization-how-do-i-start-using-the-claude-api), checked 29 december 2026

## read next

- [**how do i cancel my claude subscription and keep my chats?** stop the renewal. keep your chats.](https://dusk.bot/guides/cancel-claude-subscription)
- [**how do i get a claude pro free trial?** on the web, cancel early and keep the full week.](https://dusk.bot/guides/claude-free-trial)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
