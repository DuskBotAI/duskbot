---
title: "Change the Claude Code model for one chat or by default"
description: "Use /model to switch to Opus or Sonnet in Claude Code. See which setting wins at startup and when switching models can cost more."
url: https://dusk.bot/guides/claude-code-change-model
---

# how do i change the model in claude code?

in claude code, type `/model`, press Enter and highlight the model you want. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-change-model#how-made)

press s for this session or Enter to switch and save it as your default. [4] [1] the new model rereads the whole chat, so the next reply can take longer and cost more. [3]

## which claude code model should i pick?

start with sonnet for a small, well-defined edit and opus for a problem with several steps. [1] compare [sonnet and opus](https://dusk.bot/vs/claude-sonnet-vs-opus) if the choice comes down to cost or plan limits.

these aliases show the usual models on the anthropic api on 29 december 2026. aliases change over time. use claude code v2.1.354 or later for opus 5.6 and sonnet 5.6. [1]

| alias | model behind it today | good for |
| --- | --- | --- |
| `default` [1] | opus 5.6 on pro, max, ultra and team. opus 5.5 on enterprise | going back to the model your account or organization picks |
| `sonnet` [1] | sonnet 5.6 | a change with a clear scope, such as adding a field to a form |
| `opus` [1] | opus 5.6 | following a bug across several files or planning a larger change |
| `haiku` [1] | haiku 5.5 | simple jobs such as explaining a short function |
| `opusplan` [1] | opus 5.6 in plan mode, sonnet 5.6 for implementation | having opus work out the approach and sonnet write the code |
| `fable` [1] [9] | fable 5.2 | difficult jobs that run longer than one sitting. pro requires usage credits |
| `best` [1] | opus 5.6, the same as `opus` | selecting opus by another name. it won’t pick fable |
| `sonnet[1m]` [1] | sonnet 5.6 already has a 1 million token window | requesting the larger window when your provider still uses sonnet 4.6 |
| `opus[1m]` [1] | opus 5.6 already has a 1 million token window | requesting the larger window when your provider still uses opus 4.6 |

see also: [claude code ultrathink](https://dusk.bot/guides/claude-code-ultrathink)

## how do i switch to opus for one session?

**if claude code is already open, highlight opus in the model picker and press s.** your saved default stays the same. [4]

open the picker at the claude code prompt.

```
/model
```

if you haven’t started the session yet, run this in your shell. the flag lasts for that launch. [1]

```
claude --model opus
```

to keep opus for future sessions too, type its name directly at the claude code prompt. this has the same effect as pressing Enter on its row. [1]

```
/model opus
```

to see which model you’re using, run this inside claude code. [2]

```
/status
```

**older versions.** v2.1.144 through v2.1.152 used d to save a default. v2.1.153 brought back saving with Enter and added s for one session. [1] [5]

**claude desktop.** open the **code** tab, then the model picker below the prompt box. you can change models there during a chat. [2]

see also: [switch openclaw models](https://dusk.bot/guides/openclaw-change-model)

## why does claude code keep going back to my old model?

**a launch flag or shell variable can override the default you saved.** claude code takes the first model it finds in this order. [1] [6]

1. **inside the chat.** `/model` overrides the choice you started with. [1]
2. **at launch.** `--model` sets the model for that session. [1]
3. **in your shell.** `ANTHROPIC_MODEL` takes priority over the `model` field in your settings. [6]
4. **in your settings.** saving a model in the picker writes the `model` field in `~/.claude/settings.json`. for example, `"model": "sonnet"` selects sonnet. [1] [7]

suppose you save opus, but every new terminal starts on sonnet. look for a line like this in `~/.zshrc` or `~/.bashrc`. [1] [2]

```
export ANTHROPIC_MODEL=sonnet
```

remove that line if you want the picker to decide. open a new terminal and start claude code again. [2]

if it happens in one project, look for `model` in `.claude/settings.local.json` and `.claude/settings.json`. both take priority over your personal settings. `/status` shows which files claude code loaded. [7]

want a starting model you can replace later from the picker? v2.1.236 added `ANTHROPIC_DEFAULT_MODEL`. a saved model or organization default takes priority over it. [1]

## what’s the default claude code model on my plan?

**pro, max, ultra, team and the anthropic api default to opus 5.6.** [1] enterprise starts on opus 5.5. your organization must allow opus 5.6 before you can select it. [1]

to go back to your account’s default, type this inside claude code. [1]

```
/model default
```

the **default** row can show a different model for a reason.

- **work account.** an enterprise admin can choose a default for your organization or role. if they enforce it at startup, your own choice lasts until you restart. [1]
- **fast mode.** on an anthropic subscription, [fast mode](https://dusk.bot/guides/claude-code-fast-mode) uses usage credits. it can start you on opus 5.5 even when your usual default is 5.6. [8]
- **another provider.** microsoft foundry defaults to sonnet 5.6. amazon bedrock can use an earlier opus in some regions. [1]

fable costs extra from the first request on pro and standard seats on team or seat-based enterprise. on max, ultra and premium seats on those team and enterprise plans, fable can use up to 50% of your weekly allowance. it draws from the same pool as your other models. [9]

## what happens to my chat when i change models?

**you keep the conversation, but the new model has to read it all again.** each model keeps a separate prompt cache. the first request after a switch gets no cached input from the previous model. [3]

suppose sonnet has already read a long test log. switch to opus for a question and opus reads the log too. switch back after the reply and sonnet has to reread the conversation. [3]

when you run `/model` in the terminal, claude code normally asks you to confirm only if the cache is still warm and the new model differs from the last one to reply. a `PreModelSwitch` hook can require or skip that confirmation. [3]

if claude is already working, confirm any cache warning that `/model` shows. claude code uses the new model from the next request it makes in that turn. [10]

to see the cost of switching, run this at the claude code prompt after a reply. [3]

```
/usage
```

from v2.1.251, **prompt cache (main)** shows how often claude reused earlier input. from v2.1.260, it can also name the likely cause of the last miss. [3] choosing the model before you send a large log helps [keep token costs down](https://dusk.bot/guides/reduce-claude-code-token-usage).

see also: [claude code /advisor](https://dusk.bot/guides/claude-code-advisor), [claude code output styles](https://dusk.bot/guides/claude-code-output-styles)

## why did claude code change models by itself?

**look at the message above the reply. some switches last one turn, while others carry over to the next message.** [1]

- **you left plan mode.** with `opusplan`, claude code switches from opus to sonnet when implementation begins. each change starts a fresh cache. [1] [3]
- **the model was busy.** if you configured a fallback model, claude code can use it for that turn. your next message tries the original model first. [1]
- **your provider refused the model.** a `Switched back to` message means the provider rejected the new choice. read the error at the end, fix the access problem or use your provider’s model id. [1]
- **a safety rule flagged a request.** claude code can continue the conversation on a fallback model. use `/model` to return to your previous choice. [1]

to decide each time a flagged message would cause a switch, open `/config` inside claude code. choose **switch models when a message is flagged** → **ask each time**. [1]

## why is a model missing from the picker?

**a missing row can mean the picker changed or your organization blocked the model.** the difference matters because typing the model’s full name works in the first case. [1]

**sonnet 4.6.** anthropic removed it from the picker on pro, max and ultra on 17 december 2026. you can still start a session on it from your shell. [1]

```
claude --model claude-sonnet-4-6
```

**a work account.** claude code hides models your admin excludes through `availableModels`. naming a blocked model directly won’t give you access. ask your admin which versions they allow. [1]

**a different version under the same name.** aliases move with releases. to keep a particular version, save its full id at the claude code prompt. for example, if your account has opus 5.5, use this. [1]

```
/model claude-opus-5-5
```

## questions

### can i change how much claude thinks without changing models?

yes. open `/model` inside claude code. on a supported model, use Left and Right to adjust effort. [4] from v2.1.257, press s to keep that effort level for this session. Enter saves it for that model. `max` lasts one session when you choose it here. [1]

to see your current effort level, type this at the claude code prompt. [4]

```
/effort status
```

### can i switch to sonnet when i hit my opus limit?

yes, if the message names the opus limit. open `/model` and choose sonnet. [11] if the message names your session or weekly limit, every model shares that allowance. run `/usage` inside claude code to see when it resets. [11]

### can i resume an old claude code chat on a different model?

yes. a resumed chat usually keeps the model it last used, even if you’ve since saved another default. pass `--model` to choose one when you resume. [1]

to reopen the latest conversation in your current folder on sonnet, run this in your shell. [12] [1]

```
claude --continue --model sonnet
```

### can i use another maker’s model in claude code?

yes. for a model on your computer, follow the [ollama setup](https://dusk.bot/guides/claude-code-ollama). ollama connects claude code to local and cloud models. [13]

for a hosted model, see the [openrouter setup](https://dusk.bot/guides/claude-code-openrouter). requests use your openrouter credits. openrouter only guarantees compatibility with anthropic as the provider. [14]

## sources

1. [claude code model aliases, defaults and fallback rules](https://code.claude.com/docs/en/model-config), checked 29 december 2026
2. [changing models in the terminal and claude desktop](https://support.claude.com/en/articles/11940350-claude-code-model-configuration), checked 29 december 2026
3. [what switching models does to the prompt cache](https://code.claude.com/docs/en/prompt-caching), checked 29 december 2026
4. [claude code model and effort commands](https://code.claude.com/docs/en/commands), checked 29 december 2026
5. [claude code changelog for the model picker](https://code.claude.com/docs/en/changelog), checked 29 december 2026
6. [claude code environment variables and overrides](https://code.claude.com/docs/en/env-vars), checked 29 december 2026
7. [claude code settings files and which one takes priority](https://code.claude.com/docs/en/settings), checked 29 december 2026
8. [opus 5.6 and fast mode billing](https://code.claude.com/docs/en/fast-mode), checked 29 december 2026
9. [fable usage credits and weekly limits by plan](https://support.claude.com/en/articles/15424964-claude-fable-models-on-your-plan), checked 29 december 2026
10. [when a model switch takes effect during a turn](https://code.claude.com/docs/en/interactive-mode), checked 29 december 2026
11. [claude code model limits and shared usage limits](https://code.claude.com/docs/en/errors), checked 29 december 2026
12. [continuing a claude code conversation from the shell](https://code.claude.com/docs/en/cli-reference), checked 29 december 2026
13. [connecting claude code to ollama models](https://docs.ollama.com/integrations/claude-code), checked 29 december 2026
14. [openrouter billing and claude code compatibility](https://openrouter.ai/docs/cookbook/coding-agents/claude-code-integration), checked 29 december 2026

## read next

- [**which claude code environment variables do i need?** one variable can change who pays.](https://dusk.bot/guides/claude-code-environment-variables)
- [**how do i stop claude code asking for permission every time?** run the tests. ask before a push.](https://dusk.bot/guides/claude-code-permissions)
- [**what is claude code router and do i need it?** see which provider got your request.](https://dusk.bot/guides/claude-code-router)
- [**which claude code settings file should i edit?** trace a setting back to its file.](https://dusk.bot/guides/claude-code-settings)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)
- [**run ai agents on the chatgpt or claude plan you already pay for** your bot, an ai you choose.](https://dusk.bot/use-your-ai-subscription)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
