---
title: "Codex free trial, student credits and local models"
description: "Find the Codex trial in ChatGPT Free, see who qualifies for student and open source credits, and run the Codex CLI with a local model."
url: https://dusk.bot/guides/is-codex-free
---

# how can i use codex without paying?

chatgpt free includes a limited codex trial. [2] sign in to the **chatgpt desktop app** and select **codex**. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/is-codex-free#how-made)

you get gpt-6 luna at standard speed as access rolls out. [1] the trial leaves out the command-line interface (cli). [11] with the cli installed, `codex --oss` can use a local model through ollama or lm studio. [6] openai's guide doesn't say whether local mode needs a chatgpt sign-in or plan. [6]

## which codex offer can i use?

| route | who qualifies | what you get | when it ends | what happens next |
| --- | --- | --- | --- | --- |
| chatgpt free [1] [2] [3] | free accounts as access rolls out | gpt-6 luna at standard speed on desktop. no cli or cloud tasks | no fixed trial length published | at a usage limit, look for your next reset in **settings > usage** |
| chatgpt go [1] [2] [3] | existing go subscribers. go itself costs money | the same limited desktop trial as free. no cli, editor extension or cloud tasks | no fixed trial length published | follow the limit notice in your account and look for your reset time in **settings > usage** |
| codex for students [4] | verified university students who study and live in the us or canada | $100 in chatgpt credits for codex, once per student | when spent or 12 months after the grant date | unused credits expire. you can still use whatever your plan includes |
| codex for open source [5] | maintainers openai accepts into the program | chatgpt pro with codex, api credits for eligible project work and possible codex security access | the pro grant lasts six months. the program overview gives no per-project api credit amount or expiry | the overview doesn't say whether pro renews or what happens afterward. read the linked program terms before applying |
| local models [6] [8] | people with a computer that can run a suitable model in ollama or lm studio | the open-source codex cli using your local model with `--oss` | no trial deadline listed for local mode | you can keep running the model locally. openai's setup guide doesn't specify sign-in or plan requirements for this mode |

