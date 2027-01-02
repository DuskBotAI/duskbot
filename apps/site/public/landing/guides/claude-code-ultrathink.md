---
title: "Claude Code ultrathink and when to use /effort"
description: "Use ultrathink in Claude Code for one hard question. See which models support it, why the rainbow can disappear and how to save an effort level."
url: https://dusk.bot/guides/claude-code-ultrathink
---

# does ultrathink still work in claude code?

type `ultrathink` in your claude code prompt to ask for deeper reasoning. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-ultrathink#how-made)

on supported models, it can raise effort to `xhigh` for that turn without changing your session setting. [3] in the terminal and vs code, rainbow letters mean the keyword can raise effort. [1]

## should i use ultrathink, think hard or /effort?

use `ultrathink` for one difficult question. use `/effort` if you expect several follow-ups to need the same care. higher effort can use more tokens. on the api, you pay for thinking tokens even when claude code hides them. [1]

type these at the claude code prompt unless the row says to use your shell.

| word or setting | what changes | how long it lasts |
| --- | --- | --- |
| `ultrathink` [1] [3] | asks for deeper reasoning and can raise effort to `xhigh` | one turn |
| `think`, `think hard` or `think harder` [1] [2] | claude reads your request in ordinary language | no change to the effort setting |
| `/effort` → `xhigh` → s [1] | sets `xhigh` without saving a new default | this session, on v2.1.257 or later |
| `/effort xhigh` [1] | saves `xhigh` for the current model in a local interactive session | this session and future sessions on that model |
| `claude --effort xhigh` in your shell [1] | starts claude code at `xhigh` if your model and settings allow it | the session you start |
| `/effort max` [1] [4] | requests the deepest reasoning level, one above `xhigh` | this session |
| `/effort auto` [1] | clears the effort level you saved for this model | until you save another level |
| `/effort ultracode` [1] [4] | lets claude arrange workflows for larger tasks. from v2.1.284, it leaves your effort level alone | this session |
| `/effort status` [1] [4] | prints the session’s effort setting | no change |

## how do i use ultrathink in a prompt?

**type `ultrathink` as a separate word in a regular message.** leave off the slash and the quotes. the word can go anywhere in the prompt. [1]

for example, paste this at the claude code prompt in a project that sends order confirmations.

```
ultrathink
trace how checkout sends a confirmation email.
if the mail service accepts the email but the request times out,
what stops a retry from sending it twice?
point to the file and line that decide this. leave the files alone.
```

the useful detail is when the timeout happens. you want claude to look at the gap between sending the email and recording success.

if claude has already started tracing the retry, type `ultrathink` while it works. in the terminal, the keyword can raise effort for the rest of that turn from v2.1.311 onward. [3]

`think` and `think hard` still tell claude what you want in ordinary language. claude code gives neither phrase a special effort level. [1] treat `think harder` the same way. it appears in the original release note, but the current effort guide gives it no separate setting. [1] [2]

## which models can ultrathink raise to xhigh?

**use opus 5.5 or later, sonnet 5.5 or later, haiku 5.5, or fable 5.1 or later for the automatic increase.** [1]

at the claude code prompt, find out which model is running.

```
/status
```

