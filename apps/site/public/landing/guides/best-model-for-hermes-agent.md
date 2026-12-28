---
title: "Best model for Hermes Agent by task and daily API cost"
description: "Compare Sonnet, GPT, DeepSeek and Kimi for Hermes Agent. Price a day of coding and summaries, pick a local model and set a fallback."
url: https://dusk.bot/guides/best-model-for-hermes-agent
---

# what’s the best model for hermes agent?

start with claude sonnet 5.6 for bug fixes and data analysis in hermes agent. [18] run `hermes model` to choose it. [19] keep reviews on `auto`. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/best-model-for-hermes-agent#how-made)

use deepseek flash for cheaper summaries only if the middle of your chat may go to a company that stores data in china. [5] [20] both have a million-token context window. [18] [21]

## which model fits my work and what does it cost?

**deepseek flash costs the least here, even at peak rates.** [21] [21]

these are direct api rates in us dollars per million tokens on 28 december 2026. the last column prices a day with the coding session in the hermes guide. that’s 100,000 uncached input tokens and 20,000 output tokens, before side jobs and cache writes. [1]

| model | pick it for | input | cached input | output | coding day |
| --- | --- | --- | --- | --- | --- |
| claude sonnet 5.6 [1] | bug fixes and data analysis [18] | $2 | $0.10 | $10 | $0.40 [18] |
| gpt-6.2 sol [1] | everyday coding and tool calls [22] | $2 | $0.10 | $10 | $0.40 [23] |
| deepseek flash [1] | long computer tasks on a budget [24] | $0.15 off-peak, $0.30 peak | $0.003 off-peak, $0.006 peak | $0.60 off-peak, $1.20 peak | $0.027 off-peak, $0.054 peak [21] |
| kimi k3.1 pro [1] | financial research and modelling [25] | $2 | $0.20 | $10 | $0.40 [26] |

