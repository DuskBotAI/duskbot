---
title: "Claude Code /simplify vs the Code Simplifier plugin"
description: "Run Claude Code’s /simplify on one file or a pull request. See what it edits, when to use /code-review, how to track tokens and how to undo changes."
url: https://dusk.bot/guides/claude-code-simplify
---

# what does /simplify do in claude code?

claude code’s built-in `/simplify` runs reviewers in parallel and applies cleanup fixes to your files. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-simplify#how-made)

it skips correctness bugs, so use `/code-review` to find those. [1] commit your work first. at the claude code prompt, type `/simplify` followed by a file path to narrow the review. [1]

## should i use /simplify, /code-review or the code-simplifier plugin?

choose by what you want claude to change. the cleanup reviewers use tokens, and their fixes can change your files. [5] [1] a local bug review works on any plan and counts toward your plan usage or api bill. [2]

commit your work before a background review with `--fix` so you can undo its edits with git. `/rewind` restores only files claude had already edited in your conversation. [2]

| what you want | what to use | what happens |
| --- | --- | --- |
| clean up the code you changed [1] | `/simplify` | a few agents review the changes in parallel and claude applies cleanup fixes |
| clean up one file [1] | `/simplify src/checkout/shipping.ts` | claude directs the cleanup review at that path |
| clean up a pull request [1] | `/simplify` followed by the pull request reference | the pull request becomes the review target |
| find bugs before editing [2] | `/code-review` | claude reports correctness bugs in the conversation |
| find and fix bugs in one directory [2] | `/code-review --fix src/checkout` | claude applies findings to your working tree under your current permission mode |
| improve readability as you work [3] | `code-simplifier` plugin | the agent can work on recent edits without a separate request. you can also name a function |
| read the changes yourself [6] | `/diff` | see claude’s edits alongside your other uncommitted changes |
| confirm the change works in the app [2] | `/verify` | claude runs the app to verify the change |

