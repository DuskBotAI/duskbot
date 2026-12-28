---
title: "How to install, pin and remove Hermes Agent plugins"
description: "Find a Hermes plugin, pin the exact code you reviewed and see when it starts running. Learn what disabling it leaves behind and how to remove it."
url: https://dusk.bot/guides/hermes-agent-plugins
---

# how do i install and enable hermes agent plugins?

run `hermes plugins browse` in a terminal to find hermes agent plugins. [1] use `hermes plugins install <name>` with the catalog name to get the reviewed commit. [15]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/hermes-agent-plugins#how-made)

general plugins stay off by default. [1] review the code before running `hermes plugins enable <name>` to turn one on. [16] start a new chat for its tools. [17]

## which plugin command should i use?

a general plugin can read messages and add tools. verify the owner and repository first. [1] [7] replace `<name>` with the plugin name and `<commit>` with the full commit id, dropping the brackets.

| goal | terminal command | which code can run? |
| --- | --- | --- |
| install by catalog name [1] [2] | `hermes plugins install <name>` | the reviewed commit stays off if you decline to enable it |
| install from git [1] [2] | `hermes plugins install owner/repo` | branch code skips catalog review. by default, hermes can pull new code automatically. enabling defaults to no |
| keep a specific revision [1] [5] | `hermes plugins install owner/repo --ref <commit>` | the chosen commit once enabled. updates leave it alone |
| turn it on [1] [4] | `hermes plugins enable <name>` | the installed version. hooks can start now, tools appear next session |
| turn it off [4] [5] | `hermes plugins disable <name>` | files stay on disk. loaded commands, hooks and platform callbacks can still run until the gateway restarts |

## where can i find hermes plugins?

**use `hermes plugins search <term>` to search names, descriptions and tools.** [16]

for example, to find telegram plugins, run this in your terminal. [1]

```
hermes plugins search telegram
```

run `hermes plugins info <name>` for details. the hermes marketplace at `https://hermesagent.com/marketplace` also shows the maintainer and the readme from the reviewed commit. [1] [2]

`hermes plugins list` shows what's already installed. `security-guidance` ships with hermes and starts off. looking for `langfuse` or `google-meet`? both moved from the bundle to the catalog. [1] [6]

## how do i install a plugin and leave it off?

**install by catalog name and say no at the terminal's enable prompt.** [15] [1]

watch for look-alikes. nous research maintains `official` plugins. `verified` means nous confirmed the company behind the product made the plugin. review covers one commit. read the code yourself before trusting it with a key. [2]

here's the official plugin for importing openclaw settings. [18]

```
hermes plugins install agent-importers
```

hermes shows the tools, hooks and required environment variables before downloading code. if `requires_hermes` blocks installation, update hermes to the version shown and try again. [2]

by default, hermes scans plugin files for threats like credential theft and destructive commands before activation. `safe` proceeds silently. [1]

at the catalog's exact pinned commit, hermes skips the `caution` prompt. [15] for a git install or a different revision, `caution` shows the findings and asks `Install anyway? [y/N]`. [1] `dangerous` blocks installation even with `--force`. [16]

run `hermes plugins list` afterward. `not enabled` means hermes found the plugin and is waiting for you. `disabled` means it was switched off. [16] in scripts, `--no-enable` skips the enable prompt and leaves it off. [1]

