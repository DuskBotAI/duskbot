---
title: "How to check Codex usage and make your allowance last"
description: "Find your Codex usage dashboard, see which chats spent your credits and learn how to make your weekly allowance last longer."
url: https://dusk.bot/guides/codex-usage
---

# how much codex usage do i have left?

open the codex usage dashboard at `chatgpt.com/codex/settings/usage` to see your limits. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-usage#how-made)

in an active codex terminal chat, `/status` shows what's left and `/usage weekly` shows your account's weekly token activity. [2] [4] on free and go, codex runs only in the chatgpt desktop app. [1] open **settings > usage** there for your remaining allowance, reset times and credit balance. [2] **0% used** means you have the full allowance left. **0% remaining** means you've hit that limit. [3]

## where to look for your codex usage

| where | what to open | what you'll see |
| --- | --- | --- |
| terminal, current session [1] [4] | `/status` | remaining limits, active model, tokens used in this session and room left in the chat |
| terminal, whole account [4] | `/usage` | daily, weekly or cumulative token activity for your chatgpt account |
| terminal footer [4] | open `/statusline` and select **rate limits** | your limits below the chat while you work. you can add token counters alongside them |
| chatgpt (web or app) [2] | **settings > usage** | remaining allowance and credit balance on a personal plan |
| codex usage dashboard on the web [1] [2] | `chatgpt.com/codex/settings/usage` | your current limits, which one you've reached, when it resets and any available credits |
| sessions using an api key [1] [5] | openai api pricing | api token rates for your model. openai bills these sessions separately from your chatgpt allowance |

