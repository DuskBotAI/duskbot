---
title: "What Oh My Claude Code installs and how to remove it"
description: "See what Oh My Claude Code adds, which files setup changes, how to uninstall OMC and when Claude Code's built-in agents can do the job."
url: https://dusk.bot/guides/oh-my-claude-code
---

# what is oh my claude code, and do i need it?

oh my claude code (omc) is a third-party plugin that coordinates agents in claude code. [1] for parallel reviews, claude code's built-in subagents are enough. [21]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/oh-my-claude-code#how-made)

choose omc if you want its team workflow to assign fixes when a review fails. the team then reviews the changes again. [2]

## what does oh-my-claudecode install?

the plugin adds skills and agents to claude code. omc's setup wizard also writes instructions that claude code can still read after you uninstall the plugin. [3] [15]

| part of omc | what you get | what that means for you |
| --- | --- | --- |
| plugin [3] [5] | omc v5.30.0 lists 19 base agent roles and 196 skills | pick a role like code reviewer for a single job, or a skill like autopilot for a whole feature |
| hooks and tools [6] [7] | node.js hooks and one local [mcp server](https://dusk.bot/guides/what-is-mcp) that gives claude tools | omc looks for keywords in your prompts. its hooks can run as soon as a session starts |
| team workflow [2] | claude code provides the teammates and shared task list | omc picks agents to plan, code and review. failed reviews go back to the team for fixes |
| project setup [8] [15] | writes `.claude/CLAUDE.md` and adds ignore rules to `.git/info/exclude` | committing the instructions shares them with your team. the ignore rules stay on your machine |
| global setup [3] [8] | can overwrite your instructions for all projects in `~/.claude/CLAUDE.md` | preserve mode puts the omc instructions in `~/.claude/CLAUDE-omc.md` instead |
| licence [4] | omc's code uses the mit licence | keep the copyright and permission notices if you distribute copies. some bundled libraries have separate terms |
| removal [1] [8] | choose disable or uninstall under **installed** in claude code's plugin panel. [22] | restore your instructions separately. save any plans and skills you want from `.omc/` |

see also: [claude code plugins](https://dusk.bot/guides/claude-code-plugins), [hermes plugins](https://dusk.bot/guides/hermes-agent-plugins)

## what can claude code do without omc?

claude code already lets agents share a task list, run work in parallel and review each other's findings. [21]

use [agent teams](https://dusk.bot/guides/claude-code-agent-teams) when each teammate can own different files. claude code's teams are experimental and disabled by default. if everyone needs to edit the same file, stick with one session to avoid overwrites. [21]

if passing tests would settle the job, set that as a goal in claude code. a model checks the condition after every turn. ask claude to show the test output because the evaluator reads the conversation and can't run tests itself. [23] omc's ralph tracks each requirement in `prd.json` and asks a reviewer to verify it. [13]

add [ultracode](https://dusk.bot/guides/claude-code-ultracode) to a prompt when you want claude to design a workflow for that job. on pro, enable dynamic workflows in settings first. [24] ultracode needs a model that supports `xhigh` effort. [25] choose omc's autopilot if you prefer a set sequence from gathering requirements through coding, tests and review. [12]

## how do i install omc for one project?

choose **local** twice. in claude code, that limits the plugin to you in this repository. in omc, it tells setup where to write the instructions. [22] [8]

open claude code in a git repository. omc setup needs `jq`. omc lists node.js 20 and 22 through 26 as supported versions. [1]

omc is made by yeachan heo, not anthropic. read the hooks before installing. one of them approves some shell commands it considers safe, so claude code won't ask you about those. [20] claude code runs them outside its sandbox with your account's permissions. a hook can read files outside the project even with local scope. [6] [14]

all commands below are from the docs, read 28 december 2026. enter these lines separately inside claude code. type the plugin name without selecting an autocomplete suggestion so you can choose the scope. [1] [22]

```
/plugin marketplace add https://github.com/Yeachan-Heo/oh-my-claudecode
/plugin install oh-my-claudecode
```

look for **omc** as the marketplace. [19] choose the option for you in this repository only. claude code saves that choice in `.claude/settings.local.json`. **project** would put it in the shared `.claude/settings.json` file. [22]

back up any existing `.claude/CLAUDE.md` before the next step. once the plugin is active, this updates the project's instructions and skips the rest of the wizard. [3] [8]

```
/oh-my-claudecode:omc-setup --local
```

## will omc change which instructions claude reads?

yes, if your project relies on `AGENTS.md`. by default, claude code reads the new `.claude/CLAUDE.md` in its place. [8] [15]

if you want both, open claude code's settings and set **project instructions** to `claude-md-and-agents-md`. your personal `~/.claude/CLAUDE.md` alone doesn't cause this switch. [15]

the full omc wizard can also add a status line to `~/.claude/settings.json`. it offers to enable agent teams and set how teammates appear. those choices apply beyond the current repository. [10] [11]

## how do i start an omc team?

enable claude code's agent teams before using omc's team skill. local setup skips that part of the wizard. [8] [11]

turning on teams can make claude start teammates even for ordinary requests. a team uses far more tokens than one session since each teammate is separate. [21] set `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` to `1` in your shell, then start claude code there. teammates need an interactive session. [21]

omc's typescript example assigns 3 workers to edit the code. use a copy of the project you can restore. [1]

```
/team 3:executor "fix all TypeScript errors"
```

omc picks reviewers separately from the workers who edit the code. if verification keeps failing, the team stops at its retry limit and reports failure. [2]

## how do i uninstall oh my claude code?

use claude code's **installed** tab to avoid a mismatch in omc's own files. the uninstall example ends in `@oh-my-claudecode`. the marketplace calls itself `omc`. [3] [19]

if you might want omc back, choose **disable**. removing the last installation can delete the plugin's saved data. choose the option to keep that data if claude code offers it. [16]

open the plugin panel in claude code. [26]

```
/plugin
```

1. under **installed**, open `oh-my-claudecode` and look at the scope. choose **uninstall** for your own installation. [22]
2. if the project enables omc for everyone, choose **disable for me** to leave your teammates' settings alone. [22]
3. restart open sessions. [14] use this terminal command to see whether omc is still active at another scope. [22]

```
claude plugin list
```

## what can omc leave behind?

omc can leave instructions, settings and private session files outside claude code's plugin folder. [1] [8]

- **instructions.** compare the project or global `CLAUDE.md` with your backup. look for `OMC:START` and `OMC:END`. remove only the omc block so you keep later edits. in preserve mode, remove the omc import before moving its companion file aside. [17] [8]
- **status line.** if `statusLine` in `~/.claude/settings.json` points to `~/.claude/hud/omc-hud.mjs`, restore your previous setting. keep the team settings if you still use claude code's own teams. look for omc preferences in `~/.claude/.omc-config.json` too. [10] [11]
- **project files.** move private plans and logs out of the repository before removing omc's ignore rules. those files can contain prompts or transcripts. keep any shared skills under `.omc/skills/`. [1] in `.git/info/exclude`, look for the block marked `OMC local artifacts`. removing it too early can make private files easy to commit by mistake. [9]

## questions

### do i need an api key for oh my claude code?

no. the plugin needs access to claude. omc lists [claude pro or max](https://dusk.bot/ai-plans/claude-code) as alternatives to an anthropic api key. [1]

### why does my terminal say omc command not found?

the plugin gives you skills inside claude code. the terminal command comes from a separate, optional npm package called `oh-my-claude-sisyphus`. [3] [10] don't install `oh-my-claudecode` from npm. that package belongs to a different project. if you installed that package globally and want it gone too, uninstall it through npm in global mode. [18]

### does omc use tokens even when i don't start a team?

yes. names and descriptions for skills and agents take up space in claude's context even if you never call them. claude code loads the full instructions when it uses the skill or agent. [26]

## sources

1. [omc v5.30.0 quick start, requirements and project files](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/README.md), checked 28 december 2026
2. [omc team skill, role assignments and repair limits](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/skills/team/SKILL.md), checked 28 december 2026
3. [omc reference, agent list, setup and uninstall](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/docs/REFERENCE.md), checked 28 december 2026
4. [omc licence and third-party notices](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/LICENSE), checked 28 december 2026
5. [omc plugin manifest and skill directories](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/.claude-plugin/plugin.json), checked 28 december 2026
6. [omc hook events and scripts](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/hooks/hooks.json), checked 28 december 2026
7. [omc mcp server configuration](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/.mcp.json), checked 28 december 2026
8. [omc local and global setup, backups and imports](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/skills/omc-setup/phases/01-install-claude-md.md), checked 28 december 2026
9. [omc setup script and local git exclusions](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/scripts/setup-claude-md.sh), checked 28 december 2026
10. [omc status line, preferences and optional cli](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/skills/omc-setup/phases/02-configure.md), checked 28 december 2026
11. [omc agent team settings](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/skills/omc-setup/phases/03-integrations.md), checked 28 december 2026
12. [omc autopilot skill and review stages](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/skills/autopilot/SKILL.md), checked 28 december 2026
13. [omc ralph skill and verification rules](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/skills/ralph/SKILL.md), checked 28 december 2026
14. [anthropic on plugin permissions and removal](https://code.claude.com/docs/en/plugins/security), checked 28 december 2026
15. [anthropic on which project instructions load](https://code.claude.com/docs/en/memory), checked 28 december 2026
16. [anthropic on what plugin removal deletes and keeps](https://code.claude.com/docs/en/plugins/cli-reference), checked 28 december 2026
17. [omc instruction file and block markers](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/docs/CLAUDE.md), checked 28 december 2026
18. [npm on removing a global package](https://docs.npmjs.com/cli/v11/commands/npm-uninstall/), checked 28 december 2026
19. [omc marketplace name and plugin identifier](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/.claude-plugin/marketplace.json), checked 28 december 2026
20. [omc permission hook source code](https://raw.githubusercontent.com/Yeachan-Heo/oh-my-claudecode/v5.30.0/src/hooks/permission-handler/index.ts), checked 28 december 2026
21. [claude code help: agent teams](https://code.claude.com/docs/en/agent-teams), checked 28 december 2026
22. [claude code help: install](https://code.claude.com/docs/en/plugins/install), checked 28 december 2026
23. [claude code help: goal](https://code.claude.com/docs/en/goal), checked 28 december 2026
24. [claude code help: workflows](https://code.claude.com/docs/en/workflows), checked 28 december 2026
25. [claude code help: model config](https://code.claude.com/docs/en/model-config), checked 28 december 2026
26. [claude code help: overview](https://code.claude.com/docs/en/plugins/overview), checked 28 december 2026

## read next

- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)
- [**how do claude usage limits work?** a new session doesn't reset your week.](https://dusk.bot/ai-plans/claude-limits)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
