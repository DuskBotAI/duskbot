---
title: "Playwright MCP server setup with an isolated profile"
description: "Connect Playwright MCP to Claude Code, Claude Desktop, Codex or Grok Build. Start with a fresh profile and see when the CLI is a better fit."
url: https://dusk.bot/mcp/playwright
---

# how to set up playwright mcp without saving logins

microsoft’s official playwright mcp server can submit forms and run code on your machine by default. [1] [19]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/playwright#how-made)

start it locally with `npx @playwright/mcp@latest --isolated --no-webmcp` without signing in to the server. [1] [15] you need node.js 20 or newer. [2] playwright keeps site logins by default. `--isolated` starts each session with a fresh profile. [3]

## at a glance

| playwright | official |
| --- | --- |
| who makes it [20] | microsoft |
| command [1] | `npx @playwright/mcp@latest --isolated --no-webmcp` |
| where it runs [21] | locally over stdio |
| sign-in [15] | none for the local server |
| what you need [2] | node.js 20 or newer |
| read-only switch [16] | none that the docs show |
| cost [22] | no license fee for the local server |

## connect playwright

run `node --version` first. update node.js if you see a version below 20. [2]

keep both flags in the setup below. `--isolated` starts a fresh profile. `--no-webmcp` hides tools that websites add. [2] [1] neither makes playwright read-only. keep tool approvals on and use a view-only test account. [16]

**claude code**

run this in a terminal

```
claude mcp add playwright -- npx @playwright/mcp@latest --isolated --no-webmcp
```

open `/permissions` and add `mcp__playwright__browser_run_code_unsafe` under **Deny** to block code execution through that tool. [7] [19]

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": [
        "@playwright/mcp@latest",
        "--isolated",
        "--no-webmcp"
      ]
    }
  }
}
```

on windows, put `cmd` in `command` and start `args` with `/c` and `npx`.

**codex**

run this in a terminal

```
codex mcp add playwright -- npx @playwright/mcp@latest --isolated --no-webmcp
```

for the first question, set `enabled_tools = ["browser_navigate", "browser_snapshot"]` under `[mcp_servers.playwright]` in `~/.codex/config.toml` to allow only those tools. [8] [2] before asking playwright to click, type or save a login, add the tools you need to `enabled_tools` or remove the list. [8]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "playwright": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "@playwright/mcp@latest",
        "--isolated",
        "--no-webmcp"
      ]
    }
  }
}
```

grok build asks before running mcp tools by default. expand the arrow beside `browser_navigate` to inspect the destination before approving. [9] [4]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add playwright -- npx @playwright/mcp@latest --isolated --no-webmcp
```

ask playwright to open `https://playwright.dev/` with `browser_navigate` and stop. expect a browser download on first use, then a visible window and a page snapshot. [4] [15]

