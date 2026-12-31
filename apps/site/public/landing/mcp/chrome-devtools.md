---
title: "Chrome DevTools MCP setup and privacy flags"
description: "Set up Chrome DevTools MCP in Claude Code, Claude Desktop, Codex or Grok Build. Use a temporary profile and turn off usage statistics and CrUX lookups."
url: https://dusk.bot/mcp/chrome-devtools
---

# how to set up chrome devtools mcp with a temporary profile

google’s official chrome devtools mcp server can read cookie headers, click buttons and run javascript. [21] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/chrome-devtools#how-made)

your app runs `npx -y chrome-devtools-mcp@latest` locally with no server sign-in. [16] [1] by default, chrome opens a separate window and reuses its mcp profile between runs. [3] `--isolated` creates a temporary profile and removes it when chrome closes. your saved mcp profile stays untouched. [5] [3]

## at a glance

| chrome devtools | official |
| --- | --- |
| who makes it [21] | google |
| command [16] | `npx -y chrome-devtools-mcp@latest` |
| where it runs [14] | locally on your computer |
| sign-in [1] | no sign-in for the server |
| what you need [22] | latest node.js lts, npm and current stable chrome |
| read-only switch [9] | in codex, use enabled_tools to allow only read-only tools |
| cost [21] | free to run locally under the bsd-3-clause license |

## connect chrome devtools

use the latest node.js lts, npm and current stable chrome. [22]

google collects tool success rates, timings and environment details by default. add `--no-usage-statistics` to opt out, even if you’ve disabled chrome metrics. [1]

performance tools may send trace urls to google for real-user data. `--no-performance-crux` stops those lookups. [1]

the command below adds two more flags. `--category-input=false` removes the input tools and `--no-javascript-evaluation` blocks direct script evaluation. page scripts still run. [4]

in codex, after you run the `codex mcp add` line below, open `~/.codex/config.toml` and look under `[mcp_servers.chrome-devtools]`. for the first question, add this line there. [9] [17]

```
enabled_tools = ["list_pages", "list_network_requests"]
```

if you need more tools, set `default_tools_approval_mode = "writes"` instead. codex asks before running tools that lack a read-only label. [9]

replace everything from `npx` onward in your setup line.

```
npx -y chrome-devtools-mcp@latest --isolated --no-usage-statistics --no-performance-crux --category-input=false --no-javascript-evaluation
```

for json, keep `npx` and replace the `args` array. [5]

```
["-y", "chrome-devtools-mcp@latest", "--isolated", "--no-usage-statistics", "--no-performance-crux", "--category-input=false", "--no-javascript-evaluation"]
```

**claude code**

run this in a terminal

```
claude mcp add chrome-devtools -- npx -y chrome-devtools-mcp@latest
```

google’s chrome devtools plugin includes the server. look for it in `/mcp` before adding another copy. [1] [11]

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx",
      "args": [
        "-y",
        "chrome-devtools-mcp@latest"
      ]
    }
  }
}
```

on windows, put `cmd` in `command` and start `args` with `/c` and `npx`.

**codex**

run this in a terminal

```
codex mcp add chrome-devtools -- npx -y chrome-devtools-mcp@latest
```

on windows 11, under `[mcp_servers.chrome-devtools]` in `~/.codex/config.toml`, set `command = "cmd"` and insert `"/c", "npx"` before `"-y"` in `args`. add `env = { SystemRoot="C:\\Windows", PROGRAMFILES="C:\\Program Files" }` and `startup_timeout_sec = 20` on separate lines. [16] [9]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "chrome-devtools": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y",
        "chrome-devtools-mcp@latest"
      ]
    }
  }
}
```

grok build asks by default. **Auto-review** runs allowlisted tools immediately and lets a classifier decide on the rest, so `click` or `fill_form` may run without asking. [10] [2]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add chrome-devtools -- npx -y chrome-devtools-mcp@latest
```

ask your app to run `list_pages` once. the first browser tool opens chrome. [1] [2]

press `Cmd+Option+J` on mac or `Ctrl+Shift+J` elsewhere. open **Network**, then load `https://developer.chrome.com/` in that tab. [7]

see also: [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers)

## what it can read and change

by default, the server offers these tools. if your app auto-approves `click`, it can press a site’s delete button without asking. [2] [10]

|  | read | change |
| --- | --- | --- |
| forms [2] | read field labels in a snapshot | fill fields, submit forms and upload files |
| network [2] | inspect cookie headers and response bodies | add request headers or simulate a slow connection |
| console [2] | read errors and stack traces | run javascript in the page |
| performance [2] | see what delayed the largest contentful paint | reload the page and save a trace to disk |

## a safe first question

paste this into your ai app

```
using only list_pages and list_network_requests, what status code did the main document in the developer.chrome.com tab return? give only the final code. don’t reload.
```

compare **Network** → **Doc** → **Status** for the row matching the address bar. [8] [15] if it’s missing, reload with **Network** open and ask again. [7]

## can i attach to a tab where i’m signed in?

your app gets all open windows in the profile, including cookies and signed-in accounts. with multiple active profiles, chrome picks its default. [3] [5]

in chrome 144+, open `chrome://inspect/#remote-debugging` and select **Allow remote debugging for this browser instance**. [5] [12] replace `--isolated` with `--autoConnect` and restart the server. click **Allow** when chrome asks. [5]

if a sandbox blocks `--autoConnect` in claude desktop, use a debugging port. [17] any app on your computer can control that browser. don’t browse sensitive sites while the port is open. [3]

