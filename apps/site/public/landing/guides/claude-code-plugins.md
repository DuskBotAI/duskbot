---
title: "How to inspect, install and remove Claude Code plugins"
description: "See what Claude Code plugins can run on your machine. Read a real plugin before installing it, pick a scope and find the files that survive an uninstall."
url: https://dusk.bot/guides/claude-code-plugins
---

# how to install and remove claude code plugins

claude code plugins are bundles of skills and tools you install together in anthropic's coding assistant. [15]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-plugins#how-made)

a plugin can run scripts with your permissions the moment a session starts. [1] in the claude code terminal, open `/plugin` and choose **discover**. [15] read the scripts first, then pick **local** to install for yourself in this repository. [2]

## what should i look for in a claude code plugin?

start with what runs on its own. even at local scope, a plugin's scripts can reach files outside the repository. [1] [2]

| claude code plugins | where to look | what to look for |
| --- | --- | --- |
| publisher [1] [2] | **discover** in `/plugin` | follow **view on github** or **open homepage** to see who wrote the plugin |
| instructions [3] [13] | `SKILL.md` and the files in `agents/` | read the instructions. a skill's `allowed-tools` can let claude use listed tools without asking |
| automatic actions [1] [3] | `hooks/hooks.json` and `monitors/monitors.json` | hooks can run commands after edits. monitors can start background jobs when you open a session |
| server connections [1] [3] | `.mcp.json` and `mcpServers` in `plugin.json` | the program claude code starts on your computer or the server address it connects to |
| one repository [2] | **local** | your own settings in `.claude/settings.local.json` |
| all your projects [2] | **user** (default) | your settings on this computer in `~/.claude/settings.json` |
| team install [2] [5] | **project** | commit `.claude/settings.json` to share the setting. each teammate still installs the plugin |
| removal [1] [4] | **installed** in `/plugin` | back up saved data before uninstalling at each scope. restart open sessions, then look for unused dependencies and cached files |

