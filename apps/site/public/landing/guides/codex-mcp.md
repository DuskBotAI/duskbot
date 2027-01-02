---
title: "Codex MCP setup in the terminal and config.toml"
description: "Match a Codex MCP command to its config.toml block, sign in with OAuth and find out which servers and tools are active in your chat."
url: https://dusk.bot/guides/codex-mcp
---

# how to add an mcp server to codex

add context7 with `codex mcp add context7 -- npx -y @upstash/context7-mcp` or edit `~/.codex/config.toml` directly. [1] codex runs `npx` locally. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-mcp#how-made)

verify the package name first. use `--url` for server addresses. [5] `/mcp` lists active servers. [1] openai removed `codex mcp-server`. [4] migrate integrations to the [codex app server](https://dusk.bot/guides/codex-app-server)'s json-rpc protocol. [4] the app server isn't an mcp server. [4] its command is experimental and unsupported in production. [4]

## which command matches each config.toml block?

| connection | add in the terminal | matching config.toml lines | sign-in |
| --- | --- | --- | --- |
| stdio (local command) [1] [2] | `codex mcp add context7 -- npx -y @upstash/context7-mcp` | `[mcp_servers.context7]` `command = "npx"` `args = ["-y", "@upstash/context7-mcp"]` | no mcp oauth login. use `env` or `env_vars` if the server needs environment variables |
| streamable http (example address) [1] [2] | `codex mcp add example --url https://mcp.example.com` | `[mcp_servers.example]` `url = "https://mcp.example.com"` | if the server supports oauth, run `codex mcp login <name>` with its saved name |

## do i need a launch command or a server url?

**choose stdio for a launch command or streamable http for a server url.** [1]

the [model context protocol (mcp)](https://dusk.bot/guides/what-is-mcp) lets codex use tools from another system. the server tells codex which tools it offers and handles requests, such as looking up a support ticket. [1]

- **stdio** means codex starts a local program with a command. [1] for context7, the program is `npx` and the arguments are `-y` and `@upstash/context7-mcp`. [1]
- **streamable http** means codex connects to an address. [1] even `http://localhost:3000/mcp` belongs in the `url` field. [1]

if you want to follow the terminal examples, [install the codex cli](https://dusk.bot/guides/install-codex-cli) first.

## how does the add command map to config.toml?

**choose either the terminal command or the matching file entry.** [1]

upstash's context7 server looks up developer documentation. [1] codex runs the launch command on your computer. [1] to avoid running code from a look-alike package, verify the full package name, including `@upstash`, before adding it.

this command saves the server under the name `context7` in codex. [1]

```
codex mcp add context7 -- npx -y @upstash/context7-mcp
```

to make the same entry by hand, put these lines in your [codex configuration file](https://dusk.bot/guides/codex-config-toml). [1]

```
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
```

each server gets a heading of its own, with its name after `mcp_servers.` in the brackets. [1] the first word after `--` becomes `command` in the file. the remaining arguments go into `args` as separate strings, in order. [1]

see also: [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers)

## what goes in config.toml for a server url?

**put the full server address in the `url` field.** [1]

in the terminal, the server name comes before `--url` and the address follows it. [5] replace both the name and the example address before running this command.

```
codex mcp add <name> --url https://example.com/mcp
```

for a real address, here's the connection block for figma's remote server. it gives codex a way to access your designs. [1]

```
[mcp_servers.figma]
url = "https://mcp.figma.com/mcp"
```

if you use a bearer token, codex can read that credential from an environment variable. [1] for figma, the example setting is `bearer_token_env_var = "FIGMA_OAUTH_TOKEN"` under the same heading. [1] keep the token itself out of the file.

according to `codex mcp add --help` in codex-cli 0.177.3 on macos, `--bearer-token-env-var` works only with streamable http servers. here's the matching figma command for the terminal.

```
codex mcp add figma --url https://mcp.figma.com/mcp --bearer-token-env-var FIGMA_OAUTH_TOKEN
```

## what do the desktop app, terminal and editor share?

**set up your servers once for the computer running codex.** the chatgpt desktop app, codex cli and editor extension share mcp settings on that host. [1]

- **desktop app**. open **settings > mcp servers > add server**. [1] enter a name, choose the connection type and enter the command or url. save and select **restart**. [1]
- **editor extension**. open the **gear menu > mcp servers > add server**. [1] enter the same details, save and select **restart extension**. [1]

your personal settings live in `~/.codex/config.toml` by default. [1] to keep a connection specific to one project, use that project's `.codex/config.toml` file. codex loads it only when you trust the project. [3]

## how do i sign in to an mcp server?

**use the server's saved name for oauth sign-in.** [1] oauth lets you authorize access through a browser. [1] mcp login and logout work only with streamable http servers that support oauth. [2]

replace `<name>` with the name you used when adding the server. [1]

```
codex mcp login <name>
```

already in a terminal chat? enter `/mcp login <name>` there. [2] in the desktop app or editor, select **authenticate** beside a server that needs sign-in. [1]

if your terminal has no local browser, use this version of the login command. [1]

```
codex mcp login <server-name> --no-browser
```

open the printed address in a browser and sign in. copy the entire address the browser sends you to and paste it back into the terminal. do this even if the final page fails to load. [1]

## why is my server listed but its tools are missing?

**look for the tool inside the chat where you need it.**

run `codex mcp list` at your regular terminal prompt to see configured servers. [1] inside a codex terminal chat, type `/mcp` to see the servers and tools available in that session. [2]

if the lists differ, narrow it down before adding the server again.

1. **the server appears in `codex mcp list` but is missing from `/mcp`.** enter `/mcp verbose` in the terminal chat for detailed server diagnostics. [2]
2. **it works in another project.** use `/pwd` to see the current folder. [2] then enter `/debug-config` to see which settings files are active and which take priority. [2]
3. **one tool is missing.** check both lists under the server's heading. if `enabled_tools` is set, only the tools it names can appear. [1] codex applies `disabled_tools` next, so a tool on both lists stays disabled. [1]

after the tool appears, ask for a small lookup whose answer you already know. for a ticket server, try a ticket you've already closed.

## how do i remove an mcp server from codex?

**if you might need the connection again, disable it and keep its settings.** [1]

set `enabled = false` under the server's existing heading in your configuration file. [1]

to delete the saved server definition, use its name in this command. [5]

```
codex mcp remove <name>
```

run `codex mcp list` again to see which entries remain. [1]

## can i still run codex as an mcp server?

**no. openai removed both the `codex mcp-server` command and the standalone `codex-mcp-server` program.** [4]

if an integration launches either one, migrate it before upgrading codex. [4] you can still use `codex mcp` to connect codex to external servers. [4]

the [codex app server](https://dusk.bot/guides/codex-app-server) command is experimental and unsupported for production workloads. [4] the server supports integrations that need conversation history, approvals or a stream of agent events. [4] it speaks its own json-rpc protocol. changing the launch command alone won't make an mcp client work with it. [4]

see also: [openclaw mcp](https://dusk.bot/guides/openclaw-mcp)

## questions

### does chatgpt web use my codex mcp settings?

no. chatgpt web doesn't read your local codex configuration files. open the **plugins** tab to find remote mcp tools. your workspace administrator can control which plugins and tools are available. [1]

### why hasn't codex started my local mcp server yet?

if codex already has a usable list of tools for an optional stdio server, it can wait until the first tool call to start the program. without that saved list, codex starts the server when the thread starts. [1]

### how long does codex wait for an mcp server?

the defaults are 10 seconds for startup (`startup_timeout_sec`) and 60 seconds per tool call (`tool_timeout_sec`). [1] for the initial tool list, optional servers get 1000 milliseconds by default. [1] set the top-level `mcp_optional_startup_grace_ms` to `0` to use each server's startup timeout instead. [1] required servers always use theirs. [1]

### is codex login the same as codex mcp login?

no. `codex login` signs you in to the codex cli. [2] use `codex mcp login <name>` to authorize a particular streamable http server that supports oauth. [2]

## sources

1. [openai on connecting codex to mcp servers](https://learn.chatgpt.com/docs/extend/mcp), checked 28 december 2026
2. [openai developer commands for codex](https://learn.chatgpt.com/docs/developer-commands), checked 29 december 2026
3. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
4. [openai on removing the codex mcp server](https://learn.chatgpt.com/docs/mcp-server), checked 29 december 2026
5. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026

## read next

- [**how to build an mcp server in node.js** one tool, one file, no build step.](https://dusk.bot/guides/how-to-build-an-mcp-server)
- [**how do i set up perplexity mcp?** bring search into your editor or tools into chat.](https://dusk.bot/guides/perplexity-mcp)
- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
