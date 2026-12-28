---
title: "OpenCode vs Pi for coding in the terminal"
description: "OpenCode has plan mode and subagents. Pi starts with four tools. Compare permission prompts, plugins, file recovery and LSP support in OpenCode v2 and Pi."
url: https://dusk.bot/vs/opencode-vs-pi
---

# opencode vs pi for coding

pick opencode if you want plan mode and subagents built in. [1] pick pi if you want a small terminal coding agent you can extend with typescript. [16]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/opencode-vs-pi#how-made)

by default, both can edit your code without asking. [3] [4] when the read tool opens your `.env` file, opencode asks first and pi doesn't. [3] [5]

## the short version

### pick opencode if

- you want a second agent to trace a bug in the background and report back. [1]
- you want to set approval rules for shell commands without writing a plugin. [3]
- you want to undo a reply and the file changes that went with it. [12]

### pick pi if

- you want to choose the tools the model sees for each job. [2]
- you want to change a tool's arguments before it runs. [11]
- you like to go back to an earlier question and keep both versions of the conversation. [13]

see also: [hermes vs opencode](https://dusk.bot/vs/hermes-agent-vs-opencode), [openclaw vs opencode](https://dusk.bot/vs/openclaw-vs-opencode)

## what comes with opencode and pi?

|  | OpenCode | Pi |
| --- | --- | --- |
| best fit [1] [9] | you want the agent to plan and delegate work | you want a small terminal agent you can extend |
| starting tools [15] [2] | file editing, code search, shell commands and web tools | four tools (`read`, `bash`, `edit` and `write`) |
| planning and delegation [1] [9] | plan mode plus the explore and general subagents | no subagents or plan mode out of the box |
| edits and shell commands by default [3] [4] | the build agent can do both without asking | pi can do both even if you decline to trust the project |
| opening an `.env` file with the read tool [3] [5] | asks first for `.env` and `.env.local` files | no prompt if your account can read the file |
| outside the project [3] [4] | edits outside the project folder go ahead without a prompt | commands can reach other files your account can access |
| how to add an approval step [3] [11] | set a rule for a command or file path | use an extension to ask before a tool runs |
| language servers (lsp) [6] [7] [8] | v1 runs language servers. v2 keeps the settings only | add an extension and a language server |
| custom tools [10] [11] | server plugins can add tools and agents | typescript extensions can add tools or change existing ones |
| going back to an earlier message [12] [13] | snapshots can also restore files in the active git folder | branches keep chat history. save file changes separately |
| mcp support [17] [18] | yes, local and remote servers | yes, local and remote servers |
| open source [19] [20] | yes, mit licence | yes, mit licence |

see also: [claude code alternatives](https://dusk.bot/alternatives/claude-code)

## when do opencode and pi ask permission?

opencode asks before its read tool opens `.env.local` but lets `.env.example` through. pi treats both like ordinary files. [3] [5]

the catch is how the agent opens the file. opencode's default build agent follows separate rules for shell commands. a command can still read the same file with your account's permissions. [3]

pi can ask whether you trust a project before loading its settings and extensions. even if you decline, pi still reads project instructions by default. your answer doesn't limit which files its tools can reach. [4]

if you need to keep private files out of reach, neither default fits. [limit what the agent can access](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer) by running the whole app in a container or virtual machine. share only the files it needs and leave unrelated credentials outside. [4]

## does opencode still have built-in lsp?

opencode v1 has built-in language server support. v2 keeps your `lsp` settings but doesn't start a language server. [7] [6]

in v1, a language server can flag a type error for the agent after an edit. in v2, opencode recommends using the project's type checker or compiler instead. [7] [6]

pi's default tools don't include lsp either. [2] the third-party `pi-lsp-extension` can find references to a function. it can also report errors after an edit if the language server for that file is already running. [8]

## how much do you have to build in pi?

you can fix a bug in pi without writing an extension. the default tools can read the code, edit it and run the project's tests. [2] for a separate planning mode or a subagent, you'll need a package or your own code. [9]

opencode's plan mode blocks direct edits to project files. shell commands still follow their own permission rules. [1] [3] if you want a reviewer you can call by name, you can define one in markdown. give the reviewer its own restrictions on edits and shell commands. it won't inherit them from the parent agent. [1]

pi lets you pick tools for a single review. this command leaves out the shell and file edits. it doesn't switch off [mcp tools](https://dusk.bot/guides/what-is-mcp), so look at what your connected servers can change first. [2]

from the docs, read 28 december 2026. [2]

```
pi --tools read,grep,find,ls --print "Review this project"
```

## do i need a plugin to approve edits?

opencode has approval rules built in. in pi, use an extension to ask before each edit. [3] [11]

in opencode, set the `edit` rule to `ask` for the paths you care about. that covers writes and patches too. use `external_directory` to ask about access outside the repo. reserve plugins for jobs like adding a tool to the server or changing the terminal interface. [3] [10]

a pi extension can show you the arguments of a proposed tool call and block it if you decline. pi's extension examples include approval prompts and rules to protect particular files. [11]

## can you undo what the agent changed?

opencode can bring back files it captured in a git snapshot. pi's session tree takes you back to an earlier message. [12] [13]

say you start opencode in the `web` folder of a git repo. build can edit a file in the neighbouring `api` folder without asking. that edit falls outside the snapshot, even though both folders belong to the same repo. [3] [12]

save your own changes before restoring a snapshot. opencode can overwrite newer edits to the same file. [12]

in pi, you can revise a question and keep the original answer on another branch. the branch records the conversation. use git to keep a matching copy of the code. [13] [11]

## how we checked

we compared opencode v2's build agent with the pi terminal app on 28 december 2026. [1] [6] we read each maker's permission rules and the code for pi's read tool. [4] [5] we kept optional extensions separate from the defaults.

## questions

### can i use the same chatgpt plan with opencode and pi?

yes. both let you sign in with [chatgpt plus or pro](https://dusk.bot/ai-plans/chatgpt). usage counts against your plan in either app, even when opencode shows no cost for a request. a claude plan is different. opencode can use one through claude code installed and signed in on your machine, while pi doesn't list claude among its supported subscriptions. [21] [22]

### which is easier to use with ollama?

opencode finds compatible models on a local ollama server automatically. in pi, you add the server and model to `models.json` yourself. if you already use the llama.cpp router, pi connects to it directly. [21] [14]

### can i keep my project instructions if i switch to pi?

yes. both read `AGENTS.md` files. opencode falls back to `CLAUDE.md` when the same folder has no `AGENTS.md` file. pi also looks for `AGENTS.override.md` and gives it priority in that folder. [23] [24]

## sources

1. [opencode agents and reviewer permissions](https://opencode.ai/docs/agents), checked 28 december 2026
2. [pi command line and default tools](https://docs.earendil.com/pi/latest/cli), checked 28 december 2026
3. [opencode permission defaults and directory rules](https://opencode.ai/docs/permissions), checked 28 december 2026
4. [pi project trust and isolation](https://docs.earendil.com/pi/latest/security), checked 28 december 2026
5. [pi's built-in read tool source code](https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/src/core/tools/read.ts), checked 28 december 2026
6. [opencode v2 migration guide and lsp settings](https://opencode.ai/docs/migrate-v1/), checked 28 december 2026
7. [opencode v1 language servers](https://opencode.ai/v1/docs/lsp/), checked 28 december 2026
8. [pi package directory, pi-lsp-extension](https://pi.dev/packages/pi-lsp-extension), checked 28 december 2026
9. [pi coding agent readme](https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/README.md), checked 28 december 2026
10. [opencode plugins for the server and interface](https://opencode.ai/docs/build/plugins/), checked 28 december 2026
11. [pi extensions and tool approval examples](https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/docs/extensions.md), checked 28 december 2026
12. [opencode snapshot coverage and restore limits](https://opencode.ai/docs/snapshots), checked 28 december 2026
13. [pi sessions and conversation branches](https://docs.earendil.com/pi/latest/sessions), checked 28 december 2026
14. [pi local models and ollama setup](https://docs.earendil.com/pi/latest/models), checked 28 december 2026
15. [opencode built-in tools](https://opencode.ai/docs/tools/), checked 28 december 2026
16. [pi: pi cli](https://pi.dev/cli), checked 28 december 2026
17. [opencode docs: mcp servers](https://opencode.ai/docs/mcp-servers), checked 28 december 2026
18. [pi docs: mcp servers](https://docs.earendil.com/pi/latest/mcp), checked 28 december 2026
19. [opencode repository: licence](https://raw.githubusercontent.com/anomalyco/opencode/dev/LICENSE), checked 28 december 2026
20. [pi repository: licence](https://raw.githubusercontent.com/earendil-works/pi/main/LICENSE), checked 28 december 2026
21. [opencode docs: providers](https://opencode.ai/docs/providers), checked 28 december 2026
22. [pi docs: subscriptions](https://docs.earendil.com/pi/latest/subscriptions), checked 28 december 2026
23. [opencode docs: instructions](https://opencode.ai/docs/instructions), checked 28 december 2026
24. [pi docs: configuration](https://docs.earendil.com/pi/latest/configuration), checked 28 december 2026

## read next

- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**what is the claude code harness?** how claude knew which line to change.](https://dusk.bot/guides/claude-code-harness)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**kimi vs claude for coding and everyday work** what an hour of coding costs.](https://dusk.bot/vs/kimi-vs-claude)
- [**kiro vs claude code** one feature, two ways to start.](https://dusk.bot/vs/kiro-vs-claude-code)
- [**what's the best ai subscription if you only buy one?** one plan can cover more than one job.](https://dusk.bot/ai-plans/best-ai-subscription)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
