---
title: "OpenCode vs Cursor after the move to Grok Build"
description: "Compare OpenCode’s free terminal agent with Cursor’s editor. See what happens to your models, project rules and old Pro plan after the SpaceX deal."
url: https://dusk.bot/vs/opencode-vs-cursor
---

# opencode vs cursor (now grok build)

pick opencode for a free terminal agent that works with your own model. [4] [7] pick cursor for an editor that suggests your next edit as you type. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/opencode-vs-cursor#how-made)

cursor is now grok build, spacexsi's coding app. [10] you can keep your old cursor pro plan and its allowance for third-party models. if you switch to the x subscription, you lose that allowance and can't switch back. [2]

## the short version

### pick opencode if

- you want to keep a copy of the agent you can change yourself. [4]
- you already pay for chatgpt plus or pro and want coding work to count against that plan. [7]
- you run models on your machine. opencode finds compatible models in ollama without an account. [7]

### pick cursor (grok build) if

- you want tab to catch a missing import or take you to the next file that needs an edit. [1]
- you want a cloud agent to open a pull request while your computer is off. [18] for new individual customers, cloud agents start at premium. [19]

## how do opencode and cursor compare?

|  | OpenCode | Cursor (Grok Build) |
| --- | --- | --- |
| who it's for [3] [7] [1] [6] | you like your editor and want to run your own model in the terminal | you want an editor with a plan that covers suggestions as you type |
| where you work [20] [10] | terminal, desktop app, web app | desktop app and editor, terminal, web, phone app |
| what's free [4] [5] [6] | the app, plus selected chat models for a limited time | limited use of the agent, chat and tab completions |
| your own model [7] [8] [14] | a local model, a provider key, chatgpt plus or pro, or a claude plan through claude code | chat accepts keys on premium, super and ultra or legacy pro, pro+ and ultra. tab uses built-in models |
| what a new subscription covers [5] [7] [9] | opencode go includes model usage. you can skip go if you pay a provider directly | grok and composer share a weekly allowance with grok chat. claude and gemini cost extra on premium, super and ultra |
| where the agent runs [21] [18] | your machine or your own server | your machine, or cloud agents |
| one catch [22] [19] | edits outside the project folder go ahead without a prompt | free and plus plans do not include cloud agents |
| what you keep after a sale [4] [10] [2] | your copy of the agent, with permission to modify it under the mit licence | cursor users kept their sessions and legacy plans. switching to the x subscription ends the old allowance for third-party models |

