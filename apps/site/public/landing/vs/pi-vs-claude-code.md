---
title: "Pi vs Claude Code when you already pay for Claude"
description: "Pi starts with four tools. Claude Code includes plan mode and subagents. Compare context use, file permissions and what a Claude subscription covers."
url: https://dusk.bot/vs/pi-vs-claude-code
---

# pi vs claude code

pick pi if you want a terminal coding agent that can switch model providers. [29] pick claude code to use built-in subagents on your claude plan. [30] [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/pi-vs-claude-code#how-made)

pi uses about 1,000 tokens for its instructions and four tool descriptions. [1] pi can still run shell commands and delete files outside your project without asking. [10] [7] signing in to pi with claude can cost extra. [4]

## the short version

### pick pi if

- you want to switch between a hosted model and one running on your laptop. [12]
- you'd like to write your own tools in typescript and decide when they ask for permission. [26]

### pick claude code if

- you want to review a plan before the agent starts editing. [6]
- you want a subagent to search the codebase without filling your chat with every file it reads. [30] [2]

## what do you get with each coding agent?

|  | Pi | Claude Code |
| --- | --- | --- |
| model choice [3] [12] [28] | claude, models from other providers or a local model | anthropic supports claude models only |
| claude plan sign-in [3] [4] [19] | pi offers pro and max sign-in and warns of per-token charges | pro, max and ultra include claude code. coding and chat share limits |
| starting context [1] [2] | about 1,000 tokens for the base prompt and four tool descriptions | 4,200 tokens for the system prompt alone in anthropic's example |
| plan mode [8] [6] | no built-in plan mode. you can add one with a package | built in. shell commands can still change files while planning |
| subagents [8] [30] | not built in, add a package or build your own | yes, each with its own context window |
| edits in the terminal [7] [6] | pi can change files without asking, anywhere your account can write | auto mode screens actions by default where available. manual mode asks before most edits |
| shell sandbox [7] [9] | none built in. run pi inside a container or virtual machine | off by default. available on macos, linux and wsl2 |
| mcp support [31] [32] | yes, local and remote servers | yes, local and remote servers |
| open source? [33] [34] | yes, mit licence | no, all rights reserved |

see also: [kiro vs claude code](https://dusk.bot/vs/kiro-vs-claude-code), [cline vs claude code](https://dusk.bot/vs/cline-vs-claude-code), [opencode vs pi](https://dusk.bot/vs/opencode-vs-pi)

## what does pi leave out on purpose?

pi leaves out plan mode and subagents so you can decide how they work. [8] pi starts with four tools called `read`, `edit`, `write` and `bash`. [10] `bash` alone lets pi run your tests or delete a file. [7]

asking pi for a plan leaves its editing tools available. claude code's plan mode usually blocks direct edits until you approve a change or the whole plan. a shell command can still change a file during planning. [6]

you can write a pi extension that asks before each edit. that same extension can see your prompts, files and credentials. [26] if you install someone else's version, look for copycat package names and read the code first.

## how much context does pi save if both use opus?

pi's shorter tool list leaves more room for code in the same context window. there's no fixed saving for opus. pi needs about 1,000 tokens for its base instructions and tool descriptions. [1] anthropic's example uses 4,200 tokens for claude code's system prompt alone. [2]

the two counts cover different parts of the request. both agents also load your project instructions. once the search starts, what matters is how much of each file stays in the conversation. [11] [2]

in pi, go back to the message before a long search and start a new branch. pi can carry over a summary while leaving the full search results on the old branch. [11]

claude code can keep a long search out of the main chat from the start. in anthropic's example, a [subagent](https://dusk.bot/guides/claude-code-subagents) uses 9,890 tokens in its own window. [2] the summary it sends back takes 420 tokens in the main chat. [2] the subagent's work still counts against your plan limits. [30]

to compare your own project, start fresh sessions with the same model and instructions. pi shows context use at the bottom of the terminal. [11] this command shows claude code's breakdown inside a session. from the docs, read 28 december 2026. [2]

```
/context
```

## can you sign in to pi with claude pro or max?

yes, pi offers claude pro and max sign-in, even though pi's subscription guide leaves claude off the list. [3] [25] pi's terminal warns you to expect a separate charge per token. [4]

as of 28 december 2026, anthropic lets you use your own plan to sign in to unmodified [claude code](https://dusk.bot/ai-plans/claude-code). anthropic bars outside developers from adding claude.ai login to their apps or handling your session tokens. [14]

anthropic's agent sdk notice says third-party apps still drew on plan limits when it paused a billing change. [27] anthropic says it may allow certain outside tools for paid subscribers who enable usage credits. it can charge those credits instead of counting requests against the plan. [13] neither notice names pi.

anthropic also bans tools that misrepresent their identity or try to route third-party traffic against plan limits. it says it may enforce against that use. [13] check anthropic's current terms before counting on coverage.

for claude in pi, use a claude console api key. [13] [3] after seven days on max, ultra or team, eligible subscribers can claim monthly [api credits](https://dusk.bot/guides/claude-subscription-vs-api) for a linked console organization. [15] pro doesn't include them. once the credits run out, requests draw on purchased credits or automatic reloads. without either, requests stop. [15]

## can either agent delete files without asking?

yes. neither agent confines shell commands to your project by default. those commands can reach the internet too. [7] [9] if you need a guarantee that files stay untouched, run neither agent against your only copy. back up uncommitted work first.

declining pi's project trust prompt stops project extensions from loading. pi still reads instruction files such as `AGENTS.md` and `CLAUDE.md` by default. [7] for unfamiliar code, run the whole agent inside a disposable container. give it a copy of the project and keep unrelated keys outside. [7]

claude code 2.1.283 and later start interactive terminal sessions in auto mode when available. [6] a model screens actions and can allow local edits without asking you. choose manual mode to review most edits and commands yourself. [6]

claude code's optional sandbox limits shell commands. direct file tools and local mcp servers run outside it. [9] claude code can restore files it tracked through its editing tools. if only a shell command touched a file, claude code's checkpoints can't bring it back. [16]

## where do pi and claude code send your code?

pi sends requests to the model provider you choose. by default, pi keeps sessions and saved keys on your machine. earendil, the company that develops pi, says it doesn't train models on your data. each provider sets its own training policy. [17]

claude code keeps a local transcript for 30 days by default and sends prompts to the model. [18] anthropic can transfer personal data to the us and other countries. [22] on pro, max and ultra, anthropic lists model training as opt-out. [19]

with a direct anthropic api key in either agent, anthropic stores api data in the us. by default, anthropic excludes api inputs and outputs from training. [23] [24]

## how we checked

we compared the terminal defaults in the makers' docs, read 28 december 2026. we read pi's sign-in code alongside anthropic's billing rules. pi gives an estimate for its base setup. anthropic gives an example session. that difference rules out a fixed percentage saving.

## questions

### is pi cheaper than claude code if both use opus?

not necessarily. if the work fits your claude plan, claude code can finish it without another charge. [19] pi's mit licence covers the software. [33] if you use an anthropic api key, the model draws on your console balance. [15]

### which account pays if i have both a claude login and an api key?

pi prefers the saved login in `auth.json` over a key in your environment. [12] in an interactive terminal, claude code uses `ANTHROPIC_API_KEY` ahead of a subscription once you approve that key. [5]

### can i keep my claude.md file if i switch to pi?

yes. both agents can read `CLAUDE.md`. [35] [36] if you keep [both instruction files](https://dusk.bot/guides/claude-md-vs-agents-md), claude code normally skips `AGENTS.md` when it finds a project `CLAUDE.md` in your working folder or above it. [36]

### does using pi change who can access claude?

no. anthropic limits claude code and its api to supported regions. [21] for personal claude accounts, anthropic requires you to be at least 18. [20] pi can use a local model instead. [12]

## sources

1. [pi cli and its starting token count](https://pi.dev/cli), checked 28 december 2026
2. [claude code's example context window](https://code.claude.com/docs/en/context-window), checked 28 december 2026
3. [pi's anthropic sign-in options in the source code](https://github.com/earendil-works/pi/blob/main/packages/ai/src/providers/anthropic.ts#L71-L83), checked 28 december 2026
4. [pi's warning about per-token billing](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/src/modes/interactive/interactive-mode.ts#L338-L339), checked 28 december 2026
5. [claude code sign-in and which key takes priority](https://code.claude.com/docs/en/authentication), checked 28 december 2026
6. [claude code permission modes and their defaults](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
7. [pi project trust and isolation](https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/docs/security.md), checked 28 december 2026
8. [pi's built-in features and optional packages](https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/README.md), checked 28 december 2026
9. [what claude code's shell sandbox covers](https://code.claude.com/docs/en/sandboxing), checked 28 december 2026
10. [pi's default tools](https://docs.earendil.com/pi/latest/cli#tools), checked 28 december 2026
11. [pi's conversation branches and context display](https://docs.earendil.com/pi/latest/sessions), checked 28 december 2026
12. [pi's local models and which key takes priority](https://docs.earendil.com/pi/latest/models), checked 28 december 2026
13. [anthropic's rules for third-party tools and usage credits](https://support.claude.com/en/articles/13189465-log-in-to-your-claude-account), checked 28 december 2026
14. [anthropic's rules for developers and claude code sign-in](https://code.claude.com/docs/en/legal-and-compliance), checked 28 december 2026
15. [anthropic's monthly api credits and what happens when they run out](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans), checked 28 december 2026
16. [which file changes claude code can restore](https://code.claude.com/docs/en/checkpointing), checked 28 december 2026
17. [pi's privacy policy](https://pi.dev/privacy), checked 28 december 2026
18. [claude code transcripts, retention and training](https://code.claude.com/docs/en/data-usage), checked 28 december 2026
19. [claude plan limits and model training choices](https://claude.com/pricing), checked 28 december 2026
20. [anthropic's consumer terms and minimum age](https://www.anthropic.com/legal/consumer-terms), checked 28 december 2026
21. [where anthropic offers claude code and the api](https://www.anthropic.com/legal/supported-regions), checked 28 december 2026
22. [anthropic's privacy policy and international data transfers](https://www.anthropic.com/legal/privacy), checked 28 december 2026
23. [where anthropic stores api data](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 28 december 2026
24. [anthropic's training policy for api requests](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training), checked 28 december 2026
25. [pi's list of supported subscriptions](https://docs.earendil.com/pi/latest/subscriptions), checked 28 december 2026
26. [what a pi extension can access](https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/docs/extensions.md), checked 28 december 2026
27. [anthropic's note on agent sdk billing](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan), checked 28 december 2026
28. [which models anthropic supports through gateways](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
29. [pi: home page](https://pi.dev), checked 28 december 2026
30. [claude code docs: subagents](https://code.claude.com/docs/en/sub-agents), checked 28 december 2026
31. [pi docs: mcp servers](https://docs.earendil.com/pi/latest/mcp), checked 28 december 2026
32. [claude code docs: mcp](https://code.claude.com/docs/en/mcp), checked 28 december 2026
33. [pi repository: licence](https://raw.githubusercontent.com/earendil-works/pi/main/LICENSE), checked 28 december 2026
34. [claude code docs: licence](https://raw.githubusercontent.com/anthropics/claude-code/main/LICENSE.md), checked 28 december 2026
35. [pi docs: configuration](https://docs.earendil.com/pi/latest/configuration), checked 28 december 2026
36. [claude code docs: memory](https://code.claude.com/docs/en/memory), checked 28 december 2026

## read next

- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**devin vs claude code** count the time you spend reviewing the fix.](https://dusk.bot/vs/devin-vs-claude-code)
- [**replit vs claude code: who hosts your app?** switch coding tools and keep your host.](https://dusk.bot/vs/replit-vs-claude-code)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
