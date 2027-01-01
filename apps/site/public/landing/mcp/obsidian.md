---
title: "Obsidian MCP server setup with read-only access"
description: "Connect Obsidian MCP to Claude Desktop, Claude Code, Codex or Grok Build. Share one folder read-only and compare headings in Obsidian’s Outline."
url: https://dusk.bot/mcp/obsidian
---

# how to connect obsidian mcp to one folder

obsidian’s docs list skills but no official mcp server. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/obsidian#how-made)

bitbonsai’s community server mcpvault needs no login and allows permanent deletion by default, so use `npx -y @bitbonsai/mcpvault@latest /path/to/your/vault --read-only` for read-only access. [23] [3] your app needs a local copy of the folder. obsidian can stay closed. your ai provider may receive the note text your app retrieves. [5]

## at a glance

| obsidian | community made |
| --- | --- |
| who makes it [24] | bitbonsai |
| command [4] | `npx -y @bitbonsai/mcpvault@latest /path/to/your/vault --read-only` |
| where it runs [5] | your app starts a local node.js process over stdio |
| sign-in [23] | none, use a local folder path |
| what you need [4] | node.js 22.12.0 or later |
| read-only switch [4] | add --read-only after the folder path |
| cost [16] | free |

## connect obsidian

make sure `node -v` shows 22.12.0 or later. [17] [4] `npx -y` downloads mcpvault if needed and skips the install prompt. [4] [15]

make a test folder inside your vault. copy one `.md` note with at least three headings directly into it. replace `/path/to/your/vault` with the test folder’s full path. keep `--read-only` after the path to block changes. [3] [4]

- on mac, hold `Option` and right-click the folder in finder. choose **Copy "..." as Pathname**. [4]
- on windows, hold `Shift` and right-click the folder in file explorer. choose **Copy as path**. [4] in the json and toml examples, keep only one pair of quotes and double each backslash. your path should look like `"C:\\Users\\you\\vault\\research"` [19] [20]
- on linux, run `pwd` inside the folder. [4]

**claude code**

run this in a terminal

```
claude mcp add obsidian -- npx -y @bitbonsai/mcpvault@latest /path/to/your/vault --read-only
```

leave `--scope user` out of bitbonsai’s example to keep this vault private to the current project. [4] [7]

**claude, on the web and in the desktop app**

claude on the web can’t start local servers, so use claude desktop. [8] [22] in the older layout, open the **Claude** menu → **Settings…** → **Developer** → **Edit Config**. this creates the file if it’s missing. [8] [19] if you don’t see **Developer**, open the file at the path below in a text editor. create it if it’s missing. [19] mac: `~/Library/Application Support/Claude/claude_desktop_config.json` windows: `%APPDATA%\Claude\claude_desktop_config.json` linux: `~/.config/Claude/claude_desktop_config.json` [19]

if the file already has an `mcpServers` section, add only the `obsidian` entry inside it. [3]

replace the folder path before saving

```
{
  "mcpServers": {
    "obsidian": {
      "command": "npx",
      "args": ["-y", "@bitbonsai/mcpvault@latest", "/path/to/your/vault", "--read-only"]
    }
  }
}
```

save the file, quit claude desktop completely and reopen it. [19]

obsidian’s own claude plugin adds skills. to see mcpvault’s tools in claude desktop, open **+** → **Connectors** in the chat box. [1] [8]

**codex**

to limit the vault to one trusted project, add this block to that project’s `.codex/config.toml` file. [4] [9]

replace the folder path before saving

```
[mcp_servers.obsidian]
command = "npx"
args = ["-y", "@bitbonsai/mcpvault@latest", "/path/to/your/vault", "--read-only"]
```

**cursor (now grok build)**

add this to `.cursor/mcp.json` in your project. use `~/.cursor/mcp.json` only if you want every project to access the folder. [10]

replace the folder path before saving

