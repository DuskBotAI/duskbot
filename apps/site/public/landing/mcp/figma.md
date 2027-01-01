---
title: "Figma MCP server setup, seat limits and read-only access"
description: "Connect Figma MCP to Claude, Claude Code, Codex or Grok Build. See how many reads your seat gets and which tools can change your canvas."
url: https://dusk.bot/mcp/figma
---

# how to connect the figma mcp server and limit edits

figma hosts its official mcp server at `https://mcp.figma.com/mcp`. [1] sign in to figma with oauth and click **Allow access**. [21] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/figma#how-made)

only apps in figma’s catalog can connect. [1] these include claude, claude code, codex and cursor, now grok build. [2] [3] with write access, `use_figma` can edit or delete layers. [4]

## at a glance

| figma | official |
| --- | --- |
| who makes it [22] | figma |
| address [1] | `https://mcp.figma.com/mcp` |
| where it runs [23] | figma hosts it. you can connect without the desktop app |
| sign-in [21] | oauth with your figma account |
| what you need [1] | an app in the figma mcp catalog |
| read-only switch [8] | in codex, set enabled_tools to allow only read tools |
| cost [7] | canvas writes are free during beta. figma plans to charge by usage |

## connect figma

for handoff, use an account with **Can view** access to the design. [5] a frame link tells your app where to look. it doesn’t limit which files your account can reach. [1] [6]

in claude code, add these rules under `/permissions` → **Deny** for the manual setup. [18] they cover figma’s 19 listed write tools and all listed weave tools. [4] they also block `send_prompt`, which spends figma ai credits when figma make creates or changes code. [6]

```
mcp__figma__add_code_connect_map
mcp__figma__create_branch
mcp__figma__create_generative_plugin
mcp__figma__create_new_file
mcp__figma__create_shader
mcp__figma__generate_diagram
mcp__figma__generate_figma_design
mcp__figma__generate_image
mcp__figma__generate_vector_illustration
mcp__figma__html_to_figma
mcp__figma__save_file_version
mcp__figma__send_code_to_figma
mcp__figma__send_code_connect_mappings
mcp__figma__send_feedback
mcp__figma__send_prompt
mcp__figma__set_comment_resolved_state
mcp__figma__update_generative_plugin
mcp__figma__update_shader
mcp__figma__upload_assets
mcp__figma__use_figma
mcp__figma__weave_list_tools
mcp__figma__weave_get_tool_inputs
mcp__figma__weave_run_tool
mcp__figma__weave_upload_asset
mcp__figma__weave_get_tool_run_output
mcp__figma__weave_cancel_tool_run
mcp__figma__weave_find_model
mcp__figma__weave_run_model
mcp__figma__weave_get_model_run_output
```

these rules only cover the server named `figma`. open `/mcp` before prompting. if you also connected figma in claude, claude code imports it automatically. it hides duplicates with the same url. [18] [20]

using figma for government? follow the desktop steps below. figma’s fedramp audit excludes mcp services. check with your compliance team first. [14] [15]

**claude code**

run this in a terminal

```
claude mcp add --transport http figma https://mcp.figma.com/mcp
```

then open claude code, type `/mcp`, pick **figma** and sign in.

for canvas work, `claude plugin install figma@claude-plugins-official` bundles the server with figma’s skills. skip manual setup if you install it. [1] for the plugin, replace `mcp__figma__` in every deny rule with `mcp__plugin_figma_figma__`. [18] [20]

if `/mcp` shows an active claude.ai figma connector, disable it for this project or repeat the rules with its exact prefix, such as `mcp__claude_ai_Figma__`. [18] [20]

**claude, on the web and in the desktop app**

if the connectors page already lists figma and its tools cover your job, connect it there. for this exact address, press **+ add**, then **add custom connector**, and paste it.

server address

```
https://mcp.figma.com/mcp
```

claude reaches the server from anthropic's cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.

