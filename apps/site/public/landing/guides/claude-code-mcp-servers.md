---
title: "How to add Claude Code MCP servers and choose a scope"
description: "Add a Claude Code MCP server by URL, local command or JSON. See why it disappears in another folder, who gets your data and how much context it uses."
url: https://dusk.bot/guides/claude-code-mcp-servers
---

# how do i set up claude code mcp servers?

claude code mcp servers are programs that let claude search docs, read issues or use a browser.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-mcp-servers#how-made)

in your project folder, use `claude mcp add` for a trusted url or launch command, or `claude mcp add-json` for saved settings. [1] [2] the default `local` scope means only you, only in this project. use `--scope user` to keep the connection when you switch projects on this computer. [2]

## which mcp setup should i use in claude code?

a remote server can have `local` scope. the url tells claude code where to connect. the scope decides which projects get that connection. [1]

| what you need | what to use | what to look for |
| --- | --- | --- |
| a hosted server [1] [2] | `claude mcp add` with `--transport http` | verify the full url against the maker's instructions |
| a program on your computer [2] | `claude mcp add` with `--transport stdio` | put the launch command after `--` |
| a block of json [2] | `claude mcp add-json` | pass one server's settings from inside `mcpServers` |
| only me in this project [1] | `local` (default) | the entry under your project's path in `~/.claude.json` |
| only me in every project [1] | `--scope user` | the top-level `mcpServers` entry in `~/.claude.json` |
| everyone on this project [2] | `--scope project` | commit `.mcp.json` at the project root without secrets |
| connection status [1] [2] | `claude mcp list` in the terminal | for browser sign-in, open `/mcp` inside claude code |
| context use [8] [9] | `/context` inside claude code | tool names and server instructions take space even before the first call |

