---
title: "Connect Claude to Roblox Studio on Windows or Mac"
description: "Connect Claude Desktop or Claude Code through Quick connect, test it safely and fix connection problems. Includes the exact Windows and Mac JSON."
url: https://dusk.bot/guides/claude-roblox-studio
---

# how do i connect claude to roblox studio?

to connect claude to roblox studio you must be **18 or older**, and save a version first, because claude can change any place you can open. [20] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-roblox-studio#how-made)

in studio, open **Assistant** → **…** → **Manage MCP Servers**, turn on **Enable Studio as MCP server**, then enable **Claude Desktop** or **Claude Code** under **Quick connect**. [1] restart claude and look for the green indicator. [1]

## why won’t claude connect to roblox studio?

start with what you see in studio. a missing app and a missing connection have different fixes.

| what you see | what to do |
| --- | --- |
| claude isn’t in quick connect [1] | install the claude app you want to use, then close and reopen roblox studio. expand **Quick connect** again. [1] |
| no green light [1] | restart both studio and claude. if you set it up manually, make sure the server file exists at the path you entered. look for a missing comma or bracket in the json. [1] |
| two studio windows are open [1] | ask claude to list the windows with `list_roblox_studios`. use the place id to tell matching names apart when available. give local copies different names. [1] give claude the studio instance id for the window you want. get a fresh list after closing a place. [1] |
| the light is green but the tools are missing [15] [2] | in claude desktop, open **+** → **Connectors** below the chat box and look for the studio tools. [15] in claude code, open the `/mcp` panel and look for a failed connection or a server waiting for approval. [2] |

