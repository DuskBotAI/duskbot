---
title: "Claude Code exited with code 1? Find the cause and fix it"
description: "Find out why Claude Code, Anthropic’s coding assistant, quit. Use VS Code logs or your terminal to fix startup, sign-in and saved chat errors."
url: https://dusk.bot/guides/claude-code-exited-with-code-1
---

# claude code exited with code 1. what went wrong?

exit code 1 only tells you that claude code failed. [1] to see why, click **show logs** in vs code or run `claude` from your project folder in a terminal. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-exited-with-code-1#how-made)

if the same action fails in both places, fix the error they share. if it works in the terminal, start with the vs code extension.

## how do i fix claude code exit code 1?

if the message names a cause, start there. otherwise, open a fresh chat in the same project. if that works, retry the original chat. if neither opens, check the installation first. [1] [5]

commands from the docs, read 28 december 2026. [1] [10]

| what you see | what to do next |
| --- | --- |
| only code 1 [1] | click **show logs** in vs code or run `claude` in the same project folder to see why it stopped |
| the terminal can't find `claude` [3] [4] | look for a standalone install first. the vs code extension includes a separate copy for chat |
| missing current directory [1] | open a new terminal in the project's current location |
| no prompt appears [5] [1] | run `claude doctor` for install and settings errors. if a managed policy won't load, contact your administrator |
| a terms notice or expired login [1] [4] | review the notice with the account it names. for an expired login, sign in again with `/login` |
| invalid api key [1] [6] | use `/status` to see which login is active. if you intended to use a key, look for typos or a revoked key |
| 403 after login [4] | confirm your plan is active or your console role allows access. a work proxy can also block the request |
| api error 500 [1] | wait a minute and retry. if the anthropic api still fails, look for an incident at `status.claude.com` |
| only one chat fails [1] | start a fresh terminal chat and use `/resume` there. a failed retry leaves the new chat open |
| only the vs code panel fails [2] [4] | update the extension and reload the window. for missing cloud credentials, reopen vs code from the working terminal |
| no clear error yet [9] | start with `claude --debug` and look in `~/.claude/debug/` for the log from that launch |

