---
title: "Claude Code advisor is deprecated. What replaces it?"
description: "Find your January 2027 cutoff, see whether Claude Code called the advisor and turn it off. Choose a replacement for planning or code reviews."
url: https://dusk.bot/guides/claude-code-advisor
---

# when does claude code turn off /advisor?

the claude code advisor is deprecated and starts turning off on january 5, 2027 utc. [2] [1] it lets your main model ask a second model for advice mid-task. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-advisor#how-made)

type `/advisor` in claude code to see your selection or `/advisor off` to stop calls. [1] anthropic recommends choosing one strong model with `/model`. [1]

## how can i get a second opinion now?

if you need a review before the next edit, give a [subagent](https://dusk.bot/guides/claude-code-subagents) that job. with the advisor, claude decides when to ask. [1] each advisor call adds to your usage, even when the reply is short. [1]

the first three options work without the claude code advisor. the last two use anthropic’s separate api tool. [1] [5]

| what you want | what to choose | who does the work |
| --- | --- | --- |
| another model to take a look at a failed fix [1] | `/model` in claude code | pick a different model and ask it to review the fix. it takes over from your next request |
| opus to plan and sonnet to make the edits [1] [3] | `opusplan` in `/model` | enter plan mode for opus. if your settings allow no suitable opus version, sonnet plans too |
| a separate review of one file [1] | a subagent with its own `model` setting | ask the subagent to review `retry.ts`. it uses that model for the whole review |
| occasional help when the same test keeps failing [1] | sonnet 5.6 with an opus 5 advisor | sonnet can ask opus for advice and carry on with the fix while the advisor is available |
| a second opus to question the first one’s plan [1] [4] | opus 5 with an opus 5 advisor | the advisor can suggest a test. the main opus model runs it |
| a limit on advisor calls in an app you build [5] | the messages api advisor tool | set `max_uses` to cap calls per turn. with a resumption token, the cap applies per request |
| advice inside a claude managed agents session [5] | `advisor` under `multiagent` | the primary thread can ask for advice mid-turn. this setting takes no `max_uses` option |

see also: [claude code agent teams](https://dusk.bot/guides/claude-code-agent-teams), [codex subagents](https://dusk.bot/guides/codex-subagents)

## which january cutoff applies to my account?

**claude subscriptions and anthropic console accounts lose the advisor by default on january 5, 2027 utc, with one billing exception.** [1]

- **enterprise through aws marketplace.** if your organization pays through aws marketplace, your date is january 20, 2027 utc. [1]
- **claude platform on aws and claude models on google cloud (anthropic managed).** the advisor turns off on january 20, 2027 utc with claude code v2.1.353 or later. on an earlier version, turn it off yourself. [1]

both cloud services require at least v2.1.300 for the advisor. amazon bedrock, google cloud’s agent platform and microsoft foundry don’t offer it. [1]

## how do i know if claude used the advisor?

**look for `Advising` and a model name in the transcript. a saved model name alone tells you which advisor you chose.** [1]

to see your selection, open the model picker at the claude code prompt in your terminal. [1]

```
/advisor
```

since v2.1.295, the picker also opens on `No advisor` when your saved model is no longer available. [6]

when claude asks for advice, follow the `Advising` line to see what came back. [1]

- **reviewed.** the advisor read the conversation. press Ctrl+O to read any guidance it shared. [1]
- **declined.** the transcript says `Advisor declined to advise on this request`. press Ctrl+O for a reason if the advisor gave one. [1]
- **unavailable.** the call failed. look for the error code in `Advisor unavailable (<error_code>)`. [1]

## how do i turn off /advisor and switch to one model?

**at the claude code prompt, open `/advisor` and choose `No advisor`, or type the following command.** [1]

```
/advisor off
```

then [choose your main model](https://dusk.bot/guides/claude-code-change-model) at the same prompt. it takes over on the next request. [1]

```
/model
```

if sonnet added a retry to an order form, for example, ask the new model to trace a timeout. what happens if the shop accepts the order but the reply never reaches the browser?

to disable the tool entirely, set `CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1` in your environment. claude code removes the `/advisor` command and ignores `advisorModel`. it still accepts the `--advisor` flag, which now does nothing. [1]

## can i keep using the advisor after my cutoff?

**yes. claude code v2.1.353 or later lets you opt back in.** set `CLAUDE_CODE_ENABLE_DEPRECATED_ADVISOR` to `1` and restart claude code. [1]

each call gives the advisor the full conversation, including every tool call and result. turning it off later won’t undo the usage from earlier calls. [1]

in bash or zsh, you can opt in for one launch and choose opus at the same time. run this in your shell. [1]

```
CLAUDE_CODE_ENABLE_DEPRECATED_ADVISOR=1 claude --advisor opus
```

the flag overrides `advisorModel` for that session without changing your saved choice. `claude --help` leaves the flag out. [1]

to make opus your usual advisor, type this inside claude code. [1]

```
/advisor opus
```

look for `Advisor set to` followed by the model name. claude code normally saves the choice under `advisorModel` in your [user settings](https://dusk.bot/guides/claude-code-settings). [1]

## why did claude save my advisor but never call it?

**claude can save an advisor that your main model can’t use. even with a valid pair, claude chooses when to ask.** [1]

- **the advisor ranks too low.** sonnet 5.6 can take advice from opus 5 or later. if you saved opus 4.8, pick a newer opus in `/advisor`. [1]
- **your settings exclude the model.** choose a model that `availableModels` allows. specifying an excluded model with `--advisor` stops an interactive launch. a background session starts without the advisor. [3]
- **the api refused the pairing.** since v2.1.337, claude code retries the request without the advisor. [6] choose a compatible pair and start a new session. in the existing chat, the advisor stays off until `/compact` or `/clear`. [1]

if the pair works and you want advice on a particular decision, ask at the claude code prompt. the call still adds usage, and claude code has no setting to force it. [1]

```
before editing retry.ts, ask the advisor whether retrying a timed-out order could place it twice.
```

## what does an advisor call cost?

**each call uses extra tokens at the advisor model’s rates. the advisor reads the whole conversation again each time.** [1]

with api billing, you pay the advisor’s [input and output rates](https://dusk.bot/guides/claude-api-pricing) alongside the main model’s usage. [1]

on a subscription, advisor calls normally count toward your [claude usage limits](https://dusk.bot/ai-plans/claude-limits). if your plan charges usage credits for fable, a fable advisor uses those credits instead of counting toward your plan’s limits. [1]

for a long refactor, occasional opus advice can cost less than running opus throughout. for a short edit, there may be little for a second model to plan. [1]

to see the session total, including advisor usage, type this inside claude code. [1]

```
/usage
```

## questions

### is the claude api advisor tool deprecated too?

anthropic’s january shutdown dates apply to claude code. [1] as of december 29, 2026, anthropic still lists the api advisor tool as a beta on select models. [5] in the messages api, add `advisor_20260301` to `tools`. the api accepts limits on calls and advisor output. claude code has no setting to cap calls. [5] [1]

### why does /advisor print model names instead of opening a menu?

claude code v2.1.260 added a text version for the desktop app, remote control, the agent sdk and sessions using `-p`. [6] there, `/advisor` prints the current model and the names you can pass to the command. `/advisor off` works without a menu. [1]

### can i use codex as the claude code advisor?

no. claude code accepts compatible versions of fable, opus, sonnet and haiku 5.5. haiku 4.5 can ask for advice but can’t give it. [1] for codex, see the [codex plugin for claude code](https://dusk.bot/guides/codex-plugin-for-claude-code).

### does turning the advisor on or off clear the prompt cache?

no. the main model keeps its prompt cache when you change the advisor. the advisor’s own reading of the conversation gets no cache reuse in claude code. [1] v2.1.347 fixed a misleading cache miss that `/cost` and the status line could report after a consultation. [6]

## sources

1. [claude code advisor setup, shutdown dates and billing](https://code.claude.com/docs/en/advisor), checked 29 december 2026
2. [claude code commands and advisor deprecation](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [claude code model selection and opusplan](https://code.claude.com/docs/en/model-config), checked 29 december 2026
4. [anthropic’s advisor strategy and which model runs tools](https://claude.com/blog/the-advisor-strategy), checked 29 december 2026
5. [advisor tool in the claude api and managed agents](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool), checked 29 december 2026
6. [claude code changelog and advisor fixes](https://code.claude.com/docs/en/changelog), checked 29 december 2026

## read next

- [**claude sonnet vs opus** what would a wrong answer cost you?](https://dusk.bot/vs/claude-sonnet-vs-opus)
- [**how do i fork a claude code session?** copy the chat and keep both options open.](https://dusk.bot/guides/claude-code-fork)
- [**how do i use claude code game studios on my own?** play the first level before you plan the rest.](https://dusk.bot/guides/claude-code-game-studios)
- [**what is claude code router and do i need it?** see which provider got your request.](https://dusk.bot/guides/claude-code-router)
- [**run ai agents on the chatgpt or claude plan you already pay for** your bot, an ai you choose.](https://dusk.bot/use-your-ai-subscription)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
