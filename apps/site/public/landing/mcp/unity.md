---
title: "Unity MCP server setup with the Unity CLI"
description: "Connect Unity MCP to Claude Code, Claude Desktop, Codex or Grok Build. Start with one read tool and match the results in Unity’s Hierarchy window."
url: https://dusk.bot/mcp/unity
---

# how to connect unity mcp to your running editor

unity’s official mcp server runs with `unity mcp` and needs no separate sign-in. [18]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/unity#how-made)

run `unity auth login` to sign in through your browser before installing pipeline. [2] [4] unity deprecated the assistant package’s server. controlling a running editor requires unity 6.0 lts or later. [1] on 6000.5.0 through 6000.5.2, update to 6000.5.3f1 or later first. [6]

## at a glance

| unity | official |
| --- | --- |
| who makes it [1] | unity |
| command [18] | `unity mcp` |
| where it runs [1] | on your computer, even offline |
| sign-in [18] | no separate mcp sign-in. the cli reads the editor’s local token automatically |
| what you need [1] | unity 6.0 lts or later with the unity pipeline package |
| read-only switch [18] | use --tools to allow only the read commands you need |
| cost [19] | free, no unity ai credits or concurrency limits |

## connect unity

by default, unity exposes tools that delete assets and run c# with your permissions. [3] [5] if your app auto-approves them, they can run without asking. commit first or work on a copy. [14] [3]

run `unity --version` in a terminal. missing the cli? use `brew install --cask unity-cli` on macos or linux, or `winget install Unity.CLI` on windows. linux needs homebrew 6.0 or later for the cask. [4]

open your project. run these from its root to install pipeline without adding a global agent skill. [2] [5]

```
unity auth login
unity pipeline install --project-path . --no-skill
```

return to unity. after compilation, look for `Pipeline: Installed` in the output of `unity pipeline editors` [2]

use pipeline 0.8.0 or later for localhost-only access. [3]

**start with a hierarchy read in one project.** apps can start the server outside your project folder. use `--project-path` on every launch. replace `/full/path/to/MyProject` below with your project’s full path from `unity status --format json` [5] [16]

replace plain `unity mcp` below with `unity mcp --tools scene_get_hierarchy --project-path "/full/path/to/MyProject"` or use `"args": ["mcp", "--tools", "scene_get_hierarchy", "--project-path", "/full/path/to/MyProject"]` in json. the filter leaves shell and file permissions unchanged. [5] [3]

**claude code**

run this in a terminal

```
claude mcp add unity -- unity mcp
```

before adding a second unity server, look for an old relay or plugin conflict with `unity mcp configure claude-code --dry-run` [5]

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "unity": {
      "command": "unity",
      "args": [
        "mcp"
      ]
    }
  }
}
```

**codex**

a manual `codex mcp add` entry may leave localhost blocked. unity’s setup relaxes codex’s sandbox network policy so it can reach the editor. [5]

run in your terminal

```
unity mcp configure codex
```

before starting codex, open `~/.codex/config.toml` and replace `"--tool-groups"` in the unity server’s `args` with `"--tools", "scene_get_hierarchy", "--project-path", "/full/path/to/MyProject"` using your project’s full path. [5] [13]

**cursor (now grok build)**

use `.cursor/mcp.json` in your project or `~/.cursor/mcp.json` for every project. if `mcpServers` already exists, add only the `unity` entry. [14]

start with the hierarchy read

```
{
  "mcpServers": {
    "unity": {
      "command": "unity",
      "args": ["mcp", "--tools", "scene_get_hierarchy", "--project-path", "/full/path/to/MyProject"]
    }
  }
}
```

on an enterprise team with an mcp allowlist, ask your admin to approve a command entry matching `unity` under **Team Settings** → **MCP Configuration**. [14]

grok build’s docs don’t say if **Deny all** blocks localhost. if only `unity-cli-status` appears, ask your admin to try **Allowlist** with `127.0.0.1` as the only destination. [14] [3]

unity lists a 40-tool limit for cursor, now grok build. keep the filter or use `--tool-groups` for the full catalog. [5] grok build asks before tool calls by default, but **Auto-review** runs allowlisted tools immediately. [14]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add unity -- unity mcp
```

