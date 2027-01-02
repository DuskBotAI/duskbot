---
title: "Cursor MCP setup with mcp.json and fixes for missing tools"
description: "Connect a local or remote MCP server in Grok Build, copy the right Cursor mcp.json settings and find out why tools are missing from chat."
url: https://dusk.bot/guides/cursor-mcp
---

# how to add an mcp server to cursor

cursor is now grok build. [7] to add an mcp server, open **customize > mcps** in the sidebar. [1] find your service, click **add to grok build** and sign in if asked. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/cursor-mcp#how-made)

for a custom server, save `.cursor/mcp.json` in your project and restart grok build. [1] if tools are missing, open **output > mcp logs**. [2]

## why aren't my cursor mcp tools showing up?

| what you see | what could explain it | what to do |
| --- | --- | --- |
| the whole server is missing from chat [1] [2] | disabled servers don't load | open **customize > mcps** and turn on the server |
| one tool is missing [1] | each tool has its own switch | click the tool name in the list at the top of chat |
| one project still uses the old address [1] | a project entry with the same name overrides your global entry | compare the server names in both files and edit the project's entry |
| a local server won't start [2] | grok build needs to find the program on your system path | put the program's full path in `command` if it isn't on that path |
| a remote server can't find your key [1] [2] | remote servers don't support `envFile` | set the variable in your shell profile or system environment, then restart grok build |
| mcp logs say sandboxing is required on windows [1] [2] | with admin network controls on, windows can't start command servers that require this sandbox | the exception runs the server without command or network sandboxing. ask your admin to review the server and, if they approve, add a **command** entry for it with the **no sandbox** network mode |
| the first launch times out in the terminal [3] | an `npx` server can take longer while it downloads packages | increase `startup_timeout_sec` for that server in the terminal configuration |

## one click or an mcp.json file?

**mcp servers can run code and access external services on your behalf.** [2]

