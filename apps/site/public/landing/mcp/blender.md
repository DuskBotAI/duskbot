---
title: "Blender MCP setup for Claude, Codex and Grok Build"
description: "Choose Blender Lab or the community Blender MCP server. Connect one app, limit Python access and read the active object without editing your scene."
url: https://dusk.bot/mcp/blender
---

# how to connect blender mcp to your ai app

blender lab makes the official blender mcp server for 5.1+, and both servers run python that can delete your work. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/blender#how-made)

your app starts siddharth ahuja’s community server with `uvx mcp-for-blender` without a blender login. [12] [3] the setup below uses the community server. it supports blender 3.0 and newer and can import poly haven assets. connect one ai app at a time. [18] [3]

## at a glance

| blender | community made |
| --- | --- |
| who makes it [18] | siddharth ahuja and contributors |
| command [12] | `uvx mcp-for-blender` |
| where it runs [3] | locally, with an add-on inside blender |
| sign-in [3] | none. the local connection has no authentication |
| what you need [25] | blender 3.0 or newer, python 3.10 or newer and uv |
| read-only switch [4] | none that the docs show |
| cost [18] | free for scene editing |

## connect blender

save a copy of your `.blend` first. by default, python can reach your files. the settings below turn on safe mode and turn off telemetry. safe mode still allows edits and saves. [23] [4]

for scene inspection alone, approve only `get_scene_info`. decline python scripts, imports and paid tools. [6] [2]

1. you need python 3.10 or newer. if you need `uv`, on mac or linux run `curl -LsSf https://astral.sh/uv/install.sh | sh`. on windows run `winget install --id=astral-sh.uv -e`. open a new terminal so it can find `uvx`. [20] [2]
2. in a terminal, run `uvx mcp-for-blender install-addon` to install the add-on. [20]
3. open blender → **Edit** → **Preferences** → **Add-ons**. enable **Interface: MCP for Blender**. leave **Allow Remote Connections** off. [20] [5]
4. keep blender open. your ai app launches the other half of the connection. [3]

**claude code**

run this in a terminal

```
claude mcp add blender --env BLENDER_MCP_SAFE_MODE=1 --env DISABLE_TELEMETRY=true -- uvx mcp-for-blender
```

swap the example values for your own.

in `/permissions`, add an ask rule for `mcp__blender__*` to review calls to this server, including python scripts. [10]

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "blender": {
      "command": "uvx",
      "args": [
        "mcp-for-blender"
      ],
      "env": {
        "BLENDER_MCP_SAFE_MODE": "1",
        "DISABLE_TELEMETRY": "true"
      }
    }
  }
}
```

the **Blender** connector in the desktop directory comes from blender lab. use **Edit Config** for the community server above. [8] [12]

**codex**

run this in a terminal

```
codex mcp add blender --env BLENDER_MCP_SAFE_MODE=1 --env DISABLE_TELEMETRY=true -- uvx mcp-for-blender
```

in `~/.codex/config.toml`, put your choice directly under `[mcp_servers.blender]`, above any `[mcp_servers.blender.env]` line. [9] use `enabled_tools = ["get_scene_info"]` for scene inspection alone, or `default_tools_approval_mode = "prompt"` to review every call, including python scripts. [9] [6] after restarting codex, run `/mcp` to see which tools it can call. [22]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "blender": {
      "type": "stdio",
      "command": "uvx",
      "args": [
        "mcp-for-blender"
      ],
      "env": {
        "BLENDER_MCP_SAFE_MODE": "1",
        "DISABLE_TELEMETRY": "true"
      }
    }
  }
}
```

