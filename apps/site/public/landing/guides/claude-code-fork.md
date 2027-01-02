---
title: "Claude Code /fork vs /branch, /subtask and --fork-session"
description: "Copy a Claude Code session without losing the original. See where the reply goes, how to switch back and when two chats can edit the same file."
url: https://dusk.bot/guides/claude-code-fork
---

# how do i fork a claude code session?

since v2.1.212, claude code’s `/fork` copies your chat into a background session when agent view is on. [6] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-fork#how-made)

you stay in the original, and the copy waits unless you include a prompt. [2] use `/branch` to switch into a copy or `/subtask` to get the result here. [1] from your shell, pair `--fork-session` with `--resume` or `--continue`. [7]

## which claude code command should i use to fork a session?

choose by where you want the next reply. a new session id keeps the conversations separate. a git worktree gives you a separate folder of files to edit. [3] [5]

the table covers terminal sessions from v2.1.221 onward. assume agent view is on unless the row says otherwise. [1]

| command | what it copies | where you work | shared files? | how to get back |
| --- | --- | --- | --- | --- |
| `/fork [prompt]` [1] [2] | chat so far | original, while the copy runs or waits | usually separate before edits. look for `edits this checkout` | you’re still here. find the copy in `claude agents` |
| `/branch [name]` [3] [5] | chat so far, under a new id | the copy | yes, same working folder | pick the original in `/resume` |
| `/subtask <task>` [4] [5] | chat, system prompt, tools and model | original, with a subagent below the prompt | treat the files as shared | the final answer comes back here |
| `claude --resume <name> --fork-session` [3] [5] | the named conversation, under a new id | the copy in this terminal | yes if you launch from the same folder | use `/resume` with the original name |
| `claude --continue --fork-session` [3] [5] | the latest eligible chat in this directory | the copy in this terminal | uses the folder you launch from | pick the original in `/resume` |
| `claude --worktree` [5] | a fresh git checkout, no chat history | a new session in its own folder | separate files and branch | switch back to your original terminal |
| `/fork` with agent view off [4] [5] | the parent chat and tools | original, with a forked subagent | treat the files as shared | the result comes back here |

## how do i start a fork and find it again?

**type `/fork` at the claude code prompt. leave out the task if you want to read the confirmation before the copy starts work.** [2]

the copy keeps your model, effort level, permission mode and any `don't ask again` grants you added during the session. [2]

```
/fork
```

the confirmation gives you the copy’s name and short id. to find it without leaving your original chat, open another terminal and run this in your shell. [2]

```
claude agents
```