the [model context protocol (mcp)](https://dusk.bot/guides/what-is-mcp) connects grok build to external tools and data. [2] a tool is an action the agent can call in chat, like fetching an issue. [2]

before installing a server, verify who made it and what data it can access. give its key the fewest permissions it needs. [2]

- **one click.** search **customize > mcps** for the service and choose **add to grok build**. [1] if the provider gives you a `cursor://` install link, opening it brings up an installation prompt. [6]
- **file.** if the provider gives you a command to run or a server address, use `mcp.json` to enter it yourself. [1]

see also: [build an mcp server](https://dusk.bot/guides/how-to-build-an-mcp-server), [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers)

## where does cursor look for mcp.json?

**the project entry wins when both files use the same server name.** [1]

- **one project.** create `.cursor/mcp.json` inside the project folder. [2] keep real keys out of git by using environment variables. [2] you can then commit this file to share the setup with teammates. [1]
- **all your projects.** create `~/.cursor/mcp.json` in your home directory. [1]

an environment variable is a named value grok build reads from your computer. [2] the examples below put the variable name in the file.

grok build merges the two server lists. [1] say your home file contains `local-server` and `remote-server` and your project defines `remote-server` again. you still get two servers, `local-server` from home and `remote-server` from the project.

to change the remote address for that project, edit its project file. leave the home entry alone.

## local mcp.json example for a python server

**use a local server when grok build should start a program on your computer.** [2]

this connection is called `stdio` and takes a command to start the server. [2] the example assumes you already have a python mcp server in your project's `tools` folder. replace the script path with yours.

```
{
  "mcpServers": {
    "local-server": {
      "type": "stdio",
      "command": "python",
      "args": ["${workspaceFolder}/tools/mcp_server.py"],
      "env": {
        "API_KEY": "${env:API_KEY}"
      }
    }
  }
}
```

`${workspaceFolder}` means the project folder containing `.cursor/mcp.json` and `${env:API_KEY}` reads the value of `API_KEY` from your environment. [2]

set that variable before starting grok build. if the program needs no key, leave out the `env` entry and the comma before it. the `env` field is optional. [2]

## remote mcp.json example and sign-in

**if the service runs the server for you, use its mcp address.** [1]

this example sends a token in the `Authorization` header. [2] replace the example address with your service's address and set `MY_SERVICE_TOKEN` in your shell profile or system environment.

```
{
  "mcpServers": {
    "remote-server": {
      "url": "https://api.example.com/mcp",
      "headers": {
        "Authorization": "Bearer ${env:MY_SERVICE_TOKEN}"
      }
    }
  }
}
```

only local `stdio` servers can load variables through `envFile`. [2] remote servers can read environment variables directly in `headers` or `url`. [2]

if the service uses oauth, you can grant access by signing in. [2] for a provider that gives you only a url, remove the `headers` block and the comma after the address. save the file, restart grok build and follow the sign-in prompts. [1]

## how to find missing tools and read mcp logs

**look for the server first, then the individual tool.**

1. open **customize > mcps** and make sure the server is on. [1] a disabled server stays out of chat. [2]
2. open the tools list at the top of chat. click a tool name at the top of chat to turn it on or off. [1]
3. open **output** with `Cmd+Shift+U` on mac or `Ctrl+Shift+U` on windows and linux. [1] select **mcp logs** from the dropdown. [2]

the logs show server startup, tool calls and errors. [2] look for the first failure. if the program never starts, look at the command. if the service rejects the login, turn to the key or sign-in settings.

once the tool appears under **available tools**, you can ask for it by name. [2] try a read you can verify, such as “look up issue 42 and tell me its title. leave it unchanged.”

## will cursor ask before running an mcp tool?

**not always. auto-review is the default from grok build 3.6 onward. [1] it runs allowlisted tools immediately and sends the rest to a safety classifier.** [1]

your allowlist names the tools you've cleared to run automatically. [1] the classifier can approve an action you would have blocked. [4]

on desktop, open **settings > agents > approvals & execution**. [4] to get a prompt for every mcp call, choose **allowlist** and leave the mcp allowlist empty. [4] team controls take priority over your settings. [5]

when a call asks for approval, click the arrow beside its name. inspect the arguments, the values the agent wants to send, before choosing **run tool** or **skip**. [2]

## how to use cursor mcp in the grok build terminal

**the terminal gives `config.toml` priority over `.cursor/mcp.json` when it loads servers.** [3]

if you're unsure which [grok build terminal](https://dusk.bot/vs/cursor-vs-grok-build) you're running, a version starting with 2. identifies the new terminal. [8]

run these commands to list configured servers, see which file each came from and diagnose connection problems. [3]

```
grok mcp list
grok inspect
grok mcp doctor
```

inside a session, type `/mcps` to open the server list. press `Space` to toggle a server, `r` to refresh after edits or `i` to sign in with oauth. [3]

for terminal settings, use `~/.grok/config.toml` in your home directory. [3] adding `--scope project` to `grok mcp add` writes `.grok/config.toml` in the current folder. [3]

if a local server starts but fails to connect, run `grok mcp doctor` for diagnostics. [3] find the program's error output in `~/.grok/logs/mcp/<server>.stderr.log` on your machine. [3]

## questions

### why does my cursor mcp server keep asking me to sign in?

if the service issues an expiring access token without a refresh token, you'll need to sign in again when it expires. [2] some providers require the `offline_access` scope for refresh tokens. [2]

if yours does, get a fixed client id from your provider first. the `auth` object for static oauth requires `CLIENT_ID`, so you can't set `auth.scopes` without one. [2]

if your provider gives you a fixed client id, put `auth` beside `url` and add `offline_access` to `scopes` alongside any other scopes you need. [2] a minimal example is `"auth": {"CLIENT_ID": "${env:MCP_CLIENT_ID}", "scopes": ["offline_access"]}`

### why can't i edit the mcp allowlist in cursor settings?

a team admin can control the allowlist. [5] otherwise, an `mcpAllowlist` entry in `permissions.json` replaces the in-app list and makes its editor read-only. [5] look in both `~/.cursor/permissions.json` and the project's `.cursor/permissions.json` file. grok build combines their entries. [5]

### why can't my cloud agent see a server that works locally?

hosted [cloud agents](https://dusk.bot/guides/cursor-cloud-agents) don't read your home folder's `~/.cursor/mcp.json` file. they use servers configured in the web app and eligible team servers. [2] cloud agents also keep separate sign-ins, so signing out on your computer leaves the cloud connection active. [2]

### which callback url should i register for mcp sign-in?

with dynamic client registration, the desktop app registers both addresses and can send the web callback. [2] allow both even if you only sign in on desktop.

register `http://localhost:8787/callback` for desktop and `https://www.cursor.com/agents/mcp/oauth/callback` for web and grok build agents. [2] register both if people sign in from both places. [2]

to use only the desktop callback, set `MCP_CLIENT_ID` to your provider's fixed client id and put `"auth": {"CLIENT_ID": "${env:MCP_CLIENT_ID}"}` beside `url` in the remote server entry. [2] if your provider requires a secret, add `"CLIENT_SECRET": "${env:MCP_CLIENT_SECRET}"` inside `auth`. [2]

## sources

1. [grok build mcp setup and troubleshooting](https://docs.grok.com/build/agents-window/help/customization/mcp), checked 29 december 2026
2. [grok build mcp settings in the agents window](https://docs.grok.com/build/agents-window/mcp), checked 29 december 2026
3. [grok build mcp servers in the terminal](https://docs.grok.com/build/features/mcp-servers), checked 29 december 2026
4. [grok build run modes and approvals](https://docs.grok.com/build/agents-window/agent/security/run-modes), checked 29 december 2026
5. [grok build permissions and allowlists](https://docs.grok.com/build/agents-window/reference/permissions), checked 29 december 2026
6. [grok build mcp install links](https://docs.grok.com/build/agents-window/mcp/install-links), checked 29 december 2026
7. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
8. [grok build terminal updates](https://docs.grok.com/build/whats-new), checked 29 december 2026

## read next

- [**how to add an mcp server to codex** find out which tools your chat can use.](https://dusk.bot/guides/codex-mcp)
- [**how much does cursor cost now?** what you give up when you leave cursor pro.](https://dusk.bot/ai-plans/cursor)
- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)
- [**cursor vs windsurf, now grok build vs devin desktop** what your editor subscription covers.](https://dusk.bot/vs/cursor-vs-windsurf)
- [**grok build cli vs claude code** which edits you can undo and who pays.](https://dusk.bot/vs/grok-build-vs-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
