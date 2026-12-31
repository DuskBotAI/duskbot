---
title: "Claude Code fast mode pricing and how to use /fast"
description: "Compare Claude Code’s standard and fast rates, see what a mid-chat switch costs and find out why Opus 5.6 can run at standard speed with /fast on."
url: https://dusk.bot/guides/claude-code-fast-mode
---

# when is claude code fast mode worth paying for?

claude code fast mode costs more per token and lets the same model write up to 2.5 times as fast. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-fast-mode#how-made)

subscribers spend usage credits even when they have included usage left. [1] at the claude code prompt, type `/fast on` to start or `/fast off` to return to standard speed. [4]

## how much does claude code fast mode cost on each model?

for fast replies on the anthropic api, opus 5.5 costs $8 per million input tokens and $40 per million output tokens. [2] pick it for live debugging. leave long unattended jobs at standard speed. [1]

anthropic’s [api prices](https://dusk.bot/guides/claude-api-pricing) as of 29 december 2026, in dollars per million tokens. each pair shows **input first, output second**. cache charges are separate. [3]

| model on the anthropic api unless noted | standard | fast | what to do |
| --- | --- | --- | --- |
| opus 5.5 [1] [3] | $4 / $20 | $8 / $40 | choose this for fast opus replies on a claude subscription |
| fable 5.2 [1] [3] | $8 / $40 | $16 / $80 | select fable first, then turn on fast mode. your opus preference won’t carry over |
| opus 5 [1] [3] | $5 / $25 | $10 / $50 | fast mode remains in research preview. console customers need access from anthropic |
| opus 5.6 [1] [3] | $4 / $20 | no general access | keep 5.6 at standard speed or choose 5.5 for fast mode |
| opus 5.6 on google cloud (anthropic managed) [1] [3] | $4 / $20 | $8 / $40 | use claude code v2.1.354 or later outside claude desktop |
| opus 4.8 [1] [3] | $5 / $25 | removed 30 november 2026 | turn fast mode off before sending another prompt. fast requests fail |
| opus 4.7 [3] [5] | $5 / $25 | removed in v2.1.219 | use standard speed or switch to a supported model |
| opus 4.6 [2] [3] [5] | $5 / $25 | no longer supported | older instructions refer to the launch in v2.1.36. choose opus 5.5 today |

## how do i turn fast mode on and off?

**decide before you send the first prompt.** turning it on later can charge you again for the conversation so far. [1]

at the claude code prompt in your terminal, open the fast mode menu. [1]

```
/fast
```

press Space to change the switch, then Enter to confirm. look for `Fast mode ON` and a `↯` beside the prompt. [1]

if you’re ready to pay the higher rate, you can skip the menu. on the anthropic api, claude code also switches most unsupported models to opus 5.5. [1]

```
/fast on
```

when you’re done, type this at the same prompt. [4]

```
/fast off
```

claude code keeps the current model. use the [model picker](https://dusk.bot/guides/claude-code-change-model) to get your previous one back. [1]

- **vs code.** use the extension’s `Toggle fast mode` command. [1]
- **cloud sessions.** at `claude.ai/code`, open the message box’s **model menu > fast mode**. the switch appears for eligible plans and models. cloud sessions gained fast mode in v2.1.271 and the browser switch in v2.1.281. [1] [5]

see also: [claude code plan mode](https://dusk.bot/guides/claude-code-plan-mode)

## does my pro or max subscription cover fast mode?

**fast mode draws from usage credits on pro, max, ultra, team and enterprise.** you can spend those credits while your weekly allowance is still full. [1]

at the claude code prompt, find out which account will pay. [1]

```
/status
```

- **`Login method` with a personal subscription.** open **settings > usage > usage credits** on `claude.ai`. turning credits on allows charges beyond your [claude code plan](https://dusk.bot/ai-plans/claude-code). the monthly total includes fast mode without a separate figure for it. [1]
- **team or enterprise.** an owner must enable fast mode under **organization settings > claude code**. someone with billing access must also enable credits under **organization settings > usage**. members without billing access can request credits with `/usage-credits`. [1]
- **`API key`.** your console organization pays per token. an admin enables fast mode under **capabilities > claude code**. opus 5.5 and fable 5.2 require the start, build or scale tier. [1] [2]

in the console, open **cost > group by > speed** to separate fast and standard charges. the option appears when the dates you selected include fast usage. [1]

see also: [grok bot review](https://dusk.bot/guides/grok-bot-review)

## why does turning on /fast halfway through a chat cost more?

**the first switch charges you to store the conversation again at fast rates.** claude keeps a separate cache for each speed. even a short follow-up can bring a long chat into the new cache. [1] [7]

consider the document in anthropic’s prompt caching example. here’s what it costs to reuse that document for one more question. [8]

- opus 5.5 at anthropic’s api list prices, with a five-minute cache. [3]
- 200,000 unchanged tokens still in the standard cache. this is the first switch to fast mode. [8]
- count the document alone. leave out the new 50-token question, the reply and any regional charges. [8] [3]

```
document in millions of tokens = 200,000 / 1,000,000 = 0.2

standard cache read = 0.2 × $0.20 = $0.04
fast cache write per million = $8 × 1.25 = $10
first fast cache write = 0.2 × $10 = $2.00

extra cost for the document = $2.00 - $0.04 = $1.96
```

each later switch can charge you again for whatever the other cache lacks. that includes automatic speed changes during a rate limit. [7] if you need one last answer from a long chat, staying at standard speed can [keep token costs down](https://dusk.bot/guides/reduce-claude-code-token-usage).

## when should i lower effort instead of using fast mode?

**lower effort for a straightforward edit you can review yourself.** keep the reasoning level for a difficult bug and pay for fast mode if you need the answer sooner. [1] [9]

fast mode speeds up the words as they arrive. the advertised speed gain doesn’t cover the wait for the first token. [2] if that’s where [claude code feels slow](https://dusk.bot/guides/claude-code-slow), look at what you’re asking it to work out.

for a rename, try `low`. for a bug with several possible causes, `high` gives claude more room to reason. lowering effort can hurt the answer on complex tasks. [9] [1]

open the effort slider at the claude code prompt. the command arrived in v2.1.76. [5]

```
/effort
```

choose `low` and press s to use it for this session only, available from v2.1.257. pressing Enter saves the level as your default for that model. [9]

## why does /fast say it’s on when replies still run at standard speed?

**look at the model name and the color of the `↯` beside the prompt.** opus 5.6 can show `ON` at standard speed. a gray symbol means you’ve hit the fast mode rate limit. [1]

**you picked opus 5.6.** on subscriptions and the anthropic api, new terminal and vs code sessions can start on opus 5.5 to keep fast mode working. v2.1.354 introduced that behavior. choosing 5.6 yourself puts you back at standard speed. [5] [1]

to resume fast billing on opus 5.5, type this at the claude code prompt. you need v2.1.280 or later. [1]

```
/model claude-opus-5-5
```

**the symbol went gray.** keep working. claude code uses standard speed and pricing during the cooldown. fast mode and its higher price return automatically. turn it off if you want to stay at standard speed. [1]

**you ran out of credits.** claude code retries the rejected request at standard speed. in an interactive session, it switches fast mode off. there’s no cooldown to wait out. once you have credits again, reopen the fast mode menu to opt back in. [1]

## does /fast work on vertex, bedrock or foundry?

**claude code supports fast mode on both google cloud providers.** bedrock, microsoft foundry and claude platform on aws don’t support the claude code switch. [1]

- **google cloud’s agent platform (vertex).** choose fable 5.2 on v2.1.322 or later, or opus 5.6 on v2.1.354 or later. use the `global`, `us` or `eu` region. google sets the rates. desktop’s code tab runs opus 5.6 at standard speed. [1] [3]
- **claude models on google cloud (anthropic managed).** v2.1.352 added fast mode for opus 5.5 and fable 5.2. opus 5.6 requires v2.1.354. desktop’s code tab doesn’t offer fast mode here. [1] [5]

on either google provider, budget for the higher rate and enable `/fast` in each interactive session. claude code ignores a saved `"fastMode": true` on these providers. [1]

foundry’s messages api does offer separate model deployments ending in `-fast`. that’s why you can find fast models in its api reference even though claude code refuses the switch. [2] [1]

## questions

### how do i stop fast mode carrying over to the next session?

on the anthropic api, claude code normally remembers your choice on supported models. add this setting to your [claude code settings file](https://dusk.bot/guides/claude-code-settings) to start each session at standard speed. [1]

```
{
  "fastModePerSessionOptIn": true
}
```

removing the setting restores your saved preference. if your organization enforces it, you can turn fast mode on only in an interactive terminal session. [1]

### can i turn fast mode off while claude is working?

yes. from v2.1.354, `/fast off` moves the running turn, its subagents and in-process teammates to standard speed on their next model request. [1] it won’t undo charges for earlier requests. if a turn started at standard speed, turning fast mode on takes effect next turn. [1]

### can i use fast mode for one prompt from a shell?

yes. this example sends a paid fast request on opus 5.5. it can use subscription credits or bill your api account. for a non-interactive run outside a cloud session, pass the speed setting at launch. [1]

run this in your shell, outside the claude code prompt.

```
claude -p "Summarize this project" --model claude-opus-5-5 --settings '{"fastMode": true}'
```

### is the estimated cost in /usage what i paid for fast mode?

no. on pro, max and ultra, `Estimated cost` estimates api token costs for the session. look at the usage credits row for monthly spending. if you haven’t set a monthly limit, that row says `Unlimited` and omits the amount. [6] open **settings > usage > usage credits** on `claude.ai` for the monthly total. [1]

## sources

1. [claude code fast mode, billing and provider requirements](https://code.claude.com/docs/en/fast-mode), checked 29 december 2026
2. [anthropic fast mode speed, access and api support](https://platform.claude.com/docs/en/build-with-claude/fast-mode), checked 29 december 2026
3. [anthropic standard, fast and prompt caching prices](https://platform.claude.com/docs/en/about-claude/pricing), checked 29 december 2026
4. [claude code commands and arguments](https://code.claude.com/docs/en/commands), checked 29 december 2026
5. [claude code releases and changes to fast mode](https://code.claude.com/docs/en/changelog), checked 29 december 2026
6. [claude code session costs and usage credits](https://code.claude.com/docs/en/costs), checked 29 december 2026
7. [how speed changes affect the claude code prompt cache](https://code.claude.com/docs/en/prompt-caching), checked 29 december 2026
8. [anthropic’s cached document example and token counts](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), checked 29 december 2026
9. [claude code effort levels and session defaults](https://code.claude.com/docs/en/model-config), checked 29 december 2026

## read next

- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