these commands open a separate profile. it starts empty on first use. your usual tabs and logins stay in your everyday profile. sign in again only where needed. [3]

close chrome first. run the command for your system. [3]

**mac**

```
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --remote-debugging-port=9222 --user-data-dir=/tmp/chrome-profile-stable
```

**linux**

```
/usr/bin/google-chrome --remote-debugging-port=9222 --user-data-dir=/tmp/chrome-profile-stable
```

**windows command prompt**

```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="%TEMP%\chrome-profile-stable"
```

replace `--autoConnect` with `--browser-url=http://127.0.0.1:9222` in your server settings. [3]

## is slim mode read-only?

`--slim` keeps `navigate`, `screenshot` and `evaluate`. the last one can change pages with javascript. [6] `--no-javascript-evaluation` removes it. [4]

leave slim mode off for network requests and performance traces. [2] [6]

## chrome devtools mcp or playwright mcp?

for slow loads, ask chrome devtools to record a trace. `LCPBreakdown` shows where the time went before the largest contentful paint. [2]

if checkout fails only in firefox, use [playwright mcp](https://dusk.bot/mcp/playwright) with `--browser firefox`. it also supports `--browser webkit`. [13]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| `Target closed` on the first tool call [14] [3] | chrome couldn’t start. another session may hold the profile. | use current stable chrome. close the other mcp window or add `--isolated` for a separate profile. |
| windows 10 reports `MCP error -32000: Connection closed` [14] | your app may need a shell to launch npx. | set `command` to `cmd` and insert `"/c", "npx"` before `"-y"` in the `args` array. |
| `ProtocolError: Network.enable timed out` with `--autoConnect` [14] | the server couldn’t connect to chrome. | start chrome 144+ first. enable remote debugging, approve the prompt and disconnect other tools sharing that port. |
| `EPERM: operation not permitted` on mac with `--autoConnect` [14] [3] | macos may block access to chrome’s profile. | prefer `--isolated` for a fresh profile. to attach, open **System Settings** → **Privacy & Security** → **Files & Folders**. give the app that starts the server (your terminal, editor or claude desktop) access to **Google Chrome**. |

see also: [sentry](https://dusk.bot/mcp/sentry)

## when a plain integration is simpler

one failed request? select it in **Network** and open **Headers** → **General**. share the method, path and status. omit cookies and query strings. [8]

## questions

### why is the lighthouse performance score missing?

`lighthouse_audit` excludes performance. ask your app to run `performance_start_trace` on that tab instead. [2]

### does the server still contact npm after both opt-outs?

yes. `npx` looks up `@latest` at launch. `-y` skips the install prompt. [18] [19] pin `chrome-devtools-mcp@1.17.0` to keep the same release. [20]

set `CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS=1` in the server’s `env` to stop its separate periodic update checks. [1]

## sources

1. [google: chrome devtools mcp defaults and privacy](https://github.com/ChromeDevTools/chrome-devtools-mcp), checked 29 december 2026
2. [google: chrome devtools mcp tool reference](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md), checked 29 december 2026
3. [google: chrome profiles and running sessions](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/advanced-usage.md), checked 29 december 2026
4. [google: tool categories and script controls](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/configuration.md), checked 29 december 2026
5. [google: connecting to an existing chrome session](https://developer.chrome.com/docs/devtools/agents/get-started/configuration), checked 29 december 2026
6. [google: slim tool reference](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/slim-tool-reference.md), checked 29 december 2026
7. [google: inspect network activity](https://developer.chrome.com/docs/devtools/network/), checked 29 december 2026
8. [google: network panel filters and headers](https://developer.chrome.com/docs/devtools/network/reference), checked 29 december 2026
9. [openai: codex mcp tool limits](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
10. [grok build: mcp tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
11. [anthropic: managing servers in claude code](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
12. [chromium: remote debugging controls](https://chromium.googlesource.com/chromium/src/%2B/refs/heads/main/chrome/browser/resources/inspect/inspect.html), checked 29 december 2026
13. [microsoft: playwright mcp browser options](https://github.com/microsoft/playwright-mcp), checked 29 december 2026
14. [google: chrome devtools mcp troubleshooting](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/troubleshooting.md), checked 29 december 2026
15. [google: network request status output](https://raw.githubusercontent.com/ChromeDevTools/chrome-devtools-mcp/main/src/formatters/NetworkFormatter.ts), checked 29 december 2026
16. [google: codex setup on windows 11](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/client-configurations.md), checked 29 december 2026
17. [google: sandboxed clients and read-only tool labels](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/skills/troubleshooting/SKILL.md), checked 29 december 2026
18. [npm: registry lookups for package tags](https://raw.githubusercontent.com/npm/cli/latest/workspaces/libnpmexec/lib/index.js), checked 29 december 2026
19. [npm: npx installation prompts and caching](https://docs.npmjs.com/cli/v11/commands/npm-exec/), checked 29 december 2026
20. [google: chrome devtools mcp releases](https://github.com/ChromeDevTools/chrome-devtools-mcp/releases), checked 29 december 2026
21. [google: chrome devtools mcp package metadata](https://raw.githubusercontent.com/ChromeDevTools/chrome-devtools-mcp/main/package.json), checked 29 december 2026
22. [google: chrome devtools for agents prerequisites](https://developer.chrome.com/docs/devtools/agents/get-started.md.txt), checked 29 december 2026

## read next

- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how do i send a page from claude code to figma and back?** capture the page. build from the edited frame.](https://dusk.bot/guides/claude-code-to-figma)
- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
