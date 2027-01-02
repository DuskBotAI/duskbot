---
title: "Windsurf vs Claude Code after the Devin Desktop rename"
description: "Windsurf is now Devin Desktop. Compare models, prices and command approvals. See how to run Claude Code in the editor and bring your rules along."
url: https://dusk.bot/vs/windsurf-vs-claude-code
---

# windsurf vs claude code

pick windsurf, now cognition's devin desktop, for an editor with tab completions and a choice of models. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/vs/windsurf-vs-claude-code#how-made)

pick claude code to keep your editor and run claude from the terminal. [3] if you already pay for claude pro, you can pair it with devin free and skip a second subscription. [2] [4]

## the short version

### pick windsurf (devin desktop) if

- you want Tab to add a missing import or jump to the next place you need to edit. [5]
- you want to switch between claude, gemini and openai models on one devin pro plan. [2]
- you have a collection of `.windsurf/rules/` files and want to keep using them as they are. [14]

### pick claude code if

- you already pay for claude pro and want that subscription to cover your coding sessions. [4]
- you want to keep your jetbrains editor and review changes through anthropic's plugin. [3]
- you want to pass a build log straight from a shell script to claude for an explanation. [3]

see also: [claude vs claude code](https://dusk.bot/vs/claude-vs-claude-code)

## what changes when you switch?

|  | Windsurf (Devin Desktop) | Claude Code |
| --- | --- | --- |
| what you install [1] [3] | a code editor with devin local built in | a coding agent you can run alongside your existing editor |
| while you type [5] [3] | accept a suggestion, add an import or jump to the next edit with Tab | ask for a change and review the diff in vs code or jetbrains |
| models [2] [7] [8] | cognition's swe models, plus claude, gemini and openai models on pro | claude models including sonnet, opus, haiku and fable |
| where to start [2] [4] | devin free includes tab completions and a small agent allowance | claude pro includes claude code. you can also pay through claude console |
| when pro usage resets [2] [4] | daily and weekly | every five hours and weekly, shared with claude chat |
| ordinary file edits [11] [13] | code mode approves edits inside the workspace | auto mode can edit files in the working directory without asking you |
| a shell command with no matching rule [16] [13] | code mode asks you first | auto mode lets a model decide whether the command can run |
| project instructions [14] [15] | `AGENTS.md`, `.devin/rules/` and legacy windsurf rules | `CLAUDE.md`, or `AGENTS.md` when no project claude instructions take precedence |
| if you keep both [5] [3] [16] | use the editor for completions and small changes as you type | run claude code in the project terminal for a change across several files |

## can i still buy windsurf under that name?

**no. cognition owns windsurf and now sells the editor as devin desktop.** [30] [2]

the name changed on 2 june 2026 with version `3.0.12`. [6] existing windsurf customers kept their plans and settings. the old windsurf pricing address now lists devin plans. [1] [2]

the agent changed too. version `3.9.19` removed cascade on 8 september 2026. [6] devin desktop no longer opens old cascade conversations or starts new ones. start a session with devin local instead. [31]

you can keep working locally without starting a cloud agent. [1] for work you want to hand off to a remote machine, see [devin vs claude code](https://dusk.bot/vs/devin-vs-claude-code).

## does choosing claude in windsurf give me claude code?

**no. you can choose a claude model and still have devin local decide which commands need approval.** [7] [16]

devin pro gives you models from several providers. [2] open the model selector to see which ones your account can use. on devin free, for example, you can select `SWE-2 Flash` at `Medium`. `High` and `Max` require a paid plan. [7]

anthropic supports claude models in claude code. it doesn't support routing the agent to another model family through a gateway. [9]

you can still change models for different jobs. the `opusplan` setting uses opus to plan and sonnet to carry out the plan. [8] if you prefer cursor (now grok build), [32] you can [keep cursor and use claude code](https://dusk.bot/ai-plans/claude-code-vs-cursor) through anthropic's extension. [3]

see also: [cursor vs windsurf](https://dusk.bot/vs/cursor-vs-windsurf)

## which subscription should i pay for?

**pay for the agent you want doing the work. devin free covers tab completions even if claude code handles every larger change.** [2] [4]

on 29 december 2026, the [devin plans](https://dusk.bot/ai-plans/devin) list pro at $20 monthly and max at $200 monthly. [2] pro has daily and weekly allowances. max has a larger weekly allowance without the daily cap. [2] [26]

devin charges for extra usage at the model's api rates. an expensive model can use up your allowance sooner. [2] [27]

[claude code](https://dusk.bot/ai-plans/claude-code) comes with claude pro at $20 a month or max at $100 a month. [10] both share their five-hour and weekly limits with claude chat. [4]

fable changes the bill. pro requires usage credits for fable. max includes it up to half your weekly allowance. [10] if you hit a limit, you can wait for the reset or enable paid usage credits. [4]

## which one asks before running a command?

**devin local's default code mode asks before a shell command unless a rule allows it. claude code can approve the command for you.** [11] [13]

devin's `Code` mode can create, edit and delete workspace files. choose `Ask` below the input box to explore without changing code. [11] in `Smart` mode, a model reviews commands. those reviews count toward your usage. [11]

claude code `2.1.284` extended the `Auto` default to every plan and provider. [33] eligible interactive terminal and vs code sessions start in `Auto` unless you set a permission mode. [13] a model reviews actions that would normally need your approval. it can miss a risk. [13]

say you want to approve every npm build or test script yourself. the two tools spell that rule differently.

- in devin, open `Devin Local settings` → `Ask` and add `Exec(npm run)`. that prefix covers both build and test scripts. [16] [17]
- in claude code, add `Bash(npm run *)` as an ask rule. without the wildcard, the rule misses commands with a script name after `run`. [12]

## how do i run claude code inside windsurf?

**open your project in devin desktop and start claude code in the editor's terminal.** [3] [16]

first [install claude code](https://dusk.bot/guides/install-claude-code). if you want your subscription to pay, decline the prompt to use `ANTHROPIC_API_KEY`. approving that key puts requests on your api bill. [4] [18]

in the terminal, from your project folder, run this to review most edits and shell commands yourself. version `2.1.200` added `manual` as a name for this mode. [12] [33]

```
claude --permission-mode manual
```

sign in with the account that holds your claude subscription. before sending a task, type this inside claude code to see which login it's using. [4] [18]

```
/status
```

if the api key won, type this inside claude code and turn off `Use custom API key`. the switch appears while the environment variable exists. [18]

```
/config
```

leave devin local in `Ask` while claude edits. you can still ask devin to explain a change without giving both agents the same file to rewrite. [11]

## how do i move my windsurf rules to claude code?

**keep one `AGENTS.md` if you use both tools. for a one-time move, claude code can read your windsurf rules and propose a `CLAUDE.md`.** [14] [15]

**to keep both**, put common instructions in `AGENTS.md` at the project root. devin local reads it alongside your existing rules. [14] claude code added direct support in `2.1.277`. [15]

if claude ignores the shared file, look for `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` in your working folder or above it. add `@AGENTS.md` on its own line in a `CLAUDE.md` beside the shared file. [15] here's [which instructions take precedence](https://dusk.bot/guides/claude-md-vs-agents-md).

**to move once**, skip claude code's import menu. it lists codex, gemini cli and cursor. [19] the interactive setup can also read `.windsurf/rules/` and `.windsurfrules`. [15]

setup uses your claude allowance or api balance and can write project files. review the proposal before accepting it. [4] [15] start a fresh session from the project root in bash or zsh.

```
CLAUDE_CODE_NEW_INIT=1 claude --permission-mode manual
```

then type this inside claude code and choose the `CLAUDE.md` setup. [15]

```
/init
```

review any rule that used to apply only to certain files. a rule for `*.test.ts` belongs with your test instructions. putting it in the root file without that condition gives it a much wider reach. [14] [15]

## how we checked

we read cognition's and anthropic's pricing pages, release notes and setup guides on 29 december 2026. we compared individual plans, devin local in the editor and interactive claude code sessions with their original settings. the comparison covers who pays for a request and who approves an edit. it doesn't score the quality of generated code.

## questions

### why is devin local missing from the agent menu?

first look for `Restricted Mode`. devin desktop disables local agents in a restricted workspace. [31] otherwise press Cmd+Shift+P on mac or Ctrl+Shift+P on windows and linux. open `Devin User Settings` → `Agents`, turn on `Devin Local` and restart the editor. [20]

### can i undo an agent's edits without losing my own?

in devin desktop `3.18.13` and later, `Reject File` keeps your edits on other lines when it removes the agent's changes. [6] claude code can rewind files it edited with its file tools. a file that only a shell command changed stays that way. [21] save a separate copy of work you can't recover from git before either agent starts.

### can either company use my code for training?

cognition can train on individual account data by default. paid users can turn off `Settings` → `General` → `Data controls & privacy` → `Allow training`. [22] cognition can store personal information worldwide, including in the us, uk and eu. [23]

anthropic lists model training as opt-out on individual plans. it stores personal data in the us and other countries. use claude's privacy settings to change your choice. [10] [24]

### why does windsurf say my account is unavailable?

devin may restrict your account or region. entering an api key won't fix `Account unavailable`. [25] claude code also requires a supported country or region. [28] both companies require individual users to be at least 18. [23] [29]

## sources

1. [devin desktop faq on the windsurf rename and existing plans](https://docs.devin.ai/desktop/devin-desktop-faq), checked 29 december 2026
2. [windsurf pricing and current devin plans](https://windsurf.com/pricing), checked 29 december 2026
3. [claude code in the terminal, editors and desktop app](https://code.claude.com/docs/en/overview), checked 29 december 2026
4. [claude code subscriptions, shared limits and api charges](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 29 december 2026
5. [devin desktop tab suggestions, jumps and imports](https://docs.devin.ai/desktop/tab/overview), checked 29 december 2026
6. [devin desktop release notes and cascade removal](https://docs.devin.ai/desktop/changelog), checked 29 december 2026
7. [devin desktop models and availability](https://docs.devin.ai/desktop/models), checked 29 december 2026
8. [claude code model choices and planning settings](https://code.claude.com/docs/en/model-config), checked 29 december 2026
9. [anthropic's model support through gateways](https://code.claude.com/docs/en/llm-gateway), checked 29 december 2026
10. [claude individual plans, fable and training preferences](https://claude.com/pricing), checked 29 december 2026
11. [devin local modes and automatic approvals](https://docs.devin.ai/desktop/devin-local/modes), checked 29 december 2026
12. [claude code permission rules and command matching](https://code.claude.com/docs/en/permissions), checked 29 december 2026
13. [claude code starting modes and automatic review](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
14. [devin local rules and legacy windsurf files](https://docs.devin.ai/desktop/devin-local/customizations), checked 29 december 2026
15. [claude code project instructions and migration](https://code.claude.com/docs/en/memory), checked 29 december 2026
16. [devin desktop terminal and command approvals](https://docs.devin.ai/desktop/terminal), checked 29 december 2026
17. [devin command prefixes and permission syntax](https://docs.devin.ai/cli/reference/permissions), checked 29 december 2026
18. [claude code login and api key precedence](https://code.claude.com/docs/en/authentication), checked 29 december 2026
19. [claude code import and setup commands](https://code.claude.com/docs/en/commands), checked 29 december 2026
20. [enabling devin local in desktop settings](https://docs.devin.ai/desktop/devin-local/overview), checked 29 december 2026
21. [claude code rewind and shell command limits](https://code.claude.com/docs/en/checkpointing), checked 29 december 2026
22. [cognition training preferences by plan](https://docs.devin.ai/admin/security), checked 29 december 2026
23. [cognition privacy policy and international transfers](https://cognition.com/legal/privacy-policy), checked 29 december 2026
24. [anthropic privacy settings and international data storage](https://www.anthropic.com/legal/privacy), checked 29 december 2026
25. [devin desktop setup and account availability](https://docs.devin.ai/desktop/getting-started), checked 29 december 2026
26. [devin individual allowances and on-demand credits](https://docs.devin.ai/admin/billing/self-serve), checked 29 december 2026
27. [devin desktop quota and extra usage rates](https://docs.devin.ai/desktop/accounts/quota), checked 29 december 2026
28. [anthropic supported countries and regions](https://www.anthropic.com/legal/supported-regions), checked 29 december 2026
29. [anthropic consumer terms and minimum age](https://www.anthropic.com/legal/consumer-terms), checked 29 december 2026
30. [windsurf on its acquisition by cognition](https://windsurf.com/compare/windsurf-vs-github-copilot), checked 29 december 2026
31. [cascade legacy status](https://docs.devin.ai/desktop/cascade), checked 29 december 2026
32. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
33. [claude code 2.1.284 release notes](https://code.claude.com/docs/en/changelog), checked 29 december 2026

## read next

- [**google antigravity vs claude code** when to switch and when to keep both.](https://dusk.bot/vs/antigravity-vs-claude-code)
- [**cline vs claude code** cline accounts close. your local tasks stay.](https://dusk.bot/vs/cline-vs-claude-code)
- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**grok build cli vs claude code** which edits you can undo and who pays.](https://dusk.bot/vs/grok-build-vs-claude-code)
- [**kiro vs claude code** one feature, two ways to start.](https://dusk.bot/vs/kiro-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