```
{
  "mcpServers": {
    "obsidian": {
      "command": "npx",
      "args": ["-y", "@bitbonsai/mcpvault@latest", "/path/to/your/vault", "--read-only"]
    }
  }
}
```

**dusk bot, which we make**

**before adding obsidian**, existing bots get access by default once the server passes its test. for any bot that must never read the folder, stop its running turns. open that bot’s **Tools** → **Access** → **MCP servers** and select only the servers it should use. [21]

open **Connect apps** → **MCP servers** → **Add server** and paste the command below. [21]

replace the folder path before adding

```
npx -y @bitbonsai/mcpvault@latest /path/to/your/vault --read-only
```

press **Add**. the server turns on when it passes the connection test. [21]

look for `get_note_outline` in the obsidian tool list. if `write_note` or `delete_note` appears, restore `--read-only` and restart your ai app. [3]

see also: [obsidian](https://dusk.bot/integrations/obsidian), [claude desktop mcp](https://dusk.bot/guides/claude-desktop-mcp-servers)

## what it can read and change

mcpvault enables all tools by default. the setup above blocks every change in the last column. [3]

|  | read | change |
| --- | --- | --- |
| notes [3] [5] | find a phrase and read the matching lines | create, patch, overwrite or delete a note |
| properties [3] [5] | read the yaml at the top of a note | change one field and keep the formatting of the others |
| tags [3] [11] | count inline tags and tags in properties | add or remove tags in frontmatter only |
| wikilinks [11] [16] | follow a wikilink to `garden/roses` and read the note | move a note and report links that need repair |

with writes on, `delete_note` accepts matching `path` and `confirmPath` values in one call. your app can fill in both. [3] your app controls when it asks for approval. [10] [21] keep automatic approval off for `delete_note`.

deletion bypasses the trash unless the call sets `trashMode` to `local` or `system`. [3]

## a safe first question

paste this into your ai app

```
use only obsidian mcp. list the top folder and call get_note_outline on the first .md file there. what’s its path and what are its first three headings, in order? leave out the body.
```

open that note in obsidian and compare the headings in **Outline**. [12] if they differ, compare the folder in your setup with the note’s location. [3]

## can i hide my journal with an exclusion?

`--exclude journal` hides that folder from searches and listings. mcpvault can still read a journal entry by path. [16]

share a sibling folder like `research` instead. avoid giving the same chat a [filesystem server](https://dusk.bot/mcp/filesystem) with access to the parent folder. [5]

## do i need the local rest api plugin to read the active note?

no. turn on obsidian’s cli (see when a plain integration is simpler below), then use `obsidian read` to print the active note. the cli reaches the whole vault and can delete notes and run javascript. mcpvault’s folder and read-only limits don’t apply. [14] [4]

coddingtonbear’s community plugin **Local REST API with MCP** requires an api key. its server can edit the open note, delete files and run obsidian commands. [13]

stick with mcpvault if you want to search saved notes while obsidian is closed. [5]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| `command not found: npx` [2] [4] [10] [18] | your desktop app may use a different `PATH` from your terminal. | install node.js 22.12.0 or later if needed. if `node -v` already shows a compatible version, replace `npx` in `command` with the full path from `which npx` on mac or linux, or `where npx` in windows command prompt. restart the app. |
| `File not found` for a note you can see [3] | mcpvault starts paths at the folder you shared. without a path, it uses its working directory. | if you shared `research` and the note sits directly inside it, ask for `roses.md` instead of `research/roses.md` |
| the wikilink to `index` matches several notes [3] [16] | more than one folder contains a note named `index.md` | include the folder in the wikilink, such as `garden/index` |
| codex times out on the first launch [4] [9] | codex allows 10 seconds for startup. the first package download can take longer. | add `startup_timeout_sec = 20` under `[mcp_servers.obsidian]` in the same config file and restart codex. |
| `Saved, but off: the test failed` with a timeout [4] [21] | we make dusk bot. its 8-second command test can end before `npx` finishes the first download. | press **Try again**. |

## when a plain integration is simpler

a vault is a folder of markdown files. if your editor already reads files, open the folder you need there. [6]

for the active note, get the obsidian desktop installer for 1.12.7 or later. turn on **Settings** → **General** → **Command line interface** and follow the registration prompt. the cli needs obsidian running. the first command opens it if needed. [14]

the cli can change notes across your vault. run `obsidian read` yourself. if your ai app can run terminal commands, review each request and approve only `obsidian read` for this task. [14]

## questions

### can mcpvault read my pdf attachments?

it can list their names. its note tools read `.md`, `.markdown`, `.txt`, `.base` and `.canvas` files only. [5]

### can i allow edits but block deletes?

yes. in mcpvault 0.20.0 or later, replace `--read-only` with `--disable-tools=delete_note,move_note,move_file` to block deletes and moves. back up first. `write_note` can still overwrite a whole note. [3] [11]

### will moving a note fix the links pointing to it?

no. `move_note` reports affected notes in `linkedFrom` and leaves their links alone. review those notes before you forget the old filename. [11]

## sources

1. [obsidian: connectors and skills](https://obsidian.md/help/connectors), checked 29 december 2026
2. [mcp verdict: who publishes obsidian mcp servers](https://mcpverdict.com/mcp/servers/productivity/obsidian/), checked 29 december 2026
3. [bitbonsai: mcpvault tools, permissions and troubleshooting](https://github.com/bitbonsai/mcpvault/blob/main/README.md), checked 29 december 2026
4. [bitbonsai: install mcpvault](https://mcpvault.org/install/), checked 29 december 2026
5. [bitbonsai: file access and privacy](https://mcpvault.org/features/), checked 29 december 2026
6. [obsidian: how obsidian stores data](https://obsidian.md/help/data-storage), checked 29 december 2026
7. [anthropic: claude code server scope](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
8. [anthropic: local servers in claude desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
9. [openai: codex mcp settings](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
10. [grok build: project settings and approvals](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
11. [bitbonsai: changes to tags and wikilinks](https://github.com/bitbonsai/mcpvault/blob/main/CHANGELOG.md), checked 29 december 2026
12. [obsidian: outline](https://obsidian.md/help/plugins/outline), checked 29 december 2026
13. [coddingtonbear: local rest api with mcp](https://github.com/coddingtonbear/obsidian-local-rest-api), checked 29 december 2026
14. [obsidian: cli installation and commands](https://obsidian.md/help/cli), checked 29 december 2026
15. [npm: npx install prompts](https://docs.npmjs.com/cli/v11/commands/npx/), checked 29 december 2026
16. [bitbonsai: mcpvault releases and tools](https://mcpvault.org/), checked 29 december 2026
17. [npm: find your node.js version](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/), checked 29 december 2026
18. [microsoft: find executable paths with where](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/where), checked 29 december 2026
19. [model context protocol: claude desktop configuration and windows paths](https://modelcontextprotocol.io/docs/develop/connect-local-servers), checked 29 december 2026
20. [toml: backslashes in double-quoted strings](https://toml.io/en/v1.0.0), checked 29 december 2026
21. [dusk: custom mcp servers, bot access and test timeouts](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
22. [anthropic: remote mcp connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
23. [ontheia: mcpvault configuration](https://docs.ontheia.ai/en/getting-started/03_compatible-mcp-servers/), checked 29 december 2026
24. [bitbonsai: mcpvault package metadata](https://raw.githubusercontent.com/bitbonsai/mcpvault/main/package.json), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how do i use openclaw with obsidian?** keep your originals read-only.](https://dusk.bot/guides/openclaw-obsidian)
- [**how to connect notion mcp and limit what it can edit** know which pages your ai can edit.](https://dusk.bot/mcp/notion)
- [**can i use dusk bot for free as a student?** quiz me on my notes, one question at a time.](https://dusk.bot/for/students)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