in [agent view](https://dusk.bot/guides/claude-code-agent-view), select the copy’s row. press Space to send its first prompt or Enter to open the conversation. [2]

if you already know the job, include it in the original command instead. for example, type this at the claude code prompt. [1]

```
/fork trace how a payment retry could send two receipts. list the callers of sendReceipt without editing files.
```

the copy starts immediately. its findings stay in its own conversation unless one session messages the other where that feature is available. [2]

## how do i try another approach and return to the original?

**use `/branch` when you want to work in the copy yourself.** claude code preserves the original conversation at the point where you branch. [3]

suppose you’re deciding how to prevent duplicate receipts. keep the discussion about changing the mailer under a name you’ll recognize. type this at the claude code prompt. [3]

```
/rename receipt-mailer
```

now branch from that discussion to explore a change in the payment handler. [3]

```
/branch receipt-handler
```

the confirmation lists both session ids. you’re now in `receipt-handler`. to return to the mailer discussion, type the original name at the claude code prompt. [3]

```
/resume receipt-mailer
```

forgot the name? type `/resume` alone. highlight a conversation, press Space to preview it and Enter to open it. use Ctrl+W to include other worktrees of the same repository. [3]

one detail matters if you branch mid-task. background shell commands and subagents keep running. their output follows you into the new branch. [3]

## how do i get a side task’s answer back in this chat?

**use `/subtask` to send a job to a subagent that knows the conversation and reports back here.** [4]

the [subagent](https://dusk.bot/guides/claude-code-subagents) makes its own requests. those count toward the same usage limits as your main conversation. [4] at the claude code prompt, give it a specific question.

```
/subtask find the tests that cover repeated payment events. list their names and any missing cases. leave the files alone.
```

the subagent gets your conversation history, model, system prompt and tools. its tool calls stay out of the main chat. you get its final answer. [4]

to follow up before it finishes, select its row below the prompt with ↑ or ↓. press Enter to open its transcript and Esc to return. [4]

if the answer is already in the conversation, try [a side question with /btw](https://dusk.bot/guides/claude-code-btw). it has no tools and leaves the answer out of your chat history. [4]

see also: [claude code agent teams](https://dusk.bot/guides/claude-code-agent-teams), [codex subagents](https://dusk.bot/guides/codex-subagents)

## how do i fork a saved session from the shell?

**add `--fork-session` to give the copy its own session id.** [7] if two terminals resume the same conversation at once, both can write to one transcript. messages can go missing when you reopen it. add the flag to both commands to keep both conversations. [3]

to start from the mailer discussion, run this in your shell. replace `receipt-mailer` with your session name or id. [3] [7]

```
claude --resume receipt-mailer --fork-session
```

to copy the latest eligible conversation in your current directory, run this instead. [3]

```
claude --continue --fork-session
```

if the latest chat is still running in the background, `--continue` can stop with `Your most recent conversation is running in the background`. use the first command with the chat’s name or full session id to make a copy. [3]

if you want to [continue the original after a restart](https://dusk.bot/guides/restart-claude-code), leave off `--fork-session`. [7]

## does forking a conversation copy my files too?

**a conversation copy doesn’t save a snapshot of your files.** if you edit `mailer.ts` after `/branch`, switching back to the original chat leaves that edit on disk. [3] [5]

from v2.1.221, claude code normally tells a `/fork` background session to create its own worktree before editing. [1] read the end of the confirmation before assigning two edits to the same file.

- **`edits this checkout`** means the copy can change the files you have open. keep one task read-only or give it a separate worktree. [2]
- **`runs in the origin tree`** means the copy starts outside your linked worktree. it normally creates its own worktree there before editing. [2]

with `--fork-session`, the copy starts in the directory where you launch claude. [5] to keep both the conversation and a separate set of files, create a worktree first. choose an unused folder and branch name. run these lines in your shell from the repository root. [5] [3]

```
git worktree add ../receipt-retry -b receipt-retry &&
cd ../receipt-retry &&
claude --resume receipt-mailer --fork-session
```

the new worktree has its own files. set up the project’s dependencies there. don’t count on uncommitted edits or ignored files from the original folder appearing in it. [5]

## why does /fork start a subagent or refuse to run?

**the meaning of `/fork` changed in v2.1.212. turning off agent view still gives you the earlier subagent behavior.** [6] [4]

- **v2.1.77.** claude code renamed the conversation branching command to `/branch` and kept `/fork` as an alias. [6]
- **v2.1.212.** `/fork` began creating a separate background session. `/subtask` took over the job of sending a side task back to the current chat. [6]
- **agent view off.** `/fork` starts a forked subagent and `/subtask` disappears. look for the subagent below your prompt. [4]

if you’re following older instructions, compare the version before you [update claude code](https://dusk.bot/guides/update-claude-code).

if claude code refuses to copy the session, look at how you launched it. a replacement system prompt or a `--tools` allowlist can prevent a fork. keep those restrictions and use `/branch` if you can explore the alternative in the same process. [2] [3]

## questions

### why does a fork ask for permission again?

`--fork-session` starts a separate process without your earlier `Allow for this session` grants. approve those actions again in the copy. `/branch` keeps the running process and its grants. [3] a background copy made with `/fork` also carries over permission grants you added during the session. [2]

### can i fork a conversation in vs code?

yes. claude code added `/fork` to vs code in v2.1.330. it forks the conversation after its last reply. [6] the extension and the command line share conversation history, so you can also open a saved conversation from your terminal. [3]

### does --fork-session copy my active goal?

from v2.1.349, if the original session is still open, its active goal stays there. you can give the copy [a separate goal](https://dusk.bot/guides/claude-code-goal). earlier versions could have both sessions working on the original goal. [6]

### can i recover the fork’s edits after deleting it from agent view?

you can lose uncommitted edits when agent view removes a worktree that claude created. commit changes you need and copy out any important ignored files before deleting the row. [2] [5] the conversation transcript stays on disk. reopening it won’t bring back a deleted worktree. [2] [5]

## sources

1. [claude code commands for branching and background work](https://code.claude.com/docs/en/commands), checked 29 december 2026
2. [copying and opening sessions in agent view](https://code.claude.com/docs/en/agent-view), checked 29 december 2026
3. [naming, branching and resuming claude code sessions](https://code.claude.com/docs/en/sessions), checked 29 december 2026
4. [how forked subagents work and return results](https://code.claude.com/docs/en/sub-agents), checked 29 december 2026
5. [keeping file edits separate with git worktrees](https://code.claude.com/docs/en/worktrees), checked 29 december 2026
6. [claude code command changes by version](https://code.claude.com/docs/en/changelog), checked 29 december 2026
7. [claude code command line flags for forking a session](https://code.claude.com/docs/en/cli-reference), checked 29 december 2026

## read next

- [**when does claude code turn off /advisor?** a saved advisor can sit out the whole chat.](https://dusk.bot/guides/claude-code-advisor)
- [**how do i use claude code game studios on my own?** play the first level before you plan the rest.](https://dusk.bot/guides/claude-code-game-studios)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
