---
title: "Claude Code templates from aitmpl and 3 files to copy"
description: "See what the aitmpl installer writes, or copy a Claude Code project template with instructions, file permissions and a review skill."
url: https://dusk.bot/guides/claude-code-templates
---

# should i use aitmpl or make my own claude code template?

claude code templates can mean the third-party catalog at [aitmpl.com](https://www.aitmpl.com/) or a set of starter files for your project. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-templates#how-made)

browse [davila7/claude-code-templates](https://github.com/davila7/claude-code-templates) on github for ready-made components, or copy the three files below for project instructions, permissions and a review command. [2] [3]

## which claude code template do i need?

choose by when you want claude to use the instructions. the location of your tests matters every session. a procedure for reviewing those tests can wait until you need it. [3] [4]

these paths start at the top of your project. file locations from anthropic’s docs, read 29 december 2026.

| what you want | where it goes | how it works |
| --- | --- | --- |
| explain how the project works [3] | `CLAUDE.md` | claude reads your conventions and common commands at the start of each session |
| keep a project preference to yourself [3] | `CLAUDE.local.md` | claude reads it alongside the shared instructions. add it to `.gitignore` yourself |
| give instructions for certain files [3] | `.claude/rules/tests.md` | add `paths` at the top to load the rule when claude works on matching files |
| repeat a review on request [3] [4] | `.claude/skills/review-shipping/SKILL.md` | type `/review-shipping` to run the instructions. the folder can also hold examples and scripts |
| allow or deny a tool call [3] [5] | `.claude/settings.json` | claude code applies the `permissions` rules to matching calls |
| keep personal settings for one project [3] | `.claude/settings.local.json` | your choice wins over the project for most single values. permission lists can combine |
| run a script before a tool call [3] [5] | `.claude/settings.json` | a `PreToolUse` hook runs the script when the tool matches |
| give a reviewer its own tools [3] | `.claude/agents/reviewer.md` | the subagent gets its own instructions, tool access and context window |
| connect the project to an outside service [3] | `.mcp.json` | interactive sessions load the project’s mcp servers once you approve them |

see also: [claude code game studios](https://dusk.bot/guides/claude-code-game-studios), [claude.md vs agents.md](https://dusk.bot/guides/claude-md-vs-agents-md)

## how do i install a template from aitmpl?

**open the component on aitmpl.com and read its files before running the install command.** the catalog shows a preview of every file the component writes. [2]

daniel avila and contributors maintain the project under the mit license. individual components keep their original licenses and credits. [1] [2]

the catalog’s **templates** category has a `CLAUDE.md` starting point for each language it lists. you can also pick individual skills, agents, commands, hooks, settings, mcp servers and plugins. [1]

for example, search for `frontend-design` on aitmpl.com. open the skill under `creative-design` and read `SKILL.md` and any scripts it calls. compare the package name in the install command with `claude-code-templates` in the github readme. [2]

`npx` runs a third-party installer. it writes files into your project and merges existing configuration. [1] start in a spare copy without credentials. keep the confirmation prompt so you can review your choice.

in your shell, from the project root, open the interactive catalog. you don’t need a global install. [2]

```
npx claude-code-templates@latest
```

if you already picked the frontend design skill, use this command in your shell instead. [2]

```
npx claude-code-templates@latest --skill creative-design/frontend-design
```

look under `.claude/skills/` for the new folder. compare its `SKILL.md` and supporting files with the preview before you use the skill. [3] [4]

## what should i put in the project instructions?

**put the facts a new contributor needs in `CLAUDE.md` at the project root.** claude reads that file when a session starts. [3]

suppose you maintain a shop. a discount can take an order below the free shipping threshold. save this example as `CLAUDE.md` and replace the paths and business rule with your own.

```
# shipping

- `src/shipping.ts` calculates shipping in whole cents.
- `README.md` lists the free shipping threshold.
- use the subtotal after discounts to decide who qualifies.
- an order exactly at the threshold qualifies for free shipping.
- put shipping tests in `tests/shipping.test.ts`.
```

keep the rule about discounts here. put the steps for reviewing a change in the skill below. claude loads the body of a skill when it uses it. [4]

if you already have instructions in your home folder, look for conflicting advice there. claude reads both files and can follow either one. [3] the [claude code memory guide](https://dusk.bot/guides/claude-code-memory) explains which instructions belong in each.

## which permissions should i put in the starter?

**start with one read you’re happy to approve and deny reads of your local secrets.** the example lets claude read `README.md` without asking. keep that allowance only if the file can go into a plain text conversation transcript. [3] [5]

save this as `.claude/settings.json` in your editor. if the file already exists, add the entries to its current lists. claude code rejects comments in settings files. [5]

```
{
  "permissions": {
    "allow": [
      "Read(./README.md)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./secrets/**)"
    ]
  }
}
```

the deny rules cover file tools and file commands claude code recognizes. a recursive search from the containing folder can still read a file on the list. [5] keep real credentials out of any project you use to try a template.

also look at your other [claude code settings files](https://dusk.bot/guides/claude-code-settings). claude code usually combines `permissions.allow` lists across files. a short project list can leave broader personal allowances in place. [3]

## how do i turn a review prompt into a slash command?

**save the review in `.claude/skills/review-shipping/SKILL.md` to get a `/review-shipping` command.** the folder sets the command name. [4] the `disable-model-invocation` setting keeps claude from starting the review on its own. [3]

create that file in your editor and paste in the following skill.

```
---
description: review free shipping eligibility after discounts
disable-model-invocation: true
---

review $ARGUMENTS without editing files.
read `README.md` for the free shipping threshold.

compare the project rule with the code for discounted subtotals
one cent below, exactly at and one cent above the threshold.
include a discount that takes an order below the threshold.

for each case, say whether the order should qualify and whether
the code agrees. point to the line that decides eligibility.
name any case missing from `tests/shipping.test.ts`.
```

at the claude code prompt in this project, type the command followed by the file you want to review.

```
/review-shipping src/shipping.ts
```

claude code replaces `$ARGUMENTS` with `src/shipping.ts`. [4] the case exactly at the threshold catches the difference between `>` and `>=`.

if you want the same review in other projects, the [guide to claude skills](https://dusk.bot/guides/claude-skills) covers personal and shared skills.

## what should i remove from a borrowed template?

**strip out permissions and scripts you can’t explain before copying the template into your project.** work on a copy so you can keep your existing settings.

- **project instructions.** replace the author’s build commands, folder names and business rules. move personal preferences into `CLAUDE.local.md` and keep that file out of git. [3]
- **permissions.** remove broad entries from `permissions.allow`. for example, `Bash(npm run *)` pre-approves matching npm scripts beyond the tests you meant to run. [5]
- **skills.** look for `allowed-tools` at the top of `SKILL.md`. a matching rule can let a script run without a permission prompt. leave it out until you’ve read the script. [4]
- **outside services.** remove unfamiliar server entries from `.mcp.json` and marketplaces you don’t use from `extraKnownMarketplaces`. review any `enabledPlugins` entries too. [3] [5]

an installed plugin can run shell commands with your permissions. its hooks and server processes run outside claude code’s sandbox. [6] to inspect a [claude code plugin](https://dusk.bot/guides/claude-code-plugins) before installing it, type this at the claude code prompt. [6]

```
/plugin
```

open **discover** → select the plugin → **will install**. the list can tell you a hook exists without showing its command. choose **open homepage** or **view on github**. read `hooks/hooks.json`, `.mcp.json` and the files in `bin/` before deciding. [6]

## why is my new skill missing or running the wrong instructions?

**list the custom skills claude code loaded in your local terminal session.** the list leaves out bundled skills. [4] type this at the claude code prompt.

```
/skills
```

- **the skill is missing.** look for `SKILL.md` inside a named folder. if you put it in `apps/shop/.claude/skills/`, start claude code in `apps/shop/`. a session at the root normally discovers nested skills when claude reads or edits a file there. the sandbox stops that discovery. [4]
- **the command has a different name.** look for `name` at the top of `SKILL.md`. it can change the name in the slash menu. the folder name also works. [4]
- **the wrong review runs.** a personal skill takes priority over a project skill with the same folder name. an enterprise skill takes priority over both. give your project skill a distinct name. [4]

if an older guide sends you to `--skills-manager`, the templates installer removed that flag in version 1.31.0. [2]

## questions

### why does claude still ask before reading the readme?

project allow rules take effect after you trust the project folder itself. trusting its parent doesn’t count. project deny and ask rules apply even before you trust the folder. [5] review the other allowances in the project before granting trust.

### do i need to convert old slash commands into skills?

no. a file such as `.claude/commands/review-shipping.md` still works. move it to `.claude/skills/review-shipping/SKILL.md` when you want to keep examples or scripts alongside it. you can keep typing `/review-shipping`. [4]

### can i use a personal template in a cloud task?

cloud sessions can’t read the `~/.claude/skills/` folder on your computer. enable the skill for your claude.ai account or commit it to the repository’s `.claude/skills/` folder. desktop scheduled tasks run locally and can read your personal skills. [4]

### can the aitmpl tools show my claude code conversations?

yes. the optional `--chats` dashboard lets you search conversations at `localhost:9876`. the `--analytics` dashboard shows session activity and usage at `localhost:3333`. both listen on `127.0.0.1` only because they serve conversation history. [2] keep those ports private.

## sources

1. [claude code templates catalog, maintainers and installer](https://docs.aitmpl.com/), checked 29 december 2026
2. [claude code templates github readme and install commands](https://github.com/davila7/claude-code-templates), checked 29 december 2026
3. [claude code project files and directory locations](https://code.claude.com/docs/en/claude-directory), checked 29 december 2026
4. [claude code skills, command names and arguments](https://code.claude.com/docs/en/skills), checked 29 december 2026
5. [claude code settings examples and permission limits](https://code.claude.com/docs/en/settings-example), checked 29 december 2026
6. [claude code plugin security and inspection](https://code.claude.com/docs/en/plugins/security), checked 29 december 2026

## read next

- [**how do i use claude code effectively?** make the test fail for the right reason.](https://dusk.bot/guides/claude-code-best-practices)
- [**how do i change the model in claude code?** change the model without losing the chat.](https://dusk.bot/guides/claude-code-change-model)
- [**which claude code environment variables do i need?** one variable can change who pays.](https://dusk.bot/guides/claude-code-environment-variables)
- [**how do i use the frontend design skill in claude code?** give claude a reason to pick that layout.](https://dusk.bot/guides/claude-code-frontend-design-skill)
- [**how do i run /insights in claude code?** find the mistakes you keep correcting.](https://dusk.bot/guides/claude-code-insights)
- [**how do i change the way claude code replies?** shorter replies, same coding work.](https://dusk.bot/guides/claude-code-output-styles)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
