---
title: "Claude Code to Figma and back with editable layers"
description: "Turn a running web page into editable Figma layers, then build from a revised frame. Get both prompts, setup commands and call limits by seat."
url: https://dusk.bot/guides/claude-code-to-figma
---

# how do i send a page from claude code to figma and back?

connect claude code to figma’s remote mcp server and ask it to capture your running page as editable layers. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-to-figma#how-made)

to turn a frame back into code, right-click it in figma, choose `Copy link to selection` and ask claude to implement the linked design. [2] figma’s plugin includes the server settings and skills. [2]

## should i use figma’s remote or desktop mcp server?

use the remote server for both directions. it works with a page running on `localhost` and needs no figma desktop app. [13] [2] choose the desktop server if you want claude to read your current selection without a link. [3]

| what you want | figma server | what to give claude code |
| --- | --- | --- |
| a running page in a new draft [1] [3] | remote | the page address and a request to capture it with `generate_figma_design` |
| more screens in a team file [1] | remote | a link to a figma design file you can edit. ask for each screen in the same chat |
| one panel to paste yourself [1] | remote | ask for a clipboard capture, then click `Select element` in the browser |
| code for a specific frame [2] [3] | either | the frame link and the framework you want claude to use |
| code for the selected layer [2] [3] | desktop | select the layer in the figma app and ask claude to use the current selection |
| a frame built with library components [3] [4] | remote | the file link and the components to use with `use_figma` |
| layers from an html file [3] | remote | a self-contained document for `html_to_figma` with the styles and images inside |
| feedback on a particular frame [3] [13] | remote | the frame link and a request for unresolved threads with `get_comments` |

