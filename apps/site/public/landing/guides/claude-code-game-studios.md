---
title: "Claude Code Game Studios setup and your first game"
description: "Clone Donchitos’ template, inspect its hooks and build a browser game with /prototype. See when to use studio mode or plain Claude Code."
url: https://dusk.bot/guides/claude-code-game-studios
---

# how do i use claude code game studios on my own?

claude code game studios is a third-party project template by donchitos that adds game development agents, skills and hooks to claude code. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-game-studios#how-made)

clone it, review the hooks and run `/prototype` with your idea in claude code at the project root. [1] you approve a one-page brief before claude builds a browser game. [2]

## should i start with plain claude code or game studios?

we’d start with plain claude code if you don’t need the template’s skills or hooks.

choose game studios when you want a playable draft you can compare with a written brief. [1]

inside the template, type `/` at the claude code prompt to browse the skills. pick one that fits what you have already. [1]

| what you have | what to type in claude code | what happens next |
| --- | --- | --- |
| a game idea in one sentence [1] [2] | `/prototype` followed by your idea | answer a round of questions and approve the brief before the first build |
| no game idea yet [1] | `/brainstorm` | explore ideas before choosing one to build |
| a design and no project settings [1] | `/start` | describe the project and choose how much planning to do. the skill writes `project.yaml` |
| a browser game in another folder [1] [2] | `/prototype --from ../lantern-run` | v1.3.0 brings a copy into the project. replace the example path with yours |
| existing work in the project [1] | `/project-stage-detect` | find out which stage the project has reached |
| a decision to use godot 4.7 [1] [2] | `/setup-engine godot 4.7` | pin the engine version and write its reference files |
| a combat feature that needs several specialists [1] | `/team-combat` | coordinate several agents on that feature in studio mode |
| a half-finished project after a break [1] [2] | `/next-step` | get one suggested next step based on where you left off |
| more features than you can finish [1] [2] | `/cut` | this skill arrived in v1.3.0. it suggests cuts and a polish list. you decide what goes |