see also: [hermes vs claude code](https://dusk.bot/vs/hermes-agent-vs-claude-code), [deepseek vs claude](https://dusk.bot/vs/deepseek-vs-claude), [kimi vs claude](https://dusk.bot/vs/kimi-vs-claude)

## when does a long prompt change the price?

**pick sonnet over sol if a single request regularly runs past 272,000 input tokens.** [27] [23]

above that point, sol costs $4 per million input tokens and $15 per million output tokens. [23] [sonnet](https://dusk.bot/guides/claude-api-pricing) and [kimi k3.1 pro](https://dusk.bot/ai-plans/kimi) keep the same rates as the conversation grows. [27] [26]

with flash, the clock matters. [21] [deepseek’s peak hours](https://dusk.bot/ai-plans/deepseek) run from 01:00 to 04:00 and 06:00 to 10:00 utc on weekdays, excluding chinese public holidays. [21]

## how do i change models in a chat that’s already open?

**use `/model` in the chat to switch now.** [28] saving a new default leaves a running chat on its old model. [2]

1. for a new provider, run `hermes model` in your terminal, outside the chat. for sonnet, choose **Anthropic** and enter your api key at the prompt. [6] [3]
2. pick `claude-sonnet-5-6` if your account offers it. [18] if the list looks stale, run `hermes model --refresh` from the terminal. [17]
3. start `hermes chat` and type `/status` to see the active model and provider. [19] [7] in an existing terminal chat, `/model reset` returns to the saved default and keeps the conversation. [28]

on desktop, set the default under **Settings** > **Model** > **Main model** and click **Apply**. the picker beside the microphone remembers your choice on that device, even across new chats. [12]

switch early. the next request reads the whole chat again at full input rates. by default, hermes asks before a manual switch when the last billed prompt reaches 100,000 tokens. [2]

see also: [hermes use cases](https://dusk.bot/guides/hermes-agent-use-cases)

## which side jobs should i move to a cheaper model?

**move summaries first if your chats run long.** [2]

the main model handles your messages and tool calls. [29] each side job starts on `auto`, which tries that same model first. [30] run `hermes model` again and choose **Configure auxiliary models**. each row shows its current provider and model. [4]

- **compression.** choose `compression`, then **DeepSeek** and `deepseek-flash` for sonnet summaries. [4] [21] the summary provider sees the middle of your conversation, including tool results. [4] [5]
- **titles.** use a small local model for `title_generation` or keep the opening line as the title. the setting below skips the automatic model call. [9] [30]
- **vision.** use a model that can read screenshots. sol accepts images. [2] [3]
- **review and approval.** keep `/review` on `auto` for a second look at your code. [2] the separate `approval` slot judges risky commands. the default `smart` mode can let low-risk commands run without asking. [30] [11]

merge this into `~/.hermes/config.yaml` and start a fresh terminal chat. [2] [4]

```
auxiliary:
  title_generation:
    model_upgrade_enabled: false
```

match the summary model’s context window to the main model’s or go larger. if the summary won’t fit, hermes can drop the middle of the chat from live context without summarizing it. [30] you can still find the archived messages with `session_search` later. [4]

keep compression on `auto` for kimi or sol. [4] both direct apis have a 1.05 million-token window, but sol caps input at 922,000 tokens. [26] [31] with a chatgpt sign-in, codex uses your account’s window for sol. the offline default is 500,000 tokens. [31]

## what does a day of coding and summaries cost?

**budget about 42 cents for this example with sonnet and off-peak flash.** [18] [21]

take the coding session above. suppose you also type `/compress` to summarize the chat. [1] [28] price the summary at the same 100,000 input tokens and the full 12,000-token summary budget. [32] actual summaries can be shorter.

```
millions of tokens × rate per million
sonnet input    0.100 × $2 = $0.20
sonnet output   0.020 × $10 = $0.20
flash input     0.100 × $0.15 = $0.015
flash output    0.012 × $0.60 = $0.0072
off-peak day    $0.40 + $0.0222 = $0.4222
peak day        $0.40 + $0.0444 = $0.4444
sonnet for both $0.40 + $0.32 = $0.72
```

this counts ordinary input and output only. hermes turns on caching where supported. claude charges separately for cache writes, and repeated input can get the cached rate. [4]

## how can i see what hermes spent on side jobs?

**use the combined estimate in the one-shot usage report.** [19] the old dashboard’s token estimates are off by default. when enabled, they leave out side jobs, retries, fallbacks and cache writes. [30]

run this from a sample repository you can share with your providers. `-z` runs a real task with your usual tools and no tool previews. hermes can read files without asking. [6] [11]

```
hermes -z "summarize this repo" --usage-file ~/.hermes/cache/scratch/usage.json
jq .total_including_auxiliary.estimated_cost_usd ~/.hermes/cache/scratch/usage.json
jq .auxiliary.by_task ~/.hermes/cache/scratch/usage.json
```

the first `jq` line shows the combined estimate. the next breaks down side jobs. without `jq`, read those fields in the file. if the run stopped early, look for the `turn_exit_reason` field. [6]

compare the same task across models. count the cost of retries if the first answer missed a key file.

in a live terminal chat, `/usage` gives you token counts. use each provider’s billing page for the actual charges. [10]

## which local model should i use with hermes agent?

**start with the starred model that fits your machine.** [8]

run `hermes model` and choose **Local models** in the terminal. hermes installs the engine, downloads your pick and makes it the default. [8]

hermes normally looks for a model that fits in gpu or unified memory at a predicted 20 tokens per second or better. [33] if there’s no star, choose a model marked **Fits your GPU**. **Uses system RAM** works more slowly. [8]

on hermes desktop, choose **Settings** > **Providers** > **Local Models** > **Install runtime**. choose **Download** beside the model, then **Use** for new chats. local inference needs no api key. [8] [33]

for private work, keep side jobs local and leave cloud backups off. [9] sending usage counters to nous is off by default. choose **No thanks** to keep it off. [16]

already running ollama? for file edits, try `gemma4:31b` with at least 24 gb of ram. [1] run `ollama pull gemma4:31b` first. [34]

before configuring hermes, send a short request to load the model. [1]

```
curl http://localhost:11434/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemma4:31b",
    "messages": [{"role": "user", "content": "Say hello"}],
    "max_tokens": 50
  }'
```

when you see the reply, run `ollama ps`. [1] [31] look for at least 64,000 in the `CONTEXT` column. hermes rejects smaller windows at startup. [3] [35]

if the number is lower, use the fix that matches how you start ollama. [3]

- **systemd.** run `sudo systemctl edit ollama.service` and add `Environment="OLLAMA_CONTEXT_LENGTH=64000"` under `[Service]`. [1] [31] save, then run `sudo systemctl daemon-reload && sudo systemctl restart ollama`. [3]
- **manual start.** stop the running server, then run `OLLAMA_CONTEXT_LENGTH=64000 ollama serve`. [3]

after a restart, repeat the request above and run `ollama ps` again. [1] [3]

once `CONTEXT` reaches at least 64,000, run `hermes model` and choose **Custom endpoint (self-hosted / VLLM / etc.)**. enter `http://localhost:11434/v1`, skip the api key and enter `gemma4:31b` as the model name. [3] [1]

set **Context length** to the number you saw in `CONTEXT`. ollama’s `/api/show` reports the model’s maximum, which can be higher than the running window. [36]

## how do i set up a fallback if sonnet fails?

**add sol only if you trust openai with the conversation and tool results.** [9] after repeated rate limits, hermes can switch automatically. the backup reads the history at its full input rate. [37]

fallback lasts one turn. hermes retries the main model on your next message unless a rate limit or cooldown still applies. [37] [9] if the main model’s cache has expired, you pay full price for another read of the history. [9]

run these in your terminal. at the first prompt, choose **OpenAI API**, enter your api key and pick `gpt-6.2-sol` as the backup. [19] [3]

```
hermes fallback add
hermes fallback check
```

look for `ready (static)` in the result. hermes verifies credentials without sending a model request. [37] for `auth`, fix the provider login. for `config`, make sure the entry has both `provider` and `model` fields. [9]

for a live test, each ready provider with a fixed model gets a short request that can cost money. run `hermes fallback check --live` to see which ones answer. [9]

with a main provider selected, side jobs on `auto` try that provider first, then their own backups, then the main backups. with no backups, hermes warns and skips an unavailable side job. it won’t pick another account just because you’re signed in. [9]

## questions

### is hermes 4 the right model for hermes agent?

nous research recommends against it for agent work. hermes 4 suits chat and reasoning. the agent needs a model that can call tools repeatedly, read the results and decide what to do next. [15]

### does my claude subscription cover hermes agent?

claude pro can’t use the built-in anthropic sign-in. [31] max needs purchased extra usage credits. hermes spends those credits and leaves your included allowance untouched. [31] an anthropic api key bills its organization separately per token. [31]

### can i use gpt-6.2 sol with my chatgpt account?

yes, if your account lists it. run `hermes model` and choose **ChatGPT or Codex Subscription**. if your plan doesn’t include gpt-6.2 sol, the hermes guide suggests `gpt-6-sol` instead. [3] api key usage has [separate pricing](https://dusk.bot/ai-plans/codex) from your subscription. [38]

### who keeps my chat and can they train on it?

hermes saves messages and tool results in `~/.hermes/state.db` on the host machine. [13] openai doesn’t train on api data by default. [14] for client files, keep chat and summaries local and leave cloud fallbacks off. [1] [9]

deepseek stores data in china. its privacy policy lets it train on your chats unless you opt out. [20] [20] kimi stores data in mainland china and may train on de-identified chats. email its support to opt out. [39] [39]

## sources

1. [hermes coding session token example and ollama models](https://hermesagent.com/docs/guides/local-ollama-setup), checked 29 december 2026
2. [hermes main and auxiliary model settings](https://hermesagent.com/docs/user-guide/configuring-models), checked 29 december 2026
3. [hermes provider logins and the direct openai api](https://hermesagent.com/docs/integrations/providers), checked 29 december 2026
4. [hermes compression, titles and dashboard estimates](https://hermesagent.com/docs/user-guide/configuration), checked 29 december 2026
5. [hermes summary budgets and context windows](https://hermesagent.com/docs/developer-guide/context-compression-and-caching), checked 29 december 2026
6. [hermes terminal commands and usage reports](https://hermesagent.com/docs/reference/cli-commands), checked 29 december 2026
7. [hermes chat commands and model overrides](https://hermesagent.com/docs/reference/slash-commands), checked 29 december 2026
8. [hermes local models and memory requirements](https://hermesagent.com/docs/user-guide/local-models), checked 29 december 2026
9. [hermes fallback settings and automatic switches](https://hermesagent.com/docs/user-guide/features/fallback-providers), checked 29 december 2026
10. [hermes session token counts and provider billing](https://hermesagent.com/docs/user-guide/cli), checked 29 december 2026
11. [hermes permissions and automatic command approvals](https://hermesagent.com/docs/user-guide/security), checked 29 december 2026
12. [hermes desktop model settings and chat picker](https://hermesagent.com/docs/user-guide/desktop), checked 29 december 2026
13. [hermes session history and local storage](https://hermesagent.com/docs/user-guide/sessions), checked 29 december 2026
14. [openai on api data and training defaults](https://learn.chatgpt.com/docs/pricing), checked 29 december 2026
15. [nous research on hermes 4 and tool calls](https://hermesagent.com/docs/integrations/nous-portal), checked 29 december 2026
16. [hermes shared metrics and opt-in settings](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
17. [hermes model lists and how to refresh them](https://hermesagent.com/docs/reference/model-catalog), checked 29 december 2026
18. [claude docs: claude sonnet 5.6](https://platform.claude.com/docs/en/models/sonnet-5-6/overview), checked 28 december 2026
19. [hermes: cli commands](https://hermesagent.com/docs/reference/cli-commands.md), checked 28 december 2026
20. [deepseek: privacy policy](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html), checked 28 december 2026
21. [deepseek api docs: models and pricing](https://api-docs.deepseek.com/quick_start/pricing), checked 28 december 2026
22. [openai docs: gpt-6.2-sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol), checked 28 december 2026
23. [openai docs: pricing](https://developers.openai.com/api/docs/pricing), checked 28 december 2026
24. [deepseek api docs: change log](https://api-docs.deepseek.com/updates), checked 28 december 2026
25. [kimi api docs: model list](https://platform.kimi.ai/docs/models), checked 28 december 2026
26. [kimi api docs: pricing](https://platform.kimi.ai/docs/pricing/chat), checked 28 december 2026
27. [claude docs: pricing](https://platform.claude.com/docs/en/about-claude/pricing), checked 28 december 2026
28. [hermes: slash commands](https://hermesagent.com/docs/reference/slash-commands.md), checked 28 december 2026
29. [hermes: configuring models](https://hermesagent.com/docs/user-guide/configuring-models.md), checked 28 december 2026
30. [hermes: auxiliary model defaults](https://hermesagent.com/docs/user-guide/configuration.md), checked 29 december 2026
31. [hermes: gpt-6.2 direct api limits](https://hermesagent.com/docs/integrations/providers.md), checked 29 december 2026
32. [hermes: maximum summary length](https://hermesagent.com/docs/developer-guide/context-compression-and-caching.md), checked 29 december 2026
33. [hermes: local model recommendations](https://hermesagent.com/docs/user-guide/local-models.md), checked 28 december 2026
34. [hermes: local ollama setup](https://hermesagent.com/docs/guides/local-ollama-setup.md), checked 29 december 2026
35. [hermes: model requirements](https://hermesagent.com/docs/getting-started/quickstart.md), checked 29 december 2026
36. [hermes: matching ollama context length](https://hermesagent.com/docs/reference/faq.md), checked 29 december 2026
37. [hermes: prompt caching after a fallback](https://hermesagent.com/docs/user-guide/features/fallback-providers.md), checked 29 december 2026
38. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 28 december 2026
39. [kimi help: data usage](https://www.kimi.com/en/help/others/data-usage), checked 28 december 2026

## read next

- [**how much does hermes agent cost per month?** what the server price leaves out.](https://dusk.bot/ai-plans/hermes-agent)
- [**run ai agents on the chatgpt or claude plan you already pay for** your bot, an ai you choose.](https://dusk.bot/use-your-ai-subscription)
- [**how much does google antigravity cost?** what happens when your quota runs out.](https://dusk.bot/ai-plans/antigravity)
- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
