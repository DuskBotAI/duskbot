---
title: "Claude Code output styles and how to write your own"
description: "Compare the five built-in choices, switch with /output-style or /config and copy a custom style that keeps Claude Code’s coding instructions."
url: https://dusk.bot/guides/claude-code-output-styles
---

# how do i change the way claude code replies?

claude code output styles set claude’s role, tone and reply format for a session. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-output-styles#how-made)

for shorter answers, type `/output-style concise` at the claude code prompt in v2.1.269 or later, or choose `/config` → `Output style` → `Concise` in the terminal. [2] [1] the change takes effect on your next message. [1]

## which claude code output style should i use?

pick **explanatory** if you want to understand a fix. pick **learning** if you want to write part of it yourself. [1]

claude code starts on **default**. the other four built-in styles keep its usual coding instructions. with a custom style, you choose which instructions to keep. [1]

| what you want | style | what changes |
| --- | --- | --- |
| the usual coding help [1] | default | claude works from its standard coding instructions without extra directions about style |
| the answer without the running commentary [1] | concise | claude gives the result first and skips the recap. it does the same engineering work |
| the reason behind a code change [1] | explanatory | claude adds an `Insight` block with two or three points about the code |
| practice making coding decisions [1] | learning | claude explains its choices and leaves a comment where you take over |
| fewer questions about routine decisions [1] | proactive | claude starts work and makes assumptions you can correct. ask for a plan if you want one |
| a reply that puts unfinished work first [1] | custom with `keep-coding-instructions: true` | your instructions set the order of the reply. the full system prompt keeps its coding guidance |
| an editor for your writing [1] | custom with `keep-coding-instructions: false` | you describe the editor’s job. claude code leaves the engineering section out of the full system prompt |

## does /output-style still work?

**yes. claude code deprecated `/output-style` in v2.1.73 and brought it back in v2.1.269.** [3]

at the claude code prompt, list the available styles. a mark shows which one you’re using. [1]

```
/output-style
```

to make claude code less verbose, type this at the same prompt. [2]

```
/output-style concise
```

to go back to the usual replies, select **default**. [1]

```
/output-style default
```

if claude code doesn’t recognize the command, open the terminal settings menu instead. type this at the claude code prompt and select `Output style`. [1]

```
/config
```

claude code added **concise** in v2.1.237. [3] before v2.1.251, you had to start a fresh session for a switch to take effect. on newer versions, you can stay in the conversation. [1]

## how do i keep the same style across projects?

**set `outputStyle` in `~/.claude/settings.json` to make it your default across projects.** [1] [4]

for example, use this setting for explanations alongside your code. if the file already has other settings, add the field alongside them.

```
{
  "outputStyle": "Explanatory"
}
```

match the capital letters in the style’s name. the slash command ignores case, but the settings file expects `Explanatory`. [1]

