---
title: "Claude Code frontend design skill setup and prompts"
description: "Install Anthropic’s frontend design skill, confirm it loaded and copy a design brief. Learn how to fix a generic layout and add your own brand rules."
url: https://dusk.bot/guides/claude-code-frontend-design-skill
---

# how do i use the frontend design skill in claude code?

anthropic’s `frontend-design` skill gives claude code instructions for choosing type, color and layout while writing interface code. [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-frontend-design-skill#how-made)

install it in claude code under `/plugin` → **discover** → `frontend-design` from `claude-plugins-official`. [2] then describe the screen you want, or start your prompt with `/frontend-design:frontend-design` to run the skill directly. [3]

## which frontend design setup should i use?

choose **local** to try the plugin in one project without changing anyone else’s setup. if you want to edit the design instructions themselves, keep a separate skill file. [2] [3]

| what you want | what to use | where it applies |
| --- | --- | --- |
| try the plugin in one repository [2] | local scope | claude code saves your choice in `.claude/settings.local.json` |
| use it across your projects [2] | user scope | the terminal, local desktop sessions and vs code share the setting on this computer |
| enable it for collaborators [2] | project scope | commit `.claude/settings.json`. each collaborator still installs the plugin once per clone |
| work in a cloud session [1] [2] | add the plugin at `claude.ai/customize/plugins` | start a new cloud session. user and local installs on your computer don’t carry over |
| change the look for one job [5] | put the design direction in your prompt | the skill tells claude to follow the visual choices you specify |
| reuse your brand rules across projects [3] | a personal skill | save your instructions in `~/.claude/skills/film-lab/SKILL.md` on this computer |
| share editable brand rules with your team [3] | a project skill | commit `.claude/skills/film-lab/SKILL.md` so teammates get the instructions with the repository |

## how do i install the official frontend design plugin?

**type the plugin name alone to review it and choose where it runs.** enter this at the claude code prompt in your terminal. leave the suggestion unselected. [2]

```
/plugin install frontend-design
```

look for `claude-plugins-official` on the **marketplace** row. anthropic publishes the plugin under the name `frontend-design`. [8] review **will install** before continuing. [claude code plugins](https://dusk.bot/guides/claude-code-plugins) can also run hooks and servers. [2]

for one project, choose **install for you, in this repo only**. [2]

on claude code v2.1.339 and later, the full command below skips confirmation and installs for you across projects. picking a suggestion does the same. [2] use this at the claude code prompt if that’s the scope you want.

```
/plugin install frontend-design@claude-plugins-official
```

prefer to install from your shell? run this in the project folder to limit it to that repository for yourself. [2]

```
claude plugin install frontend-design@claude-plugins-official --scope local
```

## how do i know the frontend design skill loaded?

**type `/` at the claude code prompt and look for `/frontend-design:frontend-design`.** the first name identifies the plugin. the second identifies the skill inside it. [2] [1]

an install summary that says `Plugin is now active.` means you can use it in the current session. [2] if you installed from your shell while claude code was open, start a new session or enter this inside claude code. [2]

```
/reload-plugins
```

if the command still doesn’t appear, open `/plugin` → **installed** → `frontend-design`. enable the plugin if it’s off. open **errors** for any loading failures. [7]

the slash menu tells you the skill is available. claude can also choose it automatically when you ask for a frontend. [1] to take the guesswork out of a particular request, put the full skill name first. mentioning it halfway through a sentence leaves the choice to claude. [3]

## what should i put in a frontend design prompt?

**name the person using the screen and the first thing they need to do.** give claude one visual reference, the words that belong on screen and something to leave out.

anthropic’s instructions ask claude to plan the layout against the brief before writing code. they also ask it to use the subject’s real content. [5]

here’s the same request for a fictional film lab, before and after editing the brief. paste either prompt into claude code. for the second prompt, paste all four lines together, then press Enter. [9]

**before**

```
/frontend-design:frontend-design build a modern website for a film lab. make it look professional.
```

**after**

```
/frontend-design:frontend-design build the scan pickup screen for photographers opening a lab email on their phone.
use a printed contact sheet as the reference. keep the narrow black borders and frame numbers.
write “your scans are ready” and “download all scans”.
show the download button above the first strip of photos. skip the welcome banner and individual photo cards.
```

the second brief settles a layout decision. someone collecting scans can reach the download button before scrolling through the photographs.

if you’re [building a website with claude code](https://dusk.bot/guides/claude-code-websites), give each screen its own job. the lab’s home page might need to explain how to send in film. the pickup screen can leave that out.

see also: [claude code to figma](https://dusk.bot/guides/claude-code-to-figma)

## why does the design still look generic?

**point to the part that could belong on any other site and ask claude to change that part.** the skill gives claude design instructions. it doesn’t add a separate visual editor or guarantee a particular result. [1] [3]

suppose the film lab’s photos still look like products in a shop. give claude a narrower follow-up at the same prompt.

```
keep the download button and its behavior. replace the separate photo cards with a continuous strip of negatives. put each frame number directly under its photo. show me the proposed layout before editing the files.
```

anthropic’s skill calls out repeated cards, unnecessary labels and animations on every section as habits to reconsider. [5] use the brief to decide which ones to keep.

- **the layout still feels interchangeable.** ask for two rough layouts in plain text. have claude explain which one makes collecting scans easier.
- **the design ignores your brand.** name the existing typeface and colors to keep. point to a screen in your project that already uses them.
- **it looks good in a wide window.** open it at phone width and follow the download flow. use Tab to see where keyboard focus lands.

the instructions ask claude to account for small screens, keyboard focus and reduced motion. [5] you still need to verify those behaviors in the finished interface.

## how do i make my own frontend design skill?

**give your brand instructions a separate name and a `SKILL.md` file.** that lets you call your version directly while keeping anthropic’s plugin available. [3]

for the film lab example, save the following in `.claude/skills/film-lab/SKILL.md` at the repository root. the header tells claude when to use it. the rest gives it the design rules. [3]

```
---
name: film-lab
description: use when building or revising the lab’s scan pickup and order screens.
---

use the type and colors from the existing order form.
keep frame numbers visible beside their photographs.
use “download all scans” for the full order.
reserve the amber accent for orders that need attention.
show a visible focus outline on every control.
```

at the claude code prompt, call your new skill by name.

```
/film-lab redesign the pickup screen for a phone
```

claude code normally picks up edits during the session. if the new command is missing, enter this at its prompt. [3]

```
/reload-skills
```

to adapt anthropic’s longer instructions, open `skills/frontend-design` in the `anthropics/skills` repository. copy `SKILL.md` and `LICENSE.txt` into your own skill folder. [5] [6] change the `name` and `description` fields, then edit the design guidance. the [claude skills guide](https://dusk.bot/guides/claude-skills) covers how to organize your own files.

see also: [claude design skills](https://dusk.bot/guides/claude-design-skill)

## why can’t claude code find the frontend design plugin?

**read which name the error says is missing.** a missing marketplace and a missing plugin need different commands. [7]

**marketplace `claude-plugins-official` not found.** claude code normally adds it during your first interactive terminal session. an organization policy or `CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL` can prevent that. [4]

if your organization allows the marketplace, enter this inside claude code, then retry the install. [4]

```
/plugin marketplace add anthropics/claude-plugins-official
```

**plugin `frontend-design` not found in the marketplace.** your local catalog may be out of date. refresh its listing inside claude code, then install the plugin again. [7]

```
/plugin marketplace update claude-plugins-official
```

skip older instructions that tell you to add `anthropics/claude-code`. anthropic has deprecated that marketplace. [4]

## questions

### can i type /frontend-design instead of the full command?

yes, if another command hasn’t taken the short name. a personal or project skill can share the plugin skill’s name. use `/frontend-design:frontend-design` to select the plugin’s copy. [3]

### can i install the frontend design skill in vs code or the desktop app?

yes. in the claude code panel in vs code, type `/plugins` → **plugins** → search for `frontend-design` → **install**. [2]

in a local or ssh session in the desktop app, open **code** → **+** → **add plugins**. if the menu says **plugins**, choose **browse plugins** or **manage plugins**. select `frontend-design` and choose a scope. [2]

### does the skill ban particular fonts or gradients?

no. anthropic’s instructions describe common design defaults and ask claude to reconsider them. an explicit direction in your brief takes priority. [5] if your brand uses a purple gradient, say where it belongs and which colors to keep.

### what licence covers anthropic’s frontend design skill?

the standalone skill in `anthropics/skills` carries the apache licence 2.0. [6] you can modify it. if you distribute a modified copy, include the licence, mark the files you changed and retain applicable notices. preserve relevant attributions from a `NOTICE` file if the original includes one. [6]

## sources

1. [anthropic’s frontend design plugin and included skill](https://claude.com/marketplace/plugins/frontend-design), checked 29 december 2026
2. [installing claude code plugins and choosing a scope](https://code.claude.com/docs/en/plugins/install), checked 29 december 2026
3. [claude code skill files, names and invocation](https://code.claude.com/docs/en/skills), checked 29 december 2026
4. [anthropic’s official and deprecated marketplaces](https://code.claude.com/docs/en/plugins/anthropic-marketplaces), checked 29 december 2026
5. [anthropic’s frontend design skill files and instructions](https://github.com/anthropics/skills/tree/main/skills/frontend-design), checked 29 december 2026
6. [apache licence 2.0 for the standalone frontend design skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/LICENSE.txt), checked 29 december 2026
7. [troubleshooting installed plugins and missing skills](https://code.claude.com/docs/en/plugins/troubleshooting), checked 29 december 2026
8. [official frontend design plugin name and author](https://github.com/anthropics/claude-plugins-official/blob/main/plugins/frontend-design/.claude-plugin/plugin.json), checked 29 december 2026
9. [entering multiline prompts in claude code](https://code.claude.com/docs/en/interactive-mode), checked 29 december 2026

## read next

- [**should i use superpowers in claude code?** what happens after you approve the plan.](https://dusk.bot/guides/claude-code-superpowers)
- [**how do i use claude code game studios on my own?** play the first level before you plan the rest.](https://dusk.bot/guides/claude-code-game-studios)
- [**how do i run /insights in claude code?** find the mistakes you keep correcting.](https://dusk.bot/guides/claude-code-insights)
- [**how do i enable lsp in claude code?** find the code behind the name.](https://dusk.bot/guides/claude-code-lsp)
- [**what does /simplify do in claude code?** clean up the code. review the edits.](https://dusk.bot/guides/claude-code-simplify)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