see also: [claude mcp](https://dusk.bot/guides/claude-mcp)

## which claude app do i need?

**start with desktop chat if you don’t want to pay.** as of 29 december 2026, claude’s free plan includes desktop chat, connectors and desktop extensions. anthropic doesn’t promise access to roblox studio by name. [9]

the free plan doesn’t include claude code, so choose **Claude Desktop** under **Quick connect**. [9] [1]

you must be **18 or older** to create or use a claude account. [20] if you’re younger, ask a parent to do the work themselves on their own account. or choose a tool that allows people your age.

you also need to be in a country where anthropic offers claude. [3]

install the latest roblox studio and your chosen claude app on the same computer. [1]

- [claude desktop](https://dusk.bot/guides/claude-desktop-download) needs windows 10 or later, or macos 13 ventura or later. [18]
- [claude code](https://dusk.bot/guides/install-claude-code) is included in every paid claude plan. it shares your usage allowance with chat. [9]

the studio server runs on your computer. [1] anthropic processes personal data on servers in the us and other countries. its individual plans list model training as opt-out. [8] [9]

anthropic excludes raw mcp results from model training, though code copied directly into a conversation can be included. [10] to opt out, open **Settings** → **Privacy** and turn off **Help Improve our AI models**. [11]

claude can send roblox a short report about a tool problem without asking first. it tells you when it does and will stop if you ask. [1]

## how do i save a copy before i connect?

**save a version of your place, then open a separate copy for the first job.** claude can open, read and change other places you have access to, even ones you’ve left closed. [1]

team create automatically saves to the cloud every four minutes. [16] closing the place keeps those changes. [1]

1. open your original place and choose **File** → **Save**. for a place opened from roblox, that creates a new version. for a local file, it writes back to that file. [1] if the place has never been saved, you must save it once yourself before claude can save it. [1]
2. choose **File** → **Download a Copy** or **Save to File**. give the copy a name you’ll recognise, such as `coin-test.rbxl`. [4]
3. close the original. open `coin-test.rbxl` from the studio start page. [1]

claude can write scripts, run luau and start a playtest. [1] luau can also delete objects in your game. [5] opening a copy doesn’t restrict which places claude can reach. [1]

if you see **Always allow**, avoid it for `execute_luau` and `multi_edit`. one runs code and the other can change or create scripts. [1]

avoid it for `save_place` and `upload_image` too. `save_place` saves without a studio confirmation window. it never publishes those changes to players. [1] `upload_image` sends images to roblox’s asset server. [1]

in desktop chat, choose **Allow once** if offered or decline the request. [17]

## where is quick connect in roblox studio?

**the mcp server comes with studio.** [1] you don’t need a separate plugin. only connect apps you trust. [1]

on a fresh install of claude code v2.1.283 or later, interactive terminal and vs code sessions start in auto mode. [6] claude code can take any action without asking, subject to background safety checks. that includes running `execute_luau`, `multi_edit` and `save_place` in studio. [6] [1]

1. click **Assistant** near the top right of studio. [7]
2. click **…** → **Manage MCP Servers**. turn on **Enable Studio as MCP server**. [1]
3. under **Assistant Settings** → **MCP Servers**, expand **Quick connect**. [1]
4. turn on **Claude Desktop** for the chat app or **Claude Code** for the coding client. studio supports both. [1]
5. quit and reopen the claude app you selected. [1]

in the claude code terminal, press **Shift + Tab** once from `auto mode on`. look for `manual mode on` before sending a prompt. [6]

see also: [what is mcp](https://dusk.bot/guides/what-is-mcp)

## how do i know claude can see my game?

**look for a green indicator under Enable Studio as MCP server.** the number beside it counts connected apps. [1]

if another app is already connected, watch whether the number goes up when you open claude. [1] send this in claude to ask for a read-only result. [1]

```
use get_studio_state to tell me whether roblox studio is in play mode. don’t start or stop a test, run code or change anything. if you can’t reach studio, say so.
```

compare the answer with what’s happening in studio. `get_studio_state` reads the current play state. starting or stopping a test takes a different tool. [1]

## what should i ask claude to do first?

**ask it to find one script on the copy and explain it before editing.** that gives you a script path you can look up yourself. [1]

if your game has collectible coins, try this on the copy. swap in its name and the feature you want to understand.

```
work only in the open copy called coin-test. if you can’t identify it, stop and tell me which places you see.

find the script that gives a player a coin when they touch it. show me its full path. explain what stops the same coin from paying twice. if nothing does, point to the lines that worry you.

don’t edit anything, run code or save. don’t send feedback to roblox.
```

once you recognise the script, ask for the smallest proposed change. read it before asking claude to apply it to the copy.

## where do i paste the roblox studio mcp json on windows or mac?

**use the config file only if quick connect fails.** the file you edit belongs to claude. the path inside the json points to the program roblox installed. [1]

on windows, try **Settings** → **Developer** → **Edit Config** in claude desktop first. the button creates the file if it’s missing. [12]

these are the claude desktop config files. [12]

- **windows** `%APPDATA%\Claude\claude_desktop_config.json` [12]
- **mac** `~/Library/Application Support/Claude/claude_desktop_config.json` [12]

if you don’t see that button on windows, paste `%APPDATA%\Claude` into the file explorer address bar and press **Enter**. open `claude_desktop_config.json` in notepad. if the file is missing, create it in that folder with the exact name above. make sure the filename ends in `.json` without an extra `.txt`.

for claude code, a project config goes in `.mcp.json` at the top of your project folder. claude code asks you to approve a new project server before first use. [2]

save a backup of your config first. if it’s empty, use the whole block for your computer. if `mcpServers` already exists, add only the `Roblox_Studio` entry inside it. put a comma between server entries. [1]

**windows** runs `mcp.bat` through `cmd.exe`. [1] keep the doubled backslashes inside the json, even though file explorer uses single ones.

```
{
  "mcpServers": {
    "Roblox_Studio": {
      "command": "cmd.exe",
      "args": ["/c", "%LOCALAPPDATA%\\Roblox\\mcp.bat"]
    }
  }
}
```

**mac** points to `StudioMCP` inside the roblox studio app. [1]

```
{
  "mcpServers": {
    "Roblox_Studio": {
      "command": "/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP"
    }
  }
}
```

save the config and restart claude. [1] repeat the play mode question before asking for an edit.

see also: [roblox outages, day by day](https://dusk.bot/status/roblox)

## what if claude runs out of messages halfway through?

**open Settings → Usage before changing your mcp setup.** a usage limit can stop the conversation even when studio is connected. [9]

as of 29 december 2026, claude’s free plan has a limit every 5 hours and another each week. there’s no fixed message count. [9]

you can wait for the [usage allowance to reset](https://dusk.bot/ai-plans/claude-limits) or upgrade. paid plans also offer usage credits at standard api rates. those cost extra. [9]

## questions

### can i connect roblox studio to claude in my browser?

the local mcp servers you set up in claude desktop aren’t available in the browser version of claude. [13] use claude desktop or claude code on the computer running studio. [1]

### do i need an anthropic api key for quick connect?

no. you can sign in to claude desktop with your claude account. [18] to sign in to claude code with a subscription, you need a paid plan (pro, max, ultra, team or enterprise). [19] [9]

if `ANTHROPIC_API_KEY` is set and you approve the key when claude code asks, it skips sign-in and bills usage to that key instead of your subscription. [19] [21]

roblox’s quick connect instructions don’t ask for an api key. you select your installed claude app in studio. neither of roblox’s json examples has a field for an anthropic key. [1]

### how do i get an earlier version of my roblox place back?

in studio, open **Window** → **Version History**. click **⋮** beside the version you want and choose **Open Local Copy**. inspect it before overwriting anything. [14] in the new session, choose **File** → **Save to Roblox As**, select the game and place to overwrite, then confirm. restoring creates a new version without publishing it to players. [14]

### where are the claude desktop mcp error logs?

on windows, look in `%LOCALAPPDATA%\Claude\logs` first. [15] if you can’t find the logs there, try `%APPDATA%\Claude\logs`. [12] on mac, open `~/Library/Logs/Claude`. start with `mcp.log` for connection problems. the `mcp-server-NAME.log` files contain errors from individual servers. [15]

## sources

1. [roblox creator hub on the studio mcp server, tools and connection settings](https://create.roblox.com/docs/studio/mcp), checked 29 december 2026
2. [anthropic on claude code mcp commands, installation scopes, status and approvals](https://code.claude.com/docs/en/mcp), checked 29 december 2026
3. [anthropic’s list of countries where claude is available](https://support.claude.com/en/articles/8461763-where-can-i-access-claude), checked 29 december 2026
4. [roblox creator hub on saving local copies of places](https://create.roblox.com/docs/projects/place-files), checked 29 december 2026
5. [roblox scripting tutorial on destroying objects with luau](https://create.roblox.com/docs/tutorials/fundamentals/coding-2/use-parameters-and-events), checked 29 december 2026
6. [anthropic on claude code’s starting permission mode and manual approvals](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
7. [roblox creator hub on where to find assistant in studio](https://create.roblox.com/docs/studio/overview), checked 29 december 2026
8. [anthropic’s privacy policy on data processing and international transfers](https://www.anthropic.com/legal/privacy), checked 29 december 2026
9. [anthropic’s individual plans and model training defaults](https://claude.com/pricing), checked 29 december 2026
10. [anthropic on model training and raw data from local mcp tools](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 29 december 2026
11. [anthropic on changing model improvement settings](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
12. [model context protocol guide to claude desktop config files on windows and mac](https://modelcontextprotocol.io/docs/develop/connect-local-servers), checked 29 december 2026
13. [anthropic on the difference between local mcp servers and web connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
14. [roblox creator hub on opening and restoring earlier place versions](https://create.roblox.com/docs/projects/version-history), checked 29 december 2026
15. [anthropic on checking local mcp connections and finding claude desktop logs](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
16. [roblox creator hub on team create, shared edits and live scripting](https://create.roblox.com/docs/projects/collaboration), checked 29 december 2026
17. [anthropic on approval settings for individual connector tools in chat and cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 29 december 2026
18. [anthropic on installing and signing in to claude desktop](https://support.claude.com/en/articles/10065433-install-claude-desktop), checked 29 december 2026
19. [anthropic on signing in to claude code with a claude subscription](https://code.claude.com/docs/en/quickstart), checked 29 december 2026
20. [claude help: minimum age requirement](https://support.claude.com/en/articles/13117299-minimum-age-requirement-access-restriction), checked 29 december 2026
21. [claude help: use claude code with your plan](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan), checked 31 december 2026

## read next

- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)
- [**what are the best claude skills to install?** four of these are already in claude.](https://dusk.bot/guides/best-claude-skills)
- [**do i need claude design or a claude design skill?** a canvas to edit or rules to reuse.](https://dusk.bot/guides/claude-design-skill)
- [**which claude scheduled tasks run with your laptop closed?** a local folder can keep a report waiting.](https://dusk.bot/guides/claude-scheduled-tasks)
- [**how do claude usage credits work?** set a cap before your next reply.](https://dusk.bot/guides/claude-usage-credits)
- [**how do i set up perplexity mcp?** bring search into your editor or tools into chat.](https://dusk.bot/guides/perplexity-mcp)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
