---
title: "Claude Code /compact vs /clear and when to use each"
description: "Learn what Claude Code keeps after /compact and when to start fresh. Guide the summary, see your context usage and change when auto-compact runs."
url: https://dusk.bot/guides/claude-code-compact
---

# when should i use claude code’s /compact command?

claude code’s `/compact` frees space by replacing earlier messages with a summary. [4] use `/compact` if you’d otherwise have to explain a decision again.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-compact#how-made)

for unrelated work, `/clear` starts a new session in the same terminal. [1] to keep both jobs going, open claude code in a second terminal. [14]

## should i compact, clear or start a new claude code session?

if the files alone tell you what to do next, skip the summary. clearing ends any active goal, so keep that session open if the goal still matters. [3] claude code, anthropic’s coding assistant, treats `/new` and `/clear` as the same command. [1] [5]

commands from the docs, read 28 december 2026.

| what you need | what to use | what happens |
| --- | --- | --- |
| room to finish the same job [1] [4] | `/compact` | you continue in the same session with a summary. claude code rereads the project’s root `CLAUDE.md` file |
| a specific decision in the summary [4] [5] | `/compact` followed by what to keep | the summary focuses on that decision. save the exact wording in a file if you need it |
| part of the chat word for word [6] | a summary option in `/rewind` | choose which end of the chat to shorten. the other end stays intact |
| a fresh start on unrelated work [1] [7] | `/clear` | a new session keeps project memory. use `/resume` to reopen the old chat |
| both jobs open at once [2] [8] | `claude` in another terminal | the chats are separate. give each session its own git worktree if both will edit files |
| automatic summaries earlier or later [1] [9] | `/autocompact` | claude code summarizes as the window fills. add a size to change the window for this model |

