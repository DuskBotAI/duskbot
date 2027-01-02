---
title: "Claude Code “Prompt is too long” fix when /compact fails"
description: "Keep your edits, recover a stuck Claude Code conversation and find what filled the context window. Includes fixes for a failed /compact and oversized files."
url: https://dusk.bot/guides/claude-code-prompt-is-too-long
---

# how do i fix “prompt is too long” in claude code?

claude code says `Prompt is too long` when your request exceeds the model’s context window. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-prompt-is-too-long#how-made)

for a long conversation, type `/compact` in claude code to summarize earlier messages, or retry an oversized first prompt in a fresh chat with less input. [1] if one paste caused the error mid-conversation, `Restore conversation` keeps your edits. [3]

## which claude code error did i hit?

look at the words after the error. `Prompt is too long` appears in the transcript and in `-p` output. the usual interactive message reads `Context limit reached · /compact or /clear to continue`. [1]

before you clear a conversation, copy any active goal you want to keep. clearing removes the goal. [6] type the slash commands below at the claude code prompt.

| what you see | what ran out | what to do |
| --- | --- | --- |
| `Prompt is too long` or `Context limit reached` [1] [2] | room for the conversation and attachments | run `/compact` to keep working on the same task |
| `Not enough messages to compact.` [1] | one exchange filled the window | run `/clear` and send less text or a smaller attachment |
| `Prompt is too long · automatic compaction failed` [1] | another error stopped the summary | fix the error at the end of the message before trying `/compact` again |
| `Autocompact is thrashing` [4] | the window filled again after each summary | ask for one function or a range of lines from the file |
| `Request too large (max 32MB)` [1] | the api’s limit on the size of a request | use `/compact` to drop accumulated attachments unless the message says it cannot help |
| `compacting cannot make it fit` [1] [3] | the messages alone exceed the request size limit | press Esc twice and go back past the large input, or start fresh |
| `Image was too large` [1] | the image exceeds a size or dimension limit | crop the screenshot to the part you need or resize it |
| `PDF too large (max 100 pages, 20MB)` [1] | the attachment exceeds a pdf limit | give claude the file path and ask it to read a page range |
| `Claude's response exceeded the ... output token maximum` [1] | room for claude’s reply | if claude wrote part of the answer, reply `continue` in an interactive session or ask for one file at a time |
| `You've hit your session limit` or `You've hit your weekly limit` [1] | your plan’s usage allowance | run `/usage` to see when the allowance resets |

