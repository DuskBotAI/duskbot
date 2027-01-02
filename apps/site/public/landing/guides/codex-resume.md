---
title: "Codex resume commands for reopening a saved chat"
description: "Get yesterday's Codex chat back, find sessions missing from the list and check your files, model and approval settings before your next edit."
url: https://dusk.bot/guides/codex-resume
---

# how to resume your last codex session

`codex resume --last` reopens the latest saved chat from your current folder. [5]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-resume#how-made)

if you closed the terminal, open a new one in the folder you used yesterday and run it there. you get the conversation back, with your files as they are on disk now. [2]

## which codex resume command do i need?

| what you want | command |
| --- | --- |
| resume the last chat in this folder [1] | `codex resume --last` |
| pick a saved chat from a list | `codex resume` [5] |
| open a chat by name or id [5] [1] | `codex resume <session-id>` |
| find a chat from any folder [1] | `codex resume --all` |
| include saved `codex exec` runs in the list | `codex resume --include-non-interactive` [5] |
| branch off a copy of the last chat here [1] | `codex fork --last` |
| pick a saved chat from inside the cli [1] | `/resume` |

## how to find yesterday's chat without its id

**run `codex resume` at your terminal prompt to open the list.** [5] if you're already inside the [codex command line interface](https://dusk.bot/guides/install-codex-cli) (cli), type `/resume` at the chat prompt. [5]

choose **cwd** for the current folder or **all** to search across folders. **repo**, when available, includes the matching folder in linked git worktrees, separate working copies of the same project. [1]

press **ctrl+t** in the session list to preview a chat before opening it. [1]

if you remember a word from your request, open the command center with `/agents` first. [1] press **f3** and type part of the chat name, prompt preview or folder path. the search ignores capital letters. [1]