on web or desktop, find **Figma** in the [claude connectors](https://dusk.bot/guides/claude-connectors) directory and click **Connect** to keep your free plan’s custom connector slot available. [9] [10] for read-only handoff, open **Search and tools** and leave only `whoami`, `get_metadata`, `get_design_context` and `get_variable_defs` on for figma. [10] [4]

**codex**

run this in a terminal

```
codex mcp add figma --url https://mcp.figma.com/mcp
```

codex opens the sign-in by itself. if it doesn't, or to sign in again, run `codex mcp login figma`.

for read-only access on this connection, add `enabled_tools = ["whoami", "get_metadata", "get_design_context", "get_variable_defs"]` under `[mcp_servers.figma]` in `~/.codex/config.toml` before prompting. [4] [8]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "figma": {
      "url": "https://mcp.figma.com/mcp"
    }
  }
}
```

save the file, open **Customize** or **Tools & MCP**, click **Connect** next to figma and choose **Allow access**. [1] [11] keep the default approval prompts on and decline write tools. [4] [11]

**dusk bot, which we make**

figma’s catalog doesn’t list dusk bot, the app we make. use claude or codex for this connection. [1] [2]

on the remote server, ask your app to run figma’s `whoami` tool. compare the email, plan and seat with the team that owns your design. this call uses no reads. [4] [6]

on desktop, go straight to the `get_metadata` question below. [14]

see also: [figma](https://dusk.bot/integrations/figma), [github](https://dusk.bot/mcp/github)

## what it can read and change

signing in leaves the canvas alone. your app picks tools as you chat. automatic approval can let it change files without asking again. [4] [11]

|  | read | change |
| --- | --- | --- |
| frames [4] [12] | read layer names, dimensions and positions | create, resize or delete frames |
| design tokens [4] | list the variables and styles a frame uses | create color variables or change spacing |
| comments [4] | read replies without marking them as read | resolve or reopen threads you can manage |
| figjam [4] | read a diagram’s shapes and connections | add sticky notes or build a flowchart |

blocking `use_figma` alone leaves other writes available. these include `upload_assets`, `create_new_file`, `html_to_figma`, `generate_figma_design`, `save_file_version`, `set_comment_resolved_state` and `send_code_to_figma`. [4]

`generate_image` and `generate_vector_illustration` spend the destination file’s figma ai credits. [4] [6]

with a paid standalone weave account, `weave_run_tool` and `weave_run_model` spend weave credits. your agent asks you to confirm the cost first. [4] [7] you can’t undo `weave_cancel_tool_run`. [4]

your app can call `send_feedback` on its own. reports to figma identify the file and describe the task. deny or turn off `send_feedback` for private work. [4]

see also: [ai design agents](https://dusk.bot/guides/ai-design-agent)

## a safe first question

paste this into your ai app

```
call figma’s get_metadata once. what are this frame’s name, width and height? use no other tools. change nothing. [frame link]
```

right-click a small card frame and choose **Copy link to selection**. replace `[frame link]` above. [12]

compare the name in **Layers** and dimensions in the right sidebar’s **Properties** tab for viewers or **Design** tab for editors. [19] a list of pages suggests a missing or invalid node id. [4]

## how many reads does my seat get?

figma counts tool calls. one prompt can use several reads. [4] [6]

- starter users and anyone with a view or collab seat get up to 20 a month. [6]
- dev seats get up to 200 daily on professional, education and organization, or 600 on enterprise and government. [6] [7]
- full seats get up to 5,000 daily on professional and education, 7,500 on organization and 10,000 on enterprise and government. [6] [7]

## can i edit a shared design?

canvas writes require edit access on professional, education, organization or enterprise. dev seats can write in drafts. outside your drafts, you need a full seat. [7] [12]

use the `figma-use` skill on a duplicate first. canvas writes are free during beta. [12] [7]

in figma design, choose **Save to Version History** before edits. ask your app to run `save_file_version` afterward. [13] [4]

lost a layer? open the file name menu → **Show Version History**. choose **Duplicate** on an earlier version. copy the layer back to keep everyone’s later edits. drafts and starter files show up to 30 days of history. [13]

## when do i need the desktop server?

use it to work from your current selection without pasting links. you need a dev or full seat on professional, education, organization, government or enterprise. desktop can’t write to the canvas. [4] [14]

open a design in the figma desktop app. deselect everything and press `Shift D`. click **Enable desktop MCP server** in the right sidebar. keep the file open. [14]

for claude code, run this in your terminal, then restart claude code and open `/mcp`. [14]

```
claude mcp add --transport http figma-desktop http://127.0.0.1:3845/mcp
```

in other local clients, use `figma-desktop` with `http://127.0.0.1:3845/mcp` and keep `figma` for the remote server. [14] [17]

