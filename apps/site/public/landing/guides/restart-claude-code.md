---
title: "How to restart Claude Code without losing your conversation"
description: "Reopen your last Claude Code session, find an older chat or undo an edit. See which permissions carry over and why the /restart command might be missing."
url: https://dusk.bot/guides/restart-claude-code
---

# how to restart claude code without losing your conversation

to restart claude code, type `/exit` in the chat. [1] then run `claude --continue` in the same project folder to reopen your last conversation. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/restart-claude-code#how-made)

if you had several chats in that folder, run `claude --resume` instead and choose the one you want. [3]

## which claude code command should i use?

type commands that start with `/` in the chat. run commands that start with `claude` at your terminal prompt. [1] [2]

from the docs, read 28 december 2026. [3]

| what you want | what to do | what comes back |
| --- | --- | --- |
| restart with the last chat [1] [3] | `/exit` in chat, then `claude --continue` in the same folder | the latest conversation, any active goal and usually the same model and permission mode |
| pick an older chat [3] | `claude --resume` | the selected chat, usually in the mode you'd get with a new session |
| open a chat by name [3] | `claude --resume <name>` | a single match usually keeps its permission mode. several matches open the picker |
| switch chats without quitting [3] | `/resume` | your current permission mode usually carries over to the other chat |
| undo an edit [4] | a restore can overwrite edits. copy the files first, then open `/rewind` | choose an earlier version of the code, the chat or both |
| start fresh [3] | `/clear` | a blank chat. you can still reopen the old one |
| apply an installed update [1] | `/restart` when the footer offers it | the same chat. requires pro, max or ultra and a native install of claude code v2.1.288 or later on macos or linux. excludes wsl |
| reconnect tools or folders [3] | repeat `--mcp-config` or `--add-dir` with the original values | the extra servers or folders you name when you relaunch |
| review permissions [3] [8] | read the mode in the status bar [9] | saved rules still apply. temporary edit approvals expire. bypass mode doesn't carry over from a saved chat |

