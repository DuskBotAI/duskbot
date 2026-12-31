---
title: "Godot MCP server setup and safer scene edits"
description: "Connect Godot MCP to Claude Code, Claude Desktop, Codex or Grok Build. Verify the engine version and review script access before editing scenes."
url: https://dusk.bot/mcp/godot
---

# how to connect godot mcp without a plugin

godot has no known official mcp server, and coding-solo’s community server can overwrite scenes. [4] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/godot#how-made)

it runs locally with `npx @coding-solo/godot-mcp` and needs no login or api key. [1] [19] you need godot 4, node.js 18 or later and npm on the same machine. [4] [19] npm `0.1.1` lacks a security fix for two scene tools. [4] [5]

## at a glance

| godot | community made |
| --- | --- |
| who makes it [1] | coding-solo |
| command [1] | `npx @coding-solo/godot-mcp` |
| where it runs [2] | locally over stdio |
| sign-in [19] | none, no api key |
| what you need [19] | godot, node.js 18 or later and npm |
| read-only switch [19] | none that the docs show |
| cost [20] | free under the mit license |

## connect godot

keep automatic approvals off. coding-solo offers no read-only switch. [19] allow only `get_godot_version` to start. it needs no project path. [2]

on npm `0.1.1`, decline `add_node` and `create_scene`. either tool can run a script through a node type. [4] [5] the github fix below covers node types only. [5]

use `add_node`, `save_scene`, `load_sprite` and `export_mesh_library` only on projects you trust. even saving a copy can run scripts attached to the scene’s nodes. [3] [17]

even on github, decline `add_node` if `properties` contains any `res://` path you didn’t choose. the server loads every such resource. [3] a script or a resource with a script attached can run code. [17] [18]

the codex setup below allows only the version lookup. to read one project’s name later, add `get_project_info` to `enabled_tools` and give it the project folder. [6] [2]

in dusk bot, which we make, existing bots get new servers by default. before adding godot, stop each bot’s running tasks. under **Tools** → **Access** → **MCP servers**, choose the servers each bot needs. [11]

tool approvals depend on the engine and approval mode. [11]

**claude code**

run this in a terminal

```
claude mcp add godot -- npx @coding-solo/godot-mcp
```

run the add command from your game folder. [claude code](https://dusk.bot/guides/claude-code-mcp-servers) loads it only there by default, but the server can still edit other projects. [8] [2] restart claude code and open `/mcp` to see the server. [1] [8]

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "godot": {
      "command": "npx",
      "args": [
        "@coding-solo/godot-mcp"
      ]
    }
  }
}
```

on windows, put `cmd` in `command` and start `args` with `/c` and `npx`.

**codex**

in a trusted game project, add this section to `.codex/config.toml` or replace the existing godot section. [6]

allow only the version lookup and ask before each call

```
[mcp_servers.godot]
command = "npx"
args = ["@coding-solo/godot-mcp"]
enabled_tools = ["get_godot_version"]
default_tools_approval_mode = "prompt"
```

open codex in the project and use `/mcp` to see active servers. codex will ask before each godot tool call, including tools you enable later. [6]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "godot": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "@coding-solo/godot-mcp"
      ]
    }
  }
}
```

