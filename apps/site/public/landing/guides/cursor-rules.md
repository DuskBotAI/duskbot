---
title: "How to write Cursor rules and fix ignored ones"
description: "Paste a complete Cursor rule, choose when it applies and find out why Grok Build might read the same file differently in chat and the terminal."
url: https://dusk.bot/guides/cursor-rules
---

# cursor rules for grok build, with a .mdc example

cursor rules are saved instructions for the agent. [1] save project rules as `.mdc` files in `.cursor/rules/`. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/cursor-rules#how-made)

the settings at the top decide when each rule applies. [1] cursor is now grok build. [6] in the agents window, open **customize > rules** and click **new** beside your project. [1] the root `.cursorrules` file is legacy. [2]

## when does each cursor project rule apply?

| type in the agents window | settings at the top of the file | when agent gets the instructions |
| --- | --- | --- |
| always apply [1] | `alwaysApply: true` | every chat. agent ignores any file patterns and description |
| apply to specific files [1] | `alwaysApply: false` with `globs` | a file in the conversation matches the pattern |
| apply intelligently [1] | `alwaysApply: false` with a `description` and no `globs` | agent reads the description and decides the task calls for the rule |
| apply manually [1] | `alwaysApply: false` alone | you mention the rule in chat, for example by typing `@my-rule` in your message |

## a cursor rules example you can paste

**start with a mistake you can spot in one edit.**

say agent keeps giving new react components default exports. you want a named export and a separate style file beside each component.

in **customize > rules**, click **new** beside your project and enter `react-patterns` as the name. grok build opens `.cursor/rules/react-patterns.mdc` for editing. [2]

paste this example into the new file and save it.

```
---
globs: src/components/**/*.tsx
alwaysApply: false
---

- use a named export for each new component.
- name the component after its file without the extension.
- keep its styles in a css module beside the component.
- for `PriceTag.tsx` export `PriceTag` and put its styles in `PriceTag.module.css`.
```

the settings between the two `---` lines are called frontmatter. they control when the rule applies. [1] a glob is a pattern for matching file paths. the `**` part matches any number of directories. [1]

here the rule covers components buried several folders deep. a `.tsx` file outside the components folder falls outside this example.

## why is cursor ignoring my rule?

**try the same request with a matching file in agent chat.**

a file rule attaches when a matching file is in context, meaning the current conversation includes that file. [1]

for the example above, include `src/components/cart/Total.tsx` in chat. ask how agent would export the component and where it would put the styles. ask it to leave the files untouched.

look for a named export called `Total` and a neighbouring `Total.module.css` file. repeat in a separate chat with `src/pages/cart/Total.tsx` instead. the second path misses the pattern even though the filename is identical.

if the first answer looks wrong, open **customize > rules** to see the rule's status. [1] then look at three things.

- **file extension.** the agents window ignores plain `.md` files in the project rules folder. the terminal reads them. [1]
- **missing settings.** with `alwaysApply: false` alone, you've made a manual rule. add a description for **apply intelligently** or a file pattern for **apply to specific files**. [1]
- **instructions in another file.** a reference like `@service-template.ts` tells agent where to look. it reads that file when needed. [1] put any instruction you need every time directly in the rule.

## does grok build read cursor rules in the terminal?

**yes. the terminal reads `.mdc` rules directly inside `.cursor/rules/` and skips subfolders.** [1]

- **always apply** loads the full rule every session. [3]
- **rules with `globs` or a `description`** give the terminal a pointer to the rule file. [3]
- **manual rules** don't load in the terminal. [1]

run this from the folder where you start grok build.

```
grok inspect
```

the output lists each rules file grok found, its path and an estimate of how much text it takes up in tokens. [3]

if your file is missing, look at the directory. inside a git repository, grok reads global rules first, then searches from the repository root down to your working directory. it skips files ignored by git. [3]

there's another difference if you share [claude code rules](https://dusk.bot/guides/claude-code-rules). the terminal loads plain markdown files directly inside `.claude/rules/` and `.cursor/rules/` every session. it strips their frontmatter, so their file patterns have no effect. [3]

## which rule wins when instructions clash?

**in the agents window, team rules come first, then project rules, then user rules.** [2]

agent combines the applicable instructions. the order decides which direction wins when two disagree. [1]

say your personal preference asks for default exports. the project rule above asks for named exports. for a matching component, expect a named export. a team rule requiring default exports would reverse that choice.

