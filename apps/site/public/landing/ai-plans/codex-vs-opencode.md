---
title: "Codex vs OpenCode with ChatGPT Plus: what changes?"
description: "Codex and OpenCode share your ChatGPT Plus allowance. Learn why the same model can give different results and when to pay for OpenCode Go."
url: https://dusk.bot/ai-plans/codex-vs-opencode
---

# should i use codex or opencode with chatgpt plus?

chatgpt plus covers both codex and opencode for $20 a month. they share one allowance. [1] [2] choose codex for cloud tasks and automatic github reviews. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/ai-plans/codex-vs-opencode#how-made)

choose opencode if you want models from several providers in one menu. [2] adding the optional opencode go plan brings the monthly total to $30. [4]

## why can the same gpt model give different results?

**codex and opencode can give the model different instructions even when you type the same prompt.**

say you keep your test command in a `CLAUDE.md` file at the project root. [opencode reads it](https://opencode.ai/docs/instructions/) if there's no `AGENTS.md` file there. [codex skips it](https://learn.chatgpt.com/docs/agent-configuration/agents-md) unless you add `CLAUDE.md` to its list of fallback filenames.

start both tools in the project root. ask each which test command it would run and where it found it. if they disagree, put the command in a shared `AGENTS.md` file and restart both sessions.

## how do i use chatgpt plus in opencode?

**sign in with chatgpt inside opencode.** openai lists opencode as an open source integration. [5] you don't need an api key or an opencode go subscription. [2] [4]

1. run `/connect` in opencode and select **OpenAI**.
2. choose **Sign in with ChatGPT** and allow opencode to use your plan.
3. run `/models` to pick a gpt model. [2]

opencode shows no cost for these requests because your subscription covers them. they still count toward your [codex allowance](https://dusk.bot/ai-plans/codex). [2] if you enter an openai api key instead, openai bills you separately. [3]

see also: [open source coding agents](https://dusk.bot/guides/open-source-ai-coding-agent)

## can i limit how much of my chatgpt plan opencode uses?

**yes. open Settings > Usage in chatgpt.** under **App limits**, find opencode and select **Manage limits**. choose a percentage of your weekly allowance and select **Save**. [6]

opencode can hit that cap while you still have usage left for codex. the cap doesn't reserve anything for opencode. if you use up the week's allowance in codex on thursday, switching tools on friday won't help. [5]

run `/status` in the codex cli to see what's left. [3]

on plus, connected apps stop at the plan limit unless you let them spend credits. if you turn on both credit use and automatic purchases, openai can charge you as you keep working. [6]

## what does opencode go add to chatgpt plus?

|  | chatgpt plus [1] [3] [11] | opencode go [4] | opencode go plus [4] |
| --- | --- | --- | --- |
| a month | $20 | $10 | $40 |
| paid yearly | monthly billing only | $108 a year ($9 a month) | $432 a year ($36 a month) |
| usage | a 5-hour limit and a weekly limit, shared with codex | 5-hour, weekly and monthly allowance | higher limits on the same models |
| coding tool | codex: web, cli, ide and ios | opencode, and other coding agents | opencode, and other coding agents |
| last read | 30 dec 2026 | 30 dec 2026 | 30 dec 2026 |

these are list prices, as a visitor in the united states sees them. tax can come on top.

**go gives you a separate allowance for other coding models.** go plus raises the limits on those models. neither plan adds gpt usage to chatgpt plus. [4]

the weekly cap covers all paid go models together. opencode sets it at 50% of your monthly allowance. It resets on Monday at 00:00 UTC. [4]

once you hit the cap, switching to another paid go model won't help. if you turn on **Use balance**, opencode charges further requests to your workspace balance. [4]

see also: [codex vs chatgpt](https://dusk.bot/vs/codex-vs-chatgpt), [openclaw vs opencode](https://dusk.bot/vs/openclaw-vs-opencode)

## should i add opencode go or upgrade to chatgpt pro?

**add go if you can move some work to other models.** for example, use a go model to write test fixtures and save your gpt allowance for debugging.

```
monthly subscriptions
chatgpt plus + opencode go       $30
chatgpt plus + opencode go plus  $60
chatgpt pro 100                  $100
```

**consider chatgpt pro 100 if you need gpt throughout a long coding session.** on plus, you can hit the shorter limit with plenty left for the week. [1] pro keeps only the weekly limit. [7]

## can i use codex and opencode together?

**yes. write the fix in opencode and have codex review it on github.** connect your repository to codex, then post `@codex review` in a [pull request comment](https://learn.chatgpt.com/docs/third-party/github). chatgpt plus also includes automatic reviews and a slack integration. [3]

if you prefer chat, we make dusk bot, a desktop app that runs both command-line tools on your computer. sign in to codex with chatgpt or pick another model through opencode. [8] when you [switch models](https://dusk.bot/docs/bots), your bot keeps its chats, files and memory. local bots stop when your computer sleeps. [9]

## questions

### can i use opencode go in codex cli?

yes. follow [opencode's codex setup](https://opencode.ai/docs/console/harnesses/codex/) to add go as a provider. use a key from the workspace with the go subscription. requests to go models use your go allowance. [4]

### can both tools run local models?

yes. start ollama and download a model. opencode lists local models in its `/models` menu. [2] in a terminal, run `codex --oss --local-provider ollama` to [use ollama in codex](https://learn.chatgpt.com/docs/config-file/config-advanced).

### are codex cli and opencode open source?

yes. openai publishes [codex cli](https://github.com/openai/codex) under the apache 2.0 license. opencode is also open source. [10]

## sources

1. [openai help: what is chatgpt plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), checked 30 december 2026
2. [opencode docs: providers](https://opencode.ai/docs/providers), checked 30 december 2026
3. [openai docs: chatgpt and codex pricing](https://learn.chatgpt.com/docs/pricing.md), checked 30 december 2026
4. [opencode go docs](https://opencode.ai/docs/go), checked 30 december 2026
5. [openai docs: sign in with chatgpt](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 30 december 2026
6. [openai help: your chatgpt plan in other apps](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites), checked 30 december 2026
7. [openai help: about chatgpt pro tiers](https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers), checked 29 december 2026
8. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
9. [dusk bot docs: dusk cloud](https://dusk.bot/docs/dusk-cloud)
10. [opencode docs](https://opencode.ai/docs), checked 30 december 2026
11. [chatgpt pricing](https://chatgpt.com/pricing/), checked 30 december 2026

## read next

- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)
- [**how much does openrouter cost?** each standard card top-up has a minimum fee.](https://dusk.bot/ai-plans/openrouter)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**how to run codex cloud with your laptop closed** let the tests run while your laptop sleeps.](https://dusk.bot/guides/codex-cloud)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