see also: [chrome devtools](https://dusk.bot/mcp/chrome-devtools)

## what it can read and change

playwright lists no read-only switch. [16] if your app approves clicks automatically, playwright can click a site’s delete button without asking again. [2] [9]

|  | read | change |
| --- | --- | --- |
| page [1] [5] | read headings, links and button names from an accessibility snapshot | follow links and click buttons |
| forms [1] [13] | read field labels and checkbox states | fill fields, upload files and submit forms |
| tabs [14] | list tabs in the session | open, switch or close tabs |
| network [10] | inspect request and response headers and bodies | mock responses or simulate offline mode with `--caps=network` |

## a safe first question

paste this into your ai app

```
use only playwright mcp’s browser_snapshot on the open tab. which three browser engines appear below the main heading? list them in order without saving a file.
```

expect chromium, firefox and webkit, in that order. [6]

if the names differ, compare the last navigation result with the address in playwright’s window. [4]

## what does the browser remember?

each project gets its own profile by default. it keeps site logins, cookies and local storage on disk. [3]

`--isolated` keeps the profile in memory. closing the browser discards that session’s cookies and storage. it won’t undo a form submission. [2] [13]

## can i limit requests to one site?

playwright allows all origins by default. add `--allowed-origins=https://playwright.dev` to limit direct requests to the playwright site. for multiple origins, separate them with semicolons and quote the value in your shell. [2] [10]

`--blocked-origins` wins if an origin appears on both lists. redirects bypass both lists. don’t rely on these filters or `--isolated` as a security boundary. keep tool approvals on. [1] [10]

## why did a website add tools to my chat?

by default, playwright adds `webmcp_` to the names of tools the active tab offers. the site controls their descriptions and results. treat instructions there as possible [prompt injection](https://dusk.bot/glossary/prompt-injection). [1]

`--no-webmcp` hides those tools. playwright’s own click and code tools stay available. [1] [16]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| a second app can’t open the browser in the same project [1] [3] | only one browser can use a persistent profile at a time. | add `--isolated` to the second app’s arguments. to keep its logins, use `--user-data-dir` with a separate directory instead. |
| playwright can’t find a button after the page changes [5] | the old snapshot’s element reference may have expired. | ask for a fresh `browser_snapshot` and find the button’s new reference before retrying. |
| playwright refuses to open a local html file [2] [4] | it blocks `file://` navigation by default. | open the page through your project’s local web server. keep the workspace file limits in place. |
| an isolated headless session loses its login after an idle hour [1] [3] | playwright closes a headless browser it launched after an hour without tool calls. isolated sessions lose their cookies then. visible browsers have no default timeout. | sign in again. use `--storage-state` with the absolute path to a saved login or `--idle-timeout=0` to disable automatic closing. |

## when a plain integration is simpler

use playwright cli with skills when a coding agent keeps rerunning a checkout test. short commands leave more room for code and test output. choose mcp to explore an unfamiliar checkout one screen at a time. [11]

run `npm install -g @playwright/cli@latest` once. in your project, run `playwright-cli install --skills=claude` for claude code or `playwright-cli install --skills` to put the skill in your project’s `.agents/skills` folder. [11]

see also: [context7](https://dusk.bot/mcp/context7)

## questions

### can i use a chrome tab where i’m already signed in?

yes. the ai can act as you in shared tabs using your real logins. keep approvals on. share only the tabs it needs. avoid accounts where a wrong click could cost money or data. [1]

install the playwright extension in chrome or edge. replace `--isolated` with `--extension` in the command. on the first tool call, choose which tabs to share. the app also controls tabs it opens. [1]

### can i start an isolated session already signed in?

yes. add `auth-state.json` to your project’s `.gitignore` first. keep its contents out of chat. its cookies could let someone use your account. [12]

`--caps=storage` lets the ai read, change and delete cookies, local storage and session storage. those values can reach the chat. approve only `browser_storage_state` among the storage tools. [16] [17]

use the same absolute path inside your workspace for both steps. replace `/Users/you/project` with your project folder. relative filenames resolve from the workspace root when saving. [2] [17]

add `--caps=storage` and restart the server. sign in once in playwright’s window. ask playwright to run `browser_storage_state` with `{"filename":"/Users/you/project/auth-state.json"}`. [17]

immediately replace `--caps=storage` with `--storage-state=/Users/you/project/auth-state.json` and restart. keep `--isolated` on. [3]

## sources

1. [playwright: getting started with mcp](https://playwright.dev/docs/getting-started-mcp), checked 29 december 2026
2. [microsoft: playwright mcp tools and flags](https://github.com/microsoft/playwright-mcp), checked 29 december 2026
3. [playwright: browser profiles and state](https://playwright.dev/mcp/configuration/user-profile), checked 29 december 2026
4. [playwright: navigation](https://playwright.dev/mcp/tools/navigation), checked 29 december 2026
5. [playwright: snapshots and element references](https://playwright.dev/mcp/snapshots), checked 29 december 2026
6. [playwright: browser engines](https://playwright.dev/), checked 29 december 2026
7. [anthropic: claude code permission rules](https://code.claude.com/docs/en/permissions.md), checked 29 december 2026
8. [openai: codex mcp tool permissions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
9. [grok build: mcp tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
10. [playwright: network requests and origin limits](https://playwright.dev/mcp/tools/network-mocking), checked 29 december 2026
11. [microsoft: playwright cli with skills](https://github.com/microsoft/playwright-cli), checked 29 december 2026
12. [playwright: protecting saved authentication state](https://playwright.dev/docs/auth), checked 29 december 2026
13. [playwright: form controls and submission](https://playwright.dev/mcp/tools/forms), checked 29 december 2026
14. [playwright: managing browser tabs](https://playwright.dev/mcp/tools/tabs), checked 29 december 2026
15. [playwright: mcp installation](https://playwright.dev/mcp/installation), checked 29 december 2026
16. [playwright: storage capability and tools](https://playwright.dev/mcp/capabilities), checked 29 december 2026
17. [playwright: storage and authentication](https://playwright.dev/mcp/tools/storage), checked 29 december 2026
18. [dusk bot: custom mcp servers](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
19. [playwright: code execution](https://playwright.dev/mcp/tools/code-execution), checked 29 december 2026
20. [microsoft: playwright mcp package metadata](https://raw.githubusercontent.com/microsoft/playwright-mcp/main/package.json), checked 29 december 2026
21. [anthropic: mcp launch commands](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
22. [microsoft: playwright mcp license](https://raw.githubusercontent.com/microsoft/playwright-mcp/main/LICENSE), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i use claude code effectively?** make the test fail for the right reason.](https://dusk.bot/guides/claude-code-best-practices)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
