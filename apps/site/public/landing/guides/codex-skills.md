---
title: "Create a Codex skill from a prompt you keep retyping"
description: "Copy a complete SKILL.md for release notes, choose the right Codex skills folder and fix a skill that Codex keeps skipping."
url: https://dusk.bot/guides/codex-skills
---

# how to make a codex skill and call it by name

a codex skill saves the instructions you keep typing for one task. [2] type `$skill-creator` in codex to draft one. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/codex-skills#how-made)

for personal use, create `~/.agents/skills/write-release-notes/SKILL.md` with `name` and `description` at the top. [6] [1] to share it, use `.agents/skills` at the project root. [1] in the codex terminal, type `$` to mention the skill or pick it from the `/skills` menu. [1]

## do you need a skill, a rule or a tool?

| use | when you need | an example from release day |
| --- | --- | --- |
| skill [1] [2] | a set of steps for a particular task | turn rough change notes into a draft for customers |
| `AGENTS.md` [6] | instructions that apply every time codex works in the project | tell codex which tests to run after changing code |
| plugin [2] [3] | a package other people can install | give the team the writing skill and its issue tracker connection together |
| mcp [6] | access to another system through the model context protocol | read the original issues in linear to see what changed |
| hook [3] [4] | a command that runs when a configured event occurs | run a validation script at that point in the codex session |

