---
title: "How to review, install and remove OpenClaw plugins"
description: "Read an OpenClaw plugin on ClawHub before it runs. Install the version you reviewed, disable it without losing settings or preview what uninstalling deletes."
url: https://dusk.bot/guides/openclaw-plugins
---

# how do i install openclaw plugins safely?

openclaw plugins add tools, chat channels and model providers to your ai assistant. [21]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-plugins#how-made)

native plugins run inside the openclaw gateway without a sandbox, so read the code before you install one. [1] [14] install the exact version you reviewed on clawhub, openclaw’s public registry. [2] [21] disable a plugin to keep its settings. [21] uninstalling removes every plugin in the same package. [4]

## which openclaw plugin command do i need?

install by package name. turn a plugin on or off by its id. [3] run the openclaw commands on the computer that runs your gateway, the service that connects your chat apps. [3] [22]

commands are from the docs, read 28 december 2026.

| what you want | what to use | what happens |
| --- | --- | --- |
| find a plugin [3] | openclaw’s `plugins search` | shows clawhub matches and an install command for each |
| read it first [5] | clawhub’s `package inspect` | previews files from a release without installing it |
| install a release [1] [3] | `plugins install` with the publisher, package and version | a native plugin can start immediately with the gateway’s permissions and no sandbox |
| inspect an installed plugin [6] | plain `plugins inspect` | shows where the plugin came from without running it. adding `--runtime` loads the code |
| turn one on [3] [7] | `plugins enable` with the plugin id | activates a plugin once you’ve filled in its required settings |
| turn one off [3] [21] | `plugins disable` with the plugin id | stops its services and keeps the settings for next time |
| preview removal [3] [4] | `plugins uninstall` with `--dry-run` | names every plugin you’d lose. deletes nothing |
| remove the package [4] | `plugins uninstall` after the preview | asks before deleting settings and files for the whole package. `--keep-files` preserves files only |

