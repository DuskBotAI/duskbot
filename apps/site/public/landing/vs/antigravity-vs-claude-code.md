---
title: "Antigravity vs Claude Code after the Gemini CLI switch"
description: "Compare the models and permission defaults in Google Antigravity and Claude Code. See who should switch from Gemini CLI and when to run both tools."
url: https://dusk.bot/vs/antigravity-vs-claude-code
---

# google antigravity vs claude code

pick google antigravity if you want gemini in your terminal without a subscription. [13]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/antigravity-vs-claude-code#how-made)

pick claude code if you want claude to watch a github pull request and fix failing checks. [6] paid google ai pro and ultra already include claude models in antigravity. [2] keep both tools if you want gemini to review claude code's work.

## the short version

### pick antigravity if

- your project already has a `GEMINI.md` file you want to keep using. [3]
- you want a shell sandbox on a supported windows machine without running linux. [10] [11]
- you want one model to plan a change and another to write the code. [2]

### pick claude code if

- you already pay for claude pro and want to use that plan in your editor. [15] [16]
- your team relies on claude code hooks and permission rules that google's importer skips. [4]
- you want claude to follow up on review comments after you open a pull request. [6]

see also: [claude vs chatgpt vs gemini vs grok](https://dusk.bot/vs/claude-chatgpt-gemini-grok), [claude vs gemini](https://dusk.bot/vs/claude-vs-gemini)

## what changes if you switch?

|  | Google Antigravity | Claude Code |
| --- | --- | --- |
| who it's for [1] [6] | anyone moving from gemini cli on a personal account | developers who want claude to handle follow-up fixes on github |
| where you can use it [17] [16] | desktop app, terminal, editors, web, phone app | terminal, vs code, jetbrains, desktop app, browser, phone app |
| what you need to start [13] [14] | a personal google account. the free tier has a weekly limit | a paid claude plan, a claude console account or a supported cloud provider |
| models on personal plans [2] [7] | gemini on every plan. paid google ai pro and ultra also offer claude sonnet and opus | anthropic supports claude models only |
| default in an interactive terminal [8] [9] | auto approves project edits. if auto is unavailable, you approve each file write | auto uses a model to review actions. if auto is unavailable, manual mode asks you |
| local shell sandbox in the cli [10] [11] | on in auto mode. optional in other modes | off until you turn it on. requires macos, linux or wsl2 |
| approvals in the cloud [12] [9] | remote agents run commands without asking by default. choose request review for sensitive actions | choose plan to approve the approach before edits. cloud sessions don't offer manual mode |
| how to keep edits separate [18] [19] | git worktrees on your machine, or remote agents | git worktrees on your machine, or cloud sessions |
| can it commit changes? [20] [6] | yes, commit your changes from the review view | yes, commits and pull requests, with auto-fix in the cloud |
| if you run both [2] [6] | give gemini the diff for a second opinion | keep the edits and github replies in claude code |

## did antigravity replace gemini cli?

yes, if you used the free tier, google ai pro or google ai ultra. google moved those accounts to antigravity cli on 18 june 2026. [1] you can still use gemini cli with a gemini code assist standard or enterprise license. [1]

antigravity and claude code both work in the terminal, vs code and jetbrains. [17] [16] antigravity also works in xcode and android studio. [17]

on first launch, antigravity cli finds your old settings and asks which extensions to bring over. [3] if you use hooks, the event names changed. a `BeforeTool` hook now goes in `hooks.json` under the name `PreToolUse`. [3]

## is using claude in antigravity the same as using claude code?

no. choosing claude in antigravity changes the model. google's tool still decides when to ask before editing a file. [2] [5]

the free tier and google ai plus both include gemini helium and hydrogen. [13] the [antigravity plans](https://dusk.bot/ai-plans/antigravity) that include claude for individuals are paid google ai pro and ultra. a pro trial doesn't count. [2]

antigravity's orchestrator lets you split a task between models. opus can plan a change and gemini helium can write the code. [2]

[claude code](https://dusk.bot/ai-plans/claude-code) needs its own sign-in. [15]

cloud sessions need a claude pro, max, ultra or team plan, or an enterprise seat that includes claude code. with the claude github app on your repository, a cloud session can respond to review comments. [6] auto-fix can push changes to your branch. leave it off if you want to see each fix before it goes up. [6]

## which one asks before changing my files?

both can edit files without asking in a new interactive terminal session. [8] [9] to review edits yourself, choose default mode in antigravity cli or manual in claude code. [8] [9]

permissions decide whether a command can run. a sandbox limits what that command can reach once it starts. [11]

antigravity cli starts in auto on personal accounts when the sandbox is available. the agent can still read files outside your project and approve some edits in other repositories. [8] commands can even run outside the sandbox if antigravity judges them safe and reversible. [10]

claude code starts eligible terminal and vs code sessions in auto. a model reviews actions that would otherwise need your approval. [9] until you enable the shell sandbox, a command can write anywhere you can. [11] even with it on, auto mode can rerun a blocked command outside the sandbox without asking you. [11]

## do antigravity's permissions follow me from desktop to cloud?

no. the desktop app starts in request review. commands can run inside the sandbox, but the app asks before running them outside it. [5]

a new remote agent can change files in google's cloud without asking you. google calls that setting turbo and selects it by default. choose request review in the remote settings to get a prompt before sensitive actions. [12]

if you use remote control on your phone to steer a local session, your computer's rules still apply. [5]

## should i switch from claude code or run both?

switch to antigravity if you want gemini for daily work and your google plan covers the claude models you need. [2] keep claude code if you'd have to rebuild your team's setup. google's importer copies personal skills and subagents but skips project rules, your project's `CLAUDE.md` file and your permission settings. [4]

run both when you want an independent review before you push. say claude code fixes a checkout that charges twice on a retry. give gemini the diff and ask if the fix holds when both requests arrive at once. send any findings back to claude code so only one tool edits the patch.

if both tools need to edit, give each a separate git worktree. each gets its own copy of the files, so an edit in one folder won't overwrite work in the other. [18] [19]

## how we checked

we read google's gemini cli readme and both makers' guides on 28 december 2026. we compared personal accounts and new interactive sessions with their original settings. the docs tell you when an agent can edit a file. they can't tell you which one will write a better patch for your project.

## questions

### can antigravity and claude code share the same project instructions?

yes. put shared rules in `AGENTS.md` at the project root. antigravity reads it automatically. [21] if you also have a project `CLAUDE.md` file, claude code reads that instead by default. add `@AGENTS.md` inside `CLAUDE.md` to include the shared rules. [22]

### which one can run commands in a sandbox on windows?

antigravity supports a native sandbox on windows 11 24h2 or later with the august 2026 update or newer. [10] claude code needs wsl2 for its shell sandbox. [11] if you use windows 10 and can't use wsl2, neither gives you a local shell sandbox. [10] [11]

### can i close my laptop and follow the work on my phone?

yes, if you start a google remote agent or a claude code cloud session. [12] [6] remote control in antigravity or [claude code on your phone](https://dusk.bot/claude-code-from-your-phone) needs the computer running the session to stay awake. [12] [23] google excludes the european economic area, the uk and switzerland from its mobile app rollout. the web app still works there. [24]

## sources

1. [google's gemini cli readme and account transition](https://raw.githubusercontent.com/google-gemini/gemini-cli/main/README.md), checked 28 december 2026
2. [antigravity models by plan and orchestrator roles](https://antigravity.google/docs/models/), checked 28 december 2026
3. [google's migration guide for gemini cli](https://antigravity.google/docs/cli/gcli-migration/), checked 28 december 2026
4. [what antigravity imports from claude code](https://antigravity.google/docs/migration/claude-code/), checked 28 december 2026
5. [antigravity permissions by app](https://antigravity.google/docs/permissions/), checked 28 december 2026
6. [claude code cloud sessions and pull request auto-fix](https://code.claude.com/docs/en/claude-code-on-the-web), checked 28 december 2026
7. [anthropic's model support in claude code](https://code.claude.com/docs/en/llm-gateway), checked 28 december 2026
8. [antigravity cli execution modes](https://antigravity.google/docs/cli/modes/), checked 28 december 2026
9. [claude code permission modes by session](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
10. [antigravity terminal sandbox and windows requirements](https://antigravity.google/docs/sandbox/), checked 28 december 2026
11. [claude code shell sandbox and its limits](https://code.claude.com/docs/en/sandboxing), checked 28 december 2026
12. [google remote agents and remote control](https://antigravity.google/docs/remote-agents/), checked 28 december 2026
13. [antigravity personal plans and allowances](https://antigravity.google/docs/plans/), checked 28 december 2026
14. [claude code account requirements](https://code.claude.com/docs/en/setup), checked 28 december 2026
15. [claude code docs: authentication](https://code.claude.com/docs/en/authentication), checked 28 december 2026
16. [claude code docs: overview](https://code.claude.com/docs/en/overview), checked 28 december 2026
17. [antigravity docs: overview](https://antigravity.google/docs/overview/), checked 28 december 2026
18. [antigravity docs: projects](https://antigravity.google/docs/projects/), checked 28 december 2026
19. [claude code docs: worktrees](https://code.claude.com/docs/en/worktrees), checked 28 december 2026
20. [antigravity docs: review changes](https://antigravity.google/docs/review-changes/), checked 28 december 2026
21. [antigravity docs: rules](https://antigravity.google/docs/rules/), checked 28 december 2026
22. [claude code docs: memory](https://code.claude.com/docs/en/memory), checked 28 december 2026
23. [claude code docs: remote control](https://code.claude.com/docs/en/remote-control), checked 28 december 2026
24. [antigravity docs: faq](https://antigravity.google/docs/faq/), checked 28 december 2026

## read next

- [**kiro vs claude code** one feature, two ways to start.](https://dusk.bot/vs/kiro-vs-claude-code)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