to [change models](https://dusk.bot/guides/claude-code-change-model), open the picker below. highlight the model you want and press s to use it for this session. Enter saves it as your default too. [1]

```
/model
```

the list of models that accept `xhigh` manually is longer. it includes opus 4.7 and later, sonnet 5 and later, haiku 5.5 and all fable models. [1]

on opus 4.6 and sonnet 4.6, asking for `xhigh` gives you `high`. both models also offer `max` if you need a level above `high`. [1]

## why isn’t ultrathink showing up in rainbow colors?

**start a new message and type `ultrathink` on a line of its own.** in the terminal or vs code, the color tells you whether the word can raise effort. claude code can also add an instruction asking for deeper reasoning. [1]

1. **look at the surrounding text.** keep the word outside quotes, brackets, commands and file paths. start the message without `/`. a file named `ultrathink.ts` won’t trigger the increase. [1]
2. **look at the model.** run `/model` in claude code and switch to opus 5.5 or later, sonnet 5.5 or later, haiku 5.5, or fable 5.1 or later. [1]
3. **look for an override.** if you set `CLAUDE_CODE_EFFORT_LEVEL` below `xhigh`, unset it. the variable takes priority over both `/effort` and `--effort`. [5]
4. **look for a cap.** raise your own `maxEffortLevel` to `xhigh` or above. if your organization sets a lower limit, ask an admin to raise it, then restart claude code. [1]
5. **look for the off switch.** `CLAUDE_CODE_DISABLE_ULTRATHINK=1` disables the keyword and its extra instruction from v2.1.316 onward. [1]

if a prompt starts with a file path and the word comes later, [update claude code](https://dusk.bot/guides/update-claude-code) to v2.1.353 or later. that release fixed this specific case. in vs code, v2.1.317 fixed the missing rainbow and effort increase when telemetry was off. [2]

## how do i save an effort level for future sessions?

**in a local interactive session, type `/effort` followed by the level you want to keep.** claude code saves the choice separately for each model. [1]

for a bug where you expect several rounds of debugging, `high` is a useful starting point. higher levels can cost more. [1] at the claude code prompt, enter this command.

```
/effort high
```

if you prefer the menu, open `/effort`, move the slider to the level you want and press Enter. press s instead to keep the change within this session. that option requires v2.1.257 or later. [1]

you can also open `/model`, highlight a model and adjust its effort with Left or Right. `max` lasts for the session unless you set it through `CLAUDE_CODE_EFFORT_LEVEL`. [1]

to clear the saved level for your current model, enter this at the claude code prompt. [1]

```
/effort auto
```

for a single new session at `xhigh`, run this in your shell. your saved preference stays intact. [1]

```
claude --effort xhigh
```

## how much does ultrathink cost and can i see the thinking?

**there’s no fixed token count for `ultrathink` on the models that support the automatic increase.** claude decides how much to think at each step. `xhigh` can use more tokens than a lower level. [1]

on the api, you pay for every thinking token claude generates, including the ones it hides. [1] to [reduce token usage](https://dusk.bot/guides/reduce-claude-code-token-usage), keep your usual level for routine edits and add the keyword to the difficult question.

press Ctrl+O in the terminal to turn on verbose mode. claude code shows available thinking in gray italics. [1]

interactive sessions on the anthropic api hide thinking content by default. to see the full summaries when you expand a response, set `showThinkingSummaries` to `true` in your [claude code settings](https://dusk.bot/guides/claude-code-settings). [1]

## when did ultrathink change from high to xhigh?

**claude code moved the terminal keyword to `xhigh` on 26 october 2026, in v2.1.311.** the earlier `high` advice comes from the march release. [2]

- **2 april 2025, v0.2.44.** the release notes listed `think`, `think harder` and `ultrathink` as ways to ask for a plan with thinking on. [2]
- **4 march 2026, v2.1.68.** anthropic brought `ultrathink` back for one turn at `high`. [2]
- **26 october 2026, v2.1.311.** the interactive terminal gained the `xhigh` increase on supported models through anthropic’s api. [2]
- **31 october 2026, v2.1.316.** vs code gained the same increase and rainbow text. this version also supports the increase in a local session under **desktop → code**. [1] [2]
- **14 december 2026, v2.1.347.** the increase reached newer models on amazon bedrock, google cloud’s agent platform and the claude apps gateway. on earlier versions, choose `xhigh` manually where available. [1] [2]

## questions

### why does /effort status still say medium after ultrathink?

`/effort status` reports the session setting. `ultrathink` leaves that setting alone, so `medium` is an expected result after a turn at `xhigh`. [1] [4] look for the rainbow while you type the next prompt in the terminal or vs code. [1]

### what’s the difference between ultrathink and ultracode?

`ultrathink` asks for more reasoning on one turn. [ultracode](https://dusk.bot/guides/claude-code-ultracode) lets claude decide when to arrange a larger task into workflows. [1]

from v2.1.284, turning on ultracode in the `/effort` menu keeps your current effort level. the shell flag `--effort ultracode` still starts the session at `xhigh` too, which can increase token use. [1]

### can i turn off ultrathink without turning off thinking?

yes. in bash or zsh, set the following variable before launching claude code. it turns off the keyword from v2.1.316 onward. [1]

```
export CLAUDE_CODE_DISABLE_ULTRATHINK=1
```

the separate thinking toggle uses Option+T on macos or Alt+T on windows and linux. [6] thinking stays on for opus 5.5 and later, sonnet 5.5 and later, haiku 5.5 and all fable models. lower the effort level to reduce it. [1]

### does changing /effort affect work already in progress?

claude can finish the current turn at the old level. once `/effort` confirms your choice in the terminal, the next message uses the new level. [1]

if you want the change to reach claude sooner, type a follow-up and press Enter while it works. claude receives it after the current tool calls finish or when the turn ends at the latest. [1]

## sources

1. [claude code models, effort levels and extended thinking](https://code.claude.com/docs/en/model-config), checked 29 december 2026
2. [claude code release dates and changes to ultrathink](https://code.claude.com/docs/en/changelog), checked 29 december 2026
3. [anthropic’s release of ultrathink at xhigh in the terminal](https://claude.com/changelog/claude-code-ultrathink), checked 29 december 2026
4. [claude code effort commands and arguments](https://code.claude.com/docs/en/commands), checked 29 december 2026
5. [claude code effort environment variables and precedence](https://code.claude.com/docs/en/env-vars), checked 29 december 2026
6. [claude code on macos, windows and linux](https://code.claude.com/docs/en/interactive-mode), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
