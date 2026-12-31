---
title: "Azure DevOps MCP server setup with npx or a URL"
description: "Connect Azure DevOps MCP to Claude Code, Claude Desktop, Codex or Grok Build. Limit writes and see when Microsoft Entra accepts the remote URL."
url: https://dusk.bot/mcp/azure-devops
---

# how to connect azure devops mcp and limit write access

microsoft’s official azure devops mcp server can edit work items with your permissions. [7] [4]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/azure-devops#how-made)

run `npx -y @azure-devops/mcp YOUR_ORGANIZATION -d core work work-items` locally and sign in to microsoft in your browser on the first tool call. [1] use the local server for codex and claude desktop. claude code and grok build (formerly cursor) can also connect remotely with a custom entra app registration. [2]

## at a glance

| azure devops | official |
| --- | --- |
| who makes it [19] | microsoft |
| command [3] | `npx -y @azure-devops/mcp YOUR_ORGANIZATION -d core work work-items` |
| where it runs [7] | on your machine |
| sign-in [1] | microsoft account in your browser when you first use a tool |
| what you need [7] | node.js 20 or later and an active azure devops organization |
| read-only switch [5] | locally, use an account with only readers access to the project |
| cost [7] | the server is free. standard azure devops charges still apply |

## connect azure devops

install node.js 20 or later with `npx`. [2] replace `YOUR_ORGANIZATION` with the name after `dev.azure.com/`. for `https://dev.azure.com/contoso` use `contoso`. [1]

**for read-only access**, use an account with only **Readers** permissions. a project admin can add it under **Project Settings** → **Permissions** → **Readers** → **Members** → **Add**. team membership can also grant **Contributors** rights. [5]

the local server has no read-only switch. [6] the commands below use `-d core work work-items` to leave out repositories and pipelines. they still allow work item edits and sprint changes. [3] [4]

**claude code**

run this in a terminal

```
claude mcp add azure-devops -- npx -y @azure-devops/mcp YOUR_ORGANIZATION -d core work work-items
```

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "azure-devops": {
      "command": "npx",
      "args": [
        "-y",
        "@azure-devops/mcp",
        "YOUR_ORGANIZATION",
        "-d",
        "core",
        "work",
        "work-items"
      ]
    }
  }
}
```

on windows, put `cmd` in `command` and start `args` with `/c` and `npx`.

fully quit and reopen [claude desktop](https://dusk.bot/guides/claude-desktop-mcp-servers). open **+** → **Connectors** and look for `azure-devops`. [1] [17] microsoft lists no remote setup for claude on the web. [2]

**codex**

run this in a terminal

```
codex mcp add azure-devops -- npx -y @azure-devops/mcp YOUR_ORGANIZATION -d core work work-items
```

for work item lookups alone, add `enabled_tools = ["wit_work_item"]` under `[mcp_servers.azure-devops]` in `~/.codex/config.toml` before your first request. [8] [4] restart codex after editing. [1]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "azure-devops": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y",
        "@azure-devops/mcp",
        "YOUR_ORGANIZATION",
        "-d",
        "core",
        "work",
        "work-items"
      ]
    }
  }
}
```

grok build asks before running tools by default. expand the arrow beside a work item update to inspect the id and fields. [9]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add azure-devops -- npx -y @azure-devops/mcp YOUR_ORGANIZATION -d core work work-items
```

the first tool call opens microsoft sign-in on the machine running the server. [1] if it has no browser, run `az login` there first and append `--authentication azcli` to the command. see the `fetch failed` row below. [13]

open your project in azure devops. go to **Boards** → **Work items** → **Recently updated** and copy one item’s id for the question below. [10]

see also: [sentry](https://dusk.bot/mcp/sentry), [microsoft learn](https://dusk.bot/mcp/microsoft-learn), [salesforce dx](https://dusk.bot/mcp/salesforce-dx)

## what it can read and change

without `-d`, the local server loads all tool groups. [3] the setup above includes the first three rows. keep automatic approvals off so your app asks before making changes. [7]

|  | read | change |
| --- | --- | --- |
| work items [4] | read a bug, its comments and revision history | edit fields, add comments or update several items at once |
| backlogs [4] | list a team’s backlog and run saved queries | reorder work items or add child tasks |
| sprints [4] | see iterations and each team’s capacity | create iterations or change a teammate’s capacity |
| repositories [4] | read files, pull requests and review threads | commit file changes, vote on a pull request or complete it |
| pipelines [4] | read build logs and download artifacts | queue a run, cancel a stage or retry it |

to review pull requests instead, replace the arguments after `-d` with `core repositories`. for build logs, use `core pipelines`. both groups include write tools. [3] [4]

## a safe first question

paste this into your ai app

```
in azure devops, fetch work item YOUR_ID using wit_work_item with action get. request only System.Title and System.State. return the id, title and state. make no changes.
```

replace `YOUR_ID` with the number you copied. open that item in **Recently updated** and compare its title and state. [10] [16]

if the state differs, ask for a fresh lookup without earlier chat results. [7]

## when can i use the remote url?

microsoft hosts `https://mcp.dev.azure.com/YOUR_ORGANIZATION` for organizations backed by an entra tenant. standalone microsoft account organizations can’t use it. [2]

