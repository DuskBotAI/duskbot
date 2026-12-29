---
title: "Claude Code alternatives by cost, limits and what carries over"
description: "Compare Claude Code alternatives by cost, limits and model choice. See what happens to your files and chats, and when your existing plan covers cloud coding."
url: https://dusk.bot/alternatives/claude-code
---

# which claude code alternative should i use?

for a claude code alternative halfway through a fix, use codex cli with chatgpt plus ($20 monthly). [2]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/alternatives/claude-code#how-made)

codex imports recent claude code chats and uses your chatgpt allowance. [1] [2] for a terminal without a subscription, try google antigravity. [28] opencode is an open source coding agent that reads `CLAUDE.md` if there's no `AGENTS.md` beside it. [40] [29] for a local model, try pi. [5]

## the short version

### pick claude code if

- your build depends on claude code hooks. imported hooks can behave differently in codex. [1]
- you rarely hit the limit. claude pro, max and ultra let you cap extra spending each month. [10]
- you only need to close your laptop. claude pro, max and ultra already include cloud sessions. [33]

### pick another coding agent if

- you want to switch between claude and other providers in one chat. opencode supports that. [11]
- you already use github copilot. copilot cli can take a github issue through to a pull request. [41]

see also: [claude code harness](https://dusk.bot/guides/claude-code-harness)

## what can i take with me when i switch from claude code?

opencode reads project files in place. [29] codex can import the conversation that explains why you changed them. [1] here's what each route keeps as of 30 december 2026.

|  | which agent | what carries over from claude code | the catch |
| --- | --- | --- | --- |
| usage limits [1] [2] | codex cli with chatgpt plus | imports project instructions and up to 50 chats from the past 30 days | eligible requests can spend credits automatically once you reach your plus limit |
| price [3] [28] | google antigravity free | imports `~/.claude/CLAUDE.md` and personal skills. skips the project’s `CLAUDE.md` file | weekly gemini limit. you can’t buy extra usage on this tier |
| open source [4] [29] [30] | opencode, mit licence | reads `CLAUDE.md` unless that folder has `AGENTS.md` too. finds `.claude/skills` folders | edits outside the project folder go ahead without a prompt [42] |
| other models [5] [31] [32] | pi with a local model through `llama.cpp` or a provider you choose | reads `CLAUDE.md` or `AGENTS.md` in your working folder and its parents | copy tool connections into pi’s mcp settings |
| github issues [6] [7] [8] | github copilot cli | reads `CLAUDE.md` and `.claude/CLAUDE.md` alongside `AGENTS.md` and finds `.claude/skills` folders | copilot free picks the model for you |
| keep my setup [9] [10] | stay with claude code | everything, including hooks and project memory | on pro, max and ultra, you pay extra to keep going past a limit with usage credits |

## how do i keep coding when claude code hits a limit?

**switch to a different plan or wait for claude to reset.** opening claude code in your editor won’t help. on pro, max and ultra, the editor and terminal share the same [claude limits](https://dusk.bot/ai-plans/claude-limits). [9]

on chatgpt plus, open [codex cli](https://dusk.bot/ai-plans/claude-code-vs-codex) in the same folder as your uncommitted edits. [2] in an idle codex session, enter this command. [1]

```
/import
```

choose claude code and select the chat. if you connect to a remote server, codex looks for chats there. [1]

say claude stopped while fixing a checkout that charges twice. before letting another agent edit the same files, give it this request.

“read the imported chat and compare it with the changes on this branch. which part of the fix is already in the code? find a test that submits the same order twice. if there isn't one, tell me. leave the files alone.”

see also: [codex vs opencode](https://dusk.bot/ai-plans/codex-vs-opencode), [cursor alternatives](https://dusk.bot/alternatives/cursor)

**did the checkout fix make it into the files?**

1. **the imported chat** find the proposed fix for a second click on pay.
2. **the actual edits** does the patch only disable the button?
3. **the missing test** what if the same order reaches the server twice?

a disabled button might handle a double click. a retry after a timeout can still send the order again.

## which alternatives can i use without a paid plan?

**google antigravity offers terminal access without a subscription.** you need to be 18 or older with a personal google account in a supported country, including the us. [28] [43]

- **antigravity free and google ai plus** include gemini helium and hydrogen. for claude models on a personal account, google's model table requires a paid pro or ultra plan. its footnote excludes pro trials. [13] [antigravity overages](https://dusk.bot/ai-plans/antigravity) use ai credits if you enable them on paid pro or ultra. [28]
- **codex** offers gpt-6 luna in the desktop app on chatgpt free and go, subject to rollout. [2] chatgpt plus includes terminal access. [2]
- **github copilot free** includes cli access and a credit allowance. [8] out of credits? wait for the monthly reset or set a budget for extra use. [17]
- **opencode** offers some models at no charge for a limited time. paid console models charge per request. [44]

## can i keep my claude plan and close my laptop?

**yes. start a cloud session at [claude.ai/code](https://claude.ai/code).** on personal pro, max and ultra, anthropic includes the cloud machine. it still counts the work against your claude limits. [33]

for example, connect github and ask claude to find the first change that broke a test on a branch you've pushed. if the failure only appears with an uncommitted edit on your laptop, make sure the cloud session gets that change. remote control of a local session still depends on the laptop. [33]

**dusk bot, the desktop app we make,** lets you run bots with a separate desktop and browser on your own server. [34] [35] you can switch the bot to a different ai and keep its files, chats and memory. [36] [38] personal use costs $0 plus your server and ai. a monthly work licence costs $12. [37] [39]

our app runs claude code with your sign-in. [34] [36] anthropic may allow paid subscribers with usage credits enabled to use third-party tools. it can bill those credits instead of counting the work against your plan. [12] if you only need a cloud coding session, i'd start with anthropic's.

new bots start on **full access** and can change files or run commands without asking. set **ask for approval** before giving a bot a checkout. [35]

## can claude code and opencode share one set of rules?

**yes. put shared rules in `AGENTS.md`** and add `@AGENTS.md` on its own line in your project’s `CLAUDE.md` file. [45]

without that import, the same checkout can give each agent different test instructions. when both files sit together, claude code normally reads `CLAUDE.md` and opencode reads `AGENTS.md` instead. [45] [29]

codex and antigravity read `AGENTS.md` directly. [46] [47] github copilot cli combines the files without a fixed order of priority. clear up conflicting rules first. [6]

**which test instructions will each agent see?**

**two files disagree**

- CLAUDE.md says run every test
- AGENTS.md says run checkout tests only

**before the import**

- claude code reads the first rule
- opencode reads the second

**one shared rule**

- put the agreed test in AGENTS.md
- replace the old rule in CLAUDE.md with @AGENTS.md

this example assumes both files are in the same folder and there are no other rules. [45] [29]

## what happens to my skills, hooks and connected tools?

**the chatgpt desktop app can import claude code memories, hooks and subagents.** slash commands become skills. some mcp connections need a fresh sign-in. [1]

antigravity’s desktop app imports personal settings into a plugin. the app skips project memory, hooks and permission rules. leave project-only servers out of the import. a server from `.mcp.json` can become available across workspaces. [3]

pi accepts claude code’s `mcpServers` entries in `.pi/mcp.json` for a trusted project. [32] opencode uses a different format under `mcp.servers` in its configuration. [48]

## can a new agent change files without asking?

**yes. back up unfinished work**, including files git ignores.

- **codex cli** in auto mode edits files and runs commands in your workspace. its sandbox blocks network access by default. [49]
- **antigravity cli** starts in auto mode where available. it can approve some edits in other git repositories. choose `default` mode to review each change before it writes. [50]
- **github copilot cli** generally allows reads. manual mode asks before edits you haven’t already allowed. [16]
- **opencode** snapshots can restore a deleted file if they captured it. restoring can overwrite your later edits to the same files. snapshots require git and skip ignored files and files outside the active directory. [14]
- **pi** runs commands with your account’s access, without a built-in sandbox. use a container with just the files pi needs. [15]

## where does my code go, and can it train a model?

**even in a terminal, your model provider can receive code.** on personal plans, training rules vary.

- **codex and claude code** both offer a training opt-out on personal plans. [19] [27] openai and anthropic can store personal data in the us and other countries. [18] [26]
- **google antigravity** can use interactions to improve models unless you opt out in settings. google staff and contractors may read them, so keep confidential code out. google processes data on servers around the world. [21] [20]
- **github copilot** on free, pro, pro+ and max can use code for training unless you opt out. github education’s free pro accounts are exempt. [23] github stores personal data in the us and other countries. [22]
- **opencode console** hosts models in the us and eu. the default is no retention or training. exceptions include iceman free and tidepool alpha free, which keep data for model improvement. nvidia logs use of the free nemotron models and says not to send personal or confidential data. [44]
- **pi** saves chats locally by default. your chosen provider receives the active conversation, so its training rules apply. [24] [25]

## how we checked

we read the makers’ plan terms and migration guides on 30 december 2026. we compared personal accounts and local projects. “reads” means the agent finds an existing file. “imports” means you choose what to copy.

## questions

### what’s the best open source claude code alternative?

pick opencode to reuse skills in both `.claude/skills` and `~/.claude/skills` without moving them. [4] pick pi to build your own tools in typescript. [25] [opencode and pi](https://dusk.bot/vs/opencode-vs-pi) use the mit licence. [30] [51] codex cli uses apache 2.0. [52]

### can i use my claude subscription in opencode?

yes. [opencode’s claude agent](https://dusk.bot/ai-plans/claude-code-vs-opencode) needs claude code installed and signed in. claude code still calls the model, so switching apps won’t give you a fresh claude allowance. [11] anthropic prefers api keys for third-party tools. if you pay for claude and enable usage credits, anthropic may let you use your plan. it can charge those credits instead. [12]

### can i spend my monthly api credits on claude code overages?

no. the monthly api credits included with claude max and ultra don’t cover claude code overages. you can wait for the reset or buy separate usage credits at api rates. [9] [10]

## sources

1. [openai’s guide to importing a claude code setup](https://learn.chatgpt.com/docs/import), checked 30 december 2026
2. [codex access, allowances and credits by chatgpt plan](https://learn.chatgpt.com/docs/pricing), checked 30 december 2026
3. [google’s guide to moving from claude code to antigravity](https://antigravity.google/docs/migration/claude-code/), checked 30 december 2026
4. [where opencode looks for skills](https://opencode.ai/docs/skills), checked 30 december 2026
5. [pi’s local models and model providers](https://docs.earendil.com/pi/latest/models), checked 30 december 2026
6. [how github copilot cli combines instruction files](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-custom-instructions), checked 30 december 2026
7. [github copilot cli skill folders](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills), checked 30 december 2026
8. [github copilot plans and model selection](https://docs.github.com/en/copilot/get-started/plans), checked 30 december 2026
9. [anthropic’s claude code limits on pro, max and ultra](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 30 december 2026
10. [how anthropic charges for usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans), checked 30 december 2026
11. [how the claude agent connection in opencode works](https://opencode.ai/docs/claude-agent), checked 30 december 2026
12. [anthropic’s terms for sign-in through other tools](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 30 december 2026
13. [google antigravity model availability by plan](https://antigravity.google/docs/models/), checked 30 december 2026
14. [which files opencode snapshots can restore](https://opencode.ai/docs/snapshots), checked 30 december 2026
15. [pi permissions and isolation](https://docs.earendil.com/pi/latest/security), checked 30 december 2026
16. [github copilot cli tool permissions](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/allowing-tools), checked 30 december 2026
17. [github copilot credits for individual accounts](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing), checked 30 december 2026
18. [openai’s us privacy policy](https://openai.com/policies/us-privacy-policy/), checked 30 december 2026
19. [openai’s training controls for codex](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance), checked 30 december 2026
20. [google’s privacy policy](https://policies.google.com/privacy?hl=en-US), checked 30 december 2026
21. [google antigravity terms for personal accounts](https://antigravity.google/terms/), checked 30 december 2026
22. [github’s privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), checked 30 december 2026
23. [github copilot model training settings](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies), checked 30 december 2026
24. [where pi stores sessions](https://docs.earendil.com/pi/latest/sessions), checked 30 december 2026
25. [how pi sends requests and loads extensions](https://docs.earendil.com/pi/latest/how-pi-works), checked 30 december 2026
26. [anthropic’s privacy policy](https://www.anthropic.com/legal/privacy), checked 30 december 2026
27. [anthropic’s training options by plan](https://claude.com/pricing), checked 30 december 2026
28. [google antigravity plans, quotas and credits](https://antigravity.google/docs/plans/), checked 28 december 2026
29. [how opencode finds project instructions](https://opencode.ai/docs/instructions), checked 28 december 2026
30. [opencode licence](https://raw.githubusercontent.com/anomalyco/opencode/dev/LICENSE), checked 28 december 2026
31. [how pi finds project instructions](https://docs.earendil.com/pi/latest/configuration), checked 30 december 2026
32. [pi’s guide to moving mcp servers](https://docs.earendil.com/pi/latest/mcp), checked 28 december 2026
33. [anthropic on cloud sessions, local sessions and plan limits](https://code.claude.com/docs/en/claude-code-on-the-web), checked 30 december 2026
34. [running bots on a computer you manage](https://dusk.bot/docs/your-own-server)
35. [bot desktops, browser control and permissions](https://dusk.bot/docs/computer)
36. [choosing a model with your own account](https://dusk.bot/docs/getting-started)
37. [personal use and work licences](https://dusk.bot/docs/account-and-billing)
38. [what stays with a bot when its model changes](https://dusk.bot/docs/bots)
39. [always available hosting and the computers you manage](https://dusk.bot/docs/dusk-cloud)
40. [opencode docs: intro](https://opencode.ai/docs), checked 28 december 2026
41. [github docs: copilot cli](https://docs.github.com/en/copilot/concepts/agents/copilot-cli/about-copilot-cli), checked 28 december 2026
42. [opencode docs: permissions](https://opencode.ai/docs/permissions), checked 28 december 2026
43. [antigravity docs: faq](https://antigravity.google/docs/faq/), checked 28 december 2026
44. [opencode docs: models](https://opencode.ai/docs/console/models), checked 28 december 2026
45. [claude code docs: memory](https://code.claude.com/docs/en/memory), checked 28 december 2026
46. [codex docs: agents.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md), checked 28 december 2026
47. [antigravity docs: rules](https://antigravity.google/docs/rules/), checked 28 december 2026
48. [opencode docs: mcp servers](https://opencode.ai/docs/mcp-servers), checked 28 december 2026
49. [codex docs: approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
50. [antigravity docs: execution modes](https://antigravity.google/docs/cli/modes/), checked 28 december 2026
51. [pi repository: licence](https://raw.githubusercontent.com/earendil-works/pi/main/LICENSE), checked 28 december 2026
52. [codex repository: licence](https://raw.githubusercontent.com/openai/codex/main/LICENSE), checked 28 december 2026

## read next

- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**claude.md vs agents.md** one set of rules, no symlink needed.](https://dusk.bot/guides/claude-md-vs-agents-md)
- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**devin vs claude code** count the time you spend reviewing the fix.](https://dusk.bot/vs/devin-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
