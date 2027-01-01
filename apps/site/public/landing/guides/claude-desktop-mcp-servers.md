---
title: "How to add a Claude Desktop MCP server"
description: "Choose a desktop extension, a local JSON command or a remote URL. Copy a read-only filesystem config and find the logs if Claude can’t connect."
url: https://dusk.bot/guides/claude-desktop-mcp-servers
---

# how to add an mcp server to claude desktop

use a desktop extension for a `.mcpb` file and `claude_desktop_config.json` for a local command. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-desktop-mcp-servers#how-made)

for a remote mcp url, choose **Connectors** → **+ Add** → **Add custom connector**. [3] claude starts local servers on your computer. anthropic connects to remote servers from its cloud, even when you use the desktop app. [2] [3]

## which way should you add the server?

look at what the server developer gives you. a package, a launch command and a web address each have a different place in claude.

|  | what it’s for | where it runs | who sees it | what you need |
| --- | --- | --- | --- | --- |
| desktop extension [1] [4] | local files, apps or databases | your computer | you in desktop and claude code | an extension under **Browse extensions** or a `.mcpb` file |
| local json config [2] [3] | a server you start with a command | your computer | you in desktop and local cowork sessions | the command, arguments and runtime |
| custom connector [3] [4] | a hosted mcp service | the provider’s server | your account across devices, or members who connect | an https endpoint and any required credentials |

