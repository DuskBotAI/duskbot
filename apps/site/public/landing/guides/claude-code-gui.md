---
title: "Claude Code GUI options for desktop, web and editors"
description: "Compare seven Claude Code interfaces by where the work runs. Open a folder, approve edits and move a terminal session into Claude Desktop."
url: https://dusk.bot/guides/claude-code-gui
---

# does claude code have a gui?

yes, use the `Code` tab in claude desktop for anthropic’s official claude code gui. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-gui#how-made)

select the first entry under `Local`, then click the folder button and choose `Open folder…`. [1] you can review each edit without installing node.js or the command-line tool. [1]

## which claude code gui should i use?

pick desktop for files on your computer, the vs code extension for edits beside your code, or the web for work that should continue with your laptop closed. [4] keep the command-line interface (cli) for scripts that call claude code. [4]

systems, features and releases as of 29 december 2026.

| gui and maker | where you open it | where the work runs | what changes from the terminal |
| --- | --- | --- | --- |
| claude desktop, `Code` tab (anthropic) [1] [2] [3] | macos 13+, windows 10+ or linux beta | your computer, wsl 2, an ssh server or the cloud | review edits and preview your app side by side. use the cli for scripts and agent teams |
| `claude.ai/code` (anthropic) [5] [6] [13] | web browser | a cloud machine, or your computer through remote control | cloud sessions lack `Manual` mode. a local session can ask before each edit |
| vs code extension (anthropic) [7] [8] | vs code 1.94.0+ on macos, windows or linux | your local project in the editor | review changes beside your files. the `!` shell shortcut needs the cli |
| jetbrains plugin (anthropic) [9] | intellij idea, pycharm and other supported editors on macos, windows or linux | the editor’s terminal | the editor shows the changes. you still need a separate cli installation |
| opcode (winfunc) [10] [11] [12] [13] | macos and linux downloads. windows 10 or 11 from source | your computer, through the installed cli | browse past sessions and checkpoints. v0.2.0 requests a bypass of most permission prompts |
| cloudcli ui, formerly called claude code ui (siteboon) [14] [15] | desktop or mobile browser | your computer, your server or cloudcli cloud | browse files and git changes. switch to the built-in shell for flags the chat leaves out |
| conductor (melty labs at meta) [16] [17] [33] | macos desktop app | your mac for local workspaces | each task gets its own workspace. closing the app ends local sessions |