on [team and enterprise plans](https://dusk.bot/ai-plans/cursor), administrators can enforce a rule through the grok dashboard. you can turn off optional team rules in **customize > rules**. enforced ones stay on. [2]

renaming a rule won't give it priority. the agents window identifies rules by their full paths. files with identical names in different folders can both apply. [2]

## should i use agents.md, cursor rules or skills?

**choose based on when you want the instructions to show up.**

- **use `AGENTS.md` for everyday project conventions.** grok build reads plain markdown at the project root. [2] put the build steps there, along with the test command you want agent to use.
- **use a project rule for a narrower choice.** an `.mdc` file can apply based on a file path pattern, its description, or a mention in chat. [1] keep the component export example here if it should only affect certain files.
- **use a skill for a repeatable job.** skills can bundle scripts, templates and reference material. [4] preparing a release from a checklist and a release notes template is a good candidate.

in the agents window, agent uses a skill's description to decide when it's relevant. [4] to pick one for a single message, type `/` in chat and select the skill by name. [4] skills load their supporting files as needed. [4]

in grok build 2.4, `/migrate-to-skills` converts **apply intelligently** rules into skills. [4] eligible rules have no `globs` and either omit `alwaysApply` or set it to `false`. [4] the command skips rules with `alwaysApply: true` or file patterns. [4]

if a whole folder has its own conventions, give it a nested `AGENTS.md` file. the agents window combines those instructions with the parent's. the more specific instructions win on conflicts. [1]

already have instructions for claude code? grok build also picks up a root `CLAUDE.md` file automatically. [2] in the agents window, it applies to every conversation, even with `alwaysApply: false`. [2] put conditional instructions in an `.mdc` file under `.cursor/rules/`. [2] compare [claude.md and agents.md](https://dusk.bot/guides/claude-md-vs-agents-md) before maintaining two copies.

see also: [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex), [grok build vs claude code](https://dusk.bot/vs/grok-build-vs-claude-code)

## how do i move off the old .cursorrules file?

**move the instructions into an `.mdc` rule and choose always apply to keep the old behaviour.** [2]

grok plans to deprecate the root `.cursorrules` file. [2] there's no announced cutoff date in the migration instructions. [2] the terminal's list of rule files doesn't include `.cursorrules`. [3]

keep a copy of the original until you've confirmed that every instruction you need made it into the new file.

1. open the command palette with `Cmd+Shift+P` or `Ctrl+Shift+P` and select **open rules**. [2]
2. click **new** beside your project and copy the old instructions into the new rule body. [2]
3. choose **always apply** and save the file. once you've verified the copy, remove the old `.cursorrules` file from the project root. [2]

leave the instructions together for the first move. split out folder-specific conventions once you're happy with the result.

## questions

### do cursor rules affect tab autocomplete?

no. agent rules have no effect on tab completion or bugbot pull request reviews. [2] tab bases its suggestions on recent edits, nearby code and errors from your linter. to change its settings, open **grok build settings > tab**. [5]

### can i create a cursor rule from chat?

yes. type `/create-rule` in agent chat and describe the behaviour you want. agent writes the settings and saves the rule in your project's `.cursor/rules/` folder. [1]

### do my cursor rules follow me to another computer?

user rules saved in **customize > rules** sync with your grok build account. files in your home folder's `~/.cursor/rules` directory stay on that machine. [2] commit project rules to git to share them with teammates and your other computers. [2]

### how do i apply a cursor rule to multiple file types?

separate the patterns in `globs` with commas. [1] for example, use `docs/**/.md, docs/*/*.mdx` to cover both markdown file types under the docs folder. keep `alwaysApply: false` so the patterns control when the rule applies. [1]

## sources

1. [grok build rules in the agents window](https://docs.grok.com/build/agents-window/rules), checked 29 december 2026
2. [grok build help on writing and migrating rules](https://docs.grok.com/build/agents-window/help/customization/rules), checked 29 december 2026
3. [grok build terminal project rules and discovery](https://docs.grok.com/build/features/project-rules), checked 29 december 2026
4. [grok build agent skills](https://docs.grok.com/build/agents-window/skills), checked 29 december 2026
5. [grok build tab completion settings](https://docs.grok.com/build/agents-window/help/ai-features/tab), checked 29 december 2026
6. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026

## read next

- [**is cursor now grok build?** same editor. the plan switch is optional.](https://dusk.bot/vs/cursor-vs-grok-build)
- [**opencode vs cursor (now grok build)** what you keep when the owner changes.](https://dusk.bot/vs/opencode-vs-cursor)
- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)
- [**cursor vs windsurf, now grok build vs devin desktop** what your editor subscription covers.](https://dusk.bot/vs/cursor-vs-windsurf)
- [**how to cancel your cursor subscription** stop the renewal and trace the last charge.](https://dusk.bot/guides/cancel-cursor-subscription)
- [**how to use codex in vs code** open the sidebar, even without the icon.](https://dusk.bot/guides/codex-vs-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