see also: [claude code superpowers](https://dusk.bot/guides/claude-code-superpowers), [frontend design skill](https://dusk.bot/guides/claude-code-frontend-design-skill), [claude code lsp](https://dusk.bot/guides/claude-code-lsp), [claude code /simplify](https://dusk.bot/guides/claude-code-simplify)

## what can a claude code plugin change without asking?

a plugin's command hook can rewrite or delete files with your account's permissions. claude code runs these hooks, background monitors and local servers outside its sandbox. [1]

in anthropic's example, the `PostToolUse` hook runs `scripts/format.sh` after claude writes or edits a file. [3] the script gives prettier, a code formatter, the `--write` flag and a single dot. [3] that dot means the current directory, so editing one file can reformat others in subfolders too. [7]

an [mcp server](https://dusk.bot/guides/what-is-mcp) connects claude to tools in another system. your permission rules apply when claude uses those tools. the server can start before then. [1] [3]

## where do i find the claude code plugin marketplace?

open **discover** in a claude code terminal session to search your marketplaces. [15] each marketplace is a catalog that tells claude code where to fetch the plugins it lists. [6] commands from the docs, read 28 december 2026. [2]

```
/plugin
```

claude code normally adds `claude-plugins-official` at your first interactive session. if it's missing from **marketplaces** and your organization allows it, add the github repository inside claude code. [6] [2]

```
/plugin marketplace add anthropics/claude-plugins-official
```

for another github marketplace, substitute the publisher's `owner/repo` in that command. when you install a plugin, the part after `@` is the registered marketplace name. [2] [14]

## how do i read a plugin before i install it?

open the plugin's source and follow each hook to the script it runs. **will install** can tell you a hook exists without showing the command. [1]

1. choose **view on github** or **open homepage**. if neither appears, find the repository under **marketplaces**. in `.claude-plugin/marketplace.json` follow the plugin's `source` field. [1] [14]
2. read `.claude-plugin/plugin.json` if present. look for extra hook files and server definitions. claude code also loads standard folders without a manifest. [3]
3. match each event in `hooks/hooks.json` to its command. a `modules` entry points to a mod that runs javascript inside claude code. [3] inspect `bin/` for programs the plugin adds to claude's bash search path. [1]
4. look at each server's command or address. skip the install if you can't tell why the plugin needs that connection. [1]

open `hooks/hooks.json` in anthropic's `security-guidance` plugin for code reviews. the `SessionStart` hook calls a script named `ensure_agent_sdk.py` through a shell wrapper. [8] if python can't import the claude agent sdk, the script can create a python environment and download the sdk at startup. [9] [10]

for a copy already on disk, this shell command lists components without starting a session. replace both bracketed parts, including the brackets. [1]

```
claude --plugin-dir <plugin directory> plugin details <plugin name>
```

see also: [codex in claude code](https://dusk.bot/guides/codex-plugin-for-claude-code)

## how do i install a claude code plugin and choose a scope?

select a plugin in **discover** and choose **local** for yourself in one repository. pick **project** for the team or **user** for all your projects. local overrides project, which overrides user. [2]

for the `security-guidance` example, full commit reviews need a git repository and python 3.10 or later. end-of-turn and commit reviews count toward your claude usage. [10]

on claude code 2.1.339 or later, this shortcut installs at user scope without confirmation. [2] a marketplace command can run before you see it. review the plugin in **discover** before using this inside claude code. [11] [10]

```
/plugin install security-guidance@claude-plugins-official
```

for a team install instead, run this in your shell from the repository. it changes shared settings. use `--scope local` for a private install in that repository. [2] [10]

```
claude plugin install security-guidance@claude-plugins-official --scope project
```

commit the change to `.claude/settings.json` for the team. each teammate runs the same project install once per clone. [5]

start a new session after a shell install. to see the version, scope and status, run this in your shell. [2]

```
claude plugin list
```

## how do i uninstall a claude code plugin completely?

remove each copy at its original scope. the shell uninstaller defaults to user scope, so look up the plugin's `id`, `scope` and `installPath` first. for local and project installs, `projectPath` tells you which repository to open. [4]

```
claude plugin list --json
```

if you signed in to a remote mcp server, revoke unwanted access at the service. deleting the local token alone doesn't revoke it there. [12]

the last uninstall normally deletes saved options, secrets and the plugin's data folder. back up what you need. the shell flag `--keep-data` preserves the folder. to pause instead, choose **disable plugin** under **installed**. [4] [2]

for the user install of `security-guidance`, run this inside claude code. [10]

```
/plugin uninstall security-guidance@claude-plugins-official
```

for any scope, open **installed** in the plugin panel, select the matching entry and choose **uninstall**. for a shared plugin, **uninstall for everyone** changes the team's settings. choose **disable for me** to opt out privately. [2]

[restart claude code](https://dusk.bot/guides/restart-claude-code) in every open session. running monitors can stay active until the session ends. [1] [3] repeat the listing in each affected repository. the plugin id should disappear. even a disabled copy keeps the plugin's data. [4]

## what files can stay after uninstall?

claude code keeps cached versions for at least 14 days after uninstall. if you removed your last plugin, cleanup waits until you install another. [5]

- **cached code.** once no install uses it, move only the matching `~/.claude/plugins/cache/<marketplace>/<plugin>/` folder to the trash if you need it gone now. [1]
- **saved data.** look under `~/.claude/plugins/data/` for the plugin id. claude code replaces `@` and dots with hyphens. move leftover data to the trash only if no other plugin shares the folder and you don't need it. [3] [4]
- **files a script wrote elsewhere.** look for paths in the scripts. for `security-guidance` the default diagnostic log is `~/.claude/security/log.txt` outside the plugin folders. [10]
- **dependencies.** claude code leaves behind plugins it installed as dependencies. preview unused dependencies in your shell. [2] [4]

```
claude plugin prune --dry-run
```

both prune commands default to user scope. add `--scope local` or `--scope project` to both for a different scope. pruning can remove unused dependencies from other installs there too. stop at the preview unless you want every listed item removed. [4]

```
claude plugin prune
```

## questions

### does anthropic make every plugin in the official marketplace?

no. other publishers list plugins there too. the `claude-plugins-official` catalog has automatic updates on by default. turn them off under **marketplaces** if you want to review changes before updating. [6] [2]

### do i need a plugin to use a claude skill?

no. you can save a [claude skill](https://dusk.bot/guides/claude-skills) on its own under `~/.claude/skills/` for all your projects. a plugin makes sense when you want to install and update several pieces together. [15]

### why does a plugin still show up after i remove it?

look at the end of the plugin name. `@synced` means the copy comes from your claude.ai account. turn it off there. if your organization requires the plugin or lists it as **managed**, ask your administrator. [2]

### should i remove the marketplace too?

no. removing the catalog from its last scope uninstalls all its plugins and can delete their data. uninstall individual plugins to keep the others. **remove marketplace** lists the affected plugins before you confirm. [4] [2]

## sources

1. [anthropic on plugin permissions, source review and removal](https://code.claude.com/docs/en/plugins/security), checked 28 december 2026
2. [claude code plugin installation, scopes and management](https://code.claude.com/docs/en/plugins/install), checked 28 december 2026
3. [anthropic's plugin files and sample formatting hook](https://code.claude.com/docs/en/plugins/components), checked 28 december 2026
4. [claude code plugin commands and what uninstall keeps](https://code.claude.com/docs/en/plugins/cli-reference), checked 28 december 2026
5. [how claude code loads plugins and clears old versions](https://code.claude.com/docs/en/plugins/loading), checked 28 december 2026
6. [anthropic's current and retired plugin marketplaces](https://code.claude.com/docs/en/plugins/anthropic-marketplaces), checked 28 december 2026
7. [prettier on directory paths and rewriting files](https://prettier.io/docs/cli), checked 28 december 2026
8. [anthropic's security-guidance hook definitions](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/plugins/security-guidance/hooks/hooks.json), checked 28 december 2026
9. [the python setup script in security-guidance](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/plugins/security-guidance/hooks/ensure_agent_sdk.py), checked 28 december 2026
10. [anthropic on security-guidance setup, usage and logs](https://code.claude.com/docs/en/security-guidance), checked 28 december 2026
11. [when marketplace commands run without confirmation](https://code.claude.com/docs/en/plugins/host-marketplace), checked 28 december 2026
12. [claude code on mcp server connections and token revocation](https://code.claude.com/docs/en/mcp), checked 28 december 2026
13. [anthropic on tools a skill can preapprove](https://code.claude.com/docs/en/skills), checked 28 december 2026
14. [how a marketplace entry points to a plugin](https://code.claude.com/docs/en/plugins/marketplace-reference), checked 28 december 2026
15. [claude code help: overview](https://code.claude.com/docs/en/plugins/overview), checked 28 december 2026

## read next

- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i use claude code game studios on my own?** play the first level before you plan the rest.](https://dusk.bot/guides/claude-code-game-studios)
- [**how do i run /insights in claude code?** find the mistakes you keep correcting.](https://dusk.bot/guides/claude-code-insights)
- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