see also: [claude code /btw](https://dusk.bot/guides/claude-code-btw)

## how do i keep working without losing the conversation?

**save any wording you need exactly, then tell claude what the summary should keep.** summarizing leaves your files on disk alone. [3] writing the summary uses a separate model request. [8]

1. if you need the original error or an earlier reply word for word, export the chat first. at the claude code prompt, run the command below and choose where to save the plain text. [2] claude code added it in v1.0.44. [7]

```
/export
```

1. in the same chat, run `/compact` with a short instruction. [2] for example, if a build log filled the window, keep the first failure and the work since then.

```
/compact keep the first build error, the files we changed and what we ruled out. leave out the full build log.
```

1. send the next task. if claude code shows `Referenced file` beside a filename, claude has only the path. [5] ask it to reread the relevant function before editing.

the [guide to compacting a conversation](https://dusk.bot/guides/claude-code-compact) explains how to keep part of the chat word for word.

## can i take back one big paste and keep my code changes?

**yes. choose `Restore conversation` at the prompt that added the paste.** the other restore options can undo your own later edits to files claude touched. copy those files first if you intend to restore code. [3]

in the claude code terminal, empty the input and press Esc twice. you can also open the same menu with this command, available since v2.0.0. [3] [7]

```
/rewind
```

1. select the prompt where you pasted the log or attached the file.
2. choose `Restore conversation` to keep the code as it stands. [3]
3. claude code puts the original prompt back in the input. replace the paste with the file path before you send it. [3]

send the shorter prompt before you exit. otherwise, the messages you rewound past can return when you resume. [3]

## what if /compact fails too?

**read the last line before you retry.** a failed summary and a conversation with nothing to summarize need different fixes. [1]

- **`Not enough messages to compact.`** a single exchange can fill the window. claude has no earlier turns to shorten. [1] start fresh with less input.
- **`automatic compaction failed` followed by another error.** fix the named problem first. a sign-in failure or an unavailable model will stop a manual summary too. [1] versions before v2.1.229 could leave the cause out. [1]
- **you stopped claude during the summary.** the conversation still needs room. run `/compact` again and resend your message. v2.1.304 fixed the error that could follow an interruption. [1]

if you need a fresh chat, save your active goal first. [6] at the claude code prompt, give the conversation you’re leaving a name so you can find it later. [2] v2.1.136 fixed a bug that could lose this label. [7]

```
/clear build-error
```

the new conversation keeps project memory. [2] give it a smaller first job. for example, if you saved the log as `build.log`, type this in claude code.

```
find the first error in build.log. read only the lines around it and tell me which file to inspect next.
```

see also: [claude code architecture](https://dusk.bot/guides/claude-code-architecture)

## why is my first prompt too long even after /clear?

**compare the `Messages` row with everything above it.** the system prompt, tool definitions and memory files can take up space before you ask a question. [1]

at the claude code prompt, run the command below. claude code added it in v1.0.86. [7]

```
/context
```

in fullscreen mode, type `/context all` to expand the individual entries. [2]

- **`Messages` takes the most space.** look for the file or tool output that filled the new chat. ask for a particular function or line range. [4]
- **the rows above `Messages` take more space together.** start with the largest tool or memory entry. [4] trim your root `CLAUDE.md` file. move instructions for one folder into [rules that load for those files](https://dusk.bot/guides/claude-code-memory). [1] [5]

if an unused mcp server takes up room, open `/mcp` in claude code to find its name. [2] disabling it removes its tool definitions from context. [1] claude code saves that choice for the project and keeps the server configuration. [9]

for a server named `design`, use the following command in claude code. the named enable and disable commands arrived in v2.0.60. [7]

```
/mcp disable design
```

when you need those tools again, turn the server back on in the same project. [2]

```
/mcp enable design
```

## how do i send a large log, screenshot or pdf?

**give claude the smallest part that answers the question.** the api can reject a request over 32mb before it even counts tokens. [1]

- **logs and source files.** give the path and name the function or error you want. if claude needs to read the whole file, ask a [subagent](https://dusk.bot/guides/claude-code-subagents) to do it in a separate context window. [4]
- **screenshots.** crop to the error and the lines around it. if old images have accumulated, `/compact` drops them from context. [1]
- **pdfs.** ask claude to read the pages you need. if the file won’t open, look for a password or an invalid pdf before trying a smaller request. [1]

for example, type this at the claude code prompt with the pdf in your project.

```
use the Read tool to read only pages 3 to 5 of spec.pdf. find the required fields for the import form.
```

if claude reports `pdftoppm is not installed`, install poppler first. page ranges need it. on a mac with homebrew, run `brew install poppler` in your shell. [1]

if `Autocompact is thrashing` keeps appearing, the summary worked. something filled the window again. [4] the [guide to reducing token usage](https://dusk.bot/guides/reduce-claude-code-token-usage) covers how to keep repeated reads smaller.

## how do i turn auto-compact back on?

**in claude code, open `/config` and switch `Auto-compact` on.** it normally starts on and summarizes the conversation as the window fills. [1]

```
/config
```

the toggle writes `autoCompactEnabled` to your user settings. from v2.1.235, the error can point you to that toggle when changing it would help. [1]

if the hint is missing, look for `DISABLE_AUTO_COMPACT` in your environment. project or managed settings can also override your preference. [1] if the error offers only `/clear`, look for `DISABLE_COMPACT`. that variable turns off manual summaries too. [1] [10]

## questions

### can i get my old chat back after /clear?

yes. at the claude code prompt, open the conversation picker and select the name you gave the old chat. [2] claude code added the picker command in v1.0.27. [7]

```
/resume
```

if you already compacted that chat, resuming brings back the summary and the messages claude kept or received since. [11]

### does a context warning mean my next message will fail?

no. a warning about the compaction window can appear below the model’s actual limit. even if `/context` says you exceeded the token limit, send your next message if auto-compact is on. claude code can make room automatically. [1]

### why does claude code say my prompt is too long near 200k on a gateway?

claude code can assume the wrong window when it doesn’t recognize a model id. compare its startup warning with the window your provider gives that model. if you use a custom `ANTHROPIC_BASE_URL` and automatic compaction fails near 200k, set the correct window or [update claude code](https://dusk.bot/guides/update-claude-code) to v2.1.299 or later. [1]

### what if my editor only says claude code exited with code 1?

open the editor’s log or read the output beside the exit message. the exit code alone doesn’t identify the cause. [1] if you don’t find a context error, follow the [exit code 1 troubleshooting steps](https://dusk.bot/guides/claude-code-exited-with-code-1) before clearing your chat.

## sources

1. [claude code error messages and recovery commands](https://code.claude.com/docs/en/errors), checked 29 december 2026
2. [claude code slash commands](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [rewinding a conversation and keeping file edits](https://code.claude.com/docs/en/checkpointing), checked 29 december 2026
4. [recovering when the context keeps filling up](https://code.claude.com/docs/en/troubleshooting), checked 29 december 2026
5. [what fills the claude code context window](https://code.claude.com/docs/en/context-window), checked 29 december 2026
6. [what happens to an active goal when you clear a chat](https://code.claude.com/docs/en/goal), checked 29 december 2026
7. [claude code command releases and fixes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
8. [how claude code uses tokens during compaction](https://code.claude.com/docs/en/prompt-caching), checked 29 december 2026
9. [disabling an mcp server without removing it](https://code.claude.com/docs/en/mcp), checked 29 december 2026
10. [environment variables that disable compaction](https://code.claude.com/docs/en/env-vars), checked 29 december 2026
11. [what claude code restores when you resume a session](https://code.claude.com/docs/en/sessions), checked 29 december 2026

## read next

- [**why is claude code so slow?** find out where the wait starts.](https://dusk.bot/guides/claude-code-slow)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