grok build asks by default. expand the arrow beside `run_project` to inspect `projectPath` and `scene` before you approve. [7] [2]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add godot -- npx @coding-solo/godot-mcp
```

install godot, node.js and npm where the bot runs. on cloud, the command runs inside the bot’s own box. [1] [11] after setup, enable godot only for one bot that needs it under **Tools** → **Access** → **MCP servers** [11]

see also: [unity](https://dusk.bot/mcp/unity), [blender](https://dusk.bot/mcp/blender)

## what it can read and change

at startup, the server looks for godot and runs `--version`. it waits for a tool call to run your game. it returns project paths, names or debug output to your app on request. [2]

the server can edit any godot project your account can write to. check `projectPath` on each call and `directory` for `list_projects` [2] [3]

`run_project` runs the project’s own scripts with your permissions. [2] [4] `add_node`, `save_scene`, `load_sprite` and `export_mesh_library` instantiate the scene in headless godot. that can run `_init()` in scripts attached to its nodes. [3] [17]

with automatic approval, a tool can save changes without another prompt. [3] [7]

|  | read | change |
| --- | --- | --- |
| projects [1] [2] | find projects in a folder, read their names and count files by type | open a project in the editor |
| game [2] | read console output and errors | start or stop a debug run |
| scenes [1] [2] [3] | none. no tool returns scene contents or the node tree | create or overwrite a scene, add nodes, set a sprite texture, save a variant or export a `MeshLibrary` `.res` file |
| resource ids [2] [3] | look up a companion `.uid` file | resave every `.tscn` scene and any `.gd`, `.shader` or `.gdshader` file missing a `.uid` file with `update_project_uids` |

both uid tools need godot 4.4 or later. [19] commit your project before running `update_project_uids` [3] [4]

## a safe first question

paste this into your ai app

```
using only get_godot_version on the godot server, which engine version do you find? return the full version string. don’t open a project.
```

compare the version number with **Help** → **About Godot...** in the editor. on mac, look in the app menu. [9] [10]

if they differ, set `GODOT_PATH` as shown below. [2]

## how do i point it at the right godot build?

replace `/path/to/godot` with the executable’s full path. on mac, that’s often `/Applications/Godot.app/Contents/MacOS/Godot` [1] [2]

in claude code, run these from your game folder. [1] [8]

```
claude mcp remove godot
claude mcp add godot -e GODOT_PATH="/path/to/godot" -- npx @coding-solo/godot-mcp
```

- in claude desktop and grok build, add `"env": {"GODOT_PATH": "/path/to/godot"}` alongside `"args"` in the godot entry. separate the fields with a comma. [1] [4]
- in codex, add `env = { GODOT_PATH = "/path/to/godot" }` under `[mcp_servers.godot]` [6]
- in dusk, open **Edit details** → **Run a command**. add an environment row named `GODOT_PATH` with the executable’s full path. [11] [1]

restart your app and ask for the version again. [1] in dusk, switch the server off and on instead. [11]

## how do i get the fix for scene edits?

coding-solo patched `nodeType` and `rootNodeType` on github in april 2026. [5] `add_node` still loads resources from `properties` [3]

build the server from source. [1] the last line prints the full path in quotes. [14] [15]

```
git clone https://github.com/Coding-Solo/godot-mcp.git
cd godot-mcp
npm install
npm run build
node -p "JSON.stringify(require('node:path').resolve('build/index.js'))"
```

for claude code, return to your game folder. replace both example paths with your godot executable and the path you printed. [4] [8]

```
claude mcp remove godot
claude mcp add godot -e GODOT_PATH="/path/to/godot" -- node "/full/path/to/godot-mcp/build/index.js"
```

for automatic detection, omit `-e GODOT_PATH="/path/to/godot"` [1]

in dusk, open **Edit details** → **Run a command**. enter `node` as the executable and the full path without quotes as its only argument. [11] [1]

in other apps, replace `npx` with `node` and the package name with the quoted path. in json or toml, make that path the only item in `args` [1]

restart your app. [1] in codex, keep `default_tools_approval_mode = "prompt"` and add only the tools you need to `enabled_tools` [6]

## which scene will it edit?

coding-solo loads `scenePath` from disk. it won’t see unsaved changes in the editor. [3]

give `create_scene` an unused `scenePath`. otherwise it can replace your scene with a single root node. choose an unused `outputPath` for `export_mesh_library` too. [3]

`add_node` saves the scene as soon as it adds the node. to keep the original, call `save_scene` first with an unused `newPath` like `scenes/player_draft.tscn` and target that copy for edits. [2] [3]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| `spawn npx ENOENT` or `command not found` [4] | your desktop app may use a different `PATH` from your terminal. | run `which npx` in a terminal, or `which node` for the source build. put the full path it returns in `command` |
| the server connects but the version lookup fails [1] [2] | the server can fall back to a path that doesn’t exist. | follow the `GODOT_PATH` steps above. on mac, select the executable inside the app bundle. |
| the server rejects the project path [1] [2] | the tool expects a folder containing `project.godot` | pass that folder as `projectPath` and give `scenePath` relative to it. |
| `get_debug_output` finds no active game [2] | the server tracks only its own run. the game may have exited. | start a trusted project with `run_project` and request output while it runs. |
| uid tools report an older engine version [1] [2] | the server requires godot 4.4 or later for uid operations. | use resource paths on older versions or select a newer executable with `GODOT_PATH` |

## when a plain integration is simpler

debugging one scene? if `godot` is on your path, run `godot -d scene.tscn` from the project folder with your scene’s filename. share only the relevant error lines. [12]

## questions

### can i run two copies of my game for multiplayer?

each `run_project` call stops the previous game that server instance started. launch the second copy from a terminal. [2] [12]

### why does my scene have a uid that `get_uid` can’t find?

the tool looks for a separate `.uid` file. open the `.tscn` file as text and read `uid` in the first `[gd_scene]` line. [3] [13]

## sources

1. [coding-solo: godot mcp setup and tools](https://github.com/Coding-Solo/godot-mcp), checked 29 december 2026
2. [coding-solo: startup, tool arguments and debug output](https://raw.githubusercontent.com/Coding-Solo/godot-mcp/main/src/index.ts), checked 29 december 2026
3. [coding-solo: scene saves, node properties and uid files](https://raw.githubusercontent.com/Coding-Solo/godot-mcp/main/src/scripts/godot_operations.gd), checked 29 december 2026
4. [voyager: godot mcp servers and the npm release](https://voyager.so/blog/godot-mcp), checked 29 december 2026
5. [coding-solo: april fix for scene and node tools](https://github.com/Coding-Solo/godot-mcp/pull/99), checked 29 december 2026
6. [openai: project settings and tool access in codex](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
7. [grok build: project settings and mcp approvals](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
8. [anthropic: managing servers in claude code](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
9. [godot: help and app menus](https://raw.githubusercontent.com/godotengine/godot/master/editor/editor_node.cpp), checked 29 december 2026
10. [godot: version in the about window](https://raw.githubusercontent.com/godotengine/godot/master/editor/gui/editor_about.cpp), checked 29 december 2026
11. [dusk: custom mcp commands, environment variables and permissions](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
12. [godot: command line debugging](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html), checked 29 december 2026
13. [godot: scene file headers and uids](https://docs.godotengine.org/en/stable/engine_details/file_formats/tscn.html), checked 29 december 2026
14. [node.js: print an expression](https://nodejs.org/api/cli.html), checked 29 december 2026
15. [node.js: resolve an absolute path](https://nodejs.org/api/path.html), checked 29 december 2026
16. [godot: how setting the script property works](https://raw.githubusercontent.com/godotengine/godot/master/core/object/object.cpp), checked 29 december 2026
17. [godot: attaching and instantiating scripts](https://docs.godotengine.org/en/stable/classes/class_object.html), checked 29 december 2026
18. [godot: resources with attached scripts](https://docs.godotengine.org/en/stable/tutorials/scripting/resources.html), checked 29 december 2026
19. [coding-solo: setup without credentials](https://raw.githubusercontent.com/Coding-Solo/godot-mcp/main/README.md), checked 29 december 2026
20. [coding-solo: mit license](https://raw.githubusercontent.com/Coding-Solo/godot-mcp/main/LICENSE), checked 29 december 2026

## read next

- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i use claude code game studios on my own?** play the first level before you plan the rest.](https://dusk.bot/guides/claude-code-game-studios)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