see also: [openclaw commands](https://dusk.bot/guides/openclaw-commands)

## why is my codex resume list empty?

**start by removing the folder filter.** the following command includes chats from other folders. [5]

```
codex resume --all
```

if yesterday's chat is still missing, look at where you started it.

- **another codex home.** by default, codex keeps local chats and settings in the `~/.codex` folder. [5] [6] if you set the `CODEX_HOME` environment variable to another folder yesterday, set it to that folder again before running `codex resume` today.
- **the desktop app.** the cli doesn't have the desktop **projects** view. [2] in the desktop app, select **codex** and open **search chats** in the sidebar. search for a phrase or branch name. [2] [chatgpt and codex](https://dusk.bot/vs/codex-vs-chatgpt) keep separate conversation histories. [2]
- **an archived chat.** run `codex unarchive <SESSION>` with the saved name or id to restore it. [1] on desktop, go to **settings > archived chats** to bring it back. [2]
- **a script.** saved runs from `codex exec` stay hidden until you add `--include-non-interactive` to the resume command. [5]

## what comes back when you resume?

**you get yesterday's conversation with today's files.** [2]

codex keeps the transcript and remembers the folder where you worked. [2] if you reopen the chat from a different folder, codex normally asks which one to use. [1]

say you were fixing a duplicate payment yesterday. a teammate changed the checkout code overnight. read the last proposed fix alongside the current code before asking codex to apply it.

when codex is idle, type `/recap` for a summary without shortening the chat's context. [1] use `/pwd` to see the active folder. [1] in a git project, `/diff` shows changes, including files git doesn't track yet. [5]

try this as your first message back.

```
where did we stop? compare the proposed fix with the files on disk. tell me what's already done and what remains before you edit anything.
```

## how to check the model and approvals after you resume

**don't assume yesterday's model and approval settings carried over.**

in the reopened chat, `/status` shows the model, approval policy and folders codex can write to. [1] when you resume, you can override the model with `-m` or `--model` and the sandbox with `-s` or `--sandbox`. [1] the sandbox limits what commands can access on disk and over the network. [4]

to set approvals at launch, pass `-a` or `--ask-for-approval` with `on-request` so codex decides when to ask. [5] nothing pauses for your approval if you choose `never`, which keeps your selected sandbox in place. [7]

for requests that need review, the cli defaults to asking you unless your settings or a policy say otherwise. desktop defaults to automatic review unless you've chosen a setting or a workspace policy applies. [4]

use `/model` to choose from the models available to your account and workspace. [1] to review edits first, open `/permissions` and select **read only**. [1]

## how to resume a codex exec session

**a script can finish without leaving a saved session on disk.** [3] if the original run used `--ephemeral`, codex skipped saving its session files. [3]

`codex exec` runs tasks from scripts without opening the interactive chat. [3] to find a saved run and continue it in a chat, use the following command. [5]

```
codex resume --include-non-interactive
```

for a script that should continue a particular run, replace `<SESSION_ID>` with its id. [3]

```
codex exec resume <SESSION_ID>
```

to continue the latest run in this folder, use `--last` followed by your next prompt. [1] [3]

```
codex exec resume --last "fix the race conditions you found"
```

the resumed script reuses the saved working folder, workspace folders and sandbox permissions. [3] to change the working folder or sandbox, put `-C` or `--sandbox` before the word `resume` in the command. [3]

the `workspace-write` sandbox allows edits in the workspace. [3] here's how to select it for a saved run.

```
codex exec --sandbox workspace-write resume <SESSION_ID>
```

see also: [restart claude code](https://dusk.bot/guides/restart-claude-code)

## when should i fork a copy instead?

**fork the chat if you want to try another solution and keep the original conversation intact.** [1]

inside an open chat, `/fork` gives the copy a new id and leaves the original transcript untouched. [1] from the terminal, `codex fork` opens a list of saved chats to copy. [1]

if you also want a separate set of files, choose a new git worktree when codex offers the choice. [1] for a saved chat, the following command creates a separate working copy locally. it needs the session id and won't accept the last-session shortcut. [1]

```
codex fork <SESSION_ID> --worktree
```

## where does codex keep saved sessions?

**look in your codex home folder for local chat data.** [5]

the usual location is `~/.codex` and your [personal codex settings](https://dusk.bot/guides/codex-config-toml) live in `~/.codex/config.toml` by default. [6]

`history.persistence` controls whether codex writes transcripts to `history.jsonl` with the options `save-all` and `none`. [4] if you set `history.max_bytes`, codex drops the oldest entries to keep that file within the size limit. [4] don't treat that file as a list of every chat you can resume.

for a readable copy of one conversation, wait for the current reply to finish. type `/export` and choose **save to file**. codex exports the complete conversation as markdown. [1]

## how to rename, archive or delete a chat

**archive a chat if you might need it again.** codex takes it off the active list and keeps the transcript. [1]

- **rename.** type `/rename` to open the naming prompt. [1] give the chat a name you'd remember next week, like `checkout-refunds`. the transcript stays intact. [1]
- **archive.** confirming an archive stops any turn still running. [1] when you're ready, type `/archive` and confirm. [1] without a shared server, codex exits after archiving. [1] from the terminal, use `codex archive <SESSION>` to archive or `codex unarchive <SESSION>` to restore by name or id. [1]
- **delete.** deletion cannot be undone. deleting the current chat also removes its saved side chats and the sessions it spawned. [1] in an idle main chat, type `/delete` and confirm. [1] from the terminal, `codex delete <SESSION>` permanently removes the saved transcript. [5]

## questions

### how do i resume the last codex session across all folders?

add `--all` to `codex resume --last` to include other folders when codex picks the latest chat. [1] if you worked on several projects yesterday, use `codex resume --all` to choose the chat yourself. [5]

### where can i find my codex session id?

open the chat, type `/statusline` and select **session id** for the terminal footer. [1] you can also give the chat a name with `/rename` and use that name the next time you resume. [1] [5]

### how do i stop codex asking which folder to resume in?

set `tui.resume_cwd` to `"session"` in your configuration to reuse the chat's saved folder. choose `"current"` to use the folder you're in instead. [1] passing `--cd` on the command line takes priority over that setting. [1]

### can i continue a terminal session in the codex desktop app?

yes. on macos or windows, open the chat in the cli and type `/app` to continue the same saved conversation in the chatgpt desktop app. install and launch the desktop app first. [1]

## sources

1. [openai codex developer commands](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
2. [openai on codex projects and saved chats](https://learn.chatgpt.com/docs/projects), checked 29 december 2026
3. [openai on running and resuming codex scripts](https://learn.chatgpt.com/docs/non-interactive-mode), checked 29 december 2026
4. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
5. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
6. [codex configuration basics](https://learn.chatgpt.com/docs/config-file/config-basic), checked 29 december 2026
7. [codex help: agent approvals security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