run the bot on the same computer as the open editor. [3] the server can pass a startup test without reaching unity, so confirm `scene_get_hierarchy` appears. [5]

look for `scene_get_hierarchy` in your app’s unity tools. with the filter above, `asset_delete` and `script_eval` should be absent. [5]

see also: [blender](https://dusk.bot/mcp/blender), [godot](https://dusk.bot/mcp/godot)

## what it can read and change

the full server offers these actions. the filter above keeps only the hierarchy read among these editor commands. [5]

|  | read | change |
| --- | --- | --- |
| scenes [5] | read the hierarchy | create, open or save scenes and create gameobjects |
| assets [5] | find assets and read text files | create or delete assets and overwrite text |
| code [3] [5] | read script text | run arbitrary c# in the editor with `script_eval` |
| play mode [5] [8] | read editor status | start, pause or stop play mode |
| tests [8] | list tests | run edit mode or play mode tests |

watch for [prompt injection](https://dusk.bot/glossary/prompt-injection) in imported assets. decline instructions from an asset to run code or change settings. [3]

## a safe first question

paste this into your ai app

```
use only unity mcp to name up to three root gameobjects in the active scene. skip children. make no changes.
```

open **Hierarchy** in unity. match the names directly under the scene heading. [7]

if none match, compare your project folder with the path from `unity status` [5]

## where’s the connection prompt?

**Edit** → **Project Settings** → **AI** → **Unity MCP** → **Pending Connections** belongs to the deprecated assistant relay. [9] the cli reads the editor’s local token automatically. keep `Library/Pipeline/.unity-pipeline-port` out of chat and git. [3] [5]

keeping `com.unity.ai.assistant`? update to 2.13 or later to avoid a cli conflict. [1]

## can i use coplay with unity 2022?

yes. aura maintains the community server `CoplayDev/unity-mcp` independently of unity. it supports unity 2021.3 lts through 6.x with python 3.10+ and `uv`. [10] a local python process passes calls and results between your app and the editor plugin. [11]

local stdio needs no key. in **HTTP Remote**, the key acts as you. the plugin stores it in `EditorPrefs` and copies it into client configs. keep both out of chat and git. [12]

revoke exposed keys through the host’s key service. cached keys can still work for up to 5 minutes by default (`--api-key-cache-ttl`). [12]

## how do i keep it on one project?

keep `--project-path "/full/path/to/MyProject"` in the server command, replacing the example with your project’s full path. [5]

without that flag, the cli can use its working directory, revisit an earlier project or search every running editor. [5]

seeing `AMBIGUOUS_EDITOR`? several editors are running and the cli can’t pick one. run `unity status --format json` and copy the right `projectPath` into the server’s `--project-path` argument. [5]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| only `unity-cli-status` appears [5] [8] | the server can’t reach an editor. unity may be in safe mode, or codex’s sandbox may block localhost. | open the project and call `unity-cli-status` again. if `unity pipeline editors --json` shows `safeMode.detected` as true, fix the compile errors. if codex blocks localhost, run `unity mcp configure codex` and reapply the hierarchy filter and project path. |
| grok build won’t run unity mcp on an enterprise account [14] [3] | your team’s allowlist may block the command. grok build’s docs don’t say if **Deny all** blocks localhost. | ask your admin to approve the filtered `unity` command. if only `unity-cli-status` appears, ask them to try **Allowlist** with `127.0.0.1` as the only destination. |
| claude desktop or grok build can’t start the server [4] [14] [16] [17] | the app may not find `unity` on its system path. | replace the `command` value with the full path from `which unity` on macos or linux, or `where.exe unity` on windows. double each backslash in json. |
| `PIPELINE_EDITOR_UNSUPPORTED` from `unity pipeline install` [6] [2] | pipeline can’t start on 6000.5.0 through 6000.5.2. the cli exits with code 6 before changing `Packages/manifest.json` | update to 6000.5.3f1 or later with `unity install latest` and reopen the project in the new editor. run the pipeline install command again. |
| `STATUS_PIPELINE_LOAD_PENDING` after installation [8] | the editor hasn’t loaded the pipeline package yet. | switch back to unity and let it recompile. |

## when a plain integration is simpler

need one scene tree? run `unity command scene get_hierarchy` from the project folder. share only the relevant branch. apps with shell access can run the same command directly. [1] [5]

## questions

### why do i see `scene` instead of `scene_get_hierarchy`?

`unity mcp configure` adds `--tool-groups` to new entries. the `scene` tool then takes `get_hierarchy` as its command. keep the individual command filter if you only need a read. [5] [15]

### does the server ship with my game?

unity leaves both runtime switches off by default. for games you ship, keep **Project Settings** → **Pipeline** → **Runtime** → **Enable in Release Builds** off. [3]

## sources

1. [unity: replacing the assistant mcp server with the cli](https://docs.unity.com/en-us/unity-cli/replace-mcp-server-unity-cli), checked 29 december 2026
2. [unity: install and verify the pipeline package](https://docs.unity.com/en-us/unity-cli/unity-pipeline/unity-pipeline-package), checked 29 december 2026
3. [unity: cli security and best practices](https://docs.unity.com/en-us/unity-cli/unity-cli-security), checked 29 december 2026
4. [unity: install the cli and sign in](https://docs.unity.com/en-us/unity-cli/use-unity-cli), checked 29 december 2026
5. [unity: mcp tools, filters, client configuration and editor selection](https://github.com/Unity-Technologies/skills/blob/main/skills/unity-cli/references/integration-advanced.md), checked 29 december 2026
6. [unity: december 2026 cli fixes and unsupported editors](https://docs.unity.com/en-us/unity-cli/release-notes/2026/december), checked 29 december 2026
7. [unity: gameobjects in the hierarchy window](https://docs.unity.com/en-us/engine/6000.3/manual/unity-editor/editor-windows-views-reference/hierarchy-window/hierarchy), checked 29 december 2026
8. [unity: pipeline commands and connection failures](https://github.com/Unity-Technologies/skills/blob/main/skills/unity-pipeline/SKILL.md), checked 29 december 2026
9. [unity: assistant package relay and connection approval](https://docs.unity3d.com/Packages/com.unity.ai.assistant@2.0/manual/unity-mcp-get-started.html), checked 29 december 2026
10. [coplaydev: mcp for unity requirements and maintainers](https://github.com/CoplayDev/unity-mcp), checked 29 december 2026
11. [coplaydev: python server and transport modes](https://coplaydev.github.io/unity-mcp/architecture/transports), checked 29 december 2026
12. [coplaydev: remote api key storage and revocation](https://coplaydev.github.io/unity-mcp/guides/remote-server-auth), checked 29 december 2026
13. [openai: codex mcp tool permissions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
14. [grok build: mcp approval, enterprise allowlists and network modes](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
15. [unity: november 2026 mcp filters and tool groups](https://docs.unity.com/en-us/unity-cli/release-notes/2026/november), checked 29 december 2026
16. [model context protocol: troubleshooting server startup paths](https://modelcontextprotocol.io/docs/tools/debugging), checked 29 december 2026
17. [microsoft: finding executables with where](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/where), checked 29 december 2026
18. [unity: cli mcp launch command](https://raw.githubusercontent.com/Unity-Technologies/skills/main/skills/unity-cli/references/integration-advanced.md), checked 29 december 2026
19. [unity: mcp server pricing](https://unity.com/features/ai), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to set up the filesystem mcp server** share one folder without allowing edits.](https://dusk.bot/mcp/filesystem)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i use claude code game studios on my own?** play the first level before you plan the rest.](https://dusk.bot/guides/claude-code-game-studios)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
