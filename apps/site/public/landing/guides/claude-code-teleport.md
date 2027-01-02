---
title: "Claude Code teleport from the web to your terminal"
description: "Bring a Claude Code cloud session into your terminal with --teleport. Copy the command from the web and fix a missing branch or conversation."
url: https://dusk.bot/guides/claude-code-teleport
---

# how do i teleport a claude code session to my terminal?

claude code teleport copies a cloud conversation into your terminal. [1] from a clean checkout of the same repository, run `claude --teleport` and pick the session. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-teleport#how-made)

sign in with the same claude.ai account first. [1] to get the code too, make sure the cloud session has pushed its branch. [1]

## should i use teleport, --resume or remote control?

a conversation you can see on your phone might still be running on your laptop. use remote control to reach that session. use teleport when the work runs in the cloud and you want to continue locally. [1] [8]

starting a new cloud task can upload repository history and uncommitted edits to tracked files. claude can push a branch to github. cloud work counts toward [your claude usage limits](https://dusk.bot/ai-plans/claude-limits). [1] [4]

| what you want | where and what to type | what happens |
| --- | --- | --- |
| choose a cloud conversation [1] [3] | `claude --teleport` in your shell | pick a session to continue locally |
| open a specific cloud conversation [1] [5] | `claude --teleport <session-id>` in your shell | skip the picker. a session link works too |
| choose a cloud chat without restarting claude code [1] [2] | `/teleport` or `/tp` at the local claude code prompt | the same picker opens inside your terminal |
| get the command for the cloud chat you’re reading [1] [5] | `/teleport` in the cloud chat | claude gives you a command with that session’s id |
| reopen an earlier terminal conversation [1] | `claude --resume` in your shell | choose from this machine’s history. cloud sessions don’t appear |
| use your phone to steer a local session [2] [8] | `/remote-control` or `/rc` at the local prompt | the work stays on your computer. keep it on and claude code running |
| start a new task in the cloud [1] [3] | `claude --cloud "review the login tests"` in your shell | a new cloud conversation starts for the current repository |
| give a running cloud task another instruction [1] [3] | `claude -p "run the tests" --cloud <session-id>` in your shell | claude queues the message and exits without waiting for a reply |

see also: [claude code ultraplan](https://dusk.bot/guides/claude-code-ultraplan), [claude code channels](https://dusk.bot/guides/claude-code-channels)

## what do i need before i teleport?

**use the original repository and the account that owns the cloud session.** a fork won’t work, even if it has the same files. [1]

cloud sessions come with pro, max, ultra and team. on enterprise, you need a seat that includes claude code. [4] if your organization uses custom roles, ask an owner about the cloud sessions permission under `Organization settings > Roles`. [1]

in your shell, open the repository folder and look at your branch and local changes. [7]

```
git status --short --branch
```

the `##` line names your branch. the lines below it show changed or untracked files. [7] commit your edits before switching branches, or choose the stash option when teleport asks. [1]

**if a folder replaced a tracked file or link, stashing could permanently delete its contents.** from v2.1.290, teleport refuses that stash. move the folder somewhere safe or commit the change before trying again. [5] [6]

on the cloud side, make sure the branch has reached the remote. [1] once claude pushes, click the line counts on the `Changes` card to review the edits. later edits won’t appear there until the next push. [1]

## how do i open a cloud session in my terminal?

**if you already have the chat open at `claude.ai/code`, choose `Open in > Terminal (copy command)` from its session menu.** paste the command into your shell in the repository folder. [1]

since v2.1.223, you can also type `/teleport` in the cloud chat to get the command for that conversation. [5]

**from your shell**, run this to choose from your cloud sessions. [1]

```
claude --teleport
```

to skip the list, hover over the session in the web sidebar. open `⋯ > Copy > Session ID` and replace the example id below with yours. [1]

```
claude --teleport session_01HJKLMNOPQRSTUVWXYZ
```

if you have a session link, you can pass it in place of the id. v2.1.341 fixed a bug that made claude code reject links. [5]

**inside a local claude code session**, type the following at the prompt. `/tp` opens the same picker. [1]

```
/teleport
```

claude code added web to terminal teleport in v2.0.24. the `/teleport` slash command arrived in v2.1.0. [5]

## what comes with the conversation and what stays in the cloud?

**your terminal gets its own copy of the chat. git brings over the code separately.** new messages in your terminal stay out of the original cloud conversation. [1]

- **earlier messages.** if claude already [compacted the conversation](https://dusk.bot/guides/claude-code-compact), your terminal gets the summary in place of the messages it covers. [1] scroll up in the original web or mobile chat for the exact wording. v2.1.311 added a warning when this happens. [1] [5]
- **files.** run the git status command again. if the chat describes a fix on `fix/cart` and your terminal still says `main`, look for the branch warning before asking claude to redo the fix. [1] [7]
- **phone access.** to [continue from your phone](https://dusk.bot/claude-code-from-your-phone), connect the new local session at its claude code prompt. on team and enterprise, an owner must enable remote control first. [2] [8]

```
/remote-control
```

## why did teleport open the chat without switching branches?

**if you see `Branch '<branch>' was not checked out`, stop any commands claude is still running in that folder.** then run the git commands from the warning in your own shell. [1]

since v2.1.330, some setups leave the branch switch to you. [5] with `-p`, the command exits with code 1 until you switch. [5]

- **the error names two repositories.** open a checkout of the repository named for the cloud session. if you use an ssh host alias, claude may ask you to confirm the owner and repository name. [1]
- **the fetch fails without asking for a passphrase.** teleport can’t wait for a password or an ssh prompt. load your key into `ssh-agent`. for a new host, verify its identity before accepting it. run the fetch below in your shell, then retry teleport. [1]

```
git fetch
```

if someone else pushed to the branch, including through github’s `Update branch` button, [update claude code](https://dusk.bot/guides/update-claude-code) to v2.1.353 or later. v2.1.348 introduced a bug that could block the switch. the fix uses the cloud session’s own last commit. [5]

## why is --teleport unavailable or failing to load my session?

**if the picker won’t load, confirm how you signed in.** at the local claude code prompt, run `/status` and look for a claude.ai account under `Login method`. [4]

`Unable to get organization UUID` or `Couldn't load cloud sessions` can mean your login expired or you used an api key or console account. in your shell, sign in again with the account that owns the chat. [1]

```
claude auth login
```

- **`Remote Control session expired` or `Access denied`.** teleport uses the same connection service as remote control. run `/login` at the local claude code prompt and reconnect. [1]
- **the error names a provider.** cloud sessions don’t work through third-party providers such as amazon bedrock. use a claude.ai subscription login. [1]
- **your organization disabled cloud sessions.** ask an owner about `allow_remote_sessions`. before v2.1.268, this could appear as `Unknown command`. [6]
- **claude couldn’t verify the policy.** look at your network or proxy. if you’re inside a session, restart claude code before trying again. [6]
- **`Failed to fetch session from Sessions API`.** claude found the session but couldn’t read its messages. retry the same command. report the error if it repeats. [6]
- **`Couldn't load the history of cloud session`.** the server couldn’t find the history. open the link in the error. if the chat opens in your browser and teleport still fails, report it. [6]

## can i teleport a terminal session back to the web?

**the cli can’t move your existing terminal conversation into the cloud.** [1] for a local session in the desktop app’s `Code` tab, open the session menu and select `Continue in cloud`. [1]

if you want a new task that [keeps running with your laptop closed](https://dusk.bot/run-claude-code-24-7), start it from your shell. `--remote` is the deprecated name for `--cloud`. [1] [3]

review what you’re about to send first. claude code can upload a bundle containing repository history and uncommitted edits to tracked files. on native windows, that includes edits to tracked `.env` files. set aside anything private before you start. [1]

```
claude --cloud "explain why the cart tests fail"
```

when the cloud session clones from github, it starts from your remote branch. if the terminal says `Branch <name> is not on GitHub`, read the next part of the message. it names the commit or default branch claude used instead. [1]

## questions

### does /teleport replace the conversation i already have open?

since v2.1.329, picking a cloud chat starts a new local session. type `/resume` at the local prompt to [reopen your earlier conversation](https://dusk.bot/guides/restart-claude-code). [5] if the old session had a remote control share link, claude code disconnects first. run `/remote-control` again to reconnect. [5]

### can i send a message to the cloud session without teleporting?

yes. the message goes to the cloud session and can use your plan’s allowance. claude sends no local session history. in your shell, replace the example id with the cloud session’s id. [1]

```
claude -p "which cart test failed?" --cloud session_01HJKLMNOPQRSTUVWXYZ
```

the command prints the session id and a link. open the link to read claude’s reply. [1]

### can teleport recover unpushed edits after the cloud environment expires?

no. once anthropic reclaims the cloud machine, reopening the session restores the conversation but loses files and commits that existed only on that machine. [1] before leaving, review the changes you’re willing to send to the remote. if the session has push access, ask claude to commit and push the work you want to keep. [1]

### can i get a gitlab or bitbucket branch back with teleport?

an anthropic-hosted cloud session can work from an uploaded copy of a gitlab or bitbucket repository. it can’t push its changes back to that remote. [1] that leaves teleport without the pushed branch it needs to bring the code into your checkout. [1] self-hosted environments have separate rules for repositories outside github. [1]

## sources

1. [claude code cloud sessions and teleport requirements](https://code.claude.com/docs/en/claude-code-on-the-web), checked 29 december 2026
2. [claude code slash commands and aliases](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [claude code terminal flags](https://code.claude.com/docs/en/cli-reference), checked 29 december 2026
4. [cloud session plans, sign-in and github setup](https://code.claude.com/docs/en/web-quickstart), checked 29 december 2026
5. [claude code versions and teleport fixes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
6. [claude code session, policy and stash errors](https://code.claude.com/docs/en/errors), checked 29 december 2026
7. [git status and branch information](https://git-scm.com/docs/git-status), checked 29 december 2026
8. [remote control requirements and local sessions](https://code.claude.com/docs/en/remote-control), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
