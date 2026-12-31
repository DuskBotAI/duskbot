---
title: "LinkedIn MCP server setup and account risks"
description: "Connect the community LinkedIn MCP server to Claude Desktop, Claude Code, Codex or Grok Build. Limit tools or export saved jobs without sharing a login."
url: https://dusk.bot/mcp/linkedin
---

# how to connect linkedin mcp and limit what it can do

linkedin’s official my profile mcp server requires an approved partner app and covers your own profile. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/linkedin#how-made)

for saved jobs and messages, daniel sticker’s community server runs with `uvx mcp-server-linkedin@latest` and reuses your browser session or opens a sign-in window. [1] linkedin may restrict your account for unauthorized automation, even if you only read. [2] for a shortlist, use the saved jobs export below. [13]

## at a glance

| linkedin | community made |
| --- | --- |
| who makes it [18] | daniel sticker |
| command [1] | `uvx mcp-server-linkedin@latest` |
| where it runs [1] | on your computer using your own browser session |
| sign-in [1] | reuses a local linkedin session or opens a browser for sign-in |
| what you need [1] | the maker recommends uv 0.4.0 or newer for the command |
| read-only switch [6] | in codex, use enabled_tools to allow only read tools |

## connect linkedin

**skip setup unless linkedin authorizes your use.** sticker’s server automates linkedin’s website through your account. [1] [2]

sticker’s claude code and grok build plugins and desktop bundle expose every write tool. since `4.33.0`, the server lets agents send invitations without your approval. your app may still ask. job dismissals are permanent. [5] [1]

on the first call that needs a login, those installs can copy linkedin cookies without asking which account. the server tries your most recently used live session first. the manual commands below use `--no-auto-import` to prevent that. [1]

sticker lists no server-wide read-only switch. the codex setup allows only `get_session_status` and `get_saved_jobs`. for the same shortlist without account access, use the export below. [6] [13]

