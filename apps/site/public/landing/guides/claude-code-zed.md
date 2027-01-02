---
title: "Claude Code in Zed: agent panel or terminal?"
description: "Set up Claude Agent in Zed or run Claude Code in a terminal thread. See which account pays, how to review edits and how to fix missing commands."
url: https://dusk.bot/guides/claude-code-zed
---

# how do i use claude code in zed?

install **claude agent** from zed’s acp registry and choose **agent panel → + → claude agent**. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-zed#how-made)

for claude code’s command line, choose **+ → terminal** in the same panel and run `claude`. [3] [4] both can use your claude pro or max plan where supported. an api key uses separate billing. [8] [10]

## should i use claude agent or a terminal thread in zed?

pick claude agent to follow edits across files and review them together. [5] [6] pick a terminal thread to keep claude code’s command menus and keyboard shortcuts. [3] [11]

before you start a claude agent thread, read the project’s `.claude/settings.json` and `.claude/settings.local.json` files. the adapter skips claude code’s workspace trust dialog. hooks in those files can run commands when you start a session. [5]

| what matters | claude agent in the panel | claude code in a terminal thread |
| --- | --- | --- |
| first install [1] [3] [7] | install claude agent from the acp registry | install claude code where your shell runs |
| what runs [3] [5] | an adapter connects the claude agent sdk to zed | the claude command-line program runs directly |
| where to sign in [1] [7] | use `/login` in the claude agent thread | follow the browser prompt on first launch |
| which account pays [7] [8] [9] [10] | your claude plan where supported, or the account behind your api key | your claude subscription or the api account you select |
| reviewing edits [5] [6] [11] | open `Review Changes` and accept or reject individual changes | use `/diff` to inspect changes in your working tree |
| project instructions [1] [3] | claude agent can read `CLAUDE.md` directly. zed skills don’t carry over as skills | claude code uses its own skills and instruction files |
| mcp tools [1] [3] [5] | zed can pass servers to the adapter alongside claude’s own servers | claude code uses its own mcp settings. zed’s settings don’t carry over automatically |
| finding an old chat [1] [3] [4] | look in zed’s thread history or import sessions from the agent | closing the terminal skips zed’s archive. use `claude --resume` to find a saved session |