see also: [open source coding agents](https://dusk.bot/guides/open-source-ai-coding-agent)

## how do i start the codex free trial?

**you can try codex without opening a project folder.** [12]

1. open the chatgpt desktop app and sign in with your chatgpt free account. choose **codex** in the product selector. [13]
2. select **new chat** beside **recents**. [12]
3. open the model control below the message box. if you see the power slider, choose **advanced** and look for **gpt-6 luna**. [7]

paste a short function you're comfortable sharing. try a question you can answer yourself, so you can judge the result. [7]

```
what happens if this function receives an empty string?
show me the line that decides it and suggest a test.
```

before opening a real project, remember that the default auto setting lets codex edit files and run commands inside that folder without asking each time. [14]

## what does the codex free tier leave out?

**paying for go still leaves you with the desktop trial.** [2]

as of 29 december 2026, openai lists the cli, the code editor extension and codex on the web under plus. free and go get desktop access as it rolls out. [1] see the [codex plan breakdown](https://dusk.bot/ai-plans/codex) if you need a particular tool.

neither free nor go includes [codex cloud](https://dusk.bot/guides/codex-cloud). you can't hand a task to an openai computer and let it finish while your laptop sleeps. [3]

chatgpt free also leaves out built-in image generation inside codex. [1] you can still create images in chatgpt under its separate limits. [1]

openai publishes no fixed message count for the free trial. its estimates for luna on plus don't tell you how many requests your free account gets. [1]

if it doesn't have to be codex, we make dusk bot, a desktop app that comes with free models, so you can start without an ai account. [9] the app costs nothing for personal use on your own computer. work use needs a license. [10]

## how do i avoid getting charged?

**an openai api key can run up a separate bill even when you're working on your own computer.** [15]

for the desktop trial, choose **sign in with chatgpt**. when you reach a limit, open **settings > usage** and look for its reset time. wait for that reset instead of buying credits or switching to an api key. [3]

if you've used the cli before, find out which sign-in method it remembers before sending another request. [15]

```
codex login status
```

if it shows an api key, you can clear the saved credentials with this command. [15]

```
codex logout
```

on plus and pro, eligible requests can automatically spend credits you already have once your included allowance runs out. [1] to see where they went, open **codex > settings > usage & billing > analytics > credits history** in the desktop app. [3]

## how do i claim codex student credits?

**where you live on the day you claim matters.** [4]

you must attend a degree-granting university in the us or canada and currently live in either country. a university email alone won't qualify you if you live elsewhere. [4]

read openai's service credit terms before you claim. activating the offer means you agree to them. [4]

1. open **codex for students** and select **claim now**. [4]
2. sign in to the chatgpt account you want to use. a personal account on free, go, plus or pro qualifies. [4]
3. verify your student status with your university email. openai automatically adds $100 in chatgpt credits when verification succeeds. [4]

look for 2,500 credits under **settings > usage**. [4] [3] those credits extend your codex usage. they can't pay an api bill. [4]

for gpt-6.2 sol, openai estimates 2 to 15 credits per typical codex task. [1] free and go use gpt-6 luna on desktop, so that estimate doesn't apply to the trial. [1]

the grant expires 12 months after openai awards it. [4] you get the grant once. there's no monthly refill. [4]

## what can open source maintainers get?

**read the codex for open source program terms before applying. submitting the application means you agree to them.** [5]

on **codex for open source**, choose **apply today**. if you're a core maintainer or run a widely used public project, apply. if your project falls outside those criteria but plays an important role in the ecosystem, apply anyway and explain why. [5]

one application covers the benefits available through the codex open source fund. [5] the program offers six months of chatgpt pro with codex for everyday coding, sorting issues and reviewing changes. [5]

you can also apply for api credits for project work such as automated reviews of proposed code changes or preparing releases. [5] the program overview doesn't give a per-project credit amount or expiry date. [5]

openai considers codex security access case by case for core maintainers with write access to the project. [5]

openai's program overview doesn't say whether the pro grant renews or what you'd owe afterward. [5]

see also: [claude code for free](https://dusk.bot/guides/use-claude-code-free)

## how do i run the codex cli with a local model?

**you can use the open-source cli with a model running on your computer.** [8] [6]

[install the codex cli](https://dusk.bot/guides/install-codex-cli) and load an open model your computer can run in ollama or lm studio. in local mode, that model answers your requests. the desktop trial uses openai's gpt-6 luna. [6] [1]

openai's local setup guide doesn't recommend a specific model download or give a minimum memory requirement. it doesn't say whether local mode requires a chatgpt sign-in or plan. [6]

start an interactive session from your terminal. [6]

```
codex --oss
```

choose your local provider when prompted. if you always use ollama, put this setting in your personal [codex configuration file](https://dusk.bot/guides/codex-config-toml) at `~/.codex/config.toml` [6]

```
oss_provider = "ollama"
```

keep launching codex with `--oss` to use local mode. the setting chooses which provider answers in that mode. [6]

if you're running a script, `codex exec` exits with an error when no local provider is selected. set the default above or choose the provider for that run with `--local-provider` [6]

## does openai train its models on free codex chats?

**openai's codex help article doesn't give a separate training default for free or go.** [3]

your chatgpt training controls apply to content processed through codex, including screenshots from computer use. [3] review **chatgpt data controls** before sharing private code. openai says plus and pro conversations may train models unless you turn training off. [3]

local session history and usage reporting have separate settings. codex saves local transcripts under `CODEX_HOME` by default. [6] it also sends anonymous usage and health data to openai by default. [6]

to turn off built-in analytics, add this to your personal codex configuration file. [6]

```
[analytics]
enabled = false
```

## questions

### how many days does the codex free trial last?

openai calls it limited trial access without publishing a fixed number of days for free or go. [2] for your current allowance and reset time, open **settings > usage** in chatgpt. [3]

### can i use codex student credits in the cli?

the student offer extends codex usage on your existing chatgpt plan. openai doesn't promise extra access to the cli or editor extension with the grant. [4] the credits are for chatgpt, so they won't cover requests made with an api key. [1]

### can i get free codex credits by inviting a friend?

openai doesn't promise referral credits for free accounts. [3] some plus and pro offers give you a saved usage reset, which refills an allowance when redeemed. [3] if **invite a friend** appears in your profile menu, open it to see the current reward, who qualifies and when it expires. [3]

### do i get my credits back if codex fails?

a failed or unfinished task can still use your allowance or credits. [3] open the task and look for an approval request or changes it already made before running it again. openai doesn't promise a refund because the result wasn't useful. [3]

## sources

1. [openai on codex access, usage and billing](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
2. [openai on codex trial access by plan](https://chatgpt.com/codex/pricing/), checked 29 december 2026
3. [openai on codex usage and data controls](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 28 december 2026
4. [codex for students](https://developers.openai.com/community/students), checked 29 december 2026
5. [codex for open source](https://developers.openai.com/community/codex-for-oss), checked 29 december 2026
6. [codex local providers and analytics settings](https://learn.chatgpt.com/docs/config-file/config-advanced), checked 29 december 2026
7. [openai on choosing a codex model](https://learn.chatgpt.com/docs/models), checked 29 december 2026
8. [open source components of codex](https://learn.chatgpt.com/docs/open-source), checked 29 december 2026
9. [dusk bot docs: questions](https://dusk.bot/docs/faq)
10. [dusk bot docs: account and billing](https://dusk.bot/docs/account-and-billing)
11. [chatgpt pricing](https://chatgpt.com/pricing/), checked 31 december 2026
12. [openai projects and chats](https://learn.chatgpt.com/docs/projects), checked 29 december 2026
13. [openai chatgpt quickstart](https://learn.chatgpt.com/docs/quickstart), checked 29 december 2026
14. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
15. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)
- [**antigravity vs codex** start with the plan you already pay for.](https://dusk.bot/vs/antigravity-vs-codex)
- [**chatgpt work vs codex** fix the file or the code that made it.](https://dusk.bot/vs/chatgpt-work-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
