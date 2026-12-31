---
title: "Cursor vs Claude Code vs Codex and the cheapest pair to keep"
description: "Cursor is now Grok Build. See which two coding agents you can keep without a subscription and when choosing Claude or GPT in Cursor costs extra."
url: https://dusk.bot/vs/cursor-vs-claude-code-vs-codex
---

# cursor vs claude code vs codex

pick cursor (now grok build) for autocomplete, claude code for terminal work on claude pro, or codex for code review in chatgpt. [7] [8]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex#how-made)

the cheapest pair is grok build free and codex on chatgpt free if you can select gpt-6 luna in the desktop app. [1] [2] claude free doesn't include claude code. [31]

## the short version

### pick claude code if

- you want claude beside your files in cursor. anthropic's extension lets you sign in with claude pro. [3]
- your project has no remote repository. claude code can upload a copy from your terminal for a cloud session on pro. [9]

### pick codex if

- you want to review edits you and the agent made in the same file. the codex desktop review pane lets you keep or undo individual changes. [8]
- you want to limit what commands can change in powershell. codex has a sandbox on native windows. [32] claude code needs wsl2 for that on windows. [33]

## how do cursor, claude code and codex compare?

all three coding agents work in an editor and a terminal. [35] [36] when cursor became grok build on 30 november 2026, spacexsi kept the editor and your existing sessions. [37]

|  | Cursor (now Grok Build) | Claude Code | Codex |
| --- | --- | --- | --- |
| pick it for [7] [3] [9] [8] | an editor that suggests several lines as you type | using claude in the terminal or right inside cursor | reviewing a change in the chatgpt desktop app before you commit |
| what you get without paying [1] [5] [2] | limited tab suggestions, agent and chat with grok and composer | no access on claude free | gpt-6 luna at standard speed in the desktop app on chatgpt free, as access rolls out |
| cheapest pair to keep [1] [5] [2] [4] | grok build free for edits and codex on chatgpt free for a second opinion, where available | already on claude pro? add grok build free for tab suggestions | already on chatgpt plus? add grok build free and use the codex extension in cursor |
| where cloud access starts for new subscribers [1] [9] [6] | premium on the x subscription. no cloud agents on free or plus | claude pro. cloud sessions count against the same limits as claude chat | eligible chatgpt plus accounts as access rolls out. no cloud tasks on free or go |
| what can cost extra [25] [5] [2] | on premium, super and ultra, choosing claude or gpt draws on prepaid credit from the first request | on pro, the fable model costs usage credits | on plus and pro, codex can spend credits you already bought once you reach the plan limit |
| what can run without asking in a new terminal session? [26] [27] [28] | auto mode approves actions it judges safe. ask mode takes over if auto is unavailable | auto mode lets a model approve edits and commands in interactive sessions | in a trusted git project, codex can edit files and run commands inside the workspace |
| do shell commands run in a sandbox? [24] [34] [33] [28] | yes, on in desktop auto-review, off by default in the terminal | yes for shell commands, off until you turn it on | yes, on by default, with network access off |
| minimum age for a personal account [10] [11] [12] | 18 or the age of majority where you live, whichever is higher | 18 | 13 or the local minimum if higher. under 18, you need a parent's or guardian's permission |

