---
title: "Filesystem MCP server for Claude Desktop in read-only mode"
description: "Connect the Filesystem MCP server to Claude Desktop on Mac or Windows. Pin version 2.6.0 and confirm it sees one folder without reading a file."
url: https://dusk.bot/mcp/filesystem
---

# how to set up the filesystem mcp server

the mcp project’s filesystem reference server allows overwrites by default and asks before permanently deleting files. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/filesystem#how-made)

use `npx -y @modelcontextprotocol/server-filesystem@2.6.0 --read-only --confine-roots ~/mcp-share` for read-only access without a separate sign-in. [2] [1] it’s most useful in claude desktop. claude code already reads project files. [4] so do codex and grok build (formerly cursor). [5] [6] the command needs node.js 24 or later. [1]

## at a glance

| filesystem | reference project |
| --- | --- |
| who makes it [19] | the mcp steering group |
| command [1] | `npx -y @modelcontextprotocol/server-filesystem@2.6.0 --read-only --confine-roots ~/mcp-share` |
| where it runs [1] | on your computer over stdio by default |
| sign-in [2] | no separate sign-in, uses your computer account’s permissions |
| what you need [1] | node.js 24 or later for npx |
| read-only switch [1] | add --read-only to remove every tool that can change files or folders |

## connect filesystem

run `node --version` in a terminal. if you need an update, install node.js 24 or newer. [2]

create `mcp-share` inside your home folder. add one empty subfolder with a name you keep out of chat. leave everything else out for now. never share a folder that untrusted users or programs can write to. [1]

keep both flags. `--read-only` removes write and delete tools. `--confine-roots` stops older clients from expanding access. [1]

`-y` approves the package installation. the command pins version `2.6.0` but its dependencies can still change. [2] [3]

on windows, put `cmd /c` before `npx` when entering a launch command. [1]

**claude code**

run this in a terminal

```
claude mcp add filesystem -- npx -y @modelcontextprotocol/server-filesystem@2.6.0 --read-only --confine-roots ~/mcp-share
```

by default, filesystem loads only in the project where you run the command. for every project, add `--scope user` before `filesystem`. [18]

`claude mcp add --scope user filesystem -- npx -y @modelcontextprotocol/server-filesystem@2.6.0 --read-only --confine-roots ~/mcp-share`

your `Read` and `Edit` permission rules don't cover files this server opens itself. keep sensitive files outside its allowed folders. [10]

**claude, on the web and in the desktop app**

if you have the older settings layout in [claude desktop](https://dusk.bot/guides/claude-desktop-mcp-servers), open the **Claude** menu (on macos, in the top menu bar) and choose **Settings** → **Developer** → **Edit Config**. [2] [7]

otherwise, open or create the config file for your system. [2] macos `~/Library/Application Support/Claude/claude_desktop_config.json` windows `%APPDATA%\Claude\claude_desktop_config.json` linux `~/.config/Claude/claude_desktop_config.json`

choose your system below. if `claude_desktop_config.json` already has an `mcpServers` object, add only the `filesystem` entry inside it. [2]

macos or linux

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
        "~/mcp-share"
      ]
    }
  }
}
```

windows

```
{
  "mcpServers": {
    "filesystem": {
      "command": "cmd",
      "args": [
        "/c",
        "npx",
        "-y",
        "@modelcontextprotocol/server-filesystem@2.6.0",
        "--read-only",
        "--confine-roots",
        "~\\mcp-share"
      ]
    }
  }
}
```

`~` means your home folder. [8] for a full windows path, write `"C:\\Users\\alex\\mcp-share"` in json and replace `alex` with your username. [2]

save the file, quit claude desktop completely and reopen it. claude starts the server each time you launch the app. [2]

**codex**

run this in a terminal

```
codex mcp add filesystem -- npx -y @modelcontextprotocol/server-filesystem@2.6.0 --read-only --confine-roots ~/mcp-share
```

if codex already knows the tool list, it may wait until your first filesystem request to start the server. [11]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "filesystem": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem@2.6.0",
        "--read-only",
        "--confine-roots",
        "~/mcp-share"
      ]
    }
  }
}
```