see also: [hermes plugins](https://dusk.bot/guides/hermes-agent-plugins)

## how do i read a clawhub plugin before installing it?

follow the source link on clawhub to the code for the release you want. [8] [9] if you’re still looking for a plugin, search by what you want it to do. [21]

```
openclaw plugins search "calendar"
```

watch for look-alikes. third parties publish community plugins, and different publishers can use the same plugin id. [20] [8] match the full `@publisher/package` to the developer’s repository. open the commit listed for that release so you read the right version. [8]

you can also read the published files in your terminal with the separate clawhub command-line tool. replace `<package>` with the full name, including the publisher. [2] [9]

```
clawhub package inspect <package>
```

add `--version <version>` to select a release. otherwise you’ll see the latest one. add `--files` to list its contents, then swap `--files` for `--file <path>` to read a file. previews stop at 200 kilobytes per file. [5]

## which files tell me what a native plugin can read?

start with the plugin’s manifest and follow the code paths in `package.json`. the manifest describes what the author says the plugin needs. it can’t limit what native code does inside the gateway. [1] [10]

- open `openclaw.plugin.json` and note the `id` and the settings under `configSchema`. you’ll use that id to turn the plugin off. [10] [3]
- in `package.json`, follow `openclaw.extensions` to the source files. if you see `openclaw.runtimeExtensions`, read those files too. that’s the javascript the installed package runs. [11]
- read what runs as soon as the files load. then look for `api.on` to see which [events trigger the plugin](https://dusk.bot/guides/openclaw-hooks). follow outgoing requests to see whether the plugin sends prompts, file contents or keys to a service you didn’t choose. [12] [15]

openclaw’s `hook-demo` shows why this matters. follow `openclaw.extensions` to `./index.ts` and you’ll see the `before_agent_reply` hook looking for `hook-demo-check` in `event.cleanedBody`. despite the name, that field can include chat context beyond the message you typed. [12]

## how do i install the version i read?

give openclaw the full clawhub package name and version. in openclaw 2026.11.5 and later, clawhub is the default install source for package names. [2] [21] a short name can pick up a local file or a bundled plugin first. [7]

installation can run code with the gateway’s access to private files and saved sign-ins. [14] [16] if you can’t tell where the data goes, skip the install. to find an official alternative, open **plugins** in openclaw’s control panel and select **official only** in the filters. [3]

with the gateway running, installing a ready [web search](https://dusk.bot/guides/openclaw-web-search) provider from the terminal can change your default. the result tells you how to switch back. [3] add `--no-enable` to leave a new plugin off. the flag won’t turn off an active copy. [7]

replace `@scope/name` and `1.2.3` in openclaw’s example with the package and release you read. the `clawhub:` prefix picks the registry. the `--pin` flag works only with npm. [3] [7]

```
openclaw plugins install clawhub:@scope/name@1.2.3
```

openclaw asks you to review third-party plugins. bundled plugins and verified plugins from openclaw’s own catalog skip that prompt. [3] look for conversation access before accepting. approval can let the plugin’s hooks read your chats. [13]

a new plugin that needs setup stays off. put its settings under `plugins.entries.<id>.config` before enabling it. that’s also where a plugin can store an api key if it defines one. [3] [13]

see also: [openclaw on discord](https://dusk.bot/guides/openclaw-discord)

## how do i know if openclaw loaded my plugin?

look for `gatewayRuntime` in the inspection results. a plugin can appear in the installed list while your chats still can’t use it. [3] [6]

find the plugin id in the list. use it wherever you see `<id>` or `<plugin-id>`, leaving out the brackets. [19] [3]

```
openclaw plugins list --verbose
```

plain inspection shows the source, status and any errors without loading the plugin. [6]

```
openclaw plugins inspect <id>
```

if you trust the plugin and have finished setup, turn it on if it’s still off. [3]

```
openclaw plugins enable <plugin-id>
```

use `--runtime` only after that review. the command loads the plugin to list its tools, hooks, services and commands. [6] [21]

```
openclaw plugins inspect <plugin-id> --runtime --json
```

if `gatewayRuntime` is `null`, openclaw couldn’t get the gateway’s status. `CLI status: loaded` tells you only that the terminal command could load the plugin. [6] try a read-only action in a chat and confirm you get the result you expect. [21]

## how do i turn off one openclaw plugin and keep its settings?

disable the plugin by id. openclaw stops its services and keeps its settings for when you turn it back on. [3] [21]

```
openclaw plugins disable <plugin-id>
openclaw plugins list --enabled
```

the plugin id should disappear from the enabled list. a running local gateway applies the change immediately. if openclaw warns that cleanup failed and the plugin still causes trouble, [restart the gateway](https://dusk.bot/guides/restart-openclaw). [3]

## how do i uninstall a plugin without removing others?

preview the package first. if the preview names another plugin you still use, stop here and disable only the one you don’t want. [3]

```
openclaw plugins uninstall <plugin-id> --dry-run
```

once you confirm removal, openclaw deletes settings for every plugin in that package. for a chat channel, that includes account settings and rules about who can message you. reinstalling won’t bring those back. save a private copy first. [4] [16]

openclaw also removes files it installed and saved sign-ins for the plugin’s mcp servers. linked source files stay where they are. add `--keep-files` if you want to keep the installed files too. [4]

```
openclaw plugins uninstall <plugin-id>
```

a remaining `enabled: false` entry is deliberate. it keeps openclaw from putting the plugin back at startup. [4]

## questions

### does a pass on clawhub mean a plugin is safe?

no. **pass** means the scanner spotted at most low-risk issues. if you see **review**, read the findings before you decide. [15] openclaw will still let you install that release. openclaw stops the install if clawhub blocks the release. [7]

### do i need a plugin or a skill?

choose a skill if openclaw already has the tools and needs instructions for using them. a skill puts those instructions in `SKILL.md`. [18] choose a native plugin when you need a new tool, model provider or chat channel. [21]

### why can’t i uninstall a bundled openclaw plugin?

bundled plugins ship with openclaw. you can turn one off, but openclaw won’t remove it. some bundled providers come enabled even before you connect an account. [3]

### does removing a plugin protect a key it already read?

no. if you suspect a leak, stop the gateway and replace the exposed keys with each provider. replace the [openclaw gateway token](https://dusk.bot/guides/openclaw-gateway-token) too if it was at risk. review paired devices for any you don’t recognize. [17]

## sources

1. [openclaw on how native plugins run](https://docs.openclaw.ai/plugins/architecture#execution-model), checked 28 december 2026
2. [clawhub registry and openclaw version support](https://docs.openclaw.ai/clawhub), checked 28 december 2026
3. [openclaw plugin commands, permissions and defaults](https://docs.openclaw.ai/plugins/manage-plugins), checked 28 december 2026
4. [what openclaw removes when you uninstall a plugin](https://docs.openclaw.ai/cli/plugins/uninstall-and-update), checked 28 december 2026
5. [clawhub package inspection and file previews](https://docs.openclaw.ai/clawhub/cli), checked 28 december 2026
6. [openclaw plugin inspection and gateway status](https://docs.openclaw.ai/cli/plugins/inspect-and-diagnose), checked 28 december 2026
7. [openclaw plugin installation and source selection](https://docs.openclaw.ai/cli/plugins/install), checked 28 december 2026
8. [clawhub publisher names and source revisions](https://docs.openclaw.ai/clawhub/publishing), checked 28 december 2026
9. [clawhub on inspecting a package before installation](https://docs.openclaw.ai/clawhub/quickstart), checked 28 december 2026
10. [openclaw native plugin manifest](https://docs.openclaw.ai/plugins/manifest), checked 28 december 2026
11. [where openclaw finds the code to run](https://docs.openclaw.ai/plugins/manifest/package-json), checked 28 december 2026
12. [openclaw plugin hooks and the hook-demo example](https://docs.openclaw.ai/plugins/hooks), checked 28 december 2026
13. [openclaw plugin credentials and conversation access](https://docs.openclaw.ai/gateway/config-extensions), checked 28 december 2026
14. [openclaw gateway permissions for plugins](https://docs.openclaw.ai/gateway/security/tool-permissions#plugins), checked 28 december 2026
15. [how to read clawhub security audits](https://docs.openclaw.ai/clawhub/security-audits), checked 28 december 2026
16. [where openclaw stores secrets and conversations](https://docs.openclaw.ai/gateway/security/secrets-and-storage), checked 28 december 2026
17. [openclaw incident response and key replacement](https://docs.openclaw.ai/gateway/security/operator-incident-response), checked 28 december 2026
18. [how openclaw skills work](https://docs.openclaw.ai/tools/skills), checked 28 december 2026
19. [openclaw’s list of installed plugins](https://docs.openclaw.ai/cli/plugins/list), checked 28 december 2026
20. [who publishes openclaw community plugins](https://docs.openclaw.ai/plugins/community), checked 28 december 2026
21. [openclaw plugin setup and settings](https://docs.openclaw.ai/tools/plugin.md), checked 28 december 2026
22. [openclaw: gateway architecture](https://docs.openclaw.ai/concepts/architecture.md), checked 28 december 2026

## read next

- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**how do i set up the openclaw browser relay?** see which tabs your agent can use.](https://dusk.bot/guides/openclaw-browser-relay)
- [**what is openclaw mission control?** the built-in dashboard is the control ui.](https://dusk.bot/guides/openclaw-mission-control)
- [**how much does openclaw cost per month?** what you pay today and at renewal.](https://dusk.bot/ai-plans/openclaw)
- [**which openclaw alternative should i use?** what moves over and what you have to rebuild.](https://dusk.bot/alternatives/openclaw)
- [**do i need a vps for openclaw?** the $12 vps costs $15.60 with daily backups.](https://dusk.bot/alternatives/openclaw-hosting)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
