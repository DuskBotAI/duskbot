---
title: "Microsoft Learn MCP server setup without a sign-in"
description: "Connect the free Microsoft Learn MCP server to Claude Code, Claude, Codex or Grok Build. Check the connection with an Azure Functions lookup."
url: https://dusk.bot/mcp/microsoft-learn
---

# how to connect the microsoft learn mcp server

the official microsoft learn mcp server is free at `https://learn.microsoft.com/api/mcp`. [2] you don’t need a microsoft account or an api key. [1] it’s read-only.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/microsoft-learn#how-made)

all three tools search or fetch public docs and code samples. [2] it can tell you the default retry delay for an azure queue trigger. it can’t see what you set in your own function app.

## at a glance

| microsoft learn | official |
| --- | --- |
| who makes it [13] | microsoft |
| address [2] | `https://learn.microsoft.com/api/mcp` |
| where it runs [13] | microsoft hosts it on azure app service |
| sign-in [1] | no sign-in or api key |
| what you need [13] | an mcp app that supports streamable http |
| read-only switch [2] | no switch needed. all three tools only search or fetch content |
| cost [2] | free |

## connect microsoft learn

microsoft receives the search text or article url your app sends. [1] keep connection strings and customer names out of searches. for a failed queue trigger, start with the setting name `visibilityTimeout` instead of pasting the log.

**claude code**

using a claude.ai login? open `/mcp` first. if **Microsoft Learn** is already active, you can skip the install. [4]

in claude code, install microsoft’s plugin

```
/plugin install microsoft-docs@claude-plugins-official
```

restart claude code. the plugin includes the learn server and skills for docs, api references and creating skills. [1] [12]

want the server alone? skip the plugin and run this in your project folder instead. [4] [2]

terminal alternative without the extra skills

```
claude mcp add --transport http microsoft-learn https://learn.microsoft.com/api/mcp
```

**claude, on the web and in the desktop app**

if the connectors page already lists microsoft learn and its tools cover your job, connect it there. for this exact address, press **+ add**, then **add custom connector**, and paste it.

server address

```
https://learn.microsoft.com/api/mcp
```

claude reaches the server from anthropic's cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.

choose **Microsoft Learn** by microsoft. the listing uses this exact address. [3] if you add a [custom connector](https://dusk.bot/guides/claude-connectors), choose **No sign-in**. [5]

**codex**

run this in a terminal

```
codex mcp add microsoft-learn --url https://learn.microsoft.com/api/mcp
```

use the regular learn address for codex. the experimental `/openai-compatible` address targets openai deep research models. [1]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "microsoft-learn": {
      "url": "https://learn.microsoft.com/api/mcp"
    }
  }
}
```

grok build asks before running a tool by default. click the arrow beside its name to review the search text or article url before approving. [6] [1]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://learn.microsoft.com/api/mcp
```

look for a `microsoft_docs_fetch` call when you ask the first question below. a correct answer alone doesn’t tell you if your app used learn. [1]