the command and both menus save your choice in `.claude/settings.local.json` for the current project. [1] project settings take precedence over your personal default. if one project keeps giving you longer replies, look in its [claude code settings files](https://dusk.bot/guides/claude-code-settings) first. [1]

- **vs code.** type `/` in the extension and select `Output styles`. claude code v2.1.257 added this menu with support for custom styles. [1] [3]
- **desktop.** edit `outputStyle` in a settings file. here, `/config` opens `Settings` → `Code` or `Settings` → `Claude Code` instead of the terminal picker. [1]

## how do i create a custom output style?

**save a markdown file in `.claude/output-styles/` for one project or `~/.claude/output-styles/` for all your projects.** [1]

for example, save this as `.claude/output-styles/shift-notes.md` to put anything that needs your attention at the top of the reply.

```
---
name: handoff
description: put unfinished work and decisions first
keep-coding-instructions: true
force-for-plugin: false
---

if you need a decision from me, ask for it on the first line.
otherwise, start with the result.

for code changes, name each file and what changed for the caller.
report failing tests before passing ones. say if you ran none.
finish with the next step only when work remains.
```

the four fields between the `---` lines are optional. `name` gives this style the menu label `handoff`. without it, claude code uses the file name. `description` tells you what the style does in the picker. [1]

`force-for-plugin` applies only to styles that come with a plugin. leave it out of personal files if you like. a plugin that sets it to `true` overrides your `outputStyle` setting. [1]

if the terminal session was open when you saved the file, [restart claude code](https://dusk.bot/guides/restart-claude-code) so it reads the new instructions. [1] then type this at the claude code prompt. [1]

```
/output-style handoff
```

in vs code with claude code v2.1.261 or later, you can also create the file through `/` → `Output styles` → `Build a custom style`. [3]

see also: [change the claude code model](https://dusk.bot/guides/claude-code-change-model)

## why does a custom style change how claude writes code?

**a custom style can drop claude code’s built-in guidance on how to edit and verify code.** [1]

that guidance covers how much to change, when to write comments and how to verify the work. to keep it, include `keep-coding-instructions: true` at the top of your style file. the field defaults to `false`. [1] claude code added it in v2.0.37. [3]

there’s a second condition. the shorter system prompt lacks that section entirely, so changing the field there has no effect. if you rely on those instructions, set `CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT` to `0` in your environment. that selects the full prompt on any model. [1]

## why is my custom style missing or ignoring my edits?

**switching to a style takes one message. creating or editing its file in the terminal takes a restart.** [1]

if a restart didn’t help, look for the symptom that matches.

- **the file name appears instead of `handoff`.** an error in the yaml header can make claude code ignore every field. a misspelled field alone gets no warning. [1]
- **the name looks right, but the instructions are wrong.** look for another style with the same name between your working folder and the repository root. since v2.1.178, the closest project folder wins. [1] [3]
- **a plugin keeps choosing the style.** look for `force-for-plugin: true` in its style file. if several plugins request this, claude code uses the first one it loads. [1]

from v2.1.327, you can see broken output style files by typing this at the claude code prompt. [3]

```
/status
```

to see the exact yaml error, launch claude code from your shell with debugging on. [1]

```
claude --debug
```

## when should i use CLAUDE.md or a skill instead?

**put project facts in `CLAUDE.md` and instructions for a particular job in a skill.** [1]

suppose you’re working on a checkout form.

- **project memory.** put the location of the payment tests in `CLAUDE.md`. those [project instructions](https://dusk.bot/guides/claude-code-memory) stay available whichever style you choose. [1]
- **skill.** put your refund review procedure in a [claude skill](https://dusk.bot/guides/claude-skills). claude loads it when you ask for it or the task matches. [1]
- **output style.** ask claude to put any decision you need to make at the top of every reply. [1]

if you need to format a file after every edit or block a command, use a hook. claude code runs the hook itself. an output style gives claude instructions it can miss. [1] the [guide to claude code rules](https://dusk.bot/guides/claude-code-rules) covers which controls can stop an edit.

## questions

### why does concise still give me long answers?

claude aims for one to three sentences on simple questions. ask for a detailed explanation and it gives you one. it also keeps error reports, failing test output, security warnings and confirmations for destructive actions in full. [1]

### what do i do when claude stops at `Learn by Doing`?

in **learning**, write the missing code where claude left a comment and tell claude you’re done. claude gives you one `Insight` about your code and continues the task. switch to **explanatory** if you want the explanations without the coding exercise. [1]

### does proactive skip permission prompts?

no. your permission mode still decides which tools can run without asking. **proactive** also tells claude to ask you in the conversation before deleting data or changing a shared or production system. that request is separate from a tool permission prompt. [1]

### can i change the output style from my phone?

yes. in v2.1.269 or later, use `/output-style` through [remote control on your phone](https://dusk.bot/claude-code-from-your-phone). you can list and select built-in styles there. custom styles aren’t available through remote control. [1] if the session refuses the command, v2.1.340 fixed that problem in remote control and cloud sessions. [3]

## sources

1. [claude code output styles and custom style files](https://code.claude.com/docs/en/output-styles), checked 29 december 2026
2. [claude code commands and version requirements](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [claude code changelog and output style changes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
4. [claude code settings reference](https://code.claude.com/docs/en/settings-reference), checked 29 december 2026

## read next

- [**which claude code environment variables do i need?** one variable can change who pays.](https://dusk.bot/guides/claude-code-environment-variables)
- [**how do i stop claude code asking for permission every time?** run the tests. ask before a push.](https://dusk.bot/guides/claude-code-permissions)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