see also: [best claude code mcp servers](https://dusk.bot/guides/best-mcp-servers-for-claude-code), [salesforce dx](https://dusk.bot/mcp/salesforce-dx)

## how do i know which mcp servers to trust?

match the url or package name to the publisher's instructions. the server name is yours to choose, so anyone can call a server `notion`. [1] anthropic reviews directory listings but doesn't audit servers for security. [3]

for the maker's own address of linear, github, figma and others, see [mcp servers, one at a time](https://dusk.bot/mcp).

when claude calls a tool over the [model context protocol (mcp)](https://dusk.bot/guides/what-is-mcp), the server gets the inputs. those can include a private search query or a piece of code. [4] even a trusted server can return a malicious instruction buried in an issue. that's prompt injection. [2]

claude code defaults to auto mode in interactive terminals where it's available. tools can run without asking you. [5] give the server read-only access where possible. set an `ask` rule for tools that publish or delete data. [5] [6]

see also: [home assistant](https://dusk.bot/mcp/home-assistant), [sharepoint](https://dusk.bot/mcp/sharepoint)

## how do i add an mcp server from a url?

open a terminal in your project folder, outside claude code. use `--transport http` followed by a name and the url. anthropic's docs server lets you search the claude code manual without signing in. [1]

all commands here come from the docs, read 28 december 2026. [1] [2]

```
claude mcp add --transport http claude-code-docs https://code.claude.com/docs/mcp
```

if you change the name `claude-code-docs`, use your new name in the commands below. [1]

## what if the setup instructions start with npx?

put `--` before `npx` so the flags that follow go to the local program. you can leave out `--transport stdio` because claude code uses it by default. [1] [2]

microsoft's playwright mcp server needs node.js 20 or later. [7] claude can read pages and click buttons through playwright. use a test account because playwright saves sign-ins in a local browser profile by default. [7]

watch for look-alikes of `@playwright/mcp`. the `-y` below lets `npx` install without asking. even without that flag, npm can assume yes outside an interactive terminal. [1] [11] for more control, point claude code at a local copy you've reviewed. [2]

```
claude mcp add playwright -- npx -y @playwright/mcp@latest
```

a local server can run with the same access you have on your computer, even with bash sandboxing on. [12] limit the folders the program can access. claude code's `Read` and `Edit` rules don't cover files an mcp server opens itself. [6]

see also: [build an mcp server](https://dusk.bot/guides/how-to-build-an-mcp-server)

## how do i add a server from json?

give `add-json` the object under the server's name. in this bash template, replace `<name>` and `<json>` including the angle brackets. keep the single quotes. [2]

```
claude mcp add-json <name> '<json>'
```

if you already added the docs server by url, skip this step. otherwise, use `claude-code-docs` for the name and put this object between the quotes. [1]

```
{
  "type": "http",
  "url": "https://code.claude.com/docs/mcp"
}
```

leave out the surrounding `mcpServers` block. keep `"type": "http"` even if the url looks obvious. without a type, claude code expects a local program and skips the url entry. [2]

## how can i tell if claude code used the server?

look for the server's name on the tool call in claude's reply. claude could answer the same question from a web search. [1]

the **added** message confirms that claude code saved your settings. to see whether the server connected, run this in the terminal. [1] [2]

```
claude mcp list
```

- **connected** means the server is ready. ask claude to look up `MCP_TIMEOUT` using `claude-code-docs`. [1]
- for **failed to connect**, read the error on that line. compare the url or local command with the publisher's instructions. [1] [2]
- **pending approval** points to a server in `.mcp.json`. start claude code in that project and review the entry before you approve it. [2]
- **needs authentication** means the server wants credentials. for browser sign-in, open the mcp menu inside claude code. [1] [10]

```
/mcp
```

select the server, choose **authenticate** and finish in your browser. if no tab opens, copy the link from the terminal. [1]

## why did my mcp server disappear in another folder?

claude code ties the default `local` scope to the project's path. look up the docs server's scope in the folder where it worked. [2] [1]

```
claude mcp get claude-code-docs
```

if you see `local` and only need one other project, add the server there too. you can't edit the scope in place. [1]

save the settings first. removing a remote entry clears its saved oauth credentials from claude code. the docs server has no login to lose. [1] [2]

to move the docs server, remove the local entry from the original project. [1]

```
claude mcp remove claude-code-docs --scope local
```

add the server back with one of these commands. choose **user** to keep it private across projects. [1]

```
claude mcp add --scope user --transport http claude-code-docs https://code.claude.com/docs/mcp
```

choose **project** to share the setup with teammates. [1]

```
claude mcp add --scope project --transport http claude-code-docs https://code.claude.com/docs/mcp
```

replace any keys with environment references like `${API_KEY}` before you commit `.mcp.json` to the repository. claude code normally asks teammates to approve the server in an interactive session. noninteractive runs can load project servers without asking. [2]

## how much context do mcp servers use?

there's no fixed token cost per server. in anthropic's example session, all the mcp tool names together take 120 tokens before you type anything. [8] server instructions take space too. with tool search on (the default), mcp tool definitions are deferred until used. [9]

a single result can take up much more room. claude code's transcript viewer warns you when one mcp result exceeds 10,000 tokens. [2] ask for matching issue titles first. fetch the comments only on the issue you need.

to see how much room you have left, use this [claude code command](https://dusk.bot/guides/claude-code-cheat-sheet) before and after a search. [8] [10]

```
/context
```

disable idle servers in the mcp menu to keep their settings for later. if a command-line tool already does the job, you can skip the server and its tool list. [2] [9]

see also: [best mcp servers](https://dusk.bot/guides/best-mcp-servers)

## questions

### do i need to add my claude.ai connectors again in claude code?

no. claude code picks up your [claude connectors](https://dusk.bot/guides/claude-connectors) when you use your claude.ai subscription login. if an api key or a third-party provider is active instead, claude code skips those connectors. [2]

### why does claude code keep using the old server url?

look for the same server name in multiple scopes. claude code takes the entire local entry first, then falls back to project, then user. a private entry can hide the new url your team committed. [2]

### should i use sse or http for a remote mcp server?

use http when the provider offers it. sse is deprecated. claude code 2.1.265 and later can fall back to sse automatically if the server refuses http. [2]

### does removing an mcp server revoke its access?

no. the service can still accept credentials after claude code clears its copy. if the service supports revocation, sign out of the server in claude code before you remove it. [2]

## sources

1. [anthropic on adding, verifying and moving an mcp server](https://code.claude.com/docs/en/mcp-quickstart), checked 28 december 2026
2. [claude code mcp reference](https://code.claude.com/docs/en/mcp), checked 28 december 2026
3. [anthropic on mcp security and prompt injection](https://code.claude.com/docs/en/security), checked 28 december 2026
4. [model context protocol specification for tool calls](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), checked 28 december 2026
5. [claude code permission modes and automatic approvals](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
6. [anthropic on file access and mcp tool permissions](https://code.claude.com/docs/en/permissions), checked 28 december 2026
7. [microsoft's playwright mcp requirements and browser profiles](https://github.com/microsoft/playwright-mcp), checked 28 december 2026
8. [anthropic's example of what fills a claude code context window](https://code.claude.com/docs/en/context-window), checked 28 december 2026
9. [anthropic on reducing mcp context use](https://code.claude.com/docs/en/costs), checked 28 december 2026
10. [claude code commands for connections and context](https://code.claude.com/docs/en/commands), checked 28 december 2026
11. [npm on installation prompts when a program runs without a terminal](https://docs.npmjs.com/cli/v11/commands/npm-exec/), checked 28 december 2026
12. [anthropic: bash sandboxing reference](https://code.claude.com/docs/en/sandbox-reference), checked 28 december 2026

## read next

- [**how to connect azure devops mcp and limit write access** read a work item without editing it.](https://dusk.bot/mcp/azure-devops)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)
- [**how do i set up notebooklm mcp in claude code?** add sources straight from claude code.](https://dusk.bot/guides/notebooklm-mcp)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