see also: [cursor alternatives](https://dusk.bot/alternatives/cursor), [cursor vs claude code vs codex](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)

## what did cursor users keep after the sale?

cursor users kept their editor, agent sessions and existing plans. [10] [2] spacex bought cursor in august 2026. [11] on 30 november 2026, cursor became grok build. [10]

your old [cursor plan](https://dusk.bot/ai-plans/cursor) keeps its price and features until you change or cancel it. [2] on legacy pro, pro+ and ultra, look at **other models** on your usage dashboard. that separate monthly allowance pays for third-party models. [2]

new customers start on the x subscription. [2] free and plus don't offer claude or gemini. on premium, super and ultra, grok build takes payment for claude and gemini from prepaid credit starting with your first request. [9] keep your old plan if you rely on its **other models** allowance.

if opencode changes hands, you can keep running and modifying the copy you have. the mit licence also lets you share it as long as you include the copyright and permission notices. [4] model access is separate. opencode lists some free models for a limited time. [5]

## is opencode cheaper if i already pay for a model?

opencode can save you a second subscription if you have room on a [chatgpt plus or pro plan](https://dusk.bot/ai-plans/chatgpt). sign in with chatgpt and the work counts against that plan. that's why opencode can show zero cost while your allowance falls. [7]

opencode also works with a claude subscription through [claude code](https://dusk.bot/ai-plans/claude-code). opencode's claude agent needs claude code version 2.1.248 or later on the same machine. [14] that connection works in local workspaces only. [14]

anthropic lets you sign in to the unmodified claude code program with your own subscription. it doesn't let other apps offer claude.ai login themselves. check its current terms before you rely on this. [17]

in the grok build editor, plus doesn't let you bring your own api key. [9] on individual premium, super and ultra plans, your provider bills you directly for chats that use your key. those chats leave your grok build allowance and prepaid credit untouched. [8]

if all you want from cursor is autocomplete, start with the free plan. grok build includes limited tab suggestions there. [6] adding a provider key won't get you more suggestions. [8]

## can i use opencode and cursor together?

yes. keep cursor open for tab suggestions and run opencode in a terminal in the same project. [1] [3] if both agents need to edit the same files, give each a separate git worktree. that way each works on its own copy. [23] [24]

both tools read `AGENTS.md` at the project root. [25] [26] put your build and test instructions there. leave rules that depend on cursor's file patterns in `.cursor/rules` where the editor can apply them selectively. [26]

if you already have a `CLAUDE.md` file at the root, copy over the instructions you still need. once opencode finds `AGENTS.md` in a folder, it skips that folder's `CLAUDE.md` file. [25]

## can opencode continue a chat i exported from the grok build terminal?

no. the grok build terminal exports chats as markdown. [12] opencode's session importer expects json. [13]

if you're halfway through a fix, keep the failing test in the project. give opencode the part of the transcript that explains what you've already ruled out.

## how we checked

we read the makers' docs on 28 december 2026. we compared individual plans and kept legacy cursor accounts separate from new signups. for the change of ownership, we used cursor's announcement, spacexsi's release notes and opencode's licence.

## questions

### does running opencode locally keep my code on my computer?

no. if you choose a hosted model, opencode sends your prompts to that provider. several of opencode's free models, including tidepool alpha free and iceman free, keep what you send and use it to improve the model. [5] to run the model on your computer too, connect opencode to a local ollama server. [7]

### does cursor send my provider key to its servers?

yes. the grok build editor sends your key to grok build's servers over an encrypted connection with each request. grok build says it discards the key after the request. [8]

your code goes through those servers too. with privacy mode off, cursor's data page says prompts and code can be stored and used to train its models. [16] privacy mode is on by default for teams. on your own plan, check it under **settings**, then **general**. [15]

### which terminal agent asks before every command?

neither does by default. opencode's build agent can run shell commands without asking. set the shell permission to ask if you want to review them. [22] grok build's terminal normally uses auto mode, which approves calls it considers safe. [27]

### which can keep coding with my laptop closed?

both can [work while your laptop sleeps](https://dusk.bot/agents-when-laptop-closed) if the job runs elsewhere. opencode's web app connects to the machine running opencode, so use a server that stays on. [21] grok build can run a cloud agent on its own machine. new individual customers need premium or higher. [18] [19]

## sources

1. [grok build tab suggestions across files](https://docs.grok.com/build/agents-window/help/ai-features/tab), checked 28 december 2026
2. [legacy cursor plans and what changes when you switch](https://docs.grok.com/build/agents-window/account/pricing/legacy-cursor-plans), checked 28 december 2026
3. [opencode in a project terminal](https://opencode.ai/docs/cli), checked 28 december 2026
4. [opencode's mit licence](https://raw.githubusercontent.com/anomalyco/opencode/dev/LICENSE), checked 28 december 2026
5. [opencode console models, availability and privacy](https://opencode.ai/docs/console/models), checked 28 december 2026
6. [grok build features on the free plan](https://docs.grok.com/build/agents-window/help/account-and-billing/pricing), checked 28 december 2026
7. [opencode providers, subscriptions and local models](https://opencode.ai/docs/providers), checked 28 december 2026
8. [using provider keys in the grok build editor](https://docs.grok.com/build/agents-window/help/models-and-usage/api-keys), checked 28 december 2026
9. [grok build models and pricing on the x subscription](https://docs.grok.com/build/agents-window/models-and-pricing), checked 28 december 2026
10. [spacexsi on the move from cursor to grok build](https://grok.com/news/cursor-is-now-grok-build), checked 28 december 2026
11. [cursor on joining spacex](https://cursor.com/blog/joining-spacex), checked 28 december 2026
12. [saving conversations from the grok build terminal](https://docs.grok.com/build/features/sessions), checked 28 december 2026
13. [opencode session imports and exports](https://opencode.ai/docs/cli/commands), checked 28 december 2026
14. [opencode claude agent requirements and billing](https://opencode.ai/docs/claude-agent), checked 28 december 2026
15. [grok build privacy mode](https://docs.grok.com/build/agents-window/help/security-and-privacy/privacy), checked 28 december 2026
16. [cursor on what it uses when privacy mode is off](https://cursor.com/data-use), checked 28 december 2026
17. [anthropic on using a claude subscription login](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026
18. [grok build docs: cloud agents](https://docs.grok.com/build/agents-window/cloud-agent), checked 28 december 2026
19. [grok build docs: cloud agents](https://docs.grok.com/build/agents-window/help/ai-features/cloud-agents), checked 28 december 2026
20. [opencode docs: intro](https://opencode.ai/docs), checked 28 december 2026
21. [opencode docs: web](https://opencode.ai/docs/cli/web), checked 28 december 2026
22. [opencode docs: permissions](https://opencode.ai/docs/permissions), checked 28 december 2026
23. [opencode docs: config](https://opencode.ai/docs/config), checked 28 december 2026
24. [grok build docs: worktrees](https://docs.grok.com/build/agents-window/configuration/worktrees), checked 28 december 2026
25. [opencode docs: instructions](https://opencode.ai/docs/instructions), checked 28 december 2026
26. [grok build docs: rules](https://docs.grok.com/build/agents-window/rules), checked 28 december 2026
27. [grok build docs: permissions](https://docs.grok.com/build/features/permissions), checked 28 december 2026

## read next

- [**hermes agent vs opencode** choose who starts the work.](https://dusk.bot/vs/hermes-agent-vs-opencode)
- [**openclaw vs opencode** openclaw can start opencode from chat.](https://dusk.bot/vs/openclaw-vs-opencode)
- [**opencode vs pi for coding** both can edit before you say yes.](https://dusk.bot/vs/opencode-vs-pi)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
