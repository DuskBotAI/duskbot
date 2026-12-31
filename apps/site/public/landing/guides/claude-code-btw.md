---
title: "Claude Code /btw for side questions during a task"
description: "Ask a side question while Claude Code works. See what /btw can read, how to reopen an answer and when to queue a message instead."
url: https://dusk.bot/guides/claude-code-btw
---

# what does /btw do in claude code?

at the claude code prompt, type `/btw` followed by a question to get an answer while claude keeps working. [2] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-btw#how-made)

neither the question nor the answer enters the main conversation. [2] claude can explain code it already read, but it can’t open another file. [1] the answer still costs tokens. [1]

## when should i use /btw, a queued message, a subagent or /fork?

use `/btw` when the answer is for you. if you want claude to change what it’s doing, send the instruction in the main chat. [1] [2]

the last two rows assume agent view is on. with it off, `/subtask` disappears and `/fork` starts a subagent that reports back here. [2]

| what you need | what to use | what happens |
| --- | --- | --- |
| the name of a test that failed earlier [1] [2] | `/btw` followed by your question | claude answers from the test output it already has. the main task continues |
| the test name in claude’s final report [1] | queue a normal message with Enter | claude reads it when the current tool calls finish. anything still queued goes out at the end of the turn |
| a search through files claude hasn’t read [1] | a subagent | it starts with the instructions you give it and can use tools to find the answer |
| someone to investigate the side answer [1] | f in the local terminal overlay | a background subagent gets the main conversation plus the side question and answer, with full tool access |
| a different approach you want to try yourself [2] | `/branch` | you switch into a copy of the conversation. use `/resume` to return to the original |
| a second opinion that comes back to this chat [2] | `/subtask` followed by the task | a background subagent starts with the full conversation and returns its result here |
| a separate investigation you can continue later [2] | `/fork` followed by a prompt | a copy of the conversation starts work in a new background session. you stay in this one |

## how do i ask a side question while claude is working?

**start the message with `/btw` at the claude code prompt.** [1]

type `/` to open the command menu, then `btw` to narrow the list. add a space and your question. press Enter. [1]

suppose claude ran the login tests and is working on a fix. ask about the earlier results.

```
/btw which login test failed first, and what did it expect?
```

claude can use your messages, its earlier replies and the results of tools it ran. it can’t see the reply it’s still writing. [1]

if you want the answer in the final report, send this as a normal message at the same prompt. [1]

```
include the failing test name and the expected value in your final report.
```

## can /btw read a file or run a test?

**no. `/btw` can explain the last test run, but it can’t run the test again.** [1]

say claude read `login.test.ts` before you edited it. the side answer can describe the earlier assertion. to find out what the file says now, ask claude to read it again in the main chat. [1]

if a side answer contains what looks like a tool call, don’t treat it as a result. since v2.1.269, claude code flags those calls as never executed. [3] close the answer and press Ctrl+O to see which tools claude ran. [1]

to give a [background subagent](https://dusk.bot/guides/claude-code-subagents) full tool access, press f on the answer in a local terminal session. [1] the subagent gets the question and answer too. find it below your prompt. [1] use `/fork` for a separate session when agent view is on. [2]

## how do i scroll, copy or reopen a /btw answer?

**in the terminal, scroll with Up and Down. press c to keep a copy.** [1]

claude code added c in v2.1.163. [3] it copies the original markdown, so long lines won’t break where the terminal wrapped them. [1]

press Space, Enter or Esc to close the answer. [1] from v2.1.212 onward, you can reopen the latest exchange by typing the command alone at the claude code prompt. [3]

```
/btw
```

- **older answers.** press Shift+Left to go back and Shift+Right to return toward the newest answer. [1]
- **arrows do nothing.** try Tab and Shift+Tab to cycle through the answers. [1]
- **an older guide says to use plain arrows.** claude code introduced those shortcuts in v2.1.187 and changed them in v2.1.257. [3]

see also: [claude code /buddy](https://dusk.bot/guides/claude-code-buddy), [openclaw commands](https://dusk.bot/guides/openclaw-commands)

## can i ask a follow-up question?

**in the terminal, close the answer and ask another `/btw` question. in vs code, reply in the side panel.** [1]

the terminal overlay takes one question at a time. after the login example, type this at the claude code prompt. [1]

```
/btw what value did that test get instead?
```

a local terminal session shows five earlier questions above the answer. [1] claude can use the newest 20 side exchanges until you clear them or exit claude code. [1]

in claude code for vs code, open the extension’s chat panel and enter `/btw` with your question. type follow-ups in the side question panel. you need extension v2.1.227 or later. [1]

the extension keeps the newest 20 exchanges across window reloads. it uses `cleanupPeriodDays` to expire stored threads when it can determine the retention period safely. [1]

## does /btw cost tokens?

**yes. when the prompt cache is warm, most of the cost comes from writing the answer.** [1]

the cache lets claude reuse the conversation it already read. that’s why a question about the main chat can cost little beyond the reply. the side exchange also stays out of the main conversation. [1] [2]

if your next message cost you the whole conversation again after a break, [update claude code](https://dusk.bot/guides/update-claude-code). v2.1.339 fixed a `/btw` bug that caused that charge. [3]

already short on space? `/btw` leaves the existing conversation intact. at the claude code prompt, use `/context` to see what takes up room or [summarize earlier messages with `/compact`](https://dusk.bot/guides/claude-code-compact). [2]

## questions

### why did my /btw question join the message queue?

claude code runs a slash command only when it starts your message. if you put `/btw` after other text, the whole message can join the queue. [1]

while it’s still queued, press Up from the first line of the prompt. that brings back the queued messages together. separate the question and send it with `/btw` first. [1]

### why did /btw stop after offering to read a file?

older versions could show only the opening line when claude tried to use a tool. v2.1.326 added a notice for that case. [3] ask about a passage claude already has, or paste the passage into your side question. v2.1.81 fixed missing pasted text during an active response. [1] [3]

### can i ask /btw what a subagent did?

yes. in v2.1.314 or later, open the subagent’s transcript and ask your question there. claude uses that transcript and the side questions you asked from it. if you open an agent team teammate’s transcript instead, claude still answers from the main conversation. [1]

### why did pressing f ask my question twice?

claude code fixed that bug in v2.1.346. [3] the fork already gets your side question and its answer, so you can continue from there without typing the question again. [1]

## sources

1. [claude code interactive mode and side questions](https://code.claude.com/docs/en/interactive-mode), checked 29 december 2026
2. [claude code commands and background sessions](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [claude code changelog and /btw fixes](https://code.claude.com/docs/en/changelog), checked 29 december 2026

## read next

- [**how does claude code turn a prompt into a file edit?** the model chooses. the tool edits.](https://dusk.bot/guides/claude-code-architecture)
- [**how do i fix “prompt is too long” in claude code?** keep the edits. take back the paste.](https://dusk.bot/guides/claude-code-prompt-is-too-long)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