see also: [blender](https://dusk.bot/mcp/blender), [godot](https://dusk.bot/mcp/godot)

## what a local server can reach

install only code you trust. a local mcp server runs with your account’s permissions. it can read files you can read, including ssh keys and browser profiles. it can also open network connections and access credentials it inherits. [5]

a folder you choose in the config tells the server where to work. mcp itself provides no sandbox. start with one folder containing nothing sensitive. [5]

## install a desktop extension

1. open **Settings** → **Desktop app**. click **Manage** next to **Extensions**. older versions use **Settings** → **Extensions**. [1]
2. click **Browse extensions**, choose the tool and click **Install**. [1]
3. fill in any required settings, such as an api key or folder path. [1]

on team or enterprise, your owner can limit which extensions you install. if one is missing, ask them about your organization’s policy. [1]

already have a `.mcpb` file? open **Advanced settings** instead. under **Extension Developer**, click **Install Extension…** and select your file. [1]

claude desktop includes node.js for extensions. you can skip the separate node installation for a node-based extension. [1]

## find claude_desktop_config.json

1. open **Settings** → **Desktop app** → **Manage** next to **Extensions**.
2. under **Local MCP servers**, click **Edit config**. in the older layout, use **Settings** → **Developer** → **Edit Config**. [6] [2]
3. quit claude desktop fully before editing. the running app can overwrite your changes. [6]

if you want to open the file directly, use the path for your computer. [2]

- mac `~/Library/Application Support/Claude/claude_desktop_config.json`
- windows `%APPDATA%\Claude\claude_desktop_config.json`
- linux `~/.config/Claude/claude_desktop_config.json`

keep any settings already in the file. if you see an existing `mcpServers` object, add your server inside it.

## add a local filesystem server

the filesystem server needs node.js 24 or later. run this in a terminal to see your version. [8]

```
node --version
```

create an empty folder called `mcp-demo` in your home folder. replace `username` below with your computer username.

`-y` lets npm install the package without asking again. verify the package name first. these examples pin version `2.6.0` and use `--read-only` to leave out write tools. `--confine-roots` keeps any folders the client requests within your chosen directory. [8] [9]

**mac and linux**

use the mac path below. on linux, change the last argument to `/home/username/mcp-demo` if that’s where you created the folder.

```
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem@2.6.0",
        "--read-only",
        "--confine-roots",
        "/Users/username/mcp-demo"
      ]
    }
  }
}
```

**windows**

the filesystem developer recommends launching `npx` through `cmd /c` on windows. double each backslash inside a json string. [8] [10]

```
{
  "mcpServers": {
    "filesystem": {
      "command": "cmd",
      "args": [
        "/c", "npx", "-y",
        "@modelcontextprotocol/server-filesystem@2.6.0",
        "--read-only",
        "--confine-roots",
        "C:\\Users\\username\\mcp-demo"
      ]
    }
  }
}
```

save the file and reopen claude desktop. in a chat, click **+** → **Connectors** and look for `filesystem` in the list. [1]

ask claude to run `list_allowed_directories` and show you the result. confirm the folder matches the one you chose before asking it to read files. [8]

see also: [build an mcp server](https://dusk.bot/guides/how-to-build-an-mcp-server), [filesystem](https://dusk.bot/mcp/filesystem), [home assistant](https://dusk.bot/mcp/home-assistant)

## add a second local server

give each server its own name inside the same `mcpServers` object. put a comma after the first server’s closing brace. leave the last one without a comma. [10] [13]

here’s the mac example with a second server for time zone conversions. use it if you have `uvx` available. it downloads and runs the time package, so review that package too. [11] [12]

```
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem@2.6.0",
        "--read-only",
        "--confine-roots",
        "/Users/username/mcp-demo"
      ]
    },
    "time": {
      "command": "uvx",
      "args": [
        "--from",
        "mcp-server-time==2026.12.25",
        "mcp-server-time"
      ]
    }
  }
}
```

keep your own filesystem path and launch command. the time server version comes from the december 25 release. [9]

quit fully and reopen claude after each config change. closing the window alone leaves the app running. [7]

## add a remote mcp server by url

the json file tells desktop which programs to launch. a remote url belongs in your account’s connectors. anthropic needs to reach the endpoint over https on port 443. [2] [3]

review the permissions first. a remote server can change data in the connected service. a shared api key gives everyone using it the same access. [3]

on team, only owners and primary owners can add one. on enterprise, a custom role with **Manage access to Libraries** can too. members ask an owner to add it, then click **Connect** under **Connectors**. [3]

owners use **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**, then start at step 2. [3]

on free, pro, max or ultra, start at step 1. the free plan allows one custom connector. [3]

1. open [**Connectors**](https://claude.ai/customize/connectors) and click **+ Add** → **Add custom connector**.
2. paste the provider’s complete mcp address, including its path. click **Continue**.
3. confirm the name and **Sign-in method**. choose **OAuth**, **API key** or **No sign-in** to match the server. [3]
4. if you chose **OAuth**, pick **Claude's OAuth client (CIMD)** or **Automatic registration (DCR)** as the provider directs. choose **Your own OAuth client** only if the provider requires it. enter the client id and any secret it issued. register `https://claude.ai/api/mcp/auth_callback` as the redirect url. [3]
5. if you chose **API key**, paste the key and choose the provider’s header under **Send as**. **Authorization: Bearer** adds the prefix for you. [3]
6. click **Add**. complete sign-in if prompted.
7. in your chat, open **+** → **Connectors** and enable the connector. [3]

## find the logs when a server won’t start

open **Settings** → **Desktop app** → **Manage** next to **Extensions**. look under **Local MCP servers** for connection status and logs. [1]

start with `mcp.log` for connection failures. open `mcp-server-filesystem.log` for output from the filesystem server. for another server, substitute its name from your config. [1] [2]

- mac `~/Library/Logs/Claude`
- windows `%LOCALAPPDATA%\Claude\logs`
- linux `~/.config/Claude/logs`

anthropic lists the windows folder above. the mcp project lists `%APPDATA%\Claude\logs` instead. look there too if the first folder has no logs. [1] [7]

remove credentials and personal details before sharing any log excerpts. [7]

## mistakes people make

**claude can’t find npx**

run `which npx` on mac or `where npx` in windows command prompt. on mac, put the full executable path in `command` if desktop can’t find it. on windows, use the `cmd` example above. [13] [8]

**the first server disappears after you add another**

keep one `mcpServers` object. separate the server entries with a comma and remove any trailing comma. [10] [13]

**windows rejects the folder path**

write `C:\\Users\\username\\mcp-demo` inside the json string. a single backslash starts an escape sequence. [10]

**the folder works in your terminal but fails in claude**

replace `./mcp-demo` with the full folder path. desktop can start the server from a different working directory. [7]

## questions

### can i put a remote mcp url in claude_desktop_config.json?

use **Add custom connector** for a hosted endpoint. the desktop config launches a local process using `command` and `args`. pasting a url alone gives desktop no program to start. [2] [3]

### why does the remote server work in my browser but fail in claude?

your browser can reach your laptop or vpn. anthropic’s cloud needs its own route to the server on port 443. a private endpoint needs network access from anthropic or an eligible enterprise mcp tunnel. [3]

### can i use my local filesystem server on claude.ai?

no. the local config stays on your computer. desktop and cowork sessions running on that device can use it. cloud cowork sessions and claude.ai can’t. [3]

### how do i quit claude desktop completely?

on mac, press `Command-Q` while claude is active. on windows, right-click the claude icon in the system tray and choose **Quit**. reopen the app to load your changes. [13] [7]

## sources

1. [anthropic, local mcp servers and desktop extensions](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
2. [model context protocol, connect to local servers](https://modelcontextprotocol.io/docs/develop/connect-local-servers.md), checked 29 december 2026
3. [anthropic, custom connectors using remote mcp](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
4. [anthropic, when to use desktop and web connectors](https://support.claude.com/en/articles/11725091-when-to-use-desktop-and-web-connectors), checked 29 december 2026
5. [model context protocol, local server security](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/local-server-security.md), checked 29 december 2026
6. [anthropic, claude desktop on third-party platforms: move to a new device](https://claude.com/docs/third-party/claude-desktop/move-to-new-device), checked 29 december 2026
7. [model context protocol, debugging desktop servers](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md), checked 29 december 2026
8. [model context protocol, filesystem server options and configuration](https://github.com/modelcontextprotocol/servers/blob/main/src/filesystem/README.md), checked 29 december 2026
9. [model context protocol, reference server release v2.10.0](https://github.com/modelcontextprotocol/servers/releases/tag/v2.10.0), checked 29 december 2026
10. [ietf, json syntax and escaping](https://datatracker.ietf.org/doc/html/rfc8259), checked 29 december 2026
11. [model context protocol, time server configuration](https://github.com/modelcontextprotocol/servers/blob/main/src/time/README.md), checked 29 december 2026
12. [astral, running versioned tools with uvx](https://docs.astral.sh/uv/guides/tools/), checked 29 december 2026
13. [naive, troubleshooting missing servers in claude desktop](https://usenaive.ai/blogs/mcp-server-not-showing-claude-desktop), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how do i connect claude to roblox studio?** the switch is already in studio.](https://dusk.bot/guides/claude-roblox-studio)
- [**where do i download claude desktop?** one mac download, two windows installers.](https://dusk.bot/guides/claude-desktop-download)
- [**how do i add an mcp server to claude?** a server address or a desktop extension.](https://dusk.bot/guides/claude-mcp)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