see also: [claude skills](https://dusk.bot/guides/claude-skills), [codex in vs code](https://dusk.bot/guides/codex-vs-code)

## a complete release notes skill to paste

**save the editing rules once. next time, paste only what changed.**

create a folder called `write-release-notes` inside `~/.agents/skills` and save the following as a new `SKILL.md` file. the part between the two lines of dashes identifies the skill. the rest tells codex how to write the draft. [1]

```
---
name: write-release-notes
description: Draft customer release notes from a change list. Skip release planning and code reviews.
---

Use only the change list in the request. Ask for it if missing.

1. Keep shipped changes that customers will notice. Leave out internal cleanup and future plans.
2. Combine entries about the same change. Write one bullet per change, starting with what customers can now do or what stopped breaking.
3. Put the bullets under "release notes". Omit this heading if nothing qualifies.
4. If you can't tell whether something shipped, ask about it under "questions for the author". Keep it out of the draft.

Return the draft in chat. Don't edit files or publish it.
```

prefer to describe your own routine? enter this in codex to start the built-in skill creator. [1]

```
$skill-creator
```

give it an example of what you start with and what you want back. tell it when to skip the task. the creator defaults to instructions alone, so you can leave scripts out of a writing job. [1] [2]

## which codex skills folder should i use?

**put the skill where everyone who needs it can find it.**

- **for you**, use `$HOME/.agents/skills` across projects. [1]
- **for a project**, use `$REPO_ROOT/.agents/skills` at the top of the git repository. put a skill under a particular module's `.agents/skills` folder if it belongs there alone. [1]
- **for an admin**, use `/etc/codex/skills` to share skills across a machine or container. [1]

codex starts in your working directory and looks for `.agents/skills` in every folder on the way up to the repository root. [1]

say your project is `shop` and you launch codex inside `shop/apps/web` for the day. here's the search path for project skills.

```
shop/apps/web/.agents/skills
shop/apps/.agents/skills
shop/.agents/skills
```

start in `shop` instead and the walk never reaches the web folder. move a shared skill to the project root if you need it from both places. [1]

## how to call your skill by name

**pick the skill yourself first. that lets you judge the instructions separately from how codex finds them.**

in the codex terminal or editor extension, type `$` and select `write-release-notes` from the list. in the terminal you can also open `/skills` and choose the skill for your next request. [1] [4]

try this sample request with the skill selected.

```
write release notes from these changes.
- fixed blank pdf exports.
- exported pdfs now show the report instead of a blank page.
- shipped the option to rename saved reports.
- scheduled exports are planned for next week.
```

here's how to count the bullets the draft should contain.

```
4 entries
- 1 duplicate fix
- 1 planned feature
= 2 release note bullets
```

if scheduled exports appear in the draft, tighten the instruction about what qualifies as shipped. if the draft looks right, try the same request without selecting the skill. then try a nearby task it should skip, such as reviewing the export code. [1] [2]

## how does codex choose a skill automatically?

**put the job in the skill's name.**

codex can choose a skill when its name matches your request. [1] since codex cli 0.176.0, the model's initial list contains only skill names and locations by default. codex reads the full instructions once it picks a skill. [1]

that's why `write-release-notes` gives codex a better clue than `release` alone. the cli skill picker shows the required `description` only if the skill has no `short_description` under `interface` in its `agents/openai.yaml` file. [1]

descriptions count toward the same limit as names and locations. including them can push skills off the initial list. [1]

to give the model descriptions up front again, add this setting under `[features]` in your [codex configuration file](https://dusk.bot/guides/codex-config-toml) and restart codex. [1]

```
[features]
omit_skill_descriptions = false
```

a rule you want followed on every task belongs in [your project's AGENTS.md file](https://dusk.bot/guides/codex-agents-md). codex reads that guidance before it starts work. [6]

## how to install a skill someone else wrote

**read the instructions and any scripts before you let a new skill work on your project.**

look at the repository owner and the exact folder you're getting. read the `SKILL.md` file, then look inside `scripts/` for code codex could run. [1] [6]

an `agents/openai.yaml` file can list mcp servers the skill needs. by default, codex can prompt you to install missing ones. review the server names and urls before you agree. [5] [6]

here's openai's example for installing the curated linear skill. enter it at the codex prompt. [1]

```
$skill-installer linear
```

you can also ask `$skill-installer` to download a skill from another repository. point it to the one you reviewed. [1]

the first time you run a new skill on your project, open `/permissions` in the terminal and choose **read only** so you can review any edits it proposes. [4]

for a plugin, open `/plugins` in the terminal, choose a marketplace tab and inspect the package before installing. start a new session to use its skills. [3] [4]

review any bundled commands in the `/hooks` menu before trusting them. if the plugin uses an [mcp connection](https://dusk.bot/guides/codex-mcp), look at which account it connects and what it can do. the outside service's privacy terms apply to data sent through it. [3] [4]

## how to turn off one skill without deleting it

**use the full file path if you want to disable one particular copy.**

two skills can share a name. codex keeps their instructions separate and can show both in the picker. [1]

add this entry to `~/.codex/config.toml` and replace the example path with the absolute path to the file you want to disable. [1] [5]

```
[[skills.config]]
path = "/path/to/skill/SKILL.md"
enabled = false
```

to disable every copy with the same name, use `name` in place of `path` and give it the exact skill name. use one selector per entry. if several entries match, the last one wins. [1]

restart codex after changing the configuration. [1]

## why isn't my codex skill showing up?

**start with the folder codex is using, then look at the file.**

1. **wrong directory.** run `/pwd` in the terminal to see where you are. make sure the project skill sits on the path back to the repository root. [4] [1]
2. **incomplete file.** look for a folder containing `SKILL.md` with both required fields. a description is still required even when the initial list leaves it out. [1]
3. **old copy.** codex normally notices local changes automatically. restart it if an edit or installation hasn't appeared. [1]
4. **disabled skill.** look for a matching name or path in your settings. if it came with a plugin, confirm the plugin is enabled and start a new session. [5] [3]

if the skill appears in the picker but codex overlooks it, open `/warnings` to look for a shortened skill list. [4] [1]

openai gives a space limit for that list, with no fixed number of skills. by default it gets up to 2% of the model's context window, the text it can hold at once. [5] if codex doesn't know the window size, the limit is 8,000 characters. [1]

codex shortens descriptions first, then leaves out skills if needed. that limit doesn't apply to the instructions it reads after choosing one. [1]

to give the list more room, set `skills.max_context_tokens` in `~/.codex/config.toml` to a higher value, up to 10,000 tokens. [1] [5] restart codex after changing the configuration. [1]

## questions

### can i make a codex skill run only when i ask?

yes. set `allow_implicit_invocation: false` under `policy` in the skill's `agents/openai.yaml` file. you can still select it with a `$` mention. automatic selection is on by default. [1]

### why are the codex skill creator and installer missing?

openai bundles both with codex and enables them by default. a trusted project can turn off all bundled skills. look in the project's `.codex/config.toml` file for `[skills.bundled]` with `enabled = false` beneath it. [1] [5]

### can i use codex skills in my code editor?

yes. the codex editor extension supports standalone skills. it doesn't support plugins. use the chatgpt desktop app or codex terminal for skills distributed inside a plugin. [1] [3]

### do i need to copy a skill into every project?

no. keep a personal skill in `~/.agents/skills` to use it across repositories. codex also follows symbolic links, which let a skill folder point to a copy stored elsewhere. [1] [6]

## sources

1. [openai on building and using codex skills](https://learn.chatgpt.com/docs/build-skills), checked 29 december 2026
2. [openai on skills and plugins](https://learn.chatgpt.com/docs/skills-and-plugins), checked 29 december 2026
3. [openai on installing plugins and reviewing permissions](https://learn.chatgpt.com/docs/plugins), checked 29 december 2026
4. [openai on codex terminal commands](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
5. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
6. [openai on project instructions and customization](https://learn.chatgpt.com/docs/customization/overview), checked 29 december 2026

## read next

- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**antigravity vs codex** start with the plan you already pay for.](https://dusk.bot/vs/antigravity-vs-codex)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**what's the best ai for programming?** count the fixes you have to make.](https://dusk.bot/guides/best-ai-for-programming)
- [**claude.md vs agents.md** one set of rules, no symlink needed.](https://dusk.bot/guides/claude-md-vs-agents-md)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