see also: [codex resume](https://dusk.bot/guides/codex-resume), [claude code /fork](https://dusk.bot/guides/claude-code-fork)

## how do i restart claude code without closing the terminal?

quit from the chat and leave the terminal open. [1] claude code, anthropic's coding assistant, saves your conversation locally as you go. [5] [3]

```
/exit
```

at your regular terminal prompt, run this in the same folder. if the terminal closed, reopen it in the project folder and start here. [3]

```
claude --continue
```

wrong chat? type this inside claude code to switch. [3]

```
/resume
```

at an empty claude code prompt, you can also press ctrl+d twice to exit. the second press must come within 800 milliseconds. [12] with a draft in the prompt, the shortcut can delete a character. [12]

see also: [claude code exit code 1](https://dusk.bot/guides/claude-code-exited-with-code-1)

## how do i find an older claude code session?

open the session picker from your terminal in the project folder. [3]

```
claude --resume
```

press / to search. highlight a chat and press Space to preview it or Enter to resume. if you remember the pull request, paste its link to find the chat that created it. [3]

can't find the chat? press CtrlA to include every project on this computer. for another project, claude code may copy a command to your clipboard. paste it into your terminal to change folders and resume. [3]

press CtrlR to name a highlighted chat. next time, replace `<name>` with that name to skip the list. [3]

```
claude --resume <name>
```

## what does claude code remember after a restart?

claude code restores your messages, tool calls and results. if claude code shortened a long chat, restarting won't expand it. claude sees the summary and the messages that remain in full. [3]

- **files.** your files stay as they are. if you switched git branches, claude sees the current branch's files. [5]
- **model.** claude code usually keeps the same model. it can switch if anthropic retires that model or your settings exclude it. [6]
- **goal.** an active goal comes back. its timer and turn count reset. the picker restores goals from claude code v2.1.239 onward. [7]
- **unfinished work.** background shell commands and monitors from the chat you quit don't restart. look for a note about unfinished work in the conversation. [3]

repeat `--mcp-config` for any [mcp servers](https://dusk.bot/guides/what-is-mcp) you connected that way. repeat `--add-dir` for extra folders, even ones you added during the chat. [3]

if you restricted tools with `--tools` or `--disallowedTools` at launch, pass those options again. the saved chat doesn't include those restrictions. [2] [3]

## why is claude code asking for permission again?

if you allowed edits for one session, that approval expires when you quit claude code. a saved rule for a shell command can last across sessions in the same repository. [8]

suppose you left a chat in **accept edits** mode. `claude --continue` can bring that mode back. picking the same chat with `claude --resume` uses your usual starting mode. [3] [9]

the picker usually restores **plan mode** if that's where you left off. so does `/resume` inside a chat, unless you already opened that conversation since launching claude code. then your current mode carries over. [3]

[bypass mode](https://dusk.bot/guides/claude-code-dangerously-skip-permissions) lets claude code run commands without asking. [9] reopening a saved chat won't turn bypass on by itself. launch options or your settings can still enable it. [3]

want claude to ask before most edits? at the chat prompt, press ShiftTab until the status bar shows **manual**. [9]

## can i undo a code change and keep the conversation?

yes. claude code saves checkpoints with your chat, so you can undo an edit after restarting. [4]

restoring code can overwrite your own later edits. copy the files first. to keep your edits, restore only the conversation. [4]

press Esc twice at an empty prompt or open the rewind menu from the chat with this command. [4]

```
/rewind
```

select the prompt that led to the change. [4]

- **restore code** undoes tracked edits and keeps the whole conversation.
- **restore conversation** keeps your files and puts the old prompt back in the input box.
- **restore code and conversation** takes both back to that point.

claude code offers to restore files only when its editing tools tracked changes. a file changed only by shell commands stays as it is. most edits made by a subagent stay too, unless claude had already edited that file in your chat. use git to undo those. [4]

if you rewind the conversation, send your next message before quitting. claude code saves the rewind with that message. otherwise later messages can reappear when you resume, even though the files stay restored. [4]

## why can't i find /restart in claude code?

the `/restart` shortcut requires pro, max or ultra. you need a native install of claude code v2.1.288 or later on macos or linux. [1]

when the footer offers a restart, enter this in the chat to apply the [claude code update](https://dusk.bot/guides/update-claude-code) and resume. [1]

```
/restart
```

on windows or wsl, use `/exit` and reopen the chat with `claude --continue` from your project folder. [1] [3]

## questions

### does /clear restart claude code or delete the conversation?

no. this command starts a blank chat and leaves claude code running. [1]

```
/clear
```

use `/resume` to recover the previous conversation. [3] until you quit or switch sessions, the previous chat also appears at the top of the rewind menu. [4]

### how long can i resume a claude code session?

by default, claude code removes local terminal transcripts older than 30 days. `cleanupPeriodDays` controls that window. [10] archiving a chat won't protect it from cleanup. [3]

### how do i reopen a claude code chat in vs code?

open the original folder in vs code. select the chat under **session history** at the top of the claude code panel. if the button is missing, click the claude icon in the activity bar. [11]

### why won't claude --continue open my background session?

if the last chat is running in the background, `claude --continue` prints the session id and exits. [3] in claude code v2.1.285 or later, run `claude --resume` and choose the row marked `bg` to reconnect. [3] the running session keeps its permission mode. [3]

## sources

1. [claude code commands](https://code.claude.com/docs/en/commands), checked 28 december 2026
2. [claude code terminal commands and flags](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
3. [how claude code saves and resumes sessions](https://code.claude.com/docs/en/sessions), checked 28 december 2026
4. [claude code checkpoints and file recovery](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
5. [how claude code works across branches](https://code.claude.com/docs/en/how-claude-code-works), checked 28 december 2026
6. [which model a resumed session uses](https://code.claude.com/docs/en/model-config), checked 28 december 2026
7. [resuming a claude code goal](https://code.claude.com/docs/en/goal), checked 28 december 2026
8. [how long approvals last in claude code](https://code.claude.com/docs/en/permissions), checked 28 december 2026
9. [claude code permission modes](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
10. [when claude code removes local transcripts](https://code.claude.com/docs/en/claude-directory), checked 28 december 2026
11. [claude code session history in vs code](https://code.claude.com/docs/en/vs-code-guide), checked 28 december 2026
12. [claude code keyboard shortcuts](https://code.claude.com/docs/en/interactive-mode), checked 28 december 2026

## read next

- [**how do i set up hermes agent on discord?** a mention can bring earlier messages along.](https://dusk.bot/guides/hermes-agent-discord)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what does human in the loop mean?** decide while you can still change the result.](https://dusk.bot/glossary/human-in-the-loop)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
