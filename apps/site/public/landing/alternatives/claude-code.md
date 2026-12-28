---
title: "Claude Code alternatives by cost, limits and what carries over"
description: "Compare Claude Code alternatives for usage limits, price, open source and model choice. See which read CLAUDE.md and which can import your chats and tools."
url: https://dusk.bot/alternatives/claude-code
---

# which claude code alternative should i use?

if you hit a claude code limit halfway through a fix, pick codex. codex can import your chat and use your chatgpt plus allowance. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/alternatives/claude-code#how-made)

opencode is an open source coding agent that reads `CLAUDE.md` when there’s no `AGENTS.md` beside it. [33] [29] for terminal work without a paid plan, try google antigravity. [28] for a local model, try pi. [5]

## the short version

### pick claude code if

- your build depends on claude code hooks. imported hooks can behave differently in codex. [1]
- you rarely hit the limit. claude pro, max and ultra let you cap extra spending each month. [10]

### pick another coding agent if

- you want to switch between claude and other providers in one chat. opencode supports that. [11]
- you already use github copilot. copilot cli can take a github issue through to a pull request. [34]

see also: [claude code harness](https://dusk.bot/guides/claude-code-harness)

## what can i take with me when i switch from claude code?

opencode reads project files in place. [29] codex can import the conversation that explains why you changed them. [1]

|  | which agent | what carries over from claude code | the catch |
| --- | --- | --- | --- |
| usage limits [1] [2] | codex cli with chatgpt plus | imports project instructions and up to 50 chats from the past 30 days | eligible requests can spend credits automatically once you reach your plus limit |
| price [3] [28] | google antigravity free | imports `~/.claude/CLAUDE.md` and personal skills. skips the project’s `CLAUDE.md` file | weekly gemini limit. you can’t buy extra usage on this tier |
| open source [4] [29] [30] | opencode, mit licence | reads `CLAUDE.md` unless that folder has `AGENTS.md` too. finds `.claude/skills` folders | edits outside the project folder go ahead without a prompt [35] |
| other models [5] [31] [32] | pi with a local model through `llama.cpp` or a provider you choose | reads `CLAUDE.md` or `AGENTS.md` in your working folder and its parents | copy tool connections into pi’s mcp settings |
| github issues [6] [7] [8] | github copilot cli | reads `CLAUDE.md` and `.claude/CLAUDE.md` alongside `AGENTS.md` and finds `.claude/skills` folders | copilot free picks the model for you |
| keep my setup [9] [10] | stay with claude code | everything, including hooks and project memory | on pro, max and ultra, you pay extra to keep going past a limit with usage credits |

## how do i keep coding when claude code hits a limit?

use a different plan’s allowance or wait for the reset. opening claude code in your editor won’t help. on pro, max and ultra, the editor and terminal share the same [claude limits](https://dusk.bot/ai-plans/claude-limits). [9]

if you have chatgpt plus, open [codex cli](https://dusk.bot/ai-plans/claude-code-vs-codex) in the same folder as your uncommitted edits. [2] in an idle session, enter this command from the docs, read 28 december 2026. [1]

```
/import
```

choose claude code and select the chat. if you connect to a remote server, codex looks for chats there. [1]

ask codex to compare the chat with the actual changes before it edits anything. the last fix you discussed might still be missing from the files.

see also: [codex vs opencode](https://dusk.bot/ai-plans/codex-vs-opencode), [cursor alternatives](https://dusk.bot/alternatives/cursor)

## which alternatives can i use without a paid plan?

google antigravity offers terminal access without a subscription. you need to be 18 or older with a personal google account in a supported country, including the us. [28] [36]

- **antigravity free and google ai plus** include gemini helium and hydrogen. claude models require paid google ai pro or ultra on personal accounts. pro trials don’t qualify. [13] [antigravity overages](https://dusk.bot/ai-plans/antigravity) use ai credits if you enable them on paid pro or ultra. [28]
- **codex** offers gpt-6 luna in the desktop app on chatgpt free and go, subject to rollout. [2] chatgpt plus includes terminal access. [2]
- **github copilot free** includes cli access and a credit allowance. [8] out of credits? wait for the monthly reset or set a budget for extra use. [17]
- **opencode** offers some models at no charge for a limited time. paid console models charge per request. [37]

## can claude code and opencode share one set of rules?

yes. put shared rules in `AGENTS.md` and add `@AGENTS.md` on its own line in your project’s `CLAUDE.md` file. [38]

without that import, the same checkout can give each agent different test instructions. when both files sit together, claude code normally reads `CLAUDE.md` and opencode reads `AGENTS.md` instead. [38] [29]

codex and antigravity read `AGENTS.md` directly. [39] [40] github copilot cli combines the files without a fixed order of priority. clear up conflicting rules first. [6]

## what happens to my skills, hooks and connected tools?

the chatgpt desktop app can import claude code memories, hooks and subagents. slash commands become skills. some mcp connections need a fresh sign-in. [1]

antigravity’s desktop app imports personal settings into a plugin. the app skips project memory, hooks and permission rules. leave project-only servers out of the import. a server from `.mcp.json` can become available across workspaces. [3]

pi accepts claude code’s `mcpServers` entries in `.pi/mcp.json` for a trusted project. [32] opencode uses a different format under `mcp.servers` in its configuration. [41]

## can a new agent change files without asking?

yes. back up unfinished work, including files git ignores.

- **codex cli** in auto mode edits files and runs commands in your workspace. its sandbox blocks network access by default. [42]
- **antigravity cli** starts in auto mode where available. it can approve some edits in other git repositories. request review pauses before writes. [43]
- **github copilot cli** generally allows reads. manual mode asks before edits you haven’t already allowed. [16]
- **opencode** snapshots can restore a deleted file if they captured it. restoring can overwrite your later edits to the same files. snapshots require git and skip ignored files and files outside the active directory. [14]
- **pi** runs commands with your account’s access, without a built-in sandbox. use a container with just the files pi needs. [15]

## where does my code go, and can it train a model?

even in a terminal, your model provider can receive code. on personal plans, training rules vary.

- **codex and claude code** both offer a training opt-out on personal plans. [19] [27] openai and anthropic can store personal data in the us and other countries. [18] [26]
- **google antigravity** can use interactions to improve models unless you opt out in settings. google staff and contractors may read them, so keep confidential code out. google processes data on servers around the world. [21] [20]
- **github copilot** on free, pro, pro+ and max can use code for training unless you opt out. github education’s free pro accounts are exempt. [23] github stores personal data in the us and other countries. [22]
- **opencode console** hosts models in the us and eu. the default is no retention or training. exceptions include iceman free and tidepool alpha free, which keep data for model improvement. nvidia logs use of the free nemotron models and says not to send personal or confidential data. [37]
- **pi** saves chats locally by default. your chosen provider receives the active conversation, so its training rules apply. [24] [25]

## how we checked

we read the makers’ plan terms and migration guides on 28 december 2026. we compared personal accounts and local projects. “reads” means the agent finds an existing file. “imports” means you choose what to copy.

## questions

### what’s the best open source claude code alternative?

pick opencode to reuse skills in both `.claude/skills` and `~/.claude/skills` without moving them. [4] pick pi to build your own tools in typescript. [25] [opencode and pi](https://dusk.bot/vs/opencode-vs-pi) use the mit licence. [30] [44] codex cli uses apache 2.0. [45]

### can i use my claude subscription in opencode?

yes. [opencode’s claude agent](https://dusk.bot/ai-plans/claude-code-vs-opencode) needs claude code installed and signed in. claude code still calls the model, so switching apps won’t give you a fresh claude allowance. [11] anthropic prefers api keys for third-party tools. it may allow your plan at its discretion and charge usage credits instead. [12]

### can i spend my monthly api credits on claude code overages?

no. the monthly api credits included with claude max and ultra don’t cover claude code overages. you can wait for the reset or buy separate usage credits at api rates. [9] [10]

## sources

1. [openai’s guide to importing a claude code setup](https://learn.chatgpt.com/docs/import), checked 28 december 2026
2. [codex access, allowances and credits by chatgpt plan](https://learn.chatgpt.com/docs/pricing), checked 28 december 2026
3. [google’s guide to moving from claude code to antigravity](https://antigravity.google/docs/migration/claude-code/), checked 28 december 2026
4. [where opencode looks for skills](https://opencode.ai/docs/skills), checked 28 december 2026
5. [pi’s local models and model providers](https://docs.earendil.com/pi/latest/models), checked 28 december 2026
6. [how github copilot cli combines instruction files](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-custom-instructions), checked 28 december 2026
7. [github copilot cli skill folders](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills), checked 28 december 2026
8. [github copilot plans and model selection](https://docs.github.com/en/copilot/get-started/plans), checked 28 december 2026
9. [anthropic’s claude code limits on pro, max and ultra](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 28 december 2026
10. [how anthropic charges for usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 28 december 2026
11. [how the claude agent connection in opencode works](https://opencode.ai/docs/claude-agent), checked 28 december 2026
12. [anthropic’s terms for sign-in through other tools](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 28 december 2026
13. [google antigravity model availability by plan](https://antigravity.google/docs/models/), checked 28 december 2026
14. [which files opencode snapshots can restore](https://opencode.ai/docs/snapshots), checked 28 december 2026
15. [pi permissions and isolation](https://docs.earendil.com/pi/latest/security), checked 28 december 2026
16. [github copilot cli tool permissions](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/allowing-tools), checked 28 december 2026
17. [github copilot credits for individual accounts](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing), checked 28 december 2026
18. [openai’s us privacy policy](https://openai.com/policies/us-privacy-policy/), checked 28 december 2026
19. [openai’s training controls for codex](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance), checked 28 december 2026
20. [google’s privacy policy](https://policies.google.com/privacy?hl=en-US), checked 28 december 2026
21. [google antigravity terms for personal accounts](https://antigravity.google/terms/), checked 28 december 2026
22. [github’s privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), checked 28 december 2026
23. [github copilot model training settings](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies), checked 28 december 2026
24. [where pi stores sessions](https://docs.earendil.com/pi/latest/sessions), checked 28 december 2026
25. [how pi sends requests and loads extensions](https://docs.earendil.com/pi/latest/how-pi-works), checked 28 december 2026
26. [anthropic’s privacy policy](https://www.anthropic.com/legal/privacy), checked 28 december 2026
27. [anthropic’s training options by plan](https://claude.com/pricing), checked 28 december 2026
28. [google antigravity plans, quotas and credits](https://antigravity.google/docs/plans/), checked 28 december 2026
29. [how opencode finds project instructions](https://opencode.ai/docs/instructions), checked 28 december 2026
30. [opencode licence](https://raw.githubusercontent.com/anomalyco/opencode/dev/LICENSE), checked 28 december 2026
31. [how pi finds project instructions](https://docs.earendil.com/pi/latest/configuration), checked 28 december 2026
32. [pi’s guide to moving mcp servers](https://docs.earendil.com/pi/latest/mcp), checked 28 december 2026
33. [opencode docs: intro](https://opencode.ai/docs), checked 28 december 2026
34. [github docs: copilot cli](https://docs.github.com/en/copilot/concepts/agents/copilot-cli/about-copilot-cli), checked 28 december 2026
35. [opencode docs: permissions](https://opencode.ai/docs/permissions), checked 28 december 2026
36. [antigravity docs: faq](https://antigravity.google/docs/faq/), checked 28 december 2026
37. [opencode docs: models](https://opencode.ai/docs/console/models), checked 28 december 2026
38. [claude code docs: memory](https://code.claude.com/docs/en/memory), checked 28 december 2026
39. [codex docs: agents.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md), checked 28 december 2026
40. [antigravity docs: rules](https://antigravity.google/docs/rules/), checked 28 december 2026
41. [opencode docs: mcp servers](https://opencode.ai/docs/mcp-servers), checked 28 december 2026
42. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
43. [antigravity docs: execution modes](https://antigravity.google/docs/cli/modes/), checked 28 december 2026
44. [pi repository: licence](https://raw.githubusercontent.com/earendil-works/pi/main/LICENSE), checked 28 december 2026
45. [codex repository: licence](https://raw.githubusercontent.com/openai/codex/main/LICENSE), checked 28 december 2026

## read next

- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**claude.md vs agents.md** one set of rules, no symlink needed.](https://dusk.bot/guides/claude-md-vs-agents-md)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**devin vs claude code** count the time you spend reviewing the fix.](https://dusk.bot/vs/devin-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