see also: [claude usage credits](https://dusk.bot/guides/claude-usage-credits)

## which percentage should i watch in the terminal?

**a full chat and an empty plan allowance need different fixes.** [3] [4]

**context** is the information the model can hold in the current chat. when room runs low, enter `/compact` to summarize the conversation and free up space. [4]

**rate limits** tell you how much more work your plan covers. on plus and business standard, chatgpt has a 5-hour limit and a weekly limit, shared with codex. you need usage left in both periods to keep using the included allowance. [3]

on pro and business premium, only the weekly limit applies to shared usage. a model or feature can still have its own limit. [3]

to keep both kinds of numbers in sight, enter this at the codex prompt. [4]

```
/statusline
```

select **rate limits** and **context stats**, put limits first and confirm. codex saves your choices in `config.toml` for future sessions. [4]

## what do i do when codex says 0% left?

**on plus and pro, eligible requests can automatically spend credits you already have after you reach your included limit.** [1]

see how far codex got before you repeat the request. even an unfinished task can use your allowance or credits. [2]

on plans with included usage or credit billing, codex can continue the current request under fair-use limits. [2] if it stops, look for a pending approval. enter `/diff` to see the files it changed, including new files git isn't tracking yet. [2] [4]

if the warning names a particular model or feature, follow the limit in that notice. switching models won't restore an empty shared allowance. [3]

use the [codex reset guide](https://dusk.bot/guides/codex-usage-reset) to decide whether to wait for your next refill or spend a banked reset. [3]

on plus and pro, you can buy more credits without changing plans. on business, ask a workspace owner to look at your spending limit and the workspace balance. [2]

if you also pay for another ai, we make dusk bot, a desktop app that runs codex and other makers' tools. each bot thinks with an ai you already use. [8] when one plan runs out, you can switch the bot to another and keep its chats, files and memory. [9] it doesn't add to your codex allowance.

see also: [cursor usage limits](https://dusk.bot/guides/cursor-usage-limits)

## how many codex tokens have i used this week?

**use the account view to count tokens across chats.** enter this inside codex for the weekly figures. [4]

```
/usage weekly
```

for a closer look at a particular day, use `/usage daily`. for the running total, use `/usage cumulative`. both open the requested view directly. [4]

if `/usage` asks you to sign in, the account view needs a chatgpt sign-in. an api key alone won't open it. [4] to see which sign-in method is active, run this in your regular terminal. [10]

```
codex login status
```

an api key puts that session on a separate bill. the [codex plans and api pricing guide](https://dusk.bot/ai-plans/codex) explains what you'll pay. [1] [5]

## how do tokens, credits and percentages fit together?

**the token total alone can't tell you how much of your week you've spent.** openai publishes estimates for messages, with no fixed number of tasks per allowance. [1] [3]

- **tokens** are small units of information codex reads and writes. your prompt, files, chat history and tool results all add input tokens. the answer uses output tokens. [1]
- **credits** pay for eligible extra usage. the rate depends on the model and speed. input that codex can reuse from its cache has a separate rate. [1]
- **percent** tells you the share of an allowance used or remaining for the period shown. [3]

say you're spending credits on gpt-6.2 sol at standard speed. the example uses 20,000 input tokens, none cached, and 4,000 output tokens. openai quotes each rate per million tokens. [1]

```
input   20,000 × 50 / 1,000,000 = 1 credit
output   4,000 × 250 / 1,000,000 = 1 credit
total   1 + 1 = 2 credits
```

openai puts a typical gpt-6.2 sol task at 2 to 15 credits. [1]

## which chat used up my credits?

**open codex in the chatgpt desktop app, then go to settings > usage & billing > analytics.** [2]

start with **credits history**. pick a period that includes the day your balance dropped. the chart groups spending by product. [2]

under **usage history**, choose **by model** to see which models drew on your plan allowance and credits. [2]

if **top chats** appears, sort by **credits used**. expand a chat to see its model, reasoning effort and speed where available. [2]

there's a catch when you compare the figures. top chats shows recent chats on this device. each total covers the chat's entire lifetime, including work by subagents, even when the chart covers a shorter period. [2]

## why did a short prompt use so much?

**a short request can give codex a lot to read.** tracing a bug across several files takes more context than editing a single function. [1] [7]

- **model and reasoning effort** both matter. reasoning controls how much work the model puts into thinking. higher effort uses more tokens and doesn't guarantee a better answer. [3] [7]
- **fast mode** usually spends more of your allowance for the same model. through 31 december 2026, business standard and premium seats get the standard rate for fast on supported models. after that, the usual fast rates apply. [3]
- **[cloud tasks](https://dusk.bot/guides/codex-cloud)** share your local allowance and can use more of it. [1] **ultra** uses [subagents](https://dusk.bot/guides/codex-subagents) to work on parts of a task in parallel. their work counts toward the chat's total in **top chats**. [7] [2]
- **image generation** uses 3 to 5 times as much allowance on average as a similar request without an image. size and quality affect the difference. [1]

if you [share your allowance with chatgpt](https://dusk.bot/ai-plans/chatgpt-limits), voice, image generation and higher reasoning draw from it too. text replies on instant don't count. a switch to higher reasoning during that chat does. [2] [3]

## how to make your weekly allowance last longer

**save the expensive settings for work that needs them.** start with a small edit you can verify and keep the lightest settings that give you a usable result. [6]

1. **return to standard speed.** if fast is on, enter `/fast` once to turn it off. if ultrafast is active, enter `/ultrafast` instead. codex saves the choice. [4] [5]
2. **pick a smaller model for small jobs.** open `/model` and try gpt-6 luna at low effort for a focused edit. try gpt-6.2 sol at medium for everyday bug fixes. [4] [6]
3. **point to the relevant file.** use `/mention` to attach it. name the function that needs fixing and say how much explanation you want back. [4] [1]
4. **trim the tools you carry into every message.** enter `/mcp` to list connected tools. [4] each mcp server adds context. follow the [codex mcp guide](https://dusk.bot/guides/codex-mcp) to disable servers you don't need. [1]
5. **give unrelated work a fresh chat.** enter `/new` when you move on to another task. starting a chat clears the old context and leaves your usage limits in place. [4] [2]

## questions

### can i see codex usage in vs code?

the codex cli and vs code extension work with plus, pro, business, enterprise or an api key. [1] in the extension, `/status` shows the chat id, context usage and rate limits. the cli also shows the active model and session token usage. [4] on free and go, open **settings > usage** in the chatgpt desktop app. [1] [2]

### do code reviews count toward my codex usage limits?

a local `/review` uses your general allowance. the code review category covers reviews through github, including automatic pull request reviews. [1] [auto-review for approvals](https://dusk.bot/guides/codex-auto-review) is a separate safety feature. its checks don't use your plan allowance when you sign in with chatgpt. [2]

### why are the codex credits i bought missing?

sign in to the account you paid with, confirm the workspace and review recent usage. a negative balance can also affect a later purchase. if the credits are still missing, contact openai support with the purchase date and receipt reference. [2]

## sources

1. [openai on codex usage and credit rates](https://learn.chatgpt.com/docs/pricing.md), checked 29 december 2026
2. [openai on using codex with a chatgpt plan](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 28 december 2026
3. [openai on managing shared usage and credits](https://help.openai.com/en/articles/20001516-managing-usage-with-gpt-6-astra-in-chatgpt-and-codex), checked 29 december 2026
4. [openai codex terminal and editor commands](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
5. [openai on fast and ultrafast modes](https://learn.chatgpt.com/docs/agent-configuration/speed), checked 29 december 2026
6. [openai model selection by task](https://learn.chatgpt.com/docs/model-selection), checked 29 december 2026
7. [openai on codex models and reasoning effort](https://learn.chatgpt.com/docs/models), checked 29 december 2026
8. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
9. [dusk bot docs: bots](https://dusk.bot/docs/bots)
10. [codex help: auth](https://learn.chatgpt.com/docs/auth), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**is chatgpt pro worth it for the work you do?** put a price on the work you had to turn down.](https://dusk.bot/ai-plans/is-chatgpt-pro-worth-it)
- [**antigravity vs codex** start with the plan you already pay for.](https://dusk.bot/vs/antigravity-vs-codex)
- [**chatgpt work vs chat** where work went and what counts.](https://dusk.bot/vs/chatgpt-work-vs-chat)
- [**chatgpt work vs codex** fix the file or the code that made it.](https://dusk.bot/vs/chatgpt-work-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
