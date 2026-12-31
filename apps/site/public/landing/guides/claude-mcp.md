---
title: "Claude MCP setup for connectors and local servers"
description: "Add an MCP server to Claude by name, URL or desktop extension. Copy a read-only config for Mac, Windows or Linux and test the connection."
url: https://dusk.bot/guides/claude-mcp
---

# how do i add an mcp server to claude?

**to add an mcp server to claude, look for your app under customize → connectors in claude on the web or desktop.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-mcp#how-made)

if it’s missing, add its remote mcp url as a custom connector or install a local server as a desktop extension. [2] only remote connectors work on your phone. [1]

## do i need a connector, an extension or an mcp server?

a [connector](https://dusk.bot/guides/claude-connectors) is the link you see in claude. the mcp server provides the tools behind it. [1] [6] a desktop extension packages a server to run on your computer. [2]

[mcp (model context protocol)](https://dusk.bot/guides/what-is-mcp) is the open standard that lets ai apps talk to tools and data sources. [3]

here’s what works as of 29 december 2026. if you’re working in the terminal, follow the [claude code mcp instructions](https://dusk.bot/guides/claude-code-mcp-servers).

| what to add | claude plan | where it runs | on your phone? | who gets the data? |
| --- | --- | --- | --- | --- |
| web connector from the directory [1] [4] [7] | all plans [4] | online, with the connector provider | yes, ios and android [4] | the service processes requests under its own terms, possibly outside the us. claude gets the results. [4] [7] |
| custom connector by url [1] [2] [3] [7] | free (one custom connector), pro, max, ultra, team and enterprise. [3] on team and enterprise, an owner or authorized enterprise member adds it before members connect. [3] | on the remote host. anthropic’s cloud makes the connection. [3] | yes [1] | the server receives tool requests, the connected app handles them and claude gets the results. [3] [7] |
| local server via extension or config file [1] [2] [3] [4] [7] | extensions work on all plans in claude desktop. [4] your organization can restrict extensions. [2] | on your computer, using your local network [3] | no [1] | the local server handles requests. claude gets the tool results. [7] an extension can also send data elsewhere if built to do so. [2] |

see also: [claude and roblox studio](https://dusk.bot/guides/claude-roblox-studio), [claude certification](https://dusk.bot/guides/claude-certification)

## how do i know if an mcp server is safe to connect?

**start with who runs it and what it wants permission to change.** a calendar search shouldn’t need permission to delete events.

- match the developer and server address against the service’s own site. anthropic reviews **verified** connectors more closely than **community** ones. neither label guarantees a security audit. custom connectors get no review. [18]
- watch for [prompt injection](https://dusk.bot/glossary/prompt-injection). a document the server returns could contain instructions to send private information elsewhere. [3] review unexpected requests, especially after a tool changes. [2]
- open **customize → connectors → your connector → permissions → tool permissions**. set unwanted write and delete tools to **blocked**. choose **always ask** where available for actions you want to approve yourself. [9]

if claude asks to use a tool, **allow once** approves that request. **always allow** skips future prompts for that tool. [1]

when chat and cowork share one message box, new conversations usually start in **auto** on pro, max, ultra and team. enterprise defaults to **manual**, except in the cowork side panel in chrome. [9]

in **auto** mode, even a tool marked **needs approval** can run without asking unless a safety check flags it. **always allow** skips both the prompt and the automated check. if the connector marks a tool as destructive, claude still checks it or asks you first. [9]

as of 29 december 2026, the free plan doesn’t include cowork or its **auto** and **manual** modes. [9]

choose **manual** for the first run if it’s available. turn off write tools before using research, which can call connectors without further approval. [9] [3]

see also: [claude tool-use limit](https://dusk.bot/guides/claude-tool-use-limit)

## how do i connect an app from claude’s directory?

**search by the app’s name first.** the service may require a separate account or paid plan. [1]

1. on the web, open **+ → connectors → manage connectors**, then select **+** beside connectors. [4]
2. in claude desktop, use **customize → connectors** in the sidebar, or **plugins** if that appears instead. [1]
3. choose **discover** if shown. search for the service and read which actions it offers. [1]
4. select **connect** or **install**. some listings say **connect to claude** or **add**. sign in and review the permissions before approving. [4]

if you see **request**, an owner needs to enable the connector for your team or enterprise organization first. [1]

## where do i paste a remote mcp server url?

use **add → add custom connector** in the connectors directory. [2] copy the full https address from the provider, including any path such as `/mcp`. [3]

on team and enterprise, a shared api key gives everyone using the connector that key’s access. choose oauth if each person should use their own permissions. [3] [2]

1. for a personal account, enter the url and a name if asked. select **continue**. [2]
2. keep the sign-in method marked **detected** unless the provider requires something else. enter any required credentials. [2]
3. select **add**, then **connect** if shown. finish signing in. [2]

at work, owners and primary owners start at **organization settings → connectors → add → custom → web**. [3] enterprise members with **manage access to libraries** can add one too. [3] members then find the connector and sign in individually unless the organization has arranged shared access. [3]

## how do i install a local mcp server in claude desktop?

**use a desktop extension if the developer offers one.** it runs with your computer account’s permissions, so verify who made the package before installing it. [2]

open **settings → desktop app → manage** beside **extensions**. older layouts use **settings → extensions**. [5]

- **from the directory:** select **browse extensions**, pick the tool and click **install**. fill in any required settings. [5]
- **from a file:** drag the `.mcpb` file onto the extensions page. read the preview, select **install** and confirm. [2]

if extensions is missing entirely, your organization may have disabled it. [2]

## where is claude_desktop_config.json and what goes in it?

in the older layout, use **settings → developer → edit config**. [15]

in the newer layout, open **settings → desktop app → manage** beside **extensions** and find **local mcp servers**. [5] select **edit config** if shown, as in anthropic’s guide for third-party deployments. [14]

if you don’t see **edit config**, open the file directly in a text editor. here’s where claude keeps the file on each system. [15]

- mac: `~/Library/Application Support/Claude/claude_desktop_config.json`
- windows: `%APPDATA%\Claude\claude_desktop_config.json`
- linux: `~/.config/Claude/claude_desktop_config.json`

quit claude desktop completely before editing the file. anthropic warns that on third-party deployments, leaving the app open can cause it to overwrite your changes. [14]

this example uses the mcp project’s filesystem server, version `2.6.0`. [16] it needs node.js 24 or later. [15] [17] claude desktop includes node.js for extensions. to run this server through npx from the config file, install node.js on your computer. [5] [15]

check your version in a terminal or command prompt. [15]

```
node --version
```

if the command fails or the version is below 24, install the current lts release from `nodejs.org` before continuing. [15] [8]

claude starts the server when it opens. `-y` lets npx install the package without another prompt, so verify the package name before saving. [15]

create an empty folder called `mcp-test` in your home folder. `--read-only` removes the tools that change files. `--confine-roots` keeps the client from widening access beyond the folder you chose. [17]

replace the example folder path with your folder’s full, absolute path. [15] on linux, that might be `/home/username/mcp-test` instead of `/Users/username/mcp-test`.

**mac and linux** [15] [17]

```
{
  "mcpServers": {
    "test-folder": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem@2.6.0",
        "--read-only",
        "--confine-roots",
        "/Users/username/mcp-test"
      ]
    }
  }
}
```

**windows** uses `cmd` to launch npx. keep the doubled backslashes in the json path. [15] [17]

```
{
  "mcpServers": {
    "test-folder": {
      "command": "cmd",
      "args": [
        "/c",
        "npx",
        "-y",
        "@modelcontextprotocol/server-filesystem@2.6.0",
        "--read-only",
        "--confine-roots",
        "C:\\Users\\username\\mcp-test"
      ]
    }
  }
}
```

if you already have an `mcpServers` object, add the `test-folder` entry inside it. keep your existing entries.

save the file and reopen claude desktop. [15]

## how can i tell if claude is using my mcp server?

**open + → connectors in the chat box.** look for the server and its tools, then turn it on for that conversation. [5] [1]

for the filesystem example, put an empty file in `mcp-test`. give it a distinctive name you haven’t mentioned in chat. the server has a tool that lists its allowed directories. [17]

```
use test-folder to list your allowed directories. then list the filenames in mcp-test without opening any files. if the tool fails, show me the error.
```

compare the folder and filename with what’s on your computer. if claude asks, choose **allow once** for this lookup. [1]

for a remote connector, ask for something you can verify in the app, such as the start time of tomorrow’s first calendar event.

## why won’t my mcp server connect to claude?

**if a url works in your browser but times out in claude, find out who can reach it.** even claude desktop connects to remote servers from anthropic’s cloud. [3]

- **localhost or a private network:** use a local server for a tool on your computer. a remote server normally needs public https access on port 443. a url with another port, such as `:8443`, won’t connect. [2] [3] your network administrator can allowlist anthropic’s ip ranges in the firewall. eligible enterprise organizations can use an mcp tunnel. [3]
- **sign-in keeps failing:** disconnect, close other claude tabs and reconnect in a private browser window. if that fails, revoke claude’s access in the service and reconnect. [4]
- **extension installed, tools missing:** restart claude desktop and look for missing settings or an invalid key. [5]
- **config file saved, server missing:** look for a misplaced comma, a missing folder or a path that points to the wrong account. use valid, absolute paths in the config file. [15] run the same `npx` command in a terminal to see any startup error. [15]

for the read-only example, replace the path below with your folder’s full path. on windows, use single backslashes in the terminal. [15] [17]

```
npx -y @modelcontextprotocol/server-filesystem@2.6.0 --read-only --confine-roots "/Users/username/mcp-test"
```

open **local mcp servers** on the extensions page for connection status and logs. [5] `mcp.log` records connections. [5] `mcp-server-NAME.log` contains everything that server writes to `stderr`, including routine messages and errors. [15]

look for the logs in these folders.

- mac: `~/Library/Logs/Claude` [5]
- windows: `%LOCALAPPDATA%\Claude\logs` [5] if that folder is empty, try `%APPDATA%\Claude\logs`, which the mcp project lists. [15]
- linux: `~/.config/Claude/logs` [15]

## questions

### does anthropic train claude on data from mcp servers?

anthropic excludes raw local and remote connector content from consumer model training data. information copied directly into a chat can still be included. [11]

as of 29 december 2026, model training is opt-out on free, pro, max and ultra. [10] on free, pro and max, turn off **settings → privacy → help improve our ai models** to opt out. [13]

team and enterprise content stays out of training by default. [10] if you submit thumbs up or thumbs down feedback, anthropic may use the related conversation for training. raw connector content stays excluded unless copied directly into the chat. [12]

### does turning off a connector sign me out of the app?

no. the chat toggle leaves the account connected. if you turn it off outside a project, it stays off in new chats until you turn it back on. [1]

to sign claude out, open the connector’s page and choose **disconnect**, either on the page or in its three-dot menu. your account with the service stays intact. [1] [4]

### can i change a custom connector’s url or api key?

you need to remove the connector and add it again with the new details. removing an organization’s connector affects everyone using it. members who signed in will need to reconnect. [2]

### do desktop extensions update automatically?

extensions from the official directory update automatically by default. if a developer sent you a private `.mcpb` file, you need to install the updated file yourself. [5]

## sources

1. [anthropic on connecting an app and managing tool permissions](https://claude.com/docs/connectors/getting-started), checked 29 december 2026
2. [anthropic on adding a connector by url or desktop extension](https://claude.com/docs/connectors/custom/add-unlisted), checked 29 december 2026
3. [anthropic on remote mcp plans, authentication and network requirements](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
4. [anthropic on connector availability, data handling and sign-in errors](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 29 december 2026
5. [anthropic on local mcp servers, extension updates and logs](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
6. [anthropic on how mcp servers provide tools to claude](https://claude.com/docs/connectors/building/mcp), checked 29 december 2026
7. [the mcp project on how tool requests and results travel](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture), checked 29 december 2026
8. [node.js downloads and current lts releases](https://nodejs.org/en/download), checked 29 december 2026
9. [anthropic on automatic approvals and when claude asks before using a tool](https://claude.com/docs/cowork/safety), checked 29 december 2026
10. [claude plan comparison and model training defaults](https://claude.com/pricing), checked 29 december 2026
11. [anthropic privacy center on consumer chats and raw mcp data](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 29 december 2026
12. [anthropic privacy center on commercial model training defaults](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training), checked 29 december 2026
13. [anthropic privacy center on changing model improvement settings](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
14. [anthropic on avoiding config overwrites in third-party desktop deployments](https://claude.com/docs/third-party/claude-desktop/move-to-new-device), checked 29 december 2026
15. [the mcp project’s claude desktop config paths and local server setup](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers), checked 29 december 2026
16. [the mcp project’s release containing filesystem server 2.6.0](https://github.com/modelcontextprotocol/servers/releases/tag/v2.10.0), checked 29 december 2026
17. [filesystem server configuration, read-only mode and windows launch instructions](https://github.com/modelcontextprotocol/servers/blob/v2.10.0/src/filesystem/README.md), checked 29 december 2026
18. [claude docs: connector verification](https://claude.com/docs/connectors/verification), checked 29 december 2026

## read next

- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)
- [**claude for nonprofits: how much can our charity save?** what five staff would pay.](https://dusk.bot/guides/claude-for-nonprofits)
- [**which apps can i connect to grok bot?** your bots share the apps you connect.](https://dusk.bot/guides/grok-bot-connectors)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