see also: [best terminal for claude code](https://dusk.bot/guides/best-terminal-for-claude-code)

## how do i start my first claude agent thread in zed?

**install claude agent from the acp registry, then select it in the new-thread menu.** [1]

1. open zed’s command palette with Cmd+Shift+P on mac or Ctrl+Shift+P on windows and linux. [12]
2. run `zed: acp registry` and install **claude agent**. [1] the longer route is `agent: open settings` → **external agents → add agent → install from registry**. [1]
3. open the agent panel with Cmd+? on mac or Ctrl+? on windows and linux. click **+** at the top right and choose **claude agent**. [2]
4. choose how to pay before sending a prompt. an api key can spend credits from its claude console account. [10] type this in the new claude agent thread. [1]

```
/login
```

choose claude code sign-in where available to use your plan, or enter an anthropic api key. [1]

for a first question, type `@` and select a file in your project. [5] [6] for example, if you picked `login.ts`, ask where the login timeout comes from and tell claude to leave the file unchanged.

## can i use my claude subscription without paying zed?

**yes. zed charges nothing for external agents.** claude pro and max subscribers can use claude agent or the claude code terminal where subscription sign-in works. [1] [8]

as of 29 december 2026, anthropic still counts agent sdk requests against your subscription limits when you sign in with your plan. [9]

an api key changes the bill. eligible max, ultra and team subscribers can claim monthly api credits through a linked console organization. those credits cover agent sdk requests with that organization’s key. they exclude interactive claude code in the terminal. [9] [25]

if you already entered a key under **zed agent**, claude agent can still ask you to sign in. zed agent’s key doesn’t carry over automatically. [1] compare [claude subscription and api costs](https://dusk.bot/guides/claude-subscription-vs-api) before choosing a key.

in the terminal, an `ANTHROPIC_API_KEY` you approved can take precedence over your subscription. type this at the claude code prompt to see which credential it’s using. [7]

```
/status
```

## how do i run the claude code cli in zed’s terminal?

**choose agent panel → + → terminal to give the session its own entry in the threads sidebar.** [3] for a regular terminal tab, run `workspace: new center terminal` from the command palette. [14]

[install claude code](https://dusk.bot/guides/install-claude-code) if you haven’t already. open your project folder in the shell. to see which version the shell finds, run this there. [4]

```
claude --version
```

if you get `command not found`, add the native installer’s directory to your `PATH` and reopen the terminal. look for `~/.local/bin` on mac and linux or `%USERPROFILE%\.local\bin` on windows. [15]

from v2.1.283, interactive terminal sessions start in auto mode when available unless your settings say otherwise. on some earlier versions, that depends on your plan and connection. [13]

in auto mode, claude can edit files and run commands without asking you first. [13] to answer permission prompts yourself, start in manual mode from the shell. [13]

```
claude --permission-mode default
```

for your usual permission settings, run this instead. [4]

```
claude
```

on first launch, follow the browser sign-in if claude asks. an earlier login or an api key you approve can skip that step. [7]

see also: [copilot cli vs claude code](https://dusk.bot/vs/copilot-cli-vs-claude-code)

## which claude code features work in zed’s agent panel?

**you can attach files and images, follow claude through the editor and review individual edits.** the adapter also supports custom slash commands and tool permission requests. [5]

click the crosshair at the bottom left to follow claude as it opens files. after an edit, click `Review Changes` above the message box. you can keep a change in `login.ts` and reject another in `login.test.ts` from the same tab. [6]

some commands work differently in the panel.

- **mcp servers.** adapter v0.86.0 added server status and reconnect support in chat. [26] type the following in the claude agent thread to see the list. [5]

```
/mcp
```

- **plugins.** adapter v0.113.0 added `/plugin` to acp sessions. [27] the adapter runs plugin commands through the cli. remote `sdk-url` sessions don’t support them. [5]
- **zed profiles.** zed agent profiles generally don’t apply to external agents. look in **agent options** for settings the agent offers. [1]

if a tool is missing, look at both zed’s mcp settings and your [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers). an organization can block servers that zed tries to pass through. [1] [5]

## why is claude agent missing or failing to start?

**if the whole panel is missing, open `zed: open settings` and turn off `Disable AI`.** that setting hides the agent panel and threads sidebar. [17]

if the panel opens but claude agent is missing, install it from the registry. zed has retired the old method of installing agents through editor extensions. [1]

**if you chose a custom claude executable**, the current adapter needs claude code v2.1.327 or later. older copies can fail to start sessions that include settings or mcp servers. [5]

open `zed: open settings file` from the command palette. [17] find `claude-acp` under `agent_servers`. [19] registry agents accept environment overrides. add `CLAUDE_CODE_EXECUTABLE` to the existing `env` object, using the full path to your copy. [18] [5]

for example, the entry inside `agent_servers` could look like this on a mac.

```
{
  "claude-acp": {
    "type": "registry",
    "env": {
      "CLAUDE_CODE_EXECUTABLE": "/Users/maya/.local/bin/claude"
    }
  }
}
```

on windows, point it at `claude.exe` or the `claude.cmd` that npm creates for a native install. [5] if the thread still won’t open, run `dev: open acp logs` in zed’s command palette to inspect the messages between zed and the agent. [1]

## why does shift enter send my prompt in zed?

**press Ctrl+J to insert a newline in the claude code terminal without changing any settings.** Shift+Enter needs a keybinding in zed, as it does in [vs code](https://dusk.bot/guides/claude-code-vs-code) and [cursor](https://dusk.bot/guides/claude-code-in-cursor), now grok build. [28] [22]

claude code added zed support for `/terminal-setup` in v2.0.74. [23] older versions could overwrite your entire `keymap.json`. [23] v2.1.247 fixed that bug. [23] v2.1.328 fixed a separate bug that replaced a symbolic link with a plain file. [23]

[update claude code](https://dusk.bot/guides/update-claude-code) first. then type this at the claude code prompt directly in zed’s terminal, outside tmux or screen. [22]

```
/terminal-setup
```

if your keymap is a symbolic link, claude code now leaves it alone. copy the binding it prints into the top-level array in your keymap file. [24]

## questions

### what is acp and which other editors support it?

the agent client protocol lets an editor send prompts to a separate agent and display its replies, tool calls and permission requests. [16] zed uses an adapter to connect the claude agent sdk to that protocol. [2] [5]

jetbrains supports acp through ai assistant. neovim has codecompanion and other plugins, emacs has `agent-shell`, and vs code has several acp extensions. [16]

### what happened to claude-code-acp?

the adapter changed package names twice. v0.17.0 renamed `@zed-industries/claude-code-acp` to `@zed-industries/claude-agent-acp`. [20] v0.24.0 moved it to `@agentclientprotocol/claude-agent-acp`. [21] for a regular zed installation, select **claude agent** in the registry. [1]

### can i bring an existing claude conversation into zed?

yes, if claude agent makes that session available to zed. open the threads sidebar with Cmd+Alt+J on mac or Ctrl+Alt+J on windows and linux. click the clock → **import threads → claude agent → import threads**. [1]

open the archived entry to continue. zed skips sessions without a working directory and conversations it already has. [1]

### can zed start claude code automatically in new terminals?

yes, for terminal threads. open **settings → ai → terminal thread init command** and enter `claude`. zed also runs that command when it recreates a saved terminal thread after you reopen a project. [3]

leave the field empty if you prefer to choose your permission mode before starting claude. a regular terminal is another option if you want to keep a shell separate from your agent threads. [13] [14]

## sources

1. [installing and signing in to external agents in zed](https://zed.dev/docs/ai/external-agents), checked 29 december 2026
2. [opening a claude agent thread in zed](https://zed.dev/acp/agent/claude-agent), checked 29 december 2026
3. [zed terminal threads and startup commands](https://zed.dev/docs/ai/terminal-threads), checked 29 december 2026
4. [claude code cli commands and flags](https://code.claude.com/docs/en/cli-reference), checked 29 december 2026
5. [claude agent acp adapter features and requirements](https://github.com/agentclientprotocol/claude-agent-acp), checked 29 december 2026
6. [following edits and reviewing changes in zed](https://zed.dev/docs/ai/agent-panel), checked 29 december 2026
7. [claude code sign-in and credential precedence](https://code.claude.com/docs/en/authentication), checked 29 december 2026
8. [using a claude subscription in zed](https://zed.dev/docs/ai/use-an-existing-subscription), checked 29 december 2026
9. [how anthropic counts agent sdk usage](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan), checked 29 december 2026
10. [claude console billing and api credits](https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage), checked 29 december 2026
11. [claude code interactive commands](https://code.claude.com/docs/en/commands), checked 29 december 2026
12. [opening zed’s command palette](https://zed.dev/docs/command-palette), checked 29 december 2026
13. [claude code permission modes and startup defaults](https://code.claude.com/docs/en/permission-modes), checked 29 december 2026
14. [opening a regular terminal in zed](https://zed.dev/docs/terminal), checked 29 december 2026
15. [fixing a missing claude executable](https://code.claude.com/docs/en/troubleshoot-install), checked 29 december 2026
16. [agent client protocol editor directory](https://agentclientprotocol.com/get-started/clients), checked 29 december 2026
17. [zed ai settings and the disable ai switch](https://zed.dev/docs/ai/quick-start), checked 29 december 2026
18. [zed agent server settings and environment overrides](https://zed.dev/docs/reference/all-settings), checked 29 december 2026
19. [claude agent’s id in the acp registry](https://github.com/agentclientprotocol/registry/blob/main/claude-acp/agent.json), checked 29 december 2026
20. [claude agent adapter v0.17.0 package rename](https://github.com/agentclientprotocol/claude-agent-acp/releases/tag/v0.17.0), checked 29 december 2026
21. [claude agent adapter v0.24.0 package move](https://github.com/agentclientprotocol/claude-agent-acp/releases/tag/v0.24.0), checked 29 december 2026
22. [claude code terminal shortcuts and zed keybindings](https://code.claude.com/docs/en/terminal-config), checked 29 december 2026
23. [claude code releases and fixes for zed’s keymap](https://code.claude.com/docs/en/changelog), checked 29 december 2026
24. [adding the zed terminal binding by hand](https://code.claude.com/docs/en/errors), checked 29 december 2026
25. [which claude requests monthly api credits cover](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans), checked 29 december 2026
26. [claude agent adapter v0.86.0 mcp commands](https://github.com/agentclientprotocol/claude-agent-acp/releases/tag/v0.86.0), checked 29 december 2026
27. [claude agent adapter v0.113.0 plugin commands](https://github.com/agentclientprotocol/claude-agent-acp/releases/tag/v0.113.0), checked 29 december 2026
28. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026

## read next

- [**how do i use agent view in claude code?** one terminal for every background session.](https://dusk.bot/guides/claude-code-agent-view)
- [**how do i get a claude code buddy?** one buddy per account. pick it in each app.](https://dusk.bot/guides/claude-code-buddy)
- [**claude code cheat sheet** find the command by what you want to do.](https://dusk.bot/guides/claude-code-cheat-sheet)
- [**how do i start a new line in claude code without sending?** start a new line without sending the prompt.](https://dusk.bot/guides/claude-code-new-line)
- [**how do i get notified when claude code finishes?** hear when claude needs an answer.](https://dusk.bot/guides/claude-code-notifications)
- [**why is claude code so slow?** find out where the wait starts.](https://dusk.bot/guides/claude-code-slow)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