see also: [codex in claude code](https://dusk.bot/guides/codex-plugin-for-claude-code)

## how do i run /simplify on one file?

**commit the working version first, then put the file path after `/simplify`.** you can also give it a pull request reference. [1]

suppose you changed the shipping calculation and the checkout screen. stage the working changes you want to keep, including their tests. git records those staged changes in the commit. [7]

in your shell, from the project directory, make a local commit.

```
git commit -m "handle free shipping at checkout"
```

the cleanup uses tokens and applies edits. in `auto` mode, claude code can approve actions without asking you. eligible terminal sessions default to `auto` from v2.1.283 unless you choose another mode. [5] [13]

at the claude code prompt, type `/` to open the command menu. start typing `simplify` to filter it. [1] to review the shipping calculation, enter the full line.

```
/simplify src/checkout/shipping.ts
```

for the changed code as a whole, leave off the path. [1]

```
/simplify
```

## what do the reviewers look for?

**each reviewer looks for a different way to simplify the change.** the [claude code subagents](https://dusk.bot/guides/claude-code-subagents) work in parallel. [1]

here’s what each question could mean for the shipping calculation.

- **reuse.** does another part of checkout already have a helper for calculating shipping?
- **simplification.** could an early return for an empty cart remove a level of nesting?
- **efficiency.** does the function look up the same shipping rate for every item?
- **level of abstraction.** does the checkout screen need to know how the carrier calculates its rates?

those questions leave one important issue open. a missing shipping rate and a rate of zero can mean different things. use a test to make sure the cleanup keeps that distinction. for a separate bug review, use `/code-review`. [1]

## how do i see exactly what /simplify changed?

**open the diff, select the cleanup turn and read its edits before running your tests.** the turn view helps when you already had other changes in the same file. [6]

at the claude code prompt, enter the diff command.

```
/diff
```

- **fullscreen terminal.** the panel needs v2.1.287 or later, a git repository and a terminal at least 110 columns wide. click `source` in the panel header. use Up and Down to select the cleanup turn, then press Enter. expand the count line to see test and generated files the panel leaves out. [6]
- **classic terminal.** press Tab to reach `source`. select the turn with the arrow keys and press Enter. select a file and press Enter again to read its changes. [6]

choose `Current` to return to the working tree. [6] if your last commit contains the working version, you can also compare the tracked files against it from your shell. [8]

```
git diff HEAD
```

now run your project’s tests. for the checkout example, include an empty cart, a free shipping rate and a missing rate. keep the cleanup in a separate commit if you accept it. the [claude code best practices guide](https://dusk.bot/guides/claude-code-best-practices) covers giving claude a way to verify its work.

## how do i undo a /simplify edit?

**use git to undo selected edits if you committed before the cleanup.** claude code’s rewind menu can miss changes made by subagents. [11]

if the working version is still your latest commit and you haven’t staged the cleanup, you can restore one change at a time. git added `restore` in v2.23.0. [9] [10]

**copy the file first if it contains other work you need.** git can’t reliably recover edits you discard without ever committing them. [10]

in your shell, run this from the project directory. replace the example path with your file.

```
git restore --patch --source=HEAD --worktree -- src/checkout/shipping.ts
```

git asks which blocks of changes to restore from the last commit. [9] if a block mixes your work with an unwanted cleanup, decline that block and edit it by hand.

**if you didn’t commit**, copy your current files before using rewind. restoring code can also discard your own later edits. [11] at the claude code prompt, open the rewind menu.

```
/rewind
```

select the prompt that started the cleanup, then choose **restore code** to keep the conversation. that option appears when the checkpoint has file changes to restore. read the diff again for edits the checkpoint missed. [11]

## why did /simplify disappear or start looking for bugs?

**claude code changed what `/simplify` does several times in may 2026.** the cleanup command returned in its current form in v2.1.154. [4]

at the claude code prompt, open **settings → status** to see your version. [1]

```
/status
```

- **v2.1.63, 28 february.** anthropic added `/simplify` and `/batch` as bundled commands. [4]
- **v2.1.147, 21 may.** anthropic renamed `/simplify` to `/code-review` and removed the old cleanup behavior. [4]
- **v2.1.152, 27 may.** `/simplify` called `/code-review --fix`, which also looked for bugs. [4]
- **v2.1.154, 28 may.** `/simplify` went back to cleanup and applying fixes. [4]
- **v2.1.328, 19 november.** on most models, `/code-review` narrowed its reports to bugs and violations of `CLAUDE.md` rules. [4]

[update claude code](https://dusk.bot/guides/update-claude-code) if you have the older behavior. on a recent version, look for `disableBundledSkills` or an entry that turns `simplify` off in `skillOverrides`. [12]

if you’re looking in `/skills`, try the `/` command menu instead. the local terminal’s `/skills` list leaves out bundled skills. a personal or project skill with the same name can also replace the bundled one. [12]

see also: [claude design skills](https://dusk.bot/guides/claude-design-skill)

## how many tokens does /simplify use?

**the token count varies with the work.** each reviewer sends its own requests on top of your main conversation. [5] a cleanup can use tokens even when you keep none of the edits.

for an estimate, run this at the claude code prompt immediately before and after the cleanup. let other work finish first.

```
/usage
```

under `Session`, compare the token counts for each model. the difference includes any other requests during that interval. [5]

on pro, max, ultra, team and enterprise, the usage breakdown also shows the share that went to skills and subagents. press d for the last day or w for the last week. those figures cover local activity on this machine. [5]

the `Estimated cost` figure is meant for api users. on pro, max and ultra, it isn’t your bill. [5] for a small rename you can read in one glance, skip the cleanup review.

## questions

### do i need to install the code-simplifier plugin?

no. `/simplify` comes with claude code. [1] the separate `code-simplifier` plugin adds an agent that focuses on recently modified code. it can improve names, reduce nesting and replace nested ternaries with clearer conditions. [3]

choose the plugin if you want that agent to work proactively or to review a particular function. the [claude code plugins guide](https://dusk.bot/guides/claude-code-plugins) covers inspecting and installing it.

### can i get cleanup suggestions without letting claude edit files?

yes, for code claude has already read. ask a [side question with /btw](https://dusk.bot/guides/claude-code-btw). the side question has no tools, so it can’t open another file or make edits. [6]

at the claude code prompt, ask about the code already in the conversation.

```
/btw which parts of the shipping calculation could i simplify without changing how it handles missing rates?
```

### does claude code run /simplify automatically before every commit?

the bundled skill doesn’t trigger that instruction. from v2.1.286, claude code can tell claude to run a custom `simplify` skill before commits, except for changes to docs or tests. [12]

the skill must come from enterprise, personal or project files and load when the session starts. claude must have permission to invoke it, and `includeGitInstructions` must be on. [12]

### should i run /simplify before a pull request review?

run it first if you already want to clean up the code. read the edits and run tests before asking for a bug review. if a test already fails, start with the failure so you have fewer changes to investigate.

for a local review of a particular pull request, use its number at the claude code prompt. this counts toward your plan usage or api billing. [2]

```
/code-review 1234
```

for a deeper review in the cloud, see [how claude code ultrareview works](https://dusk.bot/guides/claude-code-ultrareview). [2]

## sources

1. [claude code commands and bundled skills](https://code.claude.com/docs/en/commands), checked 29 december 2026
2. [local code review, targets and fixes](https://code.claude.com/docs/en/code-review-local), checked 29 december 2026
3. [code simplifier in the claude marketplace](https://claude.com/marketplace/plugins/code-simplifier), checked 29 december 2026
4. [claude code changelog](https://code.claude.com/docs/en/changelog), checked 29 december 2026
5. [claude code token costs and usage breakdown](https://code.claude.com/docs/en/costs), checked 29 december 2026
6. [claude code diff controls and side questions](https://code.claude.com/docs/en/interactive-mode), checked 29 december 2026
7. [what git records in a commit](https://git-scm.com/docs/git-commit), checked 29 december 2026
8. [comparing working files with a git commit](https://git-scm.com/docs/git-diff), checked 29 december 2026
9. [restoring selected changes with git](https://git-scm.com/docs/git-restore), checked 29 december 2026
10. [pro git on undoing changes and recovering work](https://git-scm.com/book/en/v2/Git-Basics-Undoing-Things), checked 29 december 2026
11. [claude code rewind and subagent limitations](https://code.claude.com/docs/en/checkpointing), checked 29 december 2026
12. [bundled skills, naming conflicts and commit instructions](https://code.claude.com/docs/en/skills), checked 29 december 2026
13. [claude code permission modes and terminal defaults](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026

## read next

- [**how do i use the frontend design skill in claude code?** give claude a reason to pick that layout.](https://dusk.bot/guides/claude-code-frontend-design-skill)
- [**how do i use claude code game studios on my own?** play the first level before you plan the rest.](https://dusk.bot/guides/claude-code-game-studios)
- [**how do i run /insights in claude code?** find the mistakes you keep correcting.](https://dusk.bot/guides/claude-code-insights)
- [**should i use superpowers in claude code?** what happens after you approve the plan.](https://dusk.bot/guides/claude-code-superpowers)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