see also: [cursor mcp](https://dusk.bot/guides/cursor-mcp), [grok build vs claude code](https://dusk.bot/vs/grok-build-vs-claude-code), [cursor vs grok build](https://dusk.bot/vs/cursor-vs-grok-build), [grok cli](https://dusk.bot/guides/grok-cli)

## how do i keep two without paying twice?

keep grok build free for tab suggestions and use codex on chatgpt free for a second opinion where available. [1] [2] open the same git folder in both apps. codex can see your edits from grok build, so you can ask which cases you missed before you commit. [8]

if you already pay for an agent, the panel you type in matters.

- on chatgpt plus, sign in to openai's codex extension in cursor with chatgpt. [4] [38] see [codex vs cursor prices](https://dusk.bot/ai-plans/codex-vs-cursor).
- on claude pro, sign in to anthropic's claude code extension in cursor with your claude account. [3] see [claude code vs cursor prices](https://dusk.bot/ai-plans/claude-code-vs-cursor).

choosing claude or gpt in grok build's own menu puts the request on your grok build bill. new individual subscribers need premium or higher and pay the model's api rate from the first request. [25]

if you prefer your current editor, skip grok build and compare [claude code and codex prices and limits](https://dusk.bot/ai-plans/claude-code-vs-codex).

## should i switch my old cursor pro plan?

keep cursor pro if you rely on its monthly allowance for other makers' models. grok build still honors that allowance on legacy plans. [1] on the new x subscription, plus leaves those models out and premium bills them separately. [25]

the name change doesn't require a plan change. if you switch to the x subscription, you can't go back to cursor pro. [1]

## will the cloud agent see my uncommitted changes?

grok build leaves uncommitted edits behind. say you add a failing test to an existing file and move the chat to the cloud. grok build takes the conversation but starts from the remote repository without your new test. [39]

codex carries local code changes over when you send a task to the cloud from its editor extension. [22] codex cloud tasks do not let you change the default model. [40]

claude code can include uncommitted edits to tracked files when the terminal uploads a local repository. [9] on macos, linux and wsl, claude code skips edits to files with names that suggest keys or credentials. on native windows, even those edits can go up with the bundle. [9]

## can an agent change files without asking me?

yes. grok build's desktop agent saves ordinary project edits immediately. changes to configuration files need approval. [19] in desktop auto-review, commands on your allowlist can run outside the sandbox. [24]

claude code starts new interactive terminal sessions in auto mode. a model can approve a command without asking you. [27] by default, that command can change any file you can edit and connect to any website you can reach. [33]

codex recommends read-only access for folders outside version control. [28] in the desktop app, an ai reviewer handles eligible approval requests by default. [20]

commit work you want to keep before handing over the folder. you can recover a deleted file from a commit. claude code's rewind can't restore a file that only a shell command changed. [21]

## does my code stay on my computer?

no. if your code must stay on your machine, skip all three with their hosted models. even a local session can send code to a provider. [14] [18]

- grok build processes personal data in the us and elsewhere. [13] privacy mode keeps code out of training. with privacy mode off, grok build can store code and use it for training. [14]
- anthropic stores personal data in the us and other countries. [15] model training is opt-out on claude pro, max and ultra. [5] on those plans, anthropic keeps claude code data for 30 days if you opt out, or five years if you allow training. [18]
- openai stores personal data in the us and other countries. [16] codex follows your personal chatgpt training choice. on free, plus and pro you can opt out for new tasks in data controls. [17]

## how we checked

we read the makers' plan tables, coding guides and privacy policies on 28 december 2026. we compared personal accounts in the us. the cheapest pair assumes you stay within the included usage and buy no credits. model availability in grok build varies by country. [23]

## questions

### can claude code and codex work on the same project at once?

yes. if both will edit files, give claude code and codex separate git worktrees. each gets its own copy of the files, so you can compare the changes before combining them. [41] [42] if codex is reviewing claude code's edits, open the same folder instead. [8]

### can i use the same project instructions with all three?

yes. grok build and codex read `AGENTS.md` at the project root. [43] [44] if claude code finds a project `CLAUDE.md` or `CLAUDE.local.md`, it normally skips `AGENTS.md`. [import the shared rules into claude.md](https://dusk.bot/guides/claude-md-vs-agents-md) to keep one copy up to date. [45]

### what happens when i run out of tab suggestions in cursor?

on grok build free, tab stops suggesting code until your allowance resets. grok build's guide gives no fixed count of suggestions. [29]

### can i keep using codex on an intel mac?

yes. openai plans to leave existing installations working. support for the chatgpt desktop app, codex terminal tool and editor extension on intel macs ends on 15 january 2027. [30]

## sources

1. [grok build plans, tab access and switching from cursor](https://docs.grok.com/build/agents-window/help/account-and-billing/pricing), checked 28 december 2026
2. [openai's codex plans, desktop rollout and credits](https://learn.chatgpt.com/docs/pricing), checked 28 december 2026
3. [anthropic's claude code extension for cursor](https://code.claude.com/docs/en/vs-code), checked 28 december 2026
4. [openai's codex extension for cursor](https://learn.chatgpt.com/docs/codex/ide), checked 28 december 2026
5. [claude plans, fable credits and model training](https://claude.com/pricing), checked 28 december 2026
6. [openai's list of plans with codex cloud](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), checked 28 december 2026
7. [how grok build suggests edits with tab](https://docs.grok.com/build/agents-window/help/ai-features/tab), checked 28 december 2026
8. [reviewing and reverting changes in codex](https://learn.chatgpt.com/docs/code-review), checked 28 december 2026
9. [claude code cloud sessions and local uploads](https://code.claude.com/docs/en/claude-code-on-the-web), checked 28 december 2026
10. [cursor account eligibility](https://cursor.com/terms-of-service), checked 28 december 2026
11. [anthropic's consumer terms](https://www.anthropic.com/legal/consumer-terms), checked 28 december 2026
12. [openai's terms for personal accounts](https://openai.com/policies/terms-of-use/), checked 28 december 2026
13. [cursor's privacy policy](https://cursor.com/privacy), checked 28 december 2026
14. [cursor's data use with privacy mode on and off](https://cursor.com/data-use), checked 28 december 2026
15. [anthropic's privacy policy](https://www.anthropic.com/legal/privacy), checked 28 december 2026
16. [openai's us privacy policy](https://openai.com/policies/us-privacy-policy/), checked 28 december 2026
17. [openai's training controls for codex tasks](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance), checked 28 december 2026
18. [claude code data use and retention](https://code.claude.com/docs/en/data-usage), checked 28 december 2026
19. [grok build desktop file permissions](https://docs.grok.com/build/agents-window/agent/security), checked 28 december 2026
20. [who reviews codex desktop requests](https://learn.chatgpt.com/docs/permission-modes), checked 28 december 2026
21. [what claude code checkpoints can restore](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
22. [openai on sending local changes from the editor to the cloud](https://learn.chatgpt.com/docs/prompting), checked 28 december 2026
23. [grok build model availability by region](https://docs.grok.com/build/agents-window/help/security-and-privacy/regions), checked 28 december 2026
24. [how grok build handles shell commands in desktop auto-review](https://docs.grok.com/build/agents-window/agent/security/run-modes), checked 28 december 2026
25. [grok build model choices and prepaid credit](https://docs.grok.com/build/agents-window/models-and-pricing), checked 28 december 2026
26. [grok build terminal permissions](https://docs.grok.com/build/features/permissions), checked 28 december 2026
27. [claude code permission modes and defaults](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
28. [codex workspace boundaries and approvals](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
29. [grok build tab limits](https://docs.grok.com/build/agents-window/help/troubleshooting/tab-issues), checked 28 december 2026
30. [openai on intel mac support for chatgpt and codex](https://help.openai.com/en/articles/20001756-end-of-intel-mac-support-for-chatgpt-and-codex), checked 28 december 2026
31. [claude code docs: setup](https://code.claude.com/docs/en/setup), checked 28 december 2026
32. [codex docs: windows sandbox](https://learn.chatgpt.com/docs/windows/windows-sandbox), checked 28 december 2026
33. [claude code docs: sandboxing](https://code.claude.com/docs/en/sandboxing), checked 28 december 2026
34. [grok build docs: sandbox](https://docs.grok.com/build/features/sandbox), checked 28 december 2026
35. [claude code docs: overview](https://code.claude.com/docs/en/overview), checked 28 december 2026
36. [codex repository: readme](https://raw.githubusercontent.com/openai/codex/main/README.md), checked 28 december 2026
37. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
38. [codex docs: authentication](https://learn.chatgpt.com/docs/auth), checked 28 december 2026
39. [grok build docs: cloud agents](https://docs.grok.com/build/agents-window/help/ai-features/cloud-agents), checked 28 december 2026
40. [codex docs: workspace model availability](https://learn.chatgpt.com/docs/enterprise/workspace-model-availability), checked 28 december 2026
41. [claude code docs: worktrees](https://code.claude.com/docs/en/worktrees), checked 28 december 2026
42. [codex docs: worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees), checked 28 december 2026
43. [grok build docs: rules](https://docs.grok.com/build/agents-window/rules), checked 28 december 2026
44. [codex docs: agents.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md), checked 28 december 2026
45. [claude code docs: memory](https://code.claude.com/docs/en/memory), checked 28 december 2026

## read next

- [**opencode vs cursor (now grok build)** what you keep when the owner changes.](https://dusk.bot/vs/opencode-vs-cursor)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)
- [**what's the best ai for programming?** count the fixes you have to make.](https://dusk.bot/guides/best-ai-for-programming)
- [**how to use codex in vs code** open the sidebar, even without the icon.](https://dusk.bot/guides/codex-vs-code)
- [**cursor rules for grok build, with a .mdc example** find out when your rule reaches the agent.](https://dusk.bot/guides/cursor-rules)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