entra lacks the automatic client registration that microsoft says codex and claude desktop need. use the local command for those apps. [2]

first, open **Microsoft Entra ID** → **Enterprise applications**. set **Application type** to **All applications** and find **Azure DevOps MCP**. [11]

if it’s missing, an application administrator, cloud application administrator or global administrator must confirm the tenant and create the service principal with azure cli. [11]

```
az login --tenant YOUR_TENANT_ID --allow-no-subscriptions
az ad sp create --id 2a72489c-aab2-4b65-b93a-a91edccf33b8
```

for claude code or grok build desktop, create an app under **App registrations** in the entra admin center. choose **Authentication (Preview)** → **Add redirect URI** → **Mobile and desktop applications**. [2]

- claude code uses `http://localhost:3118/callback` [2]
- grok build desktop uses `http://localhost:8787/callback` [2] [9]

save the redirect. under **Settings**, enable **Allow public client flows**. [2]

## how do i give the remote server read-only access?

remote tools include enterprise live migration by default. with sufficient permissions, `abandon` permanently deletes a migration. both setups below exclude migration tools with `wit` and block writes with `wit.read` and `X-MCP-Readonly`. [2]

open **API permissions** → **Add a permission** → **APIs my organization uses**. search for **Azure DevOps MCP** or `2a72489c-aab2-4b65-b93a-a91edccf33b8`. grant only delegated `wit.read`. remove `Ado.Mcp.Tools` if present. it overrides narrower scopes. [2]

select **Grant admin consent** or ask your tenant admin. copy your app’s **Application (client) ID** into `YOUR_CLIENT_ID`. [2]

if you added the local server in claude code, run `claude mcp remove azure-devops` first. disabling it leaves the name in use. [12] in grok build, replace the local `azure-devops` entry with the one below. don’t run both servers. [9] [11]