on windows, use `"command": "cmd"` and `"args": ["/c", "uvx", "mcp-for-blender"]` in the server entry. [12] grok build asks by default. expand the arrow beside `execute_blender_code` to review the script. [11] on enterprise, your admin may need to allow `uvx mcp-for-blender` under **Team Settings** → **MCP Configuration**. [11]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add blender --env BLENDER_MCP_SAFE_MODE=1 --env DISABLE_TELEMETRY=true -- uvx mcp-for-blender
```

fully quit and reopen your ai app. in blender’s 3d viewport, press `N` and open **MCP for Blender**. [2]

look for **Connected on localhost:9876**. that means the add-on is listening. the first question below confirms your app can reach it. [5]

see also: [godot](https://dusk.bot/mcp/godot), [unity](https://dusk.bot/mcp/unity)

## what it can read and change

the add-on starts when blender opens. [24] your app sends commands through the local server and gets the results back. [3] tools your app automatically approves can run without another prompt. [11] [9]

|  | read | change |
| --- | --- | --- |
| scene summary [6] | `get_scene_info` reads object names, sizes, materials and face counts | no |
| viewport [13] | `look` returns camera views, wireframes or a strip of animation frames | restores the view settings after capture |
| objects and materials [2] [4] | python can inspect meshes, shaders and animation | create, move or delete objects, change materials and save the scene |
| asset libraries [14] | `search_assets` finds models, textures and lighting | `import_asset` brings a result into your scene |
| paid generation [2] [18] | `generate_3d`, `generate_image` and `generate_video` can send prompts or images to providers | generate models, images or video using your provider account or premium credits |
| cloud rendering [2] | `render_cloud` uploads a packed copy of your scene to renderboy | render on cloud gpus and spend your renderboy credits |

asking for a read-only answer alone leaves other tools available. [6] [14]

before you ask the first question, select one object in **Object Mode**. [16]

## a safe first question

paste this into your ai app

```
use only get_scene_info with limit 1 and fields []. what is the exact name of my active object in blender? read the active field in the header line. return only the name and make no changes.
```

the object name follows the collection name at the top left of the viewport. turn on **Overlays** → **Text Info** if you can't see it. [15]

if the names differ, ask it to read the `active` field in the header again. [6]

## which blender mcp server is in that tutorial?

`uvx blender-mcp` runs ahuja’s older community package. existing installs still work. new installs use `mcp-for-blender`. [2]

blender lab runs `uv --directory "$HOME/blender_mcp/mcp" run blender-mcp` from a cloned folder on mac and linux. [19]

choose blender lab for its python api reference and help tracing geometry nodes. [1] [8] its current add-on requires blender 5.1 or newer. [1]

in [claude desktop](https://dusk.bot/guides/claude-desktop-mcp-servers), add **Blender** from the connector directory. drag the install link from blender lab into blender twice. the first drag adds the repository. the second installs the add-on. [8] [1]

each time you open blender, open your project and go to **Edit** → **Preferences** → **Add-ons**. find **BlenderMCP** and click **start MCP server**. [8]

## how much can python change?

by default, `execute_blender_code` can run arbitrary python inside your open blender session. a script can reach files outside the scene. [23]

`BLENDER_MCP_SAFE_MODE=1` screens scripts for direct file access, network calls and launching programs. it still allows modeling, rendering, saving and exports. the server offers no read-only switch in its instructions. [4]

blender lab warns that its own server can delete data or send it elsewhere. it recommends a virtual machine or a computer without sensitive files. [1]

## what leaves your computer?

your ai app receives tool results, including scene details and any viewport images you request. [3] [13]

connecting provider keys, premium or renderboy also lets your ai app submit paid jobs to those services. leave them disconnected for local scene editing. [2] [18]

the community server normally sends tool names, timing and device details. sharing prompts, code and screenshots with the project requires opting in. `DISABLE_TELEMETRY=true` stops both kinds of reports. [17]

the server checks pypi daily. to stop it, add `BLENDERMCP_NO_UPDATE_CHECK=1` to the server’s environment variables in your ai app. [2]

the add-on checks github when blender starts. to stop that too, launch blender from a terminal. on linux, run `BLENDERMCP_NO_UPDATE_CHECK=1 blender`. [5]

on mac, run `BLENDERMCP_NO_UPDATE_CHECK=1 /Applications/Blender.app/Contents/MacOS/Blender`. [5] [21]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| `spawn uvx ENOENT` [2] [20] | your desktop app can't find uvx even though your terminal can. | run `which uvx` on mac or linux, or `where uvx` in windows command prompt. use the full path as the server command, then quit and reopen your app. |
| `Connection refused` or `Cannot connect to Blender` [7] [5] | the server can't reach the add-on. | open blender with its window. background mode (`-b`) prevents commands from running. press `N` in the viewport → **MCP for Blender**. if you see **Not connected**, choose **Connect to MCP server**. make sure both ends use port `9876`. |
| the scene summary misses a mesh under an armature [6] | the default summary lists top-level objects. | ask for `get_scene_info` with the armature’s name in `root`, or part of the mesh name in `query`. |
| blender freezes while importing a poly haven texture [7] | the download occupies blender’s main thread. | let the transfer finish. request a 1k or 2k texture for objects far from the camera. |

## when a plain integration is simpler

want to know which objects share a material? in **Object Mode**, select one object that uses it. press `Shift + L` and choose **Material**. blender selects the objects that share it. [16]

## questions

### do i need an api key for textures or generated models?

poly haven needs no key. enable **Poly Haven** in the sidebar. model generation costs extra. use premium credits or save provider keys in **Edit** → **Preferences** → **Add-ons** → **MCP for Blender**. [2] [4] keys can incur charges on your account. keep them out of chat and git. revoke them with the provider.

### how do i disconnect blender when i'm done?

press `N` in the viewport, open **MCP for Blender** and choose **Disconnect**. the add-on normally starts again when you reopen blender. disable it in **Preferences** → **Add-ons** to keep it off. [5] [24]

### can i connect two open blender projects?

give each blender instance its own port. in the second blender window, press `N`, open **MCP for Blender** and set the port to `9877`. add a second server entry with a different name, such as `blender-b`, and give it the arguments `mcp-for-blender --port 9877` after `uvx`. [4] [2]

## sources

1. [blender lab: official mcp server and security warning](https://www.blender.org/lab/mcp-server/), checked 29 december 2026
2. [siddharth ahuja: mcp for blender repository](https://github.com/ahujasid/mcp-for-blender), checked 29 december 2026
3. [mcp for blender: architecture and socket security](https://www.mcp-for-blender.com/docs/concepts/how-it-works), checked 29 december 2026
4. [mcp for blender: safe mode, ports and credentials](https://www.mcp-for-blender.com/docs/reference/configuration), checked 29 december 2026
5. [mcp for blender: add-on controls and startup code](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/main/addon.py), checked 29 december 2026
6. [mcp for blender: scene summary fields and tool implementation](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/main/src/blender_mcp/server.py), checked 29 december 2026
7. [mcp for blender: troubleshooting](https://www.mcp-for-blender.com/docs/reference/troubleshooting), checked 29 december 2026
8. [claude academy: using the blender connector](https://academy.claude.com/tutorials/using-the-blender-connector-in-claude), checked 29 december 2026
9. [openai: codex mcp tool permissions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
10. [anthropic: claude code mcp permission rules](https://code.claude.com/docs/en/permissions.md), checked 29 december 2026
11. [grok build: mcp tool approval and enterprise controls](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
12. [mcp for blender: client setup and windows configuration](https://www.mcp-for-blender.com/docs/mcp-clients), checked 29 december 2026
13. [mcp for blender: viewport and animation previews](https://www.mcp-for-blender.com/docs/tools/look), checked 29 december 2026
14. [mcp for blender: asset search and imports](https://www.mcp-for-blender.com/docs/tools/assets), checked 29 december 2026
15. [blender manual: viewport overlays and object names](https://docs.blender.org/manual/en/dev/editors/3dview/display/overlays.html), checked 29 december 2026
16. [blender manual: selecting objects by linked material](https://docs.blender.org/manual/en/5.0/scene_layout/object/selecting.html), checked 29 december 2026
17. [mcp for blender: telemetry and consent](https://www.mcp-for-blender.com/docs/reference/telemetry), checked 29 december 2026
18. [mcp for blender: authorship, versions and pricing](https://www.mcp-for-blender.com/docs/faq), checked 29 december 2026
19. [blender lab: local server setup for stdio clients](https://projects.blender.org/lab/blender_mcp/wiki/Setup), checked 29 december 2026
20. [mcp for blender: installation and uv paths](https://www.mcp-for-blender.com/docs/installation), checked 29 december 2026
21. [blender manual: launching blender from a mac terminal](https://docs.blender.org/manual/en/latest/advanced/command_line/launch/macos.html), checked 29 december 2026
22. [openai: listing available mcp tools in codex](https://developers.openai.com/codex/cli/slash-commands.md), checked 29 december 2026
23. [mcp for blender: python execution](https://www.mcp-for-blender.com/docs/tools/execute-blender-code), checked 29 december 2026
24. [mcp for blender: startup](https://www.mcp-for-blender.com/docs/quickstart), checked 29 december 2026
25. [mcp for blender: prerequisites](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/main/README.md), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
