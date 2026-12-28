---
title: "OpenClaw vs OpenCode and when to use both"
description: "OpenClaw is an assistant you can text. OpenCode works in your codebase. See how OpenClaw can start OpenCode from Telegram and which app handles the reply."
url: https://dusk.bot/vs/openclaw-vs-opencode
---

# openclaw vs opencode

choose openclaw for a personal assistant you can text on whatsapp or telegram. [22]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/openclaw-vs-opencode#how-made)

choose opencode for a coding agent that can track down bugs and edit your project files. [7] [4] if you want to work on code from chat, openclaw can start opencode for you. [1] link a telegram topic to that session and opencode answers you there. [2] [3]

## the short version

### pick openclaw if

- you want a recurring reminder in the chat where you asked for it. [15]
- you want to read a public github issue and its discussion alongside your messages. [17]

### pick opencode if

- you want to review specific files without leaving your terminal. [4]
- you want to undo a bad edit and try a different prompt in the same git project. [5]

## what's the difference between openclaw and opencode?

|  | OpenClaw | OpenCode |
| --- | --- | --- |
| what you get [6] [7] | an open source personal assistant you reach through chat apps | an open source coding agent |
| where you ask [6] [7] | whatsapp, telegram and other chat apps, or openclaw's own apps | terminal, desktop app, web app |
| when you use both [1] [2] | starts opencode and passes along messages from a linked chat | edits files on the computer running openclaw and replies in that chat |
| automating a task [15] [4] | schedules jobs and sends results to chat while the gateway runs | runs from a script or a github actions workflow you set up |
| recovering code changes [8] [5] | saves a snapshot before removing a git worktree it manages | can roll back a prompt and the files it changed in a git project |
| file access by default [23] [24] | tools can reach outside the workspace unless sandboxing is on | edits outside the project folder go ahead without a prompt |
| model costs [6] [13] [16] | run a local model or use a provider's plan or api key | some chat models cost nothing inside opencode. that offer doesn't carry over to other apps |
| open source? [25] [26] | yes, mit licence | yes, mit licence |