figma for government requires its own desktop app. it has no `whoami`, canvas writes or live ui capture with `generate_figma_design`. `add_code_connect_map` can still change component mappings. [15] [4]

## why did claude skip figma sign-in?

if your organization enabled claude auto-connect, matching accounts skip individual sign-in and consent. with okta cross app access, signing in through okta skips the separate figma login. [21] [6]

team and enterprise owners can block writes for everyone. open **Organization settings** → **Connectors** → **Figma** → **Tools** and set write and delete permissions to **Blocked**. [9]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| figma shows **Request access** [7] | your organization may require approval for the app or its new permissions. | click **Request access** or contact your figma admin. |
| your app can’t open the frame [6] [7] | you may have connected another figma account. | on remote, compare the `whoami` email with the account that opens the file. reconnect if they differ. |
| `use_figma` is missing [7] [17] | your app may have loaded the desktop server’s tools. | if you need canvas writes and your plan supports them, disable the desktop entry and restart your app. if you keep both servers, name the remote one in your prompt. |
| you asked for colors and got code [4] [7] | your app may have chosen `get_design_context`. | ask it to run `get_variable_defs` for the frame’s color variable names and values. |

see also: [when figma last had trouble](https://dusk.bot/status/figma)

## when a plain integration is simpler

want feedback on a card’s layout? right-click the frame, choose **Copy as PNG** and paste it into chat. you share only the image. [16]

## questions

### can i capture a running app on starter?

yes. claude code, codex and grok build support `generate_figma_design` on the remote server. you get editable layers without connections to your component libraries. [17]

### why do i keep getting react and tailwind?

`get_design_context` defaults to both. name your stack and component folder. for example, `build this card in vue using components from src/ui`. [4]

## sources

1. [figma: remote server setup and frame links](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/), checked 29 december 2026
2. [figma: mcp client catalog](https://www.figma.com/mcp-catalog/), checked 29 december 2026
3. [grok: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026
4. [figma: mcp tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/), checked 29 december 2026
5. [figma: sharing and file permissions](https://help.figma.com/hc/en-us/articles/1500007609322-Guide-to-sharing-and-permissions), checked 29 december 2026
6. [figma: mcp rate limits and access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/), checked 29 december 2026
7. [figma: mcp server questions and troubleshooting](https://help.figma.com/hc/en-us/articles/39252411778583-Figma-MCP-server-FAQs), checked 29 december 2026
8. [openai: codex mcp configuration and tool permissions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
9. [anthropic: connecting services to claude](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 29 december 2026
10. [anthropic: figma and interactive connectors](https://support.claude.com/en/articles/13454812-use-interactive-connectors-in-claude), checked 29 december 2026
11. [grok build: mcp tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
12. [figma: write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/), checked 29 december 2026
13. [figma: recover layers from version history](https://help.figma.com/hc/en-us/articles/360038006754-View-a-file-s-version-history), checked 29 december 2026
14. [figma: desktop server setup](https://developers.figma.com/docs/figma-mcp-server/local-server-installation/), checked 29 december 2026
15. [figma: mcp for government accounts](https://help.figma.com/hc/en-us/articles/44773643044759-Use-the-Figma-MCP-server-with-Figma-for-Government), checked 29 december 2026
16. [figma: copy a selection as png](https://help.figma.com/hc/en-us/articles/4409078832791-Copy-and-paste-objects), checked 29 december 2026
17. [figma: code to canvas and conflicting servers](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/), checked 29 december 2026
18. [anthropic: claude code permission rules for mcp tools](https://code.claude.com/docs/en/permissions.md), checked 29 december 2026
19. [figma: layers and properties in design files](https://help.figma.com/hc/en-us/articles/15297425105303-Explore-design-files), checked 29 december 2026
20. [anthropic: claude code plugin and connector precedence](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
21. [figma: mcp authorization](https://help.figma.com/hc/en-us/articles/41992841175959-Set-up-enterprise-managed-authorization-for-Figma-MCP), checked 29 december 2026
22. [figma: getting started with mcp](https://help.figma.com/hc/en-us/articles/32132100833559-Get-started-with-the-Figma-MCP-server), checked 29 december 2026
23. [figma: remote and desktop servers](https://developers.figma.com/docs/figma-mcp-server/), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to set up playwright mcp without saving logins** choose which logins the browser keeps.](https://dusk.bot/mcp/playwright)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