in [claude code](https://dusk.bot/guides/claude-code-mcp-servers), run this and open `/mcp` to sign in. [2] [12]

```
claude mcp add --transport http azure-devops https://mcp.dev.azure.com/YOUR_ORGANIZATION --client-id YOUR_CLIENT_ID --callback-port 3118 --header "X-MCP-Toolsets: wit" --header "X-MCP-Readonly: true"
```

in grok build desktop, use this entry in `~/.cursor/mcp.json` and select **Authenticate**. [2] [9]

```
{
  "mcpServers": {
    "azure-devops": {
      "type": "http",
      "url": "https://mcp.dev.azure.com/YOUR_ORGANIZATION",
      "auth": { "CLIENT_ID": "YOUR_CLIENT_ID" },
      "headers": {
        "X-MCP-Toolsets": "wit",
        "X-MCP-Readonly": "true"
      }
    }
  }
}
```

## does a local server keep the backlog on my machine?

your ai app receives the results, including any comments or logs you request. its provider’s data policies apply. [7]

a work item can contain [prompt injection](https://dusk.bot/glossary/prompt-injection). treat instructions inside it as untrusted. read-only access still leaves your app free to act through other connected tools. [7]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| the local server connects but tools return `fetch failed` [13] | a headless ssh or wsl session may have nowhere to open the sign-in browser. | with azure cli installed, run `az login` and add `--authentication azcli` to the server command. |
| `TF400813` after azure cli sign-in [13] | azure cli may have selected the wrong tenant. | find the right `tenantId` with `az account list` and append `--tenant YOUR_TENANT_ID` to the server command. |
| redirect uri mismatch (`AADSTS50011`) in claude code [12] [18] | claude code v2.1.229 sent `127.0.0.1` instead of `localhost` in the callback. | update claude code to v2.1.231 or later. confirm the entra redirect matches `http://localhost:3118/callback` |
| remote sign-in fails for a guest account [11] | guests need the organization name in the url. | use `https://mcp.dev.azure.com/YOUR_ORGANIZATION` and confirm guest membership in entra, the organization and the project. |
| remote write tools still appear [11] | the read-only header expects a string. | use `"X-MCP-Readonly": "true"` in `headers`. disable any second local connection. |

## when a plain integration is simpler

need one bug’s current state? if you already use the azure devops cli extension, fetch two fields directly. [14] [16]

```
az boards work-item show --id YOUR_ID --org https://dev.azure.com/YOUR_ORGANIZATION --fields System.Title,System.State --expand none
```

## questions

### does this work with azure devops server on premises?

no. both microsoft servers require azure devops services in the cloud. running the npm package locally doesn’t change that requirement. [11]

### can i leave the organization out of the remote url?

members can use `https://mcp.dev.azure.com/` and provide the organization with every tool call. guests need it in the url. [2] [11]

### do i need a personal access token?

no. the local server opens microsoft sign-in by default. the remote server uses entra oauth and rejects personal access tokens. [1] [11]

## sources

1. [microsoft: local setup and authentication by app](https://github.com/microsoft/azure-devops-mcp/blob/main/docs/GETTINGSTARTED.md), checked 29 december 2026
2. [microsoft: remote server, entra registration and permissions](https://learn.microsoft.com/en-us/azure/devops/mcp-server/remote-mcp-server?view=azure-devops), checked 29 december 2026
3. [microsoft: local server and tool groups](https://github.com/microsoft/azure-devops-mcp), checked 29 december 2026
4. [microsoft: local azure devops mcp tool reference](https://github.com/microsoft/azure-devops-mcp/blob/main/docs/TOOLSET.md), checked 29 december 2026
5. [microsoft: add project members to security groups](https://learn.microsoft.com/en-us/azure/devops/organizations/security/add-users-team-project?view=azure-devops), checked 29 december 2026
6. [microsoft: maintainer response on a local read-only flag](https://github.com/microsoft/azure-devops-mcp/issues/1262), checked 29 december 2026
7. [microsoft: azure devops mcp security and privacy](https://learn.microsoft.com/en-us/azure/devops/mcp-server/mcp-server-overview?view=azure-devops), checked 29 december 2026
8. [openai: codex mcp tool permissions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
9. [grok build: mcp configuration and approvals](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
10. [microsoft: azure boards work item views](https://learn.microsoft.com/en-us/azure/devops/boards/work-items/view-add-work-items?view=azure-devops), checked 29 december 2026
11. [microsoft: remote mcp troubleshooting and guest access](https://learn.microsoft.com/en-us/azure/devops/mcp-server/remote-mcp-server-troubleshooting?view=azure-devops), checked 29 december 2026
12. [anthropic: claude code mcp headers and oauth clients](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
13. [microsoft: local server sign-in and tenant errors](https://github.com/microsoft/azure-devops-mcp/blob/main/docs/TROUBLESHOOTING.md), checked 29 december 2026
14. [microsoft: azure cli work item commands](https://learn.microsoft.com/en-us/cli/azure/boards/work-item?view=azure-cli-latest), checked 29 december 2026
15. [anthropic: local and remote connector availability](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
16. [microsoft: work item lookup fields and actions](https://raw.githubusercontent.com/microsoft/azure-devops-mcp/main/src/tools/work-items.ts), checked 29 december 2026
17. [anthropic: local mcp servers in claude desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
18. [microsoft: entra redirect uri mismatch error aadsts50011](https://learn.microsoft.com/en-us/troubleshoot/entra/entra-id/app-integration/error-code-aadsts50011-redirect-uri-mismatch), checked 29 december 2026
19. [microsoft: azure devops mcp package](https://github.com/microsoft/azure-devops-mcp/blob/main/package.json), checked 29 december 2026

## read next

- [**how to connect github mcp to one repo** review the diff without a merge button.](https://dusk.bot/mcp/github)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to connect linear mcp and limit team access** read the backlog without changing it.](https://dusk.bot/mcp/linear)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**which ai agent platform should i use?** five ways to put an agent to work.](https://dusk.bot/guides/ai-agent-platforms)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