see also: [claude code architecture](https://dusk.bot/guides/claude-code-architecture)

## how do i tell claude code what to keep?

at the claude code prompt, type `/compact` followed by what you want the summary to keep. [4]

```
/compact focus on the auth bug fix
```

suppose you doubled the login timeout, saw the same test fail and undid the edit. ask claude to keep the test name and why you ruled out a longer timeout. that’s the part the changed files can’t tell you.

to guide every summary, add a `Compact Instructions` section to the `CLAUDE.md` file at the project root. [5] list the results you want claude to carry forward. write permanent rules directly in that file so claude code rereads them word for word. [15]

## what does claude code remember after /compact?

claude code keeps your requests and key pieces of code in the summary. [5] an early correction you typed in chat can disappear. your file edits stay on disk. [6]

- **project instructions.** claude code rereads the root `CLAUDE.md` file, project-wide rules, auto memory and any plan it wrote in plan mode. [4]
- **folder rules.** claude code loads nested `CLAUDE.md` files and path-specific rules again when it needs them. [15] the [claude code memory guide](https://dusk.bot/guides/claude-code-memory) shows where each rule belongs.
- **skills.** claude code adds back the skills you used, up to a size limit. it cuts long ones from the end and drops the oldest first. [4]
- **background work.** commands and [subagents](https://dusk.bot/guides/claude-code-subagents) running in the background keep going. wait for their results before starting the same work again. [4]

if you see `Referenced file` next to a filename, claude has only the path. ask claude to read the file again before relying on a particular line. [4]

## can i compact just part of the conversation?

yes. claude code can summarize either side of a prompt you choose. use a **summarize** option in the rewind menu. restoring code there can undo edits you made yourself. [6]

```
/rewind
```

- **keep the beginning.** select the first prompt you can afford to shorten. choose **summarize from here** to condense that prompt and what follows. [6]
- **keep the end.** select the first prompt you still need word for word. choose **summarize up to here** to condense the earlier messages. [6]

use the arrow keys to highlight your choice if you want to add instructions. the number key starts the summary immediately. [6]

## when does claude code auto compact?

in claude code, compaction runs automatically as the context window fills. [4] the context window holds what claude can read in one turn, including files and command output. [14] the auto-compact window sets how much of that space to use before summarizing. [9]

| claude code terminal session | when to expect a summary |
| --- | --- |
| sonnet 5 or another model with a native 1m window on `auto`, v2.1.334 or later | with the usual 400k window, claude code compacts at about 367k tokens. [9] |
| a native 1m model on `auto` before v2.1.334 | the default window is 1m tokens. [9] |
| a 1m model with the auto-compact window set manually to `1M` | claude code compacts at about 967k tokens. [9] |
| sonnet 4.6 or opus 4.6 without extended context | the default window is 200k tokens. [9] |

on a native 1m model, resuming a chat already past 400k tokens can raise the window to 1m until the next summary. [9] claude code can also raise the window when tools and instructions take up too much space at startup. [9]

see also: [claude code prompt is too long](https://dusk.bot/guides/claude-code-prompt-is-too-long), [claude code /btw](https://dusk.bot/guides/claude-code-btw)

## how do i make claude code compact earlier or later?

give `/autocompact` a smaller size to compact sooner or a larger size to keep more history. [4] the command works in claude code v2.1.221 and later. [1]

without a size, the command shows the current window. if you resumed the chat, wait for claude’s first reply. [9]

```
/autocompact
```

if your model defaults to 400k tokens, a 500k window gives you more room before the summary. [9] the minimum is 100k tokens. claude code caps larger values at the model’s context limit. [9]

```
/autocompact 500k
```

from v2.1.288 onward, claude code saves your choice for future sessions on the current model. [9] earlier versions applied the change to every model. [9]

the `auto` option restores the model’s default window. [9]

```
/autocompact auto
```

for one session, set the size when you launch claude code from your shell. your saved setting stays the same. [9]

```
claude --autocompact 500k
```

if the size won’t change, look for `CLAUDE_CODE_AUTO_COMPACT_WINDOW` in your environment. a valid value overrides both the flag and the saved preference. [9]

see also: [claude code status line](https://dusk.bot/guides/claude-code-status)

## why did claude code compact while i was away?

idle compaction can run below the window you picked. by default, an interactive terminal session needs at least 200k tokens and the one-hour prompt cache. [10] with auto-compact on, claude code can summarize about an hour after the last request if your computer stays awake. [10]

to keep automatic summaries while you work, switch off only **idle compaction** in claude code’s settings. claude code added that menu option in v2.1.302. [10]

```
/config
```

## questions

### can i undo /compact by resuming the session?

no. claude code resumes with the latest summary, any messages left intact and everything since. [7] to save the full conversation, export a copy before compacting. by default, claude code deletes local terminal transcripts after 30 days of inactivity. [7] [10]

```
/export
```

### does /compact save tokens?

claude code sends less history with later messages, but writing the summary itself uses tokens. [16] if you’re done with the task, `/clear` costs nothing. [16] if you need the history, compact before a long break. claude can reuse cached input for [lower token costs](https://dusk.bot/guides/reduce-claude-code-token-usage) until the cache expires. [11]

### can i turn off auto-compact and still use /compact?

yes. turn off **auto-compact** in claude code’s settings. that also stops idle summaries. [10] if the window fills, new messages can fail until you make room. [12]

in bash or zsh, you can also set a variable before you launch claude code from that terminal. it stops automatic summaries and leaves the manual command available. [17]

```
export DISABLE_AUTO_COMPACT=1
```

if the manual command is missing too, look for this second variable. it disables all compaction, including the rewind menu’s summary options. [17]

```
DISABLE_COMPACT=1
```

### why does claude code keep compacting?

a single file or command result can fill the window again right after a summary. [13] a context warning can appear even when you have plenty of usage left on your plan. [16] at the claude code prompt, see what’s taking up space. [16]

```
/context
```

if **messages** takes the most space, ask claude to read one function or a range of lines. if the rows above it take up more room even in a fresh chat, trim the instructions and tools that load at startup. [13]

## sources

1. [claude code commands and aliases](https://code.claude.com/docs/en/commands), checked 28 december 2026
2. [starting a claude code terminal session](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
3. [what clears an active claude code goal](https://code.claude.com/docs/en/goal), checked 28 december 2026
4. [what survives claude code compaction](https://code.claude.com/docs/en/context-window), checked 28 december 2026
5. [how claude code handles a full context window](https://code.claude.com/docs/en/how-claude-code-works), checked 28 december 2026
6. [choosing which messages to summarize](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
7. [resuming a session and saving a transcript](https://code.claude.com/docs/en/sessions), checked 28 december 2026
8. [keeping parallel edits in separate worktrees](https://code.claude.com/docs/en/worktrees), checked 28 december 2026
9. [auto-compact defaults by model and version](https://code.claude.com/docs/en/model-config), checked 28 december 2026
10. [idle compaction and transcript retention settings](https://code.claude.com/docs/en/settings-reference), checked 28 december 2026
11. [how the prompt cache affects the cost of a summary](https://code.claude.com/docs/en/prompt-caching), checked 28 december 2026
12. [what happens at the context limit](https://code.claude.com/docs/en/errors), checked 28 december 2026
13. [what to do when the context keeps filling up](https://code.claude.com/docs/en/troubleshooting), checked 28 december 2026
14. [claude code sessions and context windows](https://code.claude.com/docs/en/glossary), checked 28 december 2026
15. [claude code help: memory](https://code.claude.com/docs/en/memory), checked 28 december 2026
16. [claude code help: costs](https://code.claude.com/docs/en/costs), checked 28 december 2026
17. [claude code help: env vars](https://code.claude.com/docs/en/env-vars), checked 28 december 2026

## read next

- [**can chatgpt, claude and gemini talk to each other in one group chat?** three rooms, with a reason to talk.](https://dusk.bot/ai-group-chat)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