for one project, use `.cursor/mcp.json` and replace the folder argument with `${workspaceFolder}/mcp-share` after creating that folder in your project. the global file applies across projects. [12]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add filesystem -- npx -y @modelcontextprotocol/server-filesystem@2.6.0 --read-only --confine-roots ~/mcp-share
```

in claude desktop, click **+** → **Connectors** → **Manage connectors** and open **filesystem**. [2] look for `list_allowed_directories` in its tools. if you see `write_file` in read-only mode, pause before sharing files. [1]

see also: [obsidian](https://dusk.bot/mcp/obsidian), [unity](https://dusk.bot/mcp/unity)

## what it can read and change

the setup above gives you the read column only. the change column shows what the server offers by default, without `--read-only`. [1]

|  | read | change |
| --- | --- | --- |
| text files [1] | read a whole file or its first or last lines | create, overwrite, append or edit text |
| folders [1] | list names, sizes and nested folders | create, move or rename folders |
| search [1] | find files by name and path pattern | no |
| file details [1] | see dates, permissions, size and hard links | no |
| file management [1] | read images, audio and other file bytes | copy, move or rename files and delete files or empty folders |

your app can approve writes automatically. `write_file` can overwrite an existing file without a preview. [1] [16]

by default, deletion needs your confirmation for that path. if your app can’t ask, the server refuses. there’s no trash or undo. [1]

## a safe first question

paste this into your ai app

```
using only filesystem, call list_allowed_directories. if it returns one folder named mcp-share, call list_directory there once. show its full path and the [DIR] lines only. open no files or subfolders.
```

open `mcp-share` in finder under **View** → **as List**, or file explorer under **View** → **Details**. [13] [14]

you should recognize the subfolder you named. if the path differs, review the last folder argument before continuing. [1]

## what counts as an allowed folder?

a folder includes everything beneath it. sharing your home folder would put far more than `mcp-share` within reach. [1]

roots are folders your app offers the server. on 2025-era connections, they normally replace your folder list. with `--confine-roots` an app offering your whole home folder still gets only `mcp-share`. [1]

connections using the 2026-07-28 protocol ignore roots. the folders in your launch command decide access. [1]

## can i protect originals and save drafts?

create `originals` and `drafts` inside `mcp-share` first. keep backups. this change restores every write tool, including `write_file`. inside `drafts`, the server can create, move and overwrite files without a preview. it can permanently delete files after you confirm. [1] [16]

in json, replace the final three entries in `args` with these four. [1]

```
"--confine-roots",
"--read-only-dir",
"~/mcp-share/originals",
"~/mcp-share/drafts"
```

for a launch command, replace everything after the package version with the following. [1]

```
--confine-roots --read-only-dir ~/mcp-share/originals ~/mcp-share/drafts
```

restart the server. it can copy files out of `originals` but can’t change them. ask for an `edit_file` preview with `dryRun` set to `true` before changing a draft. [1]

## does running locally keep the contents private?

the server runs locally. your app can still send file contents to a model. for example, anthropic processes files that cowork opens through claude desktop on its servers. [1] [16]

read-only access still lets a document carry [prompt injection](https://dusk.bot/glossary/prompt-injection) into a conversation. keep unfamiliar downloads away from folders you share with other tools enabled. [16]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| filesystem is missing after you save the config [2] [7] | claude desktop loads the config at launch. invalid json or an inaccessible folder can also stop startup. | quit and reopen claude. confirm the folder exists. for status and logs, open **Settings** → **Desktop app** → **Manage** beside **Extensions** → **Local MCP servers**. look for `mcp-server-filesystem.log` in `~/Library/Logs/Claude` on macos, `~/.config/Claude/logs` on linux, or `%LOCALAPPDATA%\Claude\logs` or `%APPDATA%\Claude\logs` on windows. |
| `Access denied - path outside allowed directories` [1] | the path or its symbolic link leads outside the folders the server can reach. | call `list_allowed_directories` and compare the result with the file’s real location. copy the file into the shared folder if you need it. |
| the tool list still includes `write_file` in read-only mode [1] [9] | a server running with `--read-only` omits that tool. anthropic’s filesystem extension lists it. | look for a second filesystem connection. keep the pinned entry with both flags and disable any unnecessary writable connection. |
| `No matches found` for a file in a subfolder [1] | the pattern `*.pdf` looks only one level deep. matching also respects letter case. | use `**/*.pdf` to search all levels. for uppercase extensions, change `pdf` to `PDF` in the same pattern. |
| a large log won’t open as text [1] | `read_text_file` refuses a whole file over 4 mib. | ask for the last 30 lines with `tail` set to `30` instead. |

## when a plain integration is simpler

for one pdf, use **+** → **Add files or photos** in claude and select the document. [17]

already working in a repository? ask claude code or codex to find a filename in the open project. [4] [5] grok build also has built-in tools to find and read files. [6]

## questions

### is anthropic’s filesystem extension the same version?

anthropic’s marketplace lists `@modelcontextprotocol/server-filesystem` version `2026.7.4` with write tools. [9] the mcp project published version `2.6.0` in december. the manual setup pins that release so you can choose its startup flags. [3] [1]

### can i reach these files from claude on the web?

the browser can’t launch the command directly. on paid plans, cowork can reach local connectors through claude desktop while it stays open. enterprise requires an owner to enable cowork on the web. [15]

### can filesystem find a phrase inside my notes?

`search_files` matches paths only. narrow the list with `**/*.md` first, then ask for `read_multiple_files` on the matching notes. one call reads up to 4 mib. [1]

## sources

1. [model context protocol: filesystem tools, permissions and options](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem), checked 29 december 2026
2. [model context protocol: connect local servers to claude desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers.md), checked 29 december 2026
3. [model context protocol: december release including filesystem 2.6.0](https://github.com/modelcontextprotocol/servers/releases/tag/v2.10.0), checked 29 december 2026
4. [anthropic: claude code built-in file tools](https://code.claude.com/docs/en/tools-reference.md), checked 29 december 2026
5. [openai: codex file access and approvals](https://learn.chatgpt.com/docs/agent-approvals-security), checked 29 december 2026
6. [grok build: built-in file and search tools](https://docs.grok.com/build/agents-window/agent/overview), checked 29 december 2026
7. [anthropic: local mcp servers and claude desktop logs](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
8. [model context protocol: home folder expansion on windows and unix](https://raw.githubusercontent.com/modelcontextprotocol/servers/v2.10.0/src/filesystem/path-utils.ts), checked 29 december 2026
9. [anthropic: filesystem extension version and tools](https://claude.com/marketplace/plugins/filesystem), checked 29 december 2026
10. [anthropic: claude code file permissions through mcp servers](https://code.claude.com/docs/en/permissions.md), checked 29 december 2026
11. [openai: codex mcp server startup](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
12. [grok build: mcp configuration and workspace paths](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
13. [apple: finder list view](https://support.apple.com/guide/mac-help/mchlc994344b/mac), checked 29 december 2026
14. [microsoft: file explorer details view](https://support.microsoft.com/en-us/windows/experience/storage-filemanagement/free-up-drive-space-in-windows), checked 29 december 2026
15. [anthropic: cowork local connectors on web and mobile](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), checked 29 december 2026
16. [anthropic: cowork file processing, approvals and prompt injection](https://support.claude.com/en/articles/13364135-use-claude-cowork-safely), checked 29 december 2026
17. [anthropic: upload files to claude](https://support.claude.com/en/articles/8241126-upload-files-to-claude), checked 29 december 2026
18. [anthropic: claude code local and user mcp scopes](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
19. [model context protocol: reference servers](https://raw.githubusercontent.com/modelcontextprotocol/servers/v2.10.0/README.md), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