see also: [figma](https://dusk.bot/mcp/figma), [when figma last had trouble](https://dusk.bot/status/figma)

## how do i connect claude code to figma?

**install figma’s plugin or add the remote server by hand.** figma recommends the plugin because it includes skills that guide claude through each task. [2]

**plugin.** claude code added plugins in v2.0.12. [9] run the install command in your terminal. [2]

```
claude plugin install figma@claude-plugins-official
```

start claude code, or restart it if it’s open. type this at the claude code prompt. [2]

```
/plugin
```

1. press Enter, then Right to reach `Installed`.
2. highlight `figma` and press Enter twice to open the sign-in page.
3. choose `Allow access` in your browser. return to `Installed` and look for a connected `figma` server. [2]

**manual setup.** if you can’t install [claude code plugins](https://dusk.bot/guides/claude-code-plugins), run this in your project’s terminal. it adds the server without figma’s skills. [2]

```
claude mcp add --transport http figma https://mcp.figma.com/mcp
```

claude code added streamable http and oauth sign-in for remote mcp servers in v1.0.27. [9] the command defaults to [the current project](https://dusk.bot/guides/claude-code-mcp-servers). add `--scope user` before `--transport` to use it across your projects. [10]

start a new claude code session and type this at its prompt. [2]

```
/mcp
```

choose `figma` → `Authenticate`, then `Allow access` in the browser. look for `Authentication successful. Connected to figma` in claude code. [2]

## how do i capture a running page as editable figma layers?

**ask claude code to capture the page in a new figma design file.** figma takes the first capture as soon as the browser window opens. [1] use sample data before you start, especially for a shared file.

if you’re [building a website with claude code](https://dusk.bot/guides/claude-code-websites), replace `/cart` with your page path. type this in claude code. [1]

```
start the app locally and open /cart. use the remote figma server’s generate_figma_design tool to capture the page in a new figma design file in my drafts.
```

if the app already runs, give claude its address and skip the startup request. claude adds the capture script and opens the browser. choose the team if claude asks. [1]

- open the delivery options in the cart. click `Entire screen` in the browser toolbar to capture that state. [1]
- for the delivery panel alone, click `Select element`, then click the panel. [1]
- click `Open file` to see the frames. if you chose the clipboard, paste into a file you can edit. [1]

duplicate the frame with delivery options open. in the copy, move the delivery estimate next to the shipping price. keep the original beside it for comparison. [1]

if you get a code layer instead, ask for `generate_figma_design`. the similarly named `send_code_to_figma` uploads an archive of your project and creates a code layer or a figma make file. [3]

## what does the capture keep from my design system?

**you can edit the text and move layers, but figma won’t automatically link them to library components or styles.** the captured button can look right and still be plain layers. [1] [8]

figma can match color, number and string variables. if you use a published library, add it to the destination file before capture. adding a published library requires a paid plan. [1] [8]

if a color doesn’t match, capture from your development server. a production build can shorten css variable names. figma looks for a match in the variable’s code syntax first, then its name. [8]

for a button from your library, ask claude to use `use_figma` on a copy. that tool changes the file directly. it needs edit access on professional, education, organization or enterprise. [4]

## how do i turn the edited figma frame back into code?

**right-click the revised frame in figma design and choose `Copy link to selection`.** the link contains the `node-id` that tells claude which copy to read. [2] [11]

paste the link in place of `[frame link]` at the claude code prompt. name your framework and component folder so claude knows what to reuse. [3]

```
use figma’s get_design_context on [frame link]. implement the delivery panel on /cart in vue. reuse the components in src/components/ui. put the delivery estimate beside the price. leave the shipping calculation alone.
```

figma gives claude the layout and component details. claude writes the code. [6] open the cart again and compare the panel with the edited frame. change the delivery option and make sure the price still updates.

if claude misses part of a large frame, copy a link to the panel alone. or ask for `get_metadata` first so claude can find the panel’s id before reading its details. [3]

## which figma plans work and how many calls do i get?

**figma counts calls that read designs.** the capture tool `generate_figma_design` doesn’t use that allowance. [3] neither does `whoami`. [5]

code to canvas supports starter, professional, education, organization and enterprise. [1] you need file access to read a frame and edit access to capture into an existing file. [7] [1] on paid plans, editing a figma design file outside your drafts requires a full seat. [7]

these are figma’s read limits as of 29 december 2026. [5]

- **starter** gets up to 20 read calls a month. view and collab seats have the same monthly limit. [6] [5]
- **dev** gets up to 200 calls a day on professional, education or organization. enterprise allows up to 600 a day. [5]
- **full** gets up to 5,000 calls a day on professional or education, 7,500 on organization and 10,000 on enterprise. [5]
- **figma for government** allows up to 600 calls a day for dev and 10,000 for full. [6] it supports only the desktop server, so you can read frames but can’t capture a running page. [12]

## why is the figma capture tool missing in claude code?

**look for a second figma server.** claude code can connect to the desktop server and never load `generate_figma_design`. [1] list the servers from your project’s terminal. [10]

```
claude mcp list
```

- **only `http://127.0.0.1:3845/mcp` appears.** that’s the desktop server. add the remote server at `https://mcp.figma.com/mcp` for capture. [1]
- **both addresses appear.** in claude code, open `/mcp`, select the desktop server and choose `Disable`. this keeps its settings and disables it only for this project. [14] the capture tool can go missing again in another project with both servers. [1] [14]
- **`Needs authentication` appears.** select `Authenticate` in the server’s `/mcp` menu. if the browser stays closed, open the sign-in link from the terminal yourself. [10]

if you need both, give them distinct names and name the remote server in your capture prompt. [1]

if both addresses appear, figma’s main fix is to remove the desktop entry. [1] this deletes its saved configuration. you can add it again later. [10] in your project’s terminal, replace `figma-desktop` with the name listed for `http://127.0.0.1:3845/mcp` if it differs. [1] [10]

```
claude mcp remove figma-desktop
```

restart claude code after changing the server setup. [1] if the remote server connects but denies file access, type this in claude code. [7]

```
use the figma mcp server’s whoami tool. show my email, plans and seat on each plan.
```

compare the email with the account that can open the file. sign in again if they differ. on organization or enterprise, choose `Request access` if figma asks for admin approval. [6] [7]

see also: [best claude code mcp servers](https://dusk.bot/guides/best-mcp-servers-for-claude-code)

## questions

### how do i use the frame i selected in the figma desktop app?

use the desktop server with a dev or full seat on professional, education, organization, government or enterprise. [12] open a design file and deselect everything. press Shift+D for `Dev Mode`. in the right sidebar, choose `MCP server` → `Enable desktop MCP server`. [12]

in your project’s terminal, run the desktop setup command. [12]

```
claude mcp add --transport http figma-desktop http://127.0.0.1:3845/mcp
```

restart claude code. keep figma open, select the frame and ask claude to implement the current selection using `figma-desktop`. [12] [3]

### why did claude create a new file instead of using my figma link?

if the capture link points somewhere other than a figma design file, claude creates a new file. [1] look for `/design/` in the address. `/proto/` opens a prototype and `/board/` opens figjam. [11] copy the design file address and confirm you can edit the file before capturing again. [1]

### why did i get react and tailwind for a vue project?

`get_design_context` uses react and tailwind by default. ask claude code to translate the design into vue and point to an existing component it should follow. [3] [6]

### can claude code read comments on the edited frame?

yes. the remote server needs `Can view` access or higher. [13] give claude the frame link and ask for unresolved comments with `get_comments`. reading them leaves their read status alone. [3] for a bot that reads comments and components, see the [figma integration](https://dusk.bot/integrations/figma).

## sources

1. [figma code to canvas, capture controls and missing tools](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/), checked 29 december 2026
2. [figma plugin installation and sign-in for claude code](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/), checked 29 december 2026
3. [figma mcp tools and example prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/), checked 29 december 2026
4. [writing to the figma canvas with existing components](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/), checked 29 december 2026
5. [figma mcp call limits by plan and seat](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/), checked 29 december 2026
6. [figma mcp permissions, government limits and troubleshooting](https://help.figma.com/hc/en-us/articles/39252411778583-Figma-MCP-server-FAQs), checked 29 december 2026
7. [figma account verification and file access requirements](https://help.figma.com/hc/en-us/articles/32132100833559-Get-started-with-the-Figma-MCP-server), checked 29 december 2026
8. [how figma matches variables and handles captured layers](https://help.figma.com/hc/en-us/articles/40826832449303-Turn-coded-screens-into-editable-design-layers), checked 29 december 2026
9. [claude code changelog for plugins and remote mcp support](https://code.claude.com/docs/en/changelog), checked 29 december 2026
10. [claude code mcp setup, scopes and connection status](https://code.claude.com/docs/en/mcp-quickstart), checked 29 december 2026
11. [figma file addresses and selected layer ids](https://help.figma.com/hc/en-us/articles/1500005554982-Guide-to-files-and-folders), checked 29 december 2026
12. [figma desktop server setup and government restrictions](https://developers.figma.com/docs/figma-mcp-server/local-server-installation/), checked 29 december 2026
13. [figma mcp support for localhost and comment access](https://developers.figma.com/docs/figma-mcp-server/), checked 29 december 2026
14. [disabling a claude code mcp server without removing it](https://code.claude.com/docs/en/mcp), checked 29 december 2026

## read next

- [**how to build an mcp server in node.js** one tool, one file, no build step.](https://dusk.bot/guides/how-to-build-an-mcp-server)
- [**how do i set up notebooklm mcp in claude code?** add sources straight from claude code.](https://dusk.bot/guides/notebooklm-mcp)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