see also: [claude and roblox studio](https://dusk.bot/guides/claude-roblox-studio), [godot](https://dusk.bot/mcp/godot)

## how do i install claude code game studios?

**clone donchitos’ github repository into a new folder. pause before opening claude code.** [1]

you need git, [claude code](https://dusk.bot/guides/install-claude-code), python 3 and bash. macos and linux include bash. on windows, install git for windows to get it. [1]

install chrome, edge or chromium for the browser playtest. donchitos also recommends node.js for 3d games using `three.js` and for growing a prototype into a web project. [1]

in your terminal, open the folder where you keep projects. run both lines to make a copy called `my-game` and enter it. [1]

```
git clone https://github.com/Donchitos/Claude-Code-Game-Studios.git my-game
cd my-game
```

you should find `CLAUDE.md` and `project.yaml` together here. this [claude code template](https://dusk.bot/guides/claude-code-templates) gives you the files to start your own game. the repository comes without the maker’s example games. [1]

## what should i read before running someone else’s hooks?

**open `.claude/settings.json` in a text editor and follow each hook to the script it runs.** hooks can run shell commands automatically as soon as a session starts. [1] [3]

- **on opening the project.** read `.claude/hooks/session-start.sh` and `detect-gaps.sh`. they report recent git activity and look for missing project documents. [1]
- **before an edit or push.** read `validate-write.sh` and `validate-push.sh`. the first warns about certain edits without blocking them. the second warns about pushes to protected branches. [1]
- **without a permission prompt.** review the permission rules in the same settings file. the template allows test runs and its read-only helper scripts automatically. [1]

since v1.2.0, the update lookup can contact github once a day in the background. donchitos says it sends no project information. set `updates.check: false` in `project.yaml` to turn it off. [2]

if you trust the scripts, start claude code from `my-game`. starting inside `src/` skips the project hooks, deny rules and ask-first mode. [1]

```
claude
```

## how do i make a game i can play?

**type `/prototype` and describe one rule the player can discover by playing.** v1.3.0 made this the main way to start a game. [2]

at the claude code prompt, try this example.

```
/prototype a platform game where every jump hides the ledges until you land
```

answer the questions about how the game looks and feels. say `you pick` for decisions you want to leave to claude. read `design/game-brief.md` before approving the build. [1]

for this game, put a visible player under `Keep` and enemies under `Out of scope`. decide what should happen when you miss a ledge. that last detail gives you something specific to try on the first run. [2]

the build uses your claude code session’s effort level. for a cheaper draft with less detail, say `build it at medium` when you approve the brief. [1]

with no engine set, open the game in `prototypes/<name>/` with a double-click. the handover lists what the scripted key presses and screenshots could confirm. [1]

land one jump, then miss the next one on purpose. if the ledges stay hidden when you come back, type this in the same session.

```
show the ledges again as soon as i respawn. keep them hidden while i'm jumping.
```

the skill compares each change with the brief. each change you accept gets its own git commit. [2]

## do i need godot, unity or unreal engine?

**no. you can play the first browser game before choosing an engine.** web is the default for a new project. [1]

if you decide to keep the browser game, choose `PROCEED` to grow it into a vite and typescript project. after each new feature, the project repeats a run with the same starting seed so you can compare what changed. [2]

for a new web project, type this at the claude code prompt to choose a starter. [1]

```
/setup-engine web
```

you can pick `three.js`, phaser, pixijs or no extra library. web and godot use `src/` for game code. unity uses `Assets/` and unreal uses `Source/<Module>/`. [1]

v1.2.0 updated the engine references to godot 4.7 and unreal engine 5.8. unity stayed on 6.3 lts. [2] donchitos says the engine workflows have yet to go through the same game-building comparison as the browser route. [1]

## can i use one skill without all the studio paperwork?

**yes. leave `modes.rigor` at `minimal` and call the skill you need.** the default gives you solo review and requires no game design documents beyond the brief. [1]

on 29 december 2026, the readme lists 49 agents and 75 skills. [1] the [subagents](https://dusk.bot/guides/claude-code-subagents) cover jobs from level design to playtesting. you can keep adding one feature at a time without planning sprints. [1]

if you want to borrow a skill for another project, read its folder under `.claude/skills/` first. look for references to `.claude/scripts/`. v1.2.0 moved parts of `/start` and the story skills into shared scripts. copying the skill alone can leave those steps behind. [2]

raise `modes.rigor` to `standard` for five required design sections or `full` for all eight. use `system_overrides` if only combat needs the extra review. [1]

to keep your own reviews solo without changing the team’s settings, type this in claude code. it writes to `project.local.yaml`. [1]

```
/project-settings --local modes.review_mode=solo
```

## why are my hooks or project settings missing?

**reopen claude code in the folder containing `project.yaml`, then look for the startup hooks.** [1]

at the claude code prompt, open the hooks browser. [3]

```
/hooks
```

open `SessionStart` and look for `session-start.sh` and `detect-gaps.sh`. press Esc to return to the prompt. [1] [3]

- **the hooks appear but don’t run on windows.** install git for windows for bash. without bash, the template skips the hooks and reports that at startup. [1]
- **every setting has its default value.** install python 3. without it, the template silently falls back to defaults. it also blocks a commit containing staged data json it cannot validate. [1]
- **the browser playtest says `not assessed`.** install chrome, edge or chromium. without a supported browser, the skill cannot run that part of the playtest. [1]
- **the menu says `Only hooks from managed settings run here`.** your organization limits which hooks can run. ask its administrator about the project scripts. [3]

## questions

### is claude code game studios free?

donchitos publishes the template under the mit licence. you can download and customize it at no charge. [1] you still need claude code to run the skills. see [claude code pricing](https://dusk.bot/ai-plans/claude-code) for the cost of that access.

### what’s the latest release and why do older guides use /help?

as of 29 december 2026, github lists v1.3.0 as the latest release, dated 9 november. [2] it renamed `/help` to `/next-step`, `/settings` to `/project-settings` and `/changelog` to `/write-changelog`. the old names still work. [2]

### can i tune jump height while i play?

yes. ask claude to add the tweak panel, then press the backquote key or open the game with `?tune`. the panel gives each value in `config.js` a slider. paste the saved block back into the session so `/prototype` can write your choices into the file. [2]

### does /skill-test run my game’s tests?

no. `/skill-test` examines the template’s skills and agents using `studio-tests/`. your game tests live in `tests/`. [1] since v1.1.2, `/smoke-check` runs your game tests first. type it at the claude code prompt. [2]

```
/smoke-check
```

## sources

1. [donchitos’ game studios readme, setup and configuration](https://github.com/Donchitos/Claude-Code-Game-Studios), checked 29 december 2026
2. [claude code game studios releases and command changes](https://github.com/Donchitos/Claude-Code-Game-Studios/releases), checked 29 december 2026
3. [anthropic’s guide to inspecting and troubleshooting hooks](https://code.claude.com/docs/en/hooks-guide), checked 29 december 2026

## read next

- [**when should i use claude code agent teams?** give each reviewer half the question.](https://dusk.bot/guides/claude-code-agent-teams)
- [**when does claude code turn off /advisor?** a saved advisor can sit out the whole chat.](https://dusk.bot/guides/claude-code-advisor)
- [**how do i fork a claude code session?** copy the chat and keep both options open.](https://dusk.bot/guides/claude-code-fork)
- [**how do i use the frontend design skill in claude code?** give claude a reason to pick that layout.](https://dusk.bot/guides/claude-code-frontend-design-skill)
- [**how do i run /insights in claude code?** find the mistakes you keep correcting.](https://dusk.bot/guides/claude-code-insights)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
