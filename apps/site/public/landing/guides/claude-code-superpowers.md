---
title: "Claude Code Superpowers plugin setup and first task"
description: "Compare Superpowers with Claude Code’s plan mode. Install it in one repository, run a skill by hand and find out why a skill didn’t start."
url: https://dusk.bot/guides/claude-code-superpowers
---

# should i use superpowers in claude code?

superpowers is a third-party claude code plugin by jesse vincent and the team at prime radiant. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-superpowers#how-made)

its skills guide claude through design questions, planning, test-first coding and review. [1] it can run code without asking. [2] to try it in one repository, review `superpowers` under `/plugin` → `Discover` and choose local scope. [3]

## should i use superpowers or claude code’s plan mode?

use [plan mode](https://dusk.bot/guides/claude-code-plan-mode) if you want to review a proposal before claude edits files. choose superpowers if you also want a routine for writing and reviewing the code. [5] [1]

plan mode controls permissions. superpowers gives claude instructions it can follow across different permission modes. [4] [5]

| what you need | plain plan mode | superpowers |
| --- | --- | --- |
| a starting point [5] [1] | start claude code with `--permission-mode plan` | describe the job. claude looks for a skill that fits |
| help deciding what to build [7] [6] | claude can ask about unclear requirements before drafting a plan | `brainstorming` draws out what you want and gives you a chance to correct it |
| control over file edits [5] [4] [1] | claude usually needs approval to edit through its file tools. shell commands can still change files | the design approval guides claude’s work. plugin hooks run with your own permissions |
| a say in the plan [5] [1] | press Ctrl+G to edit the proposal or choose `No, keep planning` | approve the design first. `writing-plans` then lists the files and verification steps for each task |
| a separate copy of the project [8] [1] | start a separate git worktree yourself if you want one | `using-git-worktrees` sets up a separate branch and runs the tests before work starts |
| a test for the new behaviour [8] [1] | ask claude to include the test in its plan and run it during implementation | `test-driven-development` calls for a failing test before claude writes the fix |
| review as work progresses [5] [1] | choose `Yes, manually approve edits` to review individual edits | choose a review after each subagent task or one branch review after working in the same session |
| a small fix you can describe exactly [5] [6] | start in your usual mode and give claude the exact change | from v7.1.0, you can approve the whole fix in chat and skip the written plan |

see also: [codex in claude code](https://dusk.bot/guides/codex-plugin-for-claude-code), [frontend design skill](https://dusk.bot/guides/claude-code-frontend-design-skill)

## how do i install superpowers in claude code?

**start with local scope to keep superpowers in one repository.** anthropic runs the official marketplace. the plugin comes from `obra/superpowers`. [1] [2]

anthropic’s listing shows 15 skills and a `SessionStart` hook in superpowers v7.1.0. [2] the hook loads instructions about choosing skills when a session starts. [12] hooks run outside the [claude code sandbox](https://dusk.bot/guides/claude-code-sandbox) with your access to files and shell commands. [4]

1. in a claude code terminal session, type `/plugin` and open **discover**. [3]
2. search for `superpowers` and press Enter. look for `claude-plugins-official` in the **marketplace** row. [3]
3. read **will install**. choose **view on github** and inspect `hooks/hooks.json` before you accept. [4]
4. choose **install for you, in this repo only (local scope)**. claude code saves that choice in `.claude/settings.local.json`. [3]

if you want superpowers in every project on this machine, the maker’s readme gives this command for the official marketplace. [1] **from claude code v2.1.339, it installs without confirmation.** review the source first. type it inside claude code. [3]

```
/plugin install superpowers@claude-plugins-official
```

prefer your shell? after reviewing the plugin, run this from the project folder to limit the installation to that repository. the official marketplace comes with your first interactive terminal session. [3]

```
claude plugin install superpowers@claude-plugins-official --scope local
```

## what changes when i ask claude to build a feature?

**superpowers asks you to settle decisions that would change the code.** its skills can start from an ordinary request. [1] the test-first skill tells claude to delete implementation code it wrote before the test. [1] save any work you want to keep before letting it edit.

suppose you type this at the claude code prompt.

```
add a csv export to the orders page
```

should the file include the orders on screen or every order matching the current filters? the answer changes both the export and the test.

1. **agree on the design.** `brainstorming` asks about the missing decision. you can ask for every matching order, including those on later pages. [1]
2. **review the tasks.** `writing-plans` names the files to change and how to verify each task. look for a test that covers more than one page. [1]
3. **choose who writes the code.** superpowers prepares a git worktree. you can keep the work in this session or give each task to a fresh [subagent](https://dusk.bot/guides/claude-code-subagents). [1]
4. **watch the test fail first.** claude writes the smallest change that makes it pass, then cleans up the code. [1] [2]
5. **review the branch.** the reviewer compares the work with the plan. after the tests pass, you can keep the branch, merge it or open a pull request. [1]

## how do i run one superpowers skill by hand?

**type the plugin name, a colon and the skill name after `/`.** claude code lists plugin skills in that form. [3] you can put the request on the same line. [10]

for example, type this inside claude code to talk through the export before deciding what to build.

```
/superpowers:brainstorming help me decide which orders the csv export should include
```

superpowers v7.1.0 treats an explicit request to brainstorm differently. it waits for your answer to its question. when brainstorming starts automatically, claude can offer a design alongside the question. [6]

for a broken export, choose `systematic-debugging` instead. that skill asks claude to find the cause before proposing a fix. [2] the [guide to claude skills](https://dusk.bot/guides/claude-skills) explains how to call a skill you’ve added yourself.

## when is superpowers too much?

**skip it for a spelling correction or a change you can describe down to the line.** the extra questions and tokens buy little when you already know the answer.

superpowers v7.1.0 has a shorter route for small fixes. if claude can show the entire edit in one message, approve it there. you can skip the design document and the plan. [6]

even when no skill runs, its name and description take up space in claude’s context. [11] to see the estimate for your installation, run this in your shell. claude code added the command in v2.1.139. [7]

```
claude plugin details superpowers
```

read `Always-on` for the tokens the plugin adds to each session. the `on-invoke` column estimates the extra instructions each skill loads when it runs. [11] neither figure tells you how many tokens claude will spend coding.

if you want a proposal without the extra skills, disable superpowers and start claude code in plan mode from your shell. [5]

```
claude --permission-mode plan
```

## why isn’t superpowers working in claude code?

**first find out whether claude code loaded the plugin.** in your shell, list the installed plugins and look for the `Version`, `Scope` and `Status` lines under `superpowers`. [3]

```
claude plugin list
```

- **missing in another project.** a local installation applies to one repository. return to that folder or install at user scope after reviewing the plugin. [3]
- **installed but off.** inside claude code, open `/plugin` → **installed** → `superpowers`. choose **enable plugin** if you trust the hook. [3] [4]
- **part of the plugin didn’t load.** open `/plugin` → **errors** for the reason. the [claude code plugins guide](https://dusk.bot/guides/claude-code-plugins) covers the install and loading steps. [3]

if the install summary asks for a reload, claude code runs `/reload-plugins` for you when the panel closes. [3] the command arrived in v2.1.69. [7]

if reloading would invalidate the prompt cache, claude code warns you and leaves superpowers pending. **forcing a reload costs one uncached request.** to activate superpowers anyway, type this inside claude code. [3]

```
/reload-plugins --force
```

type `/` and look for `/superpowers:brainstorming`. [3] if the skill appears but claude ignored the plan, ask for a diagnosis at the same prompt. `diagnosing-superpowers` reads the transcript and points to the lines that explain what happened. [1]

```
figure out what went wrong with superpowers in this session
```

## how do i turn off superpowers or remove it?

**disable it first if you might want it back.** inside claude code, open `/plugin` → **installed** → `superpowers` → **disable plugin**. [3]

if your team enabled it for the project, you can turn it off for yourself. run this in your shell from the repository. the local setting takes priority over the shared one. [9]

```
claude plugin disable superpowers@claude-plugins-official --scope local
```

**removing the last installation normally deletes the plugin’s saved options, secrets and data directory.** `--keep-data` preserves the directory. save any options you need separately. [9]

for a local installation from the official marketplace, run this in your shell. replace `local` with `user` if you used the all-projects shortcut. [3] [9]

```
claude plugin uninstall superpowers@claude-plugins-official --scope local --keep-data
```

restart open claude code sessions. they can still run the old copy after you uninstall it. [4]

## questions

### do i need to add the obra superpowers marketplace?

no. the official marketplace already carries superpowers. the maker also runs a separate marketplace with related plugins. [1]

if you want that catalogue, review its source and the plugin first. the second command can install across your projects without confirmation on claude code v2.1.339 and later. [4] [3] type these lines inside claude code instead of using the official marketplace command. [1]

```
/plugin marketplace add obra/superpowers-marketplace
/plugin install superpowers@superpowers-marketplace
```

### what does superpowers send to prime radiant?

the optional visual companion for brainstorming loads a logo from prime radiant’s website by default. the request includes your superpowers version. the maker says it leaves out your project, prompt and coding agent. it doesn’t report your clicks. [1]

to stop that request, set this variable in bash or zsh before starting claude code from the same shell. [1]

```
export SUPERPOWERS_DISABLE_TELEMETRY=true
```

superpowers also honours `DISABLE_TELEMETRY` and `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`. [1]

### do i need to install superpowers again in vs code?

no, if you installed it at user scope on the same computer. the terminal, local desktop sessions and vs code share those settings. in the claude code panel in vs code, type `/plugins` and open **manage plugins** → **plugins** to find it. [3]

a local or user installation on your computer doesn’t carry over to a cloud session. [3]

### what licence does superpowers use?

superpowers uses the mit licence. you can use, modify and distribute the software. include the copyright and permission notices when you distribute copies or substantial portions of it. [13]

## sources

1. [superpowers installation, workflow and telemetry](https://github.com/obra/superpowers), checked 29 december 2026
2. [superpowers in anthropic’s plugin marketplace](https://claude.com/marketplace/plugins/superpowers), checked 29 december 2026
3. [installing and managing claude code plugins](https://code.claude.com/docs/en/plugins/install), checked 29 december 2026
4. [plugin permissions and source review](https://code.claude.com/docs/en/plugins/security), checked 29 december 2026
5. [claude code plan mode and approval options](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
6. [superpowers v7.1.0 changes to brainstorming and small fixes](https://github.com/obra/superpowers/releases/tag/v7.1.0), checked 29 december 2026
7. [claude code command and behaviour changes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
8. [planning, testing and worktrees in claude code](https://code.claude.com/docs/en/common-workflows), checked 29 december 2026
9. [plugin commands and what an uninstall keeps](https://code.claude.com/docs/en/plugins/cli-reference), checked 29 december 2026
10. [calling claude code skills with arguments](https://code.claude.com/docs/en/skills), checked 29 december 2026
11. [estimating a plugin’s token cost](https://code.claude.com/docs/en/plugins/measure), checked 29 december 2026
12. [the superpowers session startup script](https://github.com/obra/superpowers/blob/main/hooks/session-start), checked 29 december 2026
13. [superpowers mit licence](https://github.com/obra/superpowers/blob/main/LICENSE), checked 29 december 2026

## read next

- [**how do i use claude code game studios on my own?** play the first level before you plan the rest.](https://dusk.bot/guides/claude-code-game-studios)
- [**how do i run /insights in claude code?** find the mistakes you keep correcting.](https://dusk.bot/guides/claude-code-insights)
- [**how do i enable lsp in claude code?** find the code behind the name.](https://dusk.bot/guides/claude-code-lsp)
- [**what does /simplify do in claude code?** clean up the code. review the edits.](https://dusk.bot/guides/claude-code-simplify)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)
- [**what is oh my claude code, and do i need it?** keep your own project instructions.](https://dusk.bot/guides/oh-my-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