install [uv](https://docs.astral.sh/uv/getting-started/installation/) for the commands or plugins. `@latest` updates automatically. claude desktop has a separate bundle. [1]

**claude code**

in [claude code](https://dusk.bot/guides/claude-code-mcp-servers), use the manual setup to prevent cookie imports. first merge these write restrictions into `.claude/settings.local.json` for this project. [7] [16]

block the current linkedin write tools

```
{
  "permissions": {
    "deny": [
      "mcp__linkedin__connect_with_person",
      "mcp__linkedin__send_message",
      "mcp__linkedin__reply_to_conversation",
      "mcp__linkedin__archive_conversation",
      "mcp__linkedin__save_job",
      "mcp__linkedin__unsave_job",
      "mcp__linkedin__archive_job",
      "mcp__linkedin__dismiss_job",
      "mcp__linkedin__search_jobs",
      "mcp__linkedin__submit_easy_apply"
    ]
  }
}
```

run in your project folder

```
claude mcp add linkedin --env UV_HTTP_TIMEOUT=300 -- uvx mcp-server-linkedin@latest --no-auto-import
```

open `/mcp` to find `linkedin`. these rules still allow other reads, including your inbox. review new tools after updates. [1] [16]

**claude, on the web and in the desktop app**

on team or enterprise, an owner may need to allow custom extensions. enterprise policy can block them. for two tools only, use the codex setup or the export. [8] [6]

in claude desktop, download the `.mcpb` file from [sticker’s latest release](https://github.com/stickerdaniel/linkedin-mcp-server/releases/latest) and open it to install. [1]

if nothing opens, go to **Settings** → **Desktop app** → **Manage** beside **Extensions** → **Advanced settings** → **Install Extension…** and select the file. [8]

for claude on the web, use the saved jobs export below. [8] [13]

**codex**

add this to `~/.codex/config.toml` before starting codex. skip the separate plugin so you have one linkedin connection. [1] [6]

allow session status and saved jobs only

```
[mcp_servers.linkedin]
command = "uvx"
args = ["mcp-server-linkedin@latest", "--no-auto-import"]
enabled_tools = ["get_session_status", "get_saved_jobs"]
default_tools_approval_mode = "prompt"
startup_timeout_sec = 120
tool_timeout_sec = 180

[mcp_servers.linkedin.env]
UV_HTTP_TIMEOUT = "300"
```

open `/mcp` to see the server. the first saved jobs request opens linkedin sign-in unless the server already has a session. [6] [1]

**cursor (now grok build)**

in grok build, merge this into `.cursor/mcp.json` for this project to prevent automatic cookie imports. use `~/.cursor/mcp.json` for every project. [9] [1]

start linkedin without importing browser cookies

```
{
  "mcpServers": {
    "linkedin": {
      "type": "stdio",
      "command": "uvx",
      "args": ["mcp-server-linkedin@latest", "--no-auto-import"],
      "env": {
        "UV_HTTP_TIMEOUT": "300"
      }
    }
  }
}
```

this config exposes every tool, including invitations, messages and applications. [1] keep tool approvals on. avoid **Auto-review**, which runs allowlisted tools immediately. approve only `get_session_status` and `get_saved_jobs` for the question below. [9]

expand the arrow beside each tool name to inspect its arguments. sign in through the browser if prompted. [9] [1]

the optional **Customize** → **LinkedIn MCP** → **Install** plugin includes sticker’s linkedin skill and imports browser cookies by default. [1]

**dusk bot, which we make**

in dusk bot, which we make, open **Connect apps** → **MCP servers** → **Add server**. this command prevents cookie imports but exposes every tool, including invitations and applications. use the export for read-only access. [1] [13]

the first download can exceed the 8-second startup limit. [1] [17] run `uvx mcp-server-linkedin@latest --help` once in a terminal first. if the test times out, choose **Try again**. [17]

enter as the server command

```
uvx mcp-server-linkedin@latest --no-auto-import
```

set `UV_HTTP_TIMEOUT` to `300` in the server environment. sign in through the browser if prompted. [1]

keep permission prompts on. a bot’s **Tools** → **Access** → **MCP servers** picks which whole servers that bot gets. individual approvals depend on your engine and approval mode. [17] for the question below, allow only `get_session_status` and `get_saved_jobs`. deny anything else. [1]

ask your app to run only `get_session_status`. it reports login and browser status without opening a browser. a fresh setup can show no saved login yet. [1]

see also: [linkedin](https://dusk.bot/integrations/linkedin), [gmail](https://dusk.bot/mcp/gmail)

## what it can read and change

startup prepares chromium. tools return page text to your ai app, including private messages if you allow inbox access. [1] [14]

|  | read | change |
| --- | --- | --- |
| job tracker [1] [5] | list saved roles and job ids | save, unsave or archive a job |
| job search [1] [5] | find openings by keyword and location | dismiss a job permanently |
| applications [1] | read prefilled **Easy Apply** answers | save answers and submit an application |
| inbox [1] | search conversations and read replies | archive a thread, send a message or reply |
| people [1] | read your own and other profiles, work history and suggested profiles | send or accept a connection request |
| companies [1] | find employees, recent posts and open jobs | no |
| feed and posts [1] | read your home feed and search posts by keyword | no |

sticker’s instructions still require approval of the recipient and text for messages and replies. [15]

## a safe first question

paste this into your ai app

```
use get_saved_jobs once. what’s the title and company of the first job in the results? if the list is empty, say so. use no other tools and make no changes.
```

find that pair under **Jobs** → **Job tracker** → **Saved**. if neither looks familiar, stop and confirm which account signed in. [10] [1]

one answer can involve reading up to 10 pages of saved jobs. [5]

## why can a job search change my results?

`search_jobs` can dismiss listings named in `dismiss_ids`. the server flags it as a write even when you omit that argument. [5]

you can’t undo a dismissal. leave this tool off if you only need your shortlist. [1]

## how do i disconnect my account?

`close_session` leaves your login intact. local apps can share that session. keep the cookies in `~/.linkedin-mcp/profile/` out of chat and git. [1]

remove the server from each app first. on linkedin, open **Me** → **Settings & Privacy** → **Sign in & security** → **Where you're signed in**. find the browser, choose **Sign out**, enter your password and select **End session**. [11]

with the default profile, clear the server’s stored login from a terminal. [1]

```
uvx mcp-server-linkedin@latest --logout
```

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| linkedin restricts your account for automated activity [12] | linkedin bans unauthorized browser automation. | disable the server. follow the suspension notice or contact linkedin for a review. |
| the first read reports setup in progress [1] | chromium may still be downloading or sign-in may be pending. | wait for setup or sign-in to finish before repeating the read. |
| `browser is busy` [1] | another local app has the shared browser. | let its call finish before trying again. |
| your saved jobs list stops early [5] [13] | the server reads up to 10 pages per tracker tab. | use linkedin’s saved jobs download for the remaining listings. |

## when a plain integration is simpler

on a computer, open **Me** → **Settings & Privacy** → **Data Privacy** → **How LinkedIn uses your data** → **Download your data**. choose **Saved Jobs** and click **Request archive**. [13]

keep only the rows you need. ask your app to group job titles by company and sort by date saved. the export includes posting links too. [13]

## questions

### can i post a job from claude?

yes, if you qualify for a free job post. in claude’s connector directory, choose **LinkedIn Hiring Pro** → **Connect**. sign in and approve job posting. [4]

linkedin waits for **Agree and post**. this official connector supports claude web and desktop. its sign-in excludes claude code. [4]

### who can use linkedin’s official my profile mcp server?

linkedin accepts approved partner apps only, even with a valid access token. the server reads your own profile and lets you approve changes to your experience. [3]

### does the claude desktop bundle update itself?

no. download and open the new `.mcpb` file for each release. the `uvx` setup with `@latest` picks up updates on restart. [5]

## sources

1. [daniel sticker: linkedin mcp installation, sessions and tools](https://github.com/stickerdaniel/linkedin-mcp-server), checked 29 december 2026
2. [linkedin: prohibited software and extensions](https://www.linkedin.com/help/linkedin/answer/a1341387), checked 29 december 2026
3. [linkedin: my profile mcp server and partner requirements](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/mcp/profile-agent/overview), checked 29 december 2026
4. [linkedin: hiring pro for claude](https://www.linkedin.com/help/linkedin/answer/a16664970), checked 29 december 2026
5. [daniel sticker: version 4.33.0 tools and updates](https://github.com/stickerdaniel/linkedin-mcp-server/releases/tag/v4.33.0), checked 29 december 2026
6. [openai: codex mcp configuration and tool approval](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
7. [anthropic: claude code permission rules and tool restrictions](https://code.claude.com/docs/en/permissions.md), checked 29 december 2026
8. [anthropic: local mcp servers and claude desktop extensions](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
9. [grok build: mcp tools and approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
10. [linkedin: manage jobs you saved](https://www.linkedin.com/help/linkedin/answer/a513247), checked 29 december 2026
11. [linkedin: review and end browser sessions](https://www.linkedin.com/help/linkedin/answer/a1342354), checked 29 december 2026
12. [linkedin: automated activity and account restrictions](https://www.linkedin.com/help/linkedin/answer/a1341543), checked 29 december 2026
13. [linkedin: download your data and saved jobs](https://www.linkedin.com/help/linkedin/answer/a1339364), checked 29 december 2026
14. [daniel sticker: linkedin tool results and page text](https://github.com/stickerdaniel/linkedin-mcp-server/blob/main/.github/CONTRIBUTING.md), checked 29 december 2026
15. [daniel sticker: approval rules for invitations and messages](https://github.com/stickerdaniel/linkedin-mcp-server/pull/1642), checked 29 december 2026
16. [anthropic: claude code local mcp servers and tool names](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
17. [dusk: command server startup limits and retries](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
18. [pypi: linkedin mcp server author](https://pypi.org/project/mcp-server-linkedin/), checked 29 december 2026

## read next

- [**how to connect salesforce mcp to your org** look up a deal without changing it.](https://dusk.bot/mcp/salesforce)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
