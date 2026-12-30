---
title: "Claude Code memory files and how to control auto memory"
description: "See which files Claude Code loads first, find and edit its notes, or turn auto memory off. A before-and-after example cuts CLAUDE.md to two lines."
url: https://dusk.bot/guides/claude-code-memory
---

# how does claude code memory work?

claude code memory lives in markdown files that anthropic's coding agent reads across sessions. you write `CLAUDE.md` and claude keeps notes in auto memory. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-memory#how-made)

put team rules in `./CLAUDE.md` at the project root. auto memory is on by default in local sessions. [1] use `/memory` to review claude's notes or switch auto memory off. [2]

## which memory files does claude code load first?

claude code starts with your organization's instructions, then your preferences. it reads project files from the highest parent folder down to your starting folder. it skips the filesystem root. in each folder, the shared file comes before your local one. [1]

| load order | file or folder | what claude code reads |
| --- | --- | --- |
| 1 · organization [1] | managed `CLAUDE.md` | company rules for everyone on the machine |
| 2 · user [1] | `~/.claude/CLAUDE.md` and `~/.claude/rules/` | your preferences across projects. rules with a `paths` field wait for a matching file |
| 3 · project [1] | `./CLAUDE.md` or `./.claude/CLAUDE.md` | team instructions, plus rules in `.claude/rules/` without a `paths` field |
| 4 · local [1] | `./CLAUDE.local.md` | your notes for this project. add `CLAUDE.local.md` to `.gitignore` to keep it out of commits |
| auto memory at startup [1] [2] | `~/.claude/projects/<project>/memory/MEMORY.md` | on by default in local sessions. with auto memory on, claude code reads up to 200 lines or 25 kb of the index, whichever comes first. switch it off in `/memory` |
| as needed [1] | topic files beside `MEMORY.md` | notes claude writes about your preferences, corrections, project decisions and where to find outside information |
| in a subfolder [1] | nested `CLAUDE.md` and `CLAUDE.local.md` | extra instructions once claude reads, writes or edits another file in that subfolder |