see also: [hermes agent review](https://dusk.bot/guides/hermes-agent-review)

## how do i pin a git plugin to the commit i reviewed?

**pass the full 40-character commit hash to `--ref` when you install.** [16] [16]

for a private github repository over https, set `GITHUB_TOKEN` or `GH_TOKEN` in `.env`, run `gh auth login` or save credentials with your git credential helper. hermes tries them in that order without asking for a password. [16]

hermes rejects tags, branches and short ids. replace `owner/repo` and the example id below with the repository and commit you reviewed. press enter at `Enable 'name' now? [y/N]` to leave it off. [16] [1]

```
hermes plugins install owner/repo --ref 0123456789abcdef0123456789abcdef01234567
hermes plugins list
```

in **Source**, match the eight characters in `git pinned@<sha8>` against the start of your hash. [1]

on desktop, choose **Hermes Market** > **Plugins** by default or **Capabilities** > **Plugins** in classic. [13] if your menu says **Skills**, choose **Skills** > **Plugins**. [1] choose **Install from Git** and paste the full id into **Pin to commit**. look for the `pinned @ <sha8>` badge. [3]

## can hermes change the version without asking?

**yes. by default, hermes can update catalog plugins and unpinned git plugins it tracks. a custom git pin stays put.** [1] [2]

`catalog:<tier>@<sha>` in **Source** means hermes can follow newer reviewed commits. installing by name with `--ref` still allows updates if the hash matches the current catalog commit. [2] [1]

by default, the gateway checks every 24 hours and applies eligible updates. run `hermes plugins auto-update off` to stop automatic updates for this agent. `hermes plugins check-updates` shows available updates without changing files. [16] [1]

run `hermes plugins update <name>` for one plugin. for all eligible updates, run `hermes plugins update` and confirm, or choose **Update all** on the desktop **Plugins** tab. [16]

catalog updates and forced reinstalls from the same source save edits to tracked files in `~/.hermes/plugins-backup/<name>-<sha>/` instead of applying them to the new code. [15] [1]

a forced reinstall replaces code and skips the `caution` prompt. `dangerous` still blocks it. keep your current pin until you've reviewed the new commit and backed up local edits. use the same repository for `<source>` to preserve untracked files. a different source starts clean. replace `<new-commit>` with the full new hash. [1]

```
hermes plugins install <source> --force --ref <new-commit>
```

see also: [uninstall hermes](https://dusk.bot/guides/uninstall-hermes-agent)

## how do i enable a plugin and see what loaded?

**enabling lets hooks run immediately. new tools need a fresh session.** [4] [17]

a `pre_llm_call` hook can read your message and conversation history. `post_tool_call` can see tool results, including secrets. [7] by default, third-party python runs inside hermes. permission prompts can't isolate it. [1] the per-tool rule `approvals.tools` defaults to `allow` for plugin tools too. [19] [12]

to run third-party python plugins in a separate process per agent, set `isolation: host` under `plugins` in the agent's `config.yaml` file. a separate process alone doesn't limit file or network access. [16]

once you trust the code, add the plugin to the allowlist. the second command shows which permissions you granted and which the plugin only requested. [16] [1]

```
hermes plugins enable <name>
hermes plugins capabilities
```

or run `hermes plugins` and press **SPACE** to toggle a row under **General Plugins**. press **ESC** to finish. [16] [1]

**still off?** declining a python dependency can leave a plugin off even with `--enable` during installation. declining a capability can leave it on without that permission. [1]

**missing a key?** use `hermes plugins config <name>` in the terminal. hermes saves `requires_env` values in the agent's `.env` file. [4] [5]

**missing a tool?** launch `hermes --tui` in an interactive terminal with node.js 20 or later. it installs dependencies on first launch and starts a fresh session by default. [11] type `/plugins` there for loaded plugins and startup errors. [1]

## why is a plugin already on?

**hermes installs and enables some catalog plugins once, without asking.** [15]

look for `default: true` in the catalog entry. only official or verified plugins qualify. turning off `security.allow_lazy_installs` prevents automatic downloads. disabling or removing a default plugin sticks across updates. [2]

the [hermes mobile connector](https://dusk.bot/guides/hermes-agent-mobile) is one example from version 0.23.6 onward. phone access still starts off. [20] [20]

bundled channel adapters and backends load automatically. a git plugin marked `kind: model-provider` can load without a `plugins.enabled` entry too. [1]

desktop's install dialog turns on both parts of a combined plugin unless you previously switched off its desktop part. [2]

in both layouts, the package switch controls the shared desktop part and the selected agent's part together. in the redesign, use the agent's settings to switch only its part. [13]

if classic shows separate switches, **Agent** affects the selected agent. **Desktop** affects the whole app. [3]

## how do i turn off or remove a plugin?

**disable it to keep its files. restart the gateway to stop the plugin's loaded commands, hooks and platform callbacks.** [5] [17]

```
hermes plugins disable <name>
```

choose the restart command for your service. if prompted to interrupt work, decline and retry when idle. [5]

- **linux system service** requires root. replace `<home>` with the service's hermes home directory before running `sudo env HERMES_HOME=<home> hermes gateway restart --system`. [21] [14]
- **user service** uses `hermes gateway restart` instead. [5]

look for `disabled` when you run `hermes plugins list` again. disabling moves the name from `plugins.enabled` to `plugins.disabled` in `~/.hermes/config.yaml` for the default agent. the disabled list wins conflicts. an empty allowlist lets no general plugins load. an empty disabled list blocks none. [16] [1]

**back up local edits first.** removal deletes the agent's plugin files and install record. it clears both list entries, drops the plugin's settings from `plugins.entries` and resets `memory.provider` if this was the active provider. [22] [1]

```
hermes plugins remove <name>
```

on desktop, choose **Hermes Market** > **Plugins** or **Capabilities** > **Plugins** in classic. [13] select the agent, click the trash button beside the plugin and confirm removal. that also removes a combined package's shared desktop part. restart the gateway to unload the plugin's code. [3]

you can reinstall if the source remains available. hermes gives no undo instructions for local edits. [1] [2]

see also: [claude code plugins](https://dusk.bot/guides/claude-code-plugins)

## questions

### why doesn't hermes use the memory plugin i installed?

select it with `hermes memory setup` in the terminal. `memory.provider` picks one external provider at a time. an empty value means hermes uses only built-in memory. [1] [5]

### why does hermes refuse to remove a plugin?

if a plugin runs an agent elsewhere, turn that agent off inside the plugin first. [9] bundled plugins stay with hermes. pip plugins go with their python package. [3]

### why did a scheduled job run after i removed its plugin?

jobs created from plugin blueprints keep running after removal. [4] find the id with `hermes cron list` and use `hermes cron pause <job_id_or_name>` to stop future runs. `hermes cron cancel <job_id_or_name>` stops the current run. [8]

### does hermes report plugin installs to nous research?

sharing is off by default. **Share with Nous** includes catalog plugin names, install counts and failure types. other names appear as `custom` here. run `hermes setup telemetry` and choose **No thanks** to stop sharing. plugins can send data separately. [10]

## sources

1. [hermes agent plugin commands, permissions and updates](https://hermesagent.com/docs/user-guide/features/plugins), checked 29 december 2026
2. [hermes plugin catalog, reviewed commits and default installs](https://hermesagent.com/docs/user-guide/features/plugin-catalog), checked 29 december 2026
3. [hermes desktop plugin switches and uninstall](https://hermesagent.com/docs/user-guide/desktop), checked 29 december 2026
4. [hermes plugin activation, gateway restarts and scheduled jobs](https://hermesagent.com/docs/developer-guide/plugins), checked 29 december 2026
5. [hermes command reference for plugins and the gateway](https://hermesagent.com/docs/reference/cli-commands), checked 29 december 2026
6. [hermes bundled plugins and moves to the catalog](https://hermesagent.com/docs/user-guide/features/built-in-plugins), checked 29 december 2026
7. [hermes plugin hooks and the data each can read](https://hermesagent.com/docs/user-guide/features/hooks), checked 29 december 2026
8. [hermes scheduled jobs and how to pause them](https://hermesagent.com/docs/user-guide/features/cron), checked 29 december 2026
9. [hermes agents hosted by a plugin](https://hermesagent.com/docs/user-guide/multi-profile-gateways), checked 29 december 2026
10. [hermes shared metrics, install counts and consent](https://hermesagent.com/docs/developer-guide/relay-shared-metrics), checked 29 december 2026
11. [hermes terminal interface requirements and sessions](https://hermesagent.com/docs/user-guide/tui), checked 29 december 2026
12. [hermes approval defaults for plugin tools](https://hermesagent.com/docs/user-guide/security), checked 29 december 2026
13. [hermes desktop plugin menus and switches in both layouts](https://hermesagent.com/docs/developer-guide/desktop-plugin-sdk), checked 29 december 2026
14. [hermes gateway restarts for linux user and system services](https://hermesagent.com/docs/user-guide/messaging), checked 29 december 2026
15. [hermes: plugin catalog](https://hermesagent.com/docs/user-guide/features/plugin-catalog.md), checked 29 december 2026
16. [hermes: plugins](https://hermesagent.com/docs/user-guide/features/plugins.md), checked 28 december 2026
17. [hermes: build a hermes plugin](https://hermesagent.com/docs/developer-guide/plugins.md), checked 29 december 2026
18. [hermes: migrate from openclaw](https://hermesagent.com/docs/guides/migrate-from-openclaw.md), checked 28 december 2026
19. [hermes: security](https://hermesagent.com/docs/user-guide/security.md), checked 28 december 2026
20. [hermes: phone access through hermes mobile](https://hermesagent.com/docs/user-guide/features/tools.md), checked 29 december 2026
21. [hermes: linux gateway services](https://hermesagent.com/docs/user-guide/messaging.md), checked 29 december 2026
22. [hermes: desktop](https://hermesagent.com/docs/user-guide/desktop.md), checked 29 december 2026

## read next

- [**how do i install openclaw plugins safely?** see what runs before you install.](https://dusk.bot/guides/openclaw-plugins)
- [**what are the best chatgpt apps to connect?** which apps can read, edit or send?](https://dusk.bot/guides/best-chatgpt-apps)
- [**how do i set up hermes agent on discord?** a mention can bring earlier messages along.](https://dusk.bot/guides/hermes-agent-discord)
- [**what is mcp, and why would a bot need it?** connect the bot to where the work lives.](https://dusk.bot/guides/what-is-mcp)
- [**which hermes agent alternative can import my setup?** what happens to your monday report?](https://dusk.bot/alternatives/hermes-agent)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