see also: [hermes vs opencode](https://dusk.bot/vs/hermes-agent-vs-opencode), [claude code harness](https://dusk.bot/guides/claude-code-harness), [kimi vs claude](https://dusk.bot/vs/kimi-vs-claude), [opencode vs cursor](https://dusk.bot/vs/opencode-vs-cursor)

## can i start opencode from an openclaw chat?

yes. openclaw can give opencode a single task or link a [telegram topic](https://dusk.bot/guides/openclaw-telegram) to a coding session. [2] [3]

say a discount disappears at checkout. ask openclaw to have opencode trace the bug as a one-off task. openclaw reads the result and sends you a summary. [2] [19]

if you want to work through the fix, ask openclaw to start opencode in a topic of its own. every follow-up there goes straight to opencode while the link lasts. keep personal requests in another chat. [3] [19]

openclaw starts opencode on the computer running its gateway, the service that connects your chats. [1] [6] that computer needs openclaw's `acpx` plugin and the opencode command-line app. opencode needs access to the project folder and its own model sign-in there. [1]

## does picking opencode as a model provider start the coding agent?

no. choosing a model from opencode zen or go tells openclaw where to send prompts. openclaw still handles the task. [9]

for the coding agent, ask openclaw to start an opencode session through the agent client protocol (acp). that's how the `acpx` plugin talks to the coding app. [1] [18]

opencode reserves its free chat models for the opencode app. [16] some of them use what you send to improve the model, so keep private code out. [16] [choosing a model for openclaw](https://dusk.bot/guides/best-model-for-openclaw) from those catalogs requires a paid zen model or a separate go subscription. [16] [9]

## can openclaw write code without opencode?

yes. openclaw can edit files and run commands if its tool settings include them. [20]

by default, commands on the gateway computer run without asking you. set `tools.exec.mode` to `ask` if you want to approve commands that aren't on your allowlist. [21] you can also ask openclaw to open a github pull request. you need write access and the workspace must be idle. [10] [11]

start in opencode if you expect a few rounds of edits. you can go back to an earlier message, restore the files opencode changed and rewrite the request. file recovery needs a git repository and a successful snapshot. [5]

openclaw can give a task its own copy of the project on a separate branch. that's a managed git worktree. before openclaw removes the worktree, it saves a snapshot so you can recover the changes later. [8]

## what can opencode change when openclaw starts it?

opencode can change files its undo feature can't restore. by default, opencode can run shell commands and edit files outside the project without asking. [24] its snapshots cover only the active folder in a git checkout. [5]

if you need a guarantee that edits stay in one folder, neither app gives you that by default. [23] [24] opencode uses its own permissions when openclaw starts a session through acp. openclaw blocks that launch from a sandboxed chat. [2]

set opencode to ask before accessing outside folders and limit which shell commands it can run. [24] if the work needs to stay inside [openclaw's sandbox](https://dusk.bot/guides/is-openclaw-safe), use an openclaw sub-agent with sandboxing required. [2]

## do i need openclaw to automate a code review?

no. github actions can start opencode when someone opens a pull request. opencode's guide shows a workflow that reviews the checked-out code and prints its findings. [4]

choose openclaw when you want a report in chat at a set time. the gateway has to be running when the job is due. if the gateway restarts, openclaw reschedules overdue agent jobs. [15]

if you need the report [while your laptop sleeps](https://dusk.bot/agents-when-laptop-closed), run the gateway on a server that stays on. [13]

## how we checked

we compared the steps in both projects' guides, from the first message to the file changes you can undo. we also read openclaw's separate guides to starting opencode and using its models. all sources read on 28 december 2026.

## questions

### can i continue an existing opencode session in openclaw?

yes, if the session lives on the gateway machine. openclaw's opencode plugin lists saved sessions in the sidebar. choose **continue** on a local session to pick up the conversation. sessions on a paired device are view-only. [12]

### can i use opencode from my phone without openclaw?

yes. opencode's web app works in a browser. by default the server only accepts connections on the computer running opencode. remote pairing makes the server reachable over the internet and requires a password. keep the pairing link private. [14]

### do openclaw and opencode read the same instructions?

both read `AGENTS.md`, but the location matters. openclaw reads the copy in the assistant's workspace. opencode looks for project instructions starting in the directory where you work. put the build and test rules in the project so opencode can find them. [23] [27]

## sources

1. [openclaw's acp setup and supported coding agents](https://docs.openclaw.ai/tools/acp-agents/quickstart), checked 28 december 2026
2. [openclaw's acp replies and sandbox limits](https://docs.openclaw.ai/tools/acp-agents/delivery), checked 28 december 2026
3. [linking an openclaw chat to a coding session](https://docs.openclaw.ai/tools/acp-agents/bindings), checked 28 december 2026
4. [opencode commands and github actions](https://opencode.ai/docs/cli/commands), checked 28 december 2026
5. [opencode snapshots and file recovery](https://opencode.ai/docs/snapshots), checked 28 december 2026
6. [openclaw project overview](https://raw.githubusercontent.com/openclaw/openclaw/main/README.md), checked 28 december 2026
7. [opencode introduction](https://opencode.ai/docs), checked 28 december 2026
8. [openclaw managed git worktrees](https://docs.openclaw.ai/concepts/managed-worktrees), checked 28 december 2026
9. [opencode zen and go models in openclaw](https://docs.openclaw.ai/providers/opencode), checked 28 december 2026
10. [publishing a github pull request from openclaw](https://docs.openclaw.ai/gateway/config-tools/github-identity), checked 28 december 2026
11. [openclaw chat controls and github access](https://docs.openclaw.ai/web/control-ui/chat), checked 28 december 2026
12. [openclaw's opencode plugin and saved sessions](https://docs.openclaw.ai/plugins/reference/opencode), checked 28 december 2026
13. [openclaw on a laptop or server](https://docs.openclaw.ai/help/faq-first-run/providers-and-hosting), checked 28 december 2026
14. [opencode web access and browser pairing](https://opencode.ai/docs/cli/web), checked 28 december 2026
15. [how openclaw schedules jobs](https://docs.openclaw.ai/automation/cron-jobs/how-it-works), checked 28 december 2026
16. [opencode console model access and free tier](https://opencode.ai/docs/console/models), checked 28 december 2026
17. [openclaw's github reader](https://docs.openclaw.ai/plugins/github), checked 28 december 2026
18. [how openclaw runs coding agents through acp](https://docs.openclaw.ai/tools/acp-agents), checked 28 december 2026
19. [asking openclaw to start a coding session in chat](https://docs.openclaw.ai/tools/acp-agents/runbook), checked 28 december 2026
20. [openclaw file edits and command tools](https://docs.openclaw.ai/tools), checked 28 december 2026
21. [openclaw's default approval settings for commands](https://docs.openclaw.ai/tools/exec-approvals), checked 28 december 2026
22. [openclaw docs: personal assistant](https://docs.openclaw.ai/start/openclaw), checked 28 december 2026
23. [openclaw docs: agent workspace](https://docs.openclaw.ai/concepts/agent-workspace), checked 28 december 2026
24. [opencode docs: permissions](https://opencode.ai/docs/permissions), checked 28 december 2026
25. [openclaw repository: licence](https://raw.githubusercontent.com/openclaw/openclaw/main/LICENSE), checked 28 december 2026
26. [opencode repository: licence](https://raw.githubusercontent.com/anomalyco/opencode/dev/LICENSE), checked 28 december 2026
27. [opencode docs: instructions](https://opencode.ai/docs/instructions), checked 28 december 2026

## read next

- [**opencode vs pi for coding** both can edit before you say yes.](https://dusk.bot/vs/opencode-vs-pi)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**should i use codex or opencode with chatgpt plus?** switching tools won't reset your limit.](https://dusk.bot/ai-plans/codex-vs-opencode)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