see also: [claude code rules](https://dusk.bot/guides/claude-code-rules)

## how do i see which files claude code loaded?

in a new claude code session, use this [slash command](https://dusk.bot/guides/claude-code-cheat-sheet) to see which files loaded at startup. [1]

```
/context all
```

look under **memory files** for the path you expected. the `/memory` menu also lists files that don't exist yet. selecting one of those creates it. [1]

- **missing a subfolder's instructions?** ask claude to read a source file there. look for **loaded** and the path in the terminal. [1]
- **file present, rule ignored?** look for a conflicting line in a parent folder. claude code keeps both instructions and may follow either one. writing the opposite in `CLAUDE.local.md` won't reliably cancel a team rule. [1]

commands from the docs, read 28 december 2026. [2]

see also: [claude code /compact](https://dusk.bot/guides/claude-code-compact)

## what does claude code auto memory save on its own?

claude code can save a correction without you asking. it decides what might help next time, so a session can end without a new note. [1]

claude writes a separate markdown file for each note. the `type` field near the top tells you why claude saved it. [1]

- `user` covers your role and how you like to work.
- `feedback` records what you corrected or said worked well.
- `project` holds decisions and deadlines the code can't tell claude about.
- `reference` points to information elsewhere, like your team's issue tracker.

claude skips details it can read from the code or `CLAUDE.md` files. asking claude to remember something saves it in your auto memory. [1] if the whole team needs the correction, add it to the project's `CLAUDE.md` and commit the file.

see also: [openclaw memory](https://dusk.bot/guides/openclaw-memory)

## where does claude code store auto memory?

claude code stores notes in `~/.claude/projects/<project>/memory/` by default. the folder name comes from the git repository. worktrees and subfolders of the same repository share those notes. outside git, claude code uses the project root. [1]

to find the right folder without guessing its name, open the memory menu and choose **open auto-memory folder** if it appears. [1]

```
/memory
```

to fix a stale note, follow its entry in `MEMORY.md` to the topic file. correct the note and update the index line if it repeats the mistake. keep that line short. claude code can save a longer index than it reads back at startup. [1]

## how do i turn off claude code auto memory?

open `/memory` in claude code and switch off **auto memory**. claude code stops reading and writing its notes. the files stay on disk and `CLAUDE.md` still loads. [1] [3]

claude code saves that choice in `~/.claude/settings.json` as your default across projects. [1] [4]

to turn auto memory off for yourself in one project, add this key to `.claude/settings.local.json` alongside any existing settings. if you create the file by hand, add it to `.gitignore` to keep it out of commits. [3] [4]

```
{
  "autoMemoryEnabled": false
}
```

for a single session, pass this environment variable to the claude code process. it takes priority over the file setting. [1] [3]

```
CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
```

see also: [claude code settings](https://dusk.bot/guides/claude-code-settings)

## how do i trim a long claude.md?

keep the lines that change what claude would do. when writing `CLAUDE.md` files, aim for under 200 lines per file. [1] that's a guideline. claude code applies the startup cutoff to the `MEMORY.md` index alone. [1]

in our example, a shop needs reprinted receipts to show what the customer paid, even after a price change.

**before**

```
# receipts
- this is a typescript shop with a product catalog
- customers can download receipts from their order history
- be careful when working with prices
- the catalog stores the current price in product.price_cents
- prices can change after someone buys a product
- order.paid_cents holds the amount we charged at checkout
- use that amount for receipt reprints
- make sure we have good test coverage for price changes
```

**after**

```
- use order.paid_cents for receipt reprints
- test that changing the catalog price leaves the reprint total unchanged
```

the short version names the field to use and the test that catches the mistake. if the rule only matters for receipt files, put those lines in `.claude/rules/receipts.md` below this header. [1]

```
---
paths:
  - "src/receipts/**/*"
---
```

claude code loads that rule when it uses `Read`, `Write` or `Edit` on a matching file. without `paths`, the rule loads at the start of every session. [1]

an `@path` import won't save space. claude code reads the imported text whenever it loads the parent file. [1] for a procedure you only need occasionally, use a [claude skill](https://dusk.bot/guides/claude-skills). [1]

## how do i create my first claude.md?

if your project has no instruction files, claude code can draft `CLAUDE.md` from the codebase. [1]

```
/init
```

claude code looks for build steps, tests and project conventions. if a `CLAUDE.md` already exists, claude suggests edits and leaves the original in place. [1] add the correction you keep typing in chat, especially if the code gives no clue why it matters.

## questions

### does claude code read agents.md if i have a claude.local.md?

no. by default, a `CLAUDE.local.md` in your starting folder or a parent folder stops claude code from reading `AGENTS.md` directly. a project `CLAUDE.md` or `.claude/CLAUDE.md` has the same effect. to [use both instruction files](https://dusk.bot/guides/claude-md-vs-agents-md), put `@AGENTS.md` on its own line in the same folder's `CLAUDE.md` file. [1]

### does clearing the conversation erase claude code memory?

no. claude code keeps project memory when you start a fresh conversation. [2] even when claude code cleans up old chat transcripts, the index and topic files stay until you or claude edit or delete them. [1]

the `claude purge` command is different. it deletes a project's auto memory along with its transcripts, after showing a plan and asking you to confirm. [5]

### can a claude.md rule stop claude code from running a command?

no. claude code treats memory as guidance. to block a command, use a deny rule in claude code's permission settings. [1] [2]

### where is the managed claude.md file?

claude code looks for the managed file in a system folder. your organization can also put the instructions under `claudeMd` in managed settings. [1]

- macos uses `/Library/Application Support/ClaudeCode/CLAUDE.md`
- linux and wsl use `/etc/claude-code/CLAUDE.md`
- windows uses `C:\Program Files\ClaudeCode\CLAUDE.md`

## sources

1. [anthropic on claude code memory files and load order](https://code.claude.com/docs/en/memory), checked 28 december 2026
2. [claude code commands](https://code.claude.com/docs/en/commands), checked 28 december 2026
3. [claude code settings for reading and writing auto memory](https://code.claude.com/docs/en/settings-reference), checked 28 december 2026
4. [which claude code settings apply to you or your team](https://code.claude.com/docs/en/settings), checked 28 december 2026
5. [anthropic: claude directory](https://code.claude.com/docs/en/claude-directory), checked 28 december 2026

## read next

- [**can chatgpt, claude and gemini talk to each other in one group chat?** three rooms, with a reason to talk.](https://dusk.bot/ai-group-chat)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
