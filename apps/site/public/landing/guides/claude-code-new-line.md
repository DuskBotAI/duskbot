---
title: "Claude Code new line shortcut and Shift+Enter fixes"
description: "Press Ctrl+J to add a line without sending in Claude Code. Find the Shift+Enter fix for your terminal or take back a prompt that’s still queued."
url: https://dusk.bot/guides/claude-code-new-line
---

# how do i start a new line in claude code without sending?

press Ctrl+J in any claude code terminal to start a new line without sending. you can also type a backslash (`\`) and press Enter. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-new-line#how-made)

press Ctrl+J twice to leave a blank line between paragraphs. Enter alone sends the prompt. Shift+Enter depends on your terminal. [1]

## which terminals support shift+enter in claude code?

find the [terminal you run claude code in](https://dusk.bot/guides/best-terminal-for-claude-code). if you use tmux, you’ll need its settings too. [1] on windows, the version number below belongs to the terminal app.

| where you type | new line | what you need |
| --- | --- | --- |
| ghostty, kitty, iterm2 or wezterm [1] [4] | Shift+Enter | no setup since claude code v2.1.0 |
| warp or windows terminal 1.25 and later [1] | Shift+Enter | no setup |
| foot or alacritty 0.16 and later [1] | Shift+Enter | claude code v2.1.269 or later |
| vs code, cursor or devin desktop terminal [1] | Shift+Enter | run `/terminal-setup` once |
| zed or alacritty before 0.16 [1] | Shift+Enter | run `/terminal-setup` once |
| windows terminal before 1.25 [1] [4] | Ctrl+J | Shift+Enter sends the prompt |
| gnome-terminal or jetbrains terminals such as pycharm [1] | Ctrl+J | Shift+Enter is unavailable |
| apple terminal [1] | Option+Enter | on macos 26 and earlier, turn on `Use Option as Meta Key` in your profile. on macos 27, try Shift+Enter first |
| tmux inside a terminal that supports the shortcut [1] | Shift+Enter | enable extended keys and reconnect |
| vs code extension’s chat panel [5] | Shift+Enter | no terminal setup |

## what if i sent the first line by mistake?

**if the message is still in the queue, press Up from the first line of the input box.** claude code puts the queued messages back in your draft, one per line. [2] add the missing lines with Ctrl+J.

avoid Esc while the unfinished message waits in the queue. that interrupts the current turn and sends what’s waiting. [2]

if claude has already started answering the unfinished prompt, press Esc to stop the response. claude keeps the work it has done so far. send the missing instructions to redirect claude. [2]

**does it happen right after a paste?** claude code v2.1.326 fixed a bug where Shift+Enter or Option+Enter could send the prompt immediately after pasting. [4] to see whether you need to [update claude code](https://dusk.bot/guides/update-claude-code), run this in your shell. [1]

```
claude --version
```

## how do i add a new line in vs code?

**in the extension’s chat panel, press Shift+Enter. in the integrated terminal, run `/terminal-setup` once.** [5] [1]

for the terminal, open claude code directly in vs code, outside tmux or screen. the command writes a keyboard shortcut and changes two editor settings. it turns off terminal graphics acceleration and adjusts mouse wheel scrolling. [1]

at the claude code prompt, type this command. the same command works in cursor (now grok build), [9] devin desktop, zed and alacritty before 0.16. [1]

```
/terminal-setup
```

`Installed VSCode terminal Shift+Enter key binding` means claude code added the shortcut. `VSCode terminal Shift+Enter key binding already configured` means it left the existing shortcut alone. running it again won’t replace that binding. [1]

to restore graphics acceleration, set `terminal.integrated.gpuAcceleration` to `"auto"` and reload the editor window. [1]

if you use the [claude code extension](https://dusk.bot/guides/claude-code-vs-code) and keep sending drafts early, open settings with Cmd+, on mac or Ctrl+, on windows and linux. search for `Claude Code` and turn on `useCtrlEnterToSend`. send with Cmd+Enter or Ctrl+Enter instead. [6]

see also: [create an email draft in outlook](https://dusk.bot/integrations/outlook/create-email-draft)

## how do i get option+enter working on a mac?

**set your terminal to treat the option key as meta, then press Option+Enter for a new line.** [1]

- **apple terminal.** open `Settings` → `Profiles` → `Keyboard` and turn on `Use Option as Meta Key`. [1]
- **iterm2.** open `Settings` → `Profiles` → `Keys` → `General`. set both `Left Option key` and `Right Option key` to `Esc+`. [1]
- **vs code terminal.** add `"terminal.integrated.macOptionIsMeta": true` to your vs code settings. [1]

in apple terminal, `/terminal-setup` enables the option setting only on macos 26 and earlier. it also turns off the profile’s audible bell unless you use screen reader mode. [1]

in iterm2, stick with Shift+Enter if that’s all you need. running `/terminal-setup` there gives terminal applications clipboard access for `/copy`. [1]

## why does shift+enter send the prompt inside tmux?

**tmux needs extended keys even when the shortcut works outside it.** [1] if your terminal needs `/terminal-setup`, run that in claude code outside tmux first. [1]

add these two lines to `~/.tmux.conf` on the machine running tmux. [1]

```
set -s extended-keys on
set -as terminal-features 'xterm*:extkeys'
```

apply the file from a shell inside tmux. [1]

```
tmux source-file ~/.tmux.conf
```

with the default tmux shortcuts, press Ctrl+B, release both keys, then press D to detach. [8] if you have one session, reconnect from your shell with this command. [8]

```
tmux attach
```

restart claude code inside the session. reloading the file alone leaves out that last step. [1] if you have several sessions, [reconnect to the right tmux session](https://dusk.bot/guides/claude-code-tmux) before restarting.

## can i make enter add a line and shift+enter send?

**yes. swap `chat:newline` and `chat:submit` in your claude code keyboard shortcuts.** first make sure your terminal can distinguish Shift+Enter from Enter. [1]

at the claude code prompt, open `~/.claude/keybindings.json` with this command. [3]

```
/keybindings
```

use this example for a new file. if you already have a `Chat` block, keep your other shortcuts and add the two entries inside its `bindings` object. [3]

```
{
  "bindings": [
    {
      "context": "Chat",
      "bindings": {
        "enter": "chat:newline",
        "shift+enter": "chat:submit"
      }
    }
  ]
}
```

save the file. claude code picks up the change without a restart. [3] to go back, remove the two entries you added or restore their previous values.

claude code added `/keybindings` in v2.1.18 and `chat:newline` in v2.1.47. v2.1.141 fixed a bug that could stop another send shortcut working after you reassigned Enter. [4]

see also: [claude code status line](https://dusk.bot/guides/claude-code-status)

## how do i write a long prompt in my editor?

**press Ctrl+G at the claude code prompt to open your draft in your default text editor.** the longer shortcut, Ctrl+X then Ctrl+E, does the same thing. [2]

if you’re replying to a list of suggestions, you can keep claude’s last reply above your draft while you write. open settings from the claude code prompt. [2]

```
/config
```

turn on `Show last response in external editor`. the next time you open the editor, claude code puts the reply above your prompt as lines starting with `#`. it removes that block when you save. [2]

for a shorter edit, Ctrl+A and Ctrl+E jump to the start and end of the current line. the [claude code cheat sheet](https://dusk.bot/guides/claude-code-cheat-sheet) has the other editing shortcuts. [2]

## questions

### how do i write a multiline prompt in claude desktop?

in the [claude desktop app](https://dusk.bot/guides/claude-code-gui), Enter sends your prompt from the `Code` tab. press Cmd+/ on mac or Ctrl+/ on windows to see the shortcuts available there. [7]

for a long prompt, write the instructions in a project file such as `brief.txt`. type `@brief.txt` in the prompt box to include it. in a cloud session, the file list can take until after your first message to appear. [7]

### why did my pasted lines turn into a single label?

claude code folds a paste into a label when it exceeds 800 characters or three lines. [1] it sends the full text behind the label when you submit. [1]

for a whole log, save it to a file and ask claude to read it. the vs code terminal can drop characters from very large pastes before claude code gets them. [1]

### how do i insert a new line in vim mode?

press Ctrl+J in `INSERT` mode. Enter still sends the prompt. in `NORMAL` mode, use `o` or `O` to open a new line. [1]

### why does the up arrow move through my prompt instead of showing history?

claude code moves through the rows of your draft first, including rows where a long line wrapped. press Up again from the first row to reach history. if you have messages waiting in the queue, that same key brings them back for editing first. [2]

## sources

1. [claude code terminal setup and multiline prompts](https://code.claude.com/docs/en/terminal-config), checked 29 december 2026
2. [claude code prompt editing and queued messages](https://code.claude.com/docs/en/interactive-mode), checked 29 december 2026
3. [customizing claude code keyboard shortcuts](https://code.claude.com/docs/en/keybindings), checked 29 december 2026
4. [claude code shortcut changes and bug fixes by version](https://code.claude.com/docs/en/changelog), checked 29 december 2026
5. [writing prompts in the vs code extension](https://code.claude.com/docs/en/vs-code-guide), checked 29 december 2026
6. [vs code extension settings and shortcuts](https://code.claude.com/docs/en/vs-code-settings), checked 29 december 2026
7. [claude desktop prompt box and code tab shortcuts](https://code.claude.com/docs/en/desktop), checked 29 december 2026
8. [detaching and reconnecting to a tmux session](https://github.com/tmux/tmux/wiki/Getting-Started), checked 29 december 2026
9. [spacexsi: cursor is now grok build](https://grok.com/news/cursor-is-now-grok-build), checked 29 december 2026

## read next

- [**github copilot cli vs claude code** same command, different starting branch.](https://dusk.bot/vs/copilot-cli-vs-claude-code)
- [**how do i use agent view in claude code?** one terminal for every background session.](https://dusk.bot/guides/claude-code-agent-view)
- [**how do i get a claude code buddy?** one buddy per account. pick it in each app.](https://dusk.bot/guides/claude-code-buddy)
- [**how do i get notified when claude code finishes?** hear when claude needs an answer.](https://dusk.bot/guides/claude-code-notifications)
- [**why is claude code so slow?** find out where the wait starts.](https://dusk.bot/guides/claude-code-slow)
- [**how do i change claude code themes?** pick a theme you can read.](https://dusk.bot/guides/claude-code-themes)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