see also: [claude code for ios](https://dusk.bot/guides/claude-code-ios-app), [claude code in cursor](https://dusk.bot/guides/claude-code-in-cursor)

## how do i open a folder and approve my first edit?

**choose a local folder and switch to `Manual` before you send your first message.** claude will ask before editing files or running commands. [2]

1. download claude from `claude.com/download` and sign in. open `Code` at the top of the sidebar. hover over the icons if you can’t see their names. [1] [2]
2. under the prompt box, select the first entry in `Local`. click the folder control beside it and choose `Open folder…`. [1]
3. open the mode selector or choose `+ > Permission mode > Manual`. desktop remembers a local mode choice per folder, though your personal or organization settings can change the starting mode. [2]

if the prompt box sits in the middle of the window, the controls come in a different order. choose `Open a folder` from the first menu, then `Runs on > Local` from the second. [2]

for a project with a `README.md` file, try this in the desktop prompt box.

```
read @README.md and fix the first spelling mistake. leave everything else alone.
```

read the proposed change before you approve it. after an edit, click the line counts in `Changes` to see the diff. hover over a line and click `+` to leave a comment. send your comments together with Cmd+Enter on mac or Ctrl+Enter on windows. [2]

## how do i open claude code desktop from the terminal?

**use `claude --desktop` for the folder and `/desktop` for the conversation you already have open.** the first goes in your shell. the second goes inside claude code. [2]

**open a project.** in your terminal, go to the project directory and run this. claude code added the flag in v2.1.285. [2] [19]

```
claude --desktop
```

**move a live conversation.** at the claude code prompt in your terminal, enter the following. with a claude subscription, claude code saves the session, opens it in desktop and exits the cli. [2]

```
/desktop
```

**reopen the last conversation.** with a claude subscription, run this in your project’s shell after closing the terminal session. [2]

```
claude --desktop --continue
```

**find an older conversation.** close it in the terminal first. in a local desktop session, type this in the prompt box. [2]

```
/resume
```

search by title, folder or branch. desktop continues the same conversation with its history. a session still running in another terminal or in the background won’t move. [2]

## why won’t the desktop command work?

**look at the version of claude code in your terminal.** desktop maintains its own copy. updating the app leaves your terminal installation alone. [2]

run this in your shell to see the cli version. [20]

```
claude --version
```

- **unknown flag.** [update claude code](https://dusk.bot/guides/update-claude-code) to v2.1.285 or later for `--desktop`. windows on arm64 needs v2.1.334 or later. [2]
- **linux.** both commands need claude code v2.1.335 or later and a graphical desktop. [2] they won’t open desktop from docker, an ssh connection or a background session. [2]
- **wsl.** open the windows desktop app and select your wsl 2 distribution. the handoff commands don’t work inside wsl. [1] [2]
- **console account or api key.** use v2.1.347 or later, or v2.1.339 with feature-flag fetching on. these sign-ins offer a copy or a new session. the commands don’t work through an llm gateway. [2]

if your shell can’t find `claude`, you can still open the app directly. [install the cli](https://dusk.bot/guides/install-claude-code) separately if you want the terminal commands. [1]

## can i use the claude code web ui with my laptop closed?

**yes, start a cloud session at `claude.ai/code`.** the work continues when you close your laptop. [5] it counts against your claude usage limits. anthropic doesn’t charge separately for the cloud machine. [5]

for a private github repository, connect github and give the claude github app access to that repository. the cloud session works on its own copy. a file you edited locally can still differ from the one claude reads there. [5]

cloud sessions need pro, max, ultra, team or an enterprise seat that includes claude code. organizations with custom roles can also require permission to start cloud sessions. [5]

**need the files exactly as they are on your laptop?** open the local session’s details panel and turn on `Environment > Remote Control`. sign in to the same account in your browser or [on your phone](https://dusk.bot/claude-code-from-your-phone). keep the computer awake and the session running. [2] [6]

remote control needs a claude subscription. on team and enterprise, an owner must enable it first. an api key won’t work. [6]

## which claude code extension should i install?

**choose anthropic’s vs code extension if you want a chat panel without a separate terminal installation.** the jetbrains plugin opens the cli inside your editor. [7] [9]

**vs code.** use version 1.94.0 or later. [7] look for anthropic’s `anthropic.claude-code` extension. open a file and click the orange claude icon at the top right. the [vs code setup guide](https://dusk.bot/guides/claude-code-vs-code) covers a missing icon or a panel that won’t open. [7] [8]

from claude code v2.1.283, new terminal and vs code conversations normally start in `Auto` when the model and your settings allow it. claude can edit files without asking. choose `Manual` to review them first. [13]

**jetbrains.** install the cli and anthropic’s plugin, then restart the editor. press Cmd+Esc on mac or Ctrl+Esc on windows and linux. if you get `Cannot launch Claude Code`, open `Settings > Tools > Claude Code [Beta] > Claude command` and enter the full path to the executable. [9]

## when is a third-party claude code gui worth installing?

**choose cloudcli for a browser interface you host yourself, or conductor for separate workspaces on a mac.** if you want to approve every edit, look closely at opcode’s launch settings first. [14] [16]

**opcode.** winfunc’s latest github release is v0.2.0, dated 31 august 2025. it uses the agpl v3 license. [11] [21] the release passes your prompt to claude code and requests a permission bypass for new, continued and resumed conversations. [12]

that can let commands change files without asking. claude code’s rewind can’t restore a file that only shell commands changed. [22] anthropic recommends an isolated machine without internet access for this mode. use desktop’s `Manual` mode for your working folder. [13] [2]

opcode v0.2.0 also includes posthog analytics. turn off `Settings > General > Enable Analytics` to disable collection. [23] [24]

**cloudcli ui.** the `siteboon/claudecodeui` repository uses agpl v3 or later with additional section 7 terms. [25] its latest release is v1.37.15, dated 27 december 2026. [26] the self-hosted interface costs nothing. bring your own ai account and node.js 22 or later. [14]

keep that login private. anyone using it can see the same projects and conversations and use the agent accounts on that machine. [27] changes to claude settings in the interface also affect your local cli. [14]

**conductor.** melty labs’ public release repository lists no license file or github releases. [28] [29] the maker’s terms give the mac app a proprietary license for personal or internal business use. [30] the latest entry in its mac changelog has 0.107.1 in the title. [31] [34]

in a [local conductor workspace](https://dusk.bot/guides/claude-code-conductor), your messages go straight to your model provider. conductor keeps local chat history on your mac and collects usage and crash data through posthog. [32]

conductor announced a shutdown of conductor cloud, then withdrew the notice. [18] [35] to move an existing cloud workspace to your mac, right-click it and choose `Transfer to local`. [18]

## questions

### is claude code free in the desktop app?

the free plan includes chat. for the `Code` tab with a claude subscription, you need pro, max, ultra, team or enterprise. [3] [claude chat and claude code](https://dusk.bot/vs/claude-vs-claude-code) do different jobs. signing in with a console account or api key has separate billing and setup requirements. [1] [7]

### why does the code tab show a 403 error?

sign out from the desktop app menu and sign back in. confirm that your subscription includes claude code. if the terminal works, quit desktop completely and reopen it. on a work account, ask an owner to look at the `Desktop` toggle under `Organization settings > Claude Code`. [2]

### does the desktop app read my existing project instructions?

yes. local sessions in desktop, the cli and the editor extensions read the same project settings, `CLAUDE.md` and `.mcp.json` files. [4] desktop also loads local servers from `claude_desktop_config.json`. the standalone cli doesn’t read that file automatically. [2]

### can i work on two changes to the same project at once?

yes. start separate sessions in the desktop sidebar and give each its own git worktree so the edits have separate working folders. [1] with a centered prompt box, select one local git repository, open `Runs on` and turn on `Worktree` at the bottom. [2]

## sources

1. [anthropic’s first session in claude desktop](https://code.claude.com/docs/en/desktop-quickstart), checked 29 december 2026
2. [claude desktop menus, permissions and terminal handoff](https://code.claude.com/docs/en/desktop), checked 29 december 2026
3. [claude desktop plans and operating system requirements](https://support.claude.com/en/articles/10065433-install-claude-desktop), checked 29 december 2026
4. [anthropic’s comparison of claude code interfaces](https://code.claude.com/docs/en/platforms), checked 29 december 2026
5. [claude code cloud sessions and github access](https://code.claude.com/docs/en/claude-code-on-the-web), checked 29 december 2026
6. [claude code remote control requirements](https://code.claude.com/docs/en/remote-control), checked 29 december 2026
7. [anthropic’s vs code extension and sign-in options](https://code.claude.com/docs/en/vs-code), checked 29 december 2026
8. [vs code extension settings and differences from the cli](https://code.claude.com/docs/en/vs-code-settings), checked 29 december 2026
9. [anthropic’s jetbrains plugin setup and shortcuts](https://code.claude.com/docs/en/jetbrains), checked 29 december 2026
10. [winfunc opcode features and build requirements](https://github.com/winfunc/opcode), checked 29 december 2026
11. [opcode releases and downloads](https://github.com/winfunc/opcode/releases), checked 29 december 2026
12. [how opcode v0.2.0 starts and resumes claude code](https://github.com/winfunc/opcode/blob/v0.2.0/src-tauri/src/commands/claude.rs#L840-L927), checked 29 december 2026
13. [claude code permission defaults and bypass risks](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
14. [siteboon’s cloudcli ui repository and self-hosting options](https://github.com/siteboon/claudecodeui), checked 29 december 2026
15. [cloudcli chat and shell controls](https://cloudcli.ai/docs/features/chat-interface), checked 29 december 2026
16. [conductor’s mac app and separate workspaces](https://www.conductor.build/docs), checked 29 december 2026
17. [where conductor runs local and cloud workspaces](https://www.conductor.build/docs/cloud), checked 29 december 2026
18. [conductor’s updated shutdown notice and workspace transfer instructions](https://www.conductor.build/announcement), checked 29 december 2026
19. [claude code releases adding desktop launch and goals](https://code.claude.com/docs/en/changelog), checked 29 december 2026
20. [finding the installed claude code cli version](https://code.claude.com/docs/en/quickstart), checked 29 december 2026
21. [opcode v0.2.0 license](https://github.com/winfunc/opcode/blob/v0.2.0/LICENSE), checked 29 december 2026
22. [which file changes claude code can rewind](https://code.claude.com/docs/en/checkpointing), checked 29 december 2026
23. [opcode v0.2.0 analytics setting](https://github.com/winfunc/opcode/blob/v0.2.0/src/components/Settings.tsx#L652-L694), checked 29 december 2026
24. [opcode v0.2.0 posthog consent and opt-out](https://github.com/winfunc/opcode/blob/v0.2.0/src/lib/analytics/index.ts), checked 29 december 2026
25. [cloudcli ui v1.37.15 license and additional terms](https://github.com/siteboon/claudecodeui/blob/v1.37.15/LICENSE), checked 29 december 2026
26. [siteboon’s cloudcli ui releases](https://github.com/siteboon/claudecodeui/releases), checked 29 december 2026
27. [cloudcli self-hosted account access](https://cloudcli.ai/docs/configuration/login-and-accounts), checked 29 december 2026
28. [melty labs’ public conductor release repository](https://github.com/meltylabs/conductor-releases), checked 29 december 2026
29. [conductor’s github release list](https://github.com/meltylabs/conductor-releases/releases), checked 29 december 2026
30. [conductor’s client software license](https://www.conductor.build/terms), checked 29 december 2026
31. [conductor’s current mac release notes](https://www.conductor.build/changelog), checked 29 december 2026
32. [conductor chat storage and analytics](https://www.conductor.build/docs/reference/privacy), checked 29 december 2026
33. [when local conductor sessions end](https://www.conductor.build/docs/cloud/faq), checked 29 december 2026
34. [conductor’s 0.107.1 mac changelog entry](https://www.conductor.build/changelog/0.107.1-claude-opus-5-6-and-sonnet-5-6), checked 29 december 2026
35. [conductor’s correction to its shutdown announcement](https://www.conductor.build/changelog/0.93.0-conductor-is-joining-meta), checked 29 december 2026

## read next

- [**what are the best cursor alternatives after the move to grok build?** which plan pays for the next edit?](https://dusk.bot/alternatives/cursor)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