see also: [context7](https://dusk.bot/mcp/context7), [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers)

## what it can read and change

your app discovers the available tools when it connects. it decides when to call them. none of microsoft’s current learn tools can change your azure resources or learn profile. [8] [2]

|  | read | change |
| --- | --- | --- |
| documentation [1] [13] | `microsoft_docs_search` finds relevant passages and links to the articles | no |
| full articles [1] | `microsoft_docs_fetch` reads a microsoft docs url and returns the article as markdown | no |
| code samples [1] | `microsoft_code_sample_search` finds examples with an optional programming language filter | no |

## a safe first question

paste this into your ai app

```
use microsoft_docs_fetch to read https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-storage-queue

what’s the default visibilityTimeout for a queue trigger? what value does the host.json example use? return both times with labels.
```

on learn, find `visibilityTimeout` under **host.json settings**. the **Default** column says `00:00:00`. the example above it sets `00:00:30`. [7]

if you get only 30 seconds, ask for the table row.

## which azure functions timeout did it find?

give learn the hosting plan and say what timed out. the default `functionTimeout` is 5 minutes on consumption and 30 minutes on flex consumption. [9]

an http trigger has 230 seconds to respond on either plan. ask for the footnote under **Function app timeout duration** before changing your settings. [9]

## can i get shorter search results?

microsoft offers an experimental option to cap each search response. for a 2,000-token limit, use this address when adding the server. [1] [8] put the address in quotes if you paste it into a terminal command. [4]

`https://learn.microsoft.com/api/mcp?maxTokenBudget=2000`

the cap can cut a passage short. ask your app to fetch the matching article when you need the rest. fetch still returns the whole article. [8]

## can it look up our azure devops work items?

learn can explain a work item field. it can’t read your sprint or pull requests. those belong to the separate [azure devops mcp server](https://dusk.bot/mcp/azure-devops). [2] [10]

for a field definition, learn is enough. the azure devops server uses your permissions to read and change your organization’s work items, wikis and pull requests. [10]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| opening the address in a browser gives `405 Method Not Allowed` [2] | the endpoint expects an mcp request over streamable http. | paste `https://learn.microsoft.com/api/mcp` into your app’s mcp settings. use a docs lookup to verify the connection. |
| the app answers without calling a learn tool [1] | the model can answer from memory even when learn is available. | ask it to use `microsoft_docs_search` and return the article link. for a known url, name `microsoft_docs_fetch` instead. |
| the search comes back empty [1] [7] | a broad description can miss the terminology microsoft uses. | replace `retry delay` with `azure functions queue trigger visibilityTimeout` and search again. |
| a tool call starts returning `400` or `404` [8] | your app may still have an old tool name or parameter list. | reconnect the server so your app requests the current tool list. retry the lookup. |

## when a plain integration is simpler

need one section from a known article? with node.js 22 or later, microsoft’s cli can fetch it without adding an mcp server. [11]

```
npx @microsoft/learn-cli fetch "https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-storage-queue" --section "host.json settings"
```

## questions

### how quickly do new docs show up?

microsoft updates the search index as content changes and refreshes the entire index daily. a newly published change can take time to appear. [2]

### does free access mean unlimited searches?

no. microsoft applies rate limits but gives no request count in its faq. [14] if you already have the article link, ask for one fetch instead of repeated searches.

### can i restrict learn to one sdk version?

the server has no general filter for that. include the package name and version in your question. ask for the api reference link so you can compare versions. [14]

code sample search has a separate language filter. you can ask for python examples without getting c# snippets. [1]

## sources

1. [microsoft: learn mcp tools, installation and troubleshooting](https://github.com/MicrosoftDocs/mcp), checked 29 december 2026
2. [microsoft: learn mcp server overview and limitations](https://learn.microsoft.com/en-us/training/support/mcp), checked 29 december 2026
3. [anthropic: microsoft learn marketplace listing](https://claude.com/marketplace/plugins/microsoft-learn), checked 29 december 2026
4. [anthropic: claude code mcp and claude.ai connectors](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
5. [anthropic: custom connectors and sign-in methods](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
6. [grok build: mcp tool approval and arguments](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
7. [microsoft: azure queue storage triggers and host.json defaults](https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-storage-queue), checked 29 december 2026
8. [microsoft: learn mcp tool discovery and token budgets](https://learn.microsoft.com/en-us/training/support/mcp-best-practices), checked 29 december 2026
9. [microsoft: azure functions hosting plans and timeout duration](https://learn.microsoft.com/en-us/azure/azure-functions/functions-scale#function-app-timeout-duration), checked 29 december 2026
10. [microsoft: azure devops mcp server and organization data](https://learn.microsoft.com/en-us/azure/devops/mcp-server/mcp-server-overview?view=azure-devops), checked 29 december 2026
11. [microsoft: learn cli requirements and section commands](https://github.com/MicrosoftDocs/mcp/blob/main/cli/README.md), checked 29 december 2026
12. [anthropic: microsoft docs plugin and included skills](https://claude.com/marketplace/plugins/microsoft-docs), checked 29 december 2026
13. [microsoft engineering: how the learn mcp server works](https://devblogs.microsoft.com/engineering-at-microsoft/how-we-built-the-microsoft-learn-mcp-server/), checked 29 december 2026
14. [microsoft: learn mcp filtering and rate limits](https://learn.microsoft.com/en-us/training/support/mcp-faq), checked 29 december 2026

## read next

- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)
- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