see also: [claude code prompt is too long](https://dusk.bot/guides/claude-code-prompt-is-too-long), [claude code in vs code](https://dusk.bot/guides/claude-code-vs-code)

## where do i find the real error message?

look right after “claude code process exited with code 1” for a second message. [1] if the line ends at the number, open the log.

in vs code, **show logs** sits under the error. older versions say **view output logs**. [1] if the notice disappeared, open the command palette. press CmdShiftP on mac or CtrlShiftP on windows and linux. choose this command. [2]

```
Claude Code: Show Logs
```

in a terminal, start claude code in the folder you had open when it failed. [1]

```
claude
```

look for the line that names a file, an account or a failed request.

## why does claude code work in the terminal but fail in vs code?

by default, vs code runs its own copy of claude code in the chat panel. [updating the terminal copy](https://dusk.bot/guides/update-claude-code) leaves the extension's copy alone. [3]

update **claude code** in the **extensions** view. then run this from the command palette. [2]

```
Developer: Reload Window
```

- **sign-in prompt.** finish signing in through your browser. to confirm the account, open the `/` menu in chat and choose **status**. [11]
- **missing cloud credentials.** quit vs code. launch it from the terminal where your cloud login works so the editor gets the same environment variables. [4]
- **missing build.** if the extension contains a build for another platform, install the one the message requests. otherwise, reinstall the extension. [1]

## why can't my terminal find claude?

the vs code extension doesn't install the terminal command. if you installed only the extension, use **show logs** or install the standalone command-line tool. [3]

if you used the native installer, look for the program before changing `PATH`, the list of folders your shell searches. [4]

on mac or linux, look for the file here. if present, make sure your shell adds `~/.local/bin` to its path at startup. [4]

```
ls -la ~/.local/bin/claude
```

on windows, run this in powershell. [4]

```
Test-Path "$env:USERPROFILE\.local\bin\claude.exe"
```

if you see `True`, look for `%USERPROFILE%\.local\bin` in your windows user path. add it if missing, then quit and reopen vs code. a powershell profile change alone won't reach the extension. [1] [4]

homebrew, npm and winget can install elsewhere. whichever method you used, a new terminal should print the version. [4]

```
claude --version
```

## what if claude code closes before i can type anything?

run claude code's read-only diagnostic from your terminal. it checks the installation and settings without opening a session. [5]

```
claude doctor
```

- **missing folder.** even if you recreated the folder under the same name, your shell can still point to the old one. leave and reenter the folder. [1]
- **settings error.** look for a trailing comma or comment in the json file the report names. a warning about one entry can leave the rest working. [7]
- **unreadable managed settings.** if the diagnostic itself stops here, send the policy name to your administrator. your own settings can't fix it. [1]
- **`ENOSPC` creating a temporary folder.** on mac or linux, free space on the disk named in the error. [1]

## why does claude code fail even though i'm signed in?

an api key you approved can override your [claude subscription](https://dusk.bot/guides/claude-subscription-vs-api). in a terminal chat, see which account and login method claude code is using. [13] [6]

```
/status
```

if `ANTHROPIC_API_KEY` is active and you want your subscription, open settings and turn off **use custom api key**. [6]

```
/config
```

if claude code mentions updated terms, review them in the terminal or at the link in the notice. use the account it names. [1]

for an expired claude login, sign in again inside the chat. [4]

```
/login
```

if claude code returns **403** after login on pro, max or ultra, confirm your subscription is active. in anthropic console, ask an admin to verify you have the **claude code** or **developer** role. [4]

## what if claude code exits only when i reopen a chat?

open a new terminal chat and pick the old conversation from there. if claude code can't read the transcript, your new chat stays open. starting with `claude --resume` can exit with code 1 on the same error. [1]

```
/resume
```

if claude code can't find the session id, use the computer where you started the chat. claude code also deletes most transcripts after 30 days by default, so an old chat may be gone. to [search across projects](https://dusk.bot/guides/restart-claude-code), open the picker from your shell and press CtrlA. [1]

```
claude --resume
```

if vs code says the chat didn't reopen, the conversation is intact. choose **open it anyway** to retry. [2]

## what if the terminal still gives me no reason?

start claude code with debug logging on. the extra detail goes into a file, so your terminal can look exactly the same. [9]

```
claude --debug
```

open the new text file in `~/.claude/debug/` and look near the time of the failure. remove private details before sharing any lines. [9] [2]

if you suspect a plugin or startup script, try safe mode. it skips your own hooks, including any safety checks they enforce. use it only to see if the prompt opens. save edits for a normal session. [8]

```
claude --safe-mode
```

if claude code starts now, review recent changes to plugins, hooks or [mcp servers](https://dusk.bot/guides/what-is-mcp) one at a time. normal permissions and managed policies still apply. [8]

## questions

### does exit code 1 mean i'm signed out of claude code?

no. the general process error says nothing about your account. [1] claude code's login check returns code 1 if you're signed out and code 0 if you're signed in. [10]

```
claude auth status
```

### did claude code crash if a command returned exit code 1?

no. claude code can keep running after a command exits. in the powershell tool, `rg` and `grep` return code 1 when a search finds no matches. [12]

### should i sign out of claude code in vs code to reset it?

no. the extension and terminal share a saved login. signing out also clears saved mcp logins and plugin secrets. if the wrong account appears, choose **switch account** from the `/` menu in chat. [11]

## sources

1. [anthropic on claude code process exits and error messages](https://code.claude.com/docs/en/errors), checked 28 december 2026
2. [anthropic on troubleshooting the vs code extension](https://code.claude.com/docs/en/vs-code-troubleshooting), checked 28 december 2026
3. [claude code in the vs code chat panel and terminal](https://code.claude.com/docs/en/vs-code-settings), checked 28 december 2026
4. [anthropic on installation paths and sign-in errors](https://code.claude.com/docs/en/troubleshoot-install), checked 28 december 2026
5. [claude code setup and installation checks](https://code.claude.com/docs/en/setup), checked 28 december 2026
6. [how claude code chooses a login or api key](https://code.claude.com/docs/en/authentication), checked 28 december 2026
7. [anthropic on errors in claude code settings files](https://code.claude.com/docs/en/settings), checked 28 december 2026
8. [what claude code turns off in safe mode](https://code.claude.com/docs/en/debug-your-config), checked 28 december 2026
9. [anthropic on debug logs and hooks](https://code.claude.com/docs/en/hooks), checked 28 december 2026
10. [claude code command-line reference](https://code.claude.com/docs/en/cli-reference), checked 28 december 2026
11. [anthropic on switching accounts in vs code](https://code.claude.com/docs/en/vs-code), checked 28 december 2026
12. [claude code powershell tool and search exit codes](https://code.claude.com/docs/en/tools-reference), checked 28 december 2026
13. [claude code help: commands](https://code.claude.com/docs/en/commands), checked 28 december 2026

## read next

- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**what are the best claude skills to install?** four of these are already in claude.](https://dusk.bot/guides/best-claude-skills)
- [**why is my chatgpt not working?** find the error. start with the smallest fix.](https://dusk.bot/guides/chatgpt-not-working)
- [**why does chatgpt say “unusual activity detected”?** two warnings with different fixes.](https://dusk.bot/guides/chatgpt-unusual-activity)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
