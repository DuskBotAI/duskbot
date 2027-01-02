---
title: "Skip Codex permission prompts and keep the sandbox"
description: "Compare Codex Auto, automatic review and full bypass. Get the settings that stop command prompts while keeping file and network limits in place."
url: https://dusk.bot/guides/codex-dangerously-skip-permissions
---

# how to skip permission prompts in codex

a full bypass lets codex change files outside your project and use the network without asking, so use an external sandbox before running `codex --dangerously-bypass-approvals-and-sandbox` or `codex --yolo`. [1] [7]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-dangerously-skip-permissions#how-made)

to skip command prompts and keep the sandbox, run `codex --sandbox workspace-write --ask-for-approval never` in your terminal. [1] command networking stays off by default. [1]

## which codex permission settings should i use?

| mode | sandbox | approval policy | where commands can write | command network access |
| --- | --- | --- | --- | --- |
| auto preset [1] [4] | `workspace-write` | `on-request`, you review by default in the cli | workspace and temporary folders, except protected paths | off by default, can ask |
| automatic review [1] [4] | `workspace-write` | `on-request`, an ai reviews eligible requests | same limits as auto | off by default, eligible requests go to review |
| no command prompts [1] [2] | `workspace-write` | `never` | same limits as auto | off by default, no approval request |
| full bypass [1] [2] | `danger-full-access` | `never` | anywhere the operating system permits | no codex sandbox limit |

## what could codex change without asking?

**even the auto preset lets codex edit ordinary project files without asking.** [1]

within writable folders, codex can create, rename and delete files when the operating system permits it. [3] removing the sandbox takes away the limit that keeps those changes inside your workspace. [2]

say you're halfway through a rewrite and ask codex to clean up unused files. save the unfinished work before handing it over. back up anything important that git ignores, such as a local `.env` file.

in a git project, enter `/diff` in the codex chat to see changes, including untracked files. [7] pay particular attention to build scripts. other tools can run them later, outside the original sandbox. [3]

## what does the sandbox block and when does codex ask?

**codex has two locks. one controls access. the other controls approval.** [1]

- **sandbox mode** sets which files commands can change and whether they can reach the network. [2] git, package managers and test runners inherit those limits when codex launches them. [2]
- **approval policy** decides when a command needs permission. under auto, codex can work inside the project and ask before editing elsewhere or going online. [1]

when you open a folder, codex recommends auto if the folder uses version control and read-only otherwise. [1] it can also start read-only until you trust the folder. [1]

if you only want a second opinion on your code, enter `/permissions` in the terminal chat and choose **read-only**. [1]

see also: [codex auto review](https://dusk.bot/guides/codex-auto-review), [skip permissions in claude code](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)

## how do i stop prompts but keep workspace-write?

**choose `never` when the task can finish with the access it already has.**

you won't get a chance to approve an individual command before it runs. the sandbox you chose still applies. [1]

start the [codex cli](https://dusk.bot/guides/install-codex-cli) from your project folder with both settings. [1]

```
codex --sandbox workspace-write --ask-for-approval never
```

once the chat opens, enter `/status` to see the approval policy and writable roots, the folders where codex can make changes. [7]

suppose your tests need a package that isn't installed. with command networking off, the download stays blocked. [3] if you want to review that request yourself, start a session with the auto settings. [1]

```
codex --sandbox workspace-write --ask-for-approval on-request
```

## which folders stay read-only and can codex reach the internet?

**the workspace can extend beyond the folder you opened.** [1]

it includes the current directory and temporary directories such as `/tmp` by default. [1] use `/status` to see the actual list for your session. [1]

under the default `workspace-write` policy, each writable root has exceptions. [1]

- `.git` stays read-only as a file or directory. if it points to a git directory elsewhere, that directory gets the same protection. [1]
- `.agents`, `.codex` and `.aws` stay read-only when they exist as directories. the protection covers everything inside them. [1]

read-only still lets commands see file contents. [3] keep secrets out of the files you give codex to inspect.

for commands in `workspace-write`, network access is off by default. [1] web search has a separate control and normally uses cached results. [1] to turn that tool off too, set `web_search = "disabled"` in your configuration. [1]

## can codex review approvals for me?

**a separate ai reviewer can decide whether to approve a download.** [4]

if the reviewer declines, codex can try a safer approach or pause to ask for your input. [4]

the cli normally sends approval requests to you unless your settings or workspace policy choose another reviewer. [4] this command uses the `workspace-write` sandbox and sends eligible requests to automatic review. [7]

```
codex --approve-for-me
```

in the chatgpt desktop app, open the permissions control below the message box and choose **approve for me**. [5] that's already the desktop default if you haven't chosen a setting and no workspace approval policy applies. [5]

a separate ai reviewer considers your instructions and workspace rules. it can still get a decision wrong. [4] an explicit deny rule for the destination still blocks the download, even if the reviewer would approve it. [4]

to use automatic review by default, set `approval_policy = "on-request"` and `approvals_reviewer = "auto_review"` in your `config.toml` file. [4] with `never`, codex sends no interactive approval requests to the reviewer. [4]

## why did automatic review stop my run?

**a denied action and a timed-out review both leave the action undone.** [4]

a timeout alone says nothing about how risky the action was. [4] for most models, the cli stops a turn after 3 denials in a row or 10 denials in the last 50 reviews of that turn. [4] any other review result resets the consecutive denial count. [4]

here's how a turn could stop even with successful reviews between the denials.

```
9 denials in the previous 49 reviews
+ 1 denial now
= 10 denials in the last 50 reviews
```

for designated cybersecurity models, the first denial stops the turn. [4]

in the cli, enter `/approve` to see the last 10 denials for the task. select one to authorize a single retry in the same context. [4] the reviewer can still refuse it. [4]

## what does the codex yolo flag bypass?

**the full bypass removes both locks. commands run without approval or codex's file and network limits.** [2]

reserve it for an externally hardened environment that enforces its own limits. [7] even inside a development container, a malicious project could send out anything available there, including your codex credentials. [1]

keep `workspace-write` if all you want is fewer interruptions. if the container provides the isolation and you trust the repository, the full bypass command is available. [1]

```
codex --dangerously-bypass-approvals-and-sandbox
```

`codex --yolo` is the short form of that same command. [1] it also changes the default for web search from cached results to live results. [1]

## how do i save both settings in config.toml?

**saving the quiet setup also affects future sessions.** [2] the cli and [codex in vs code](https://dusk.bot/guides/codex-vs-code) share permission and sandbox settings. [8]

open `~/.codex/config.toml` for your personal defaults. for one trusted project, use its `.codex/config.toml` file instead. [6] on desktop, **settings > configuration > open config.toml** opens your personal file. [9]

with these settings, codex can change writable files without stopping for approval. [1] save both lines together in your [codex configuration](https://dusk.bot/guides/codex-config-toml). [2]

```
sandbox_mode = "workspace-write"
approval_policy = "never"
```

if you previously enabled `network_access = true` under `[sandbox_workspace_write]`, remove that setting to return to the default for command networking. [1]

to bring prompts back, change the approval line to `approval_policy = "on-request"` and keep the sandbox line. [2]

## questions

### is codex full auto the same as yolo?

no. the full bypass removes both safeguards. [2] `full_auto` is the name of openai's example config profile, which uses `workspace-write` with `on-request` approvals. [1]

for the same behavior without a profile, run `codex --sandbox workspace-write --ask-for-approval on-request` in your terminal. [1] codex can still require approval for network access or edits outside the workspace. [1]

to save the example profile, create `~/.codex/full_auto.config.toml` with `approval_policy = "on-request"` and `sandbox_mode = "workspace-write"` on separate lines. [1] after saving the file, run `codex --profile full_auto` in your terminal. [6]

### why does codex ignore my permission profile?

the beta permission profiles and older sandbox settings don't combine. [3] passing `--sandbox` or loading a `sandbox_mode` setting normally takes precedence over `default_permissions`. a managed `allowed_permission_profiles` requirement is the exception. [3]

to use a permission profile, remove `sandbox_mode` and `[sandbox_workspace_write]` from every loaded config file. include any config profile you select with `--profile`, such as `full_auto`. start codex without `--sandbox`. [3]

### why won't codex start after i changed my approval settings?

look for `approval_policy = "untrusted"` in your configuration, profiles and startup scripts. that retired value can prevent codex from starting. [1] remove it or choose `on-request` for interactive approvals. [6]

for stricter project approvals, omit `approval_policy` and set `trust_level = "untrusted"` under `[projects."/path/to/project"]` in your personal `~/.codex/config.toml` file. [1] use your project's actual path. codex skips project-local configuration and requires approval unless a rule allows the command. [1]

if your organization's managed requirements set `allowed_approval_policies`, that list must include `untrusted` for this to work. [1]

### can i let codex read files without editing them or asking me?

yes. codex can inspect files and run commands within the read-only limits without asking you. [1] remember that readable files can still contain secrets. to keep edits blocked and skip command prompts, run `codex --sandbox read-only --ask-for-approval never` in your terminal. [1]

## sources

1. [openai on codex approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security), checked 28 december 2026
2. [openai on the codex sandbox](https://learn.chatgpt.com/docs/sandboxing), checked 29 december 2026
3. [openai on codex permission profiles](https://learn.chatgpt.com/docs/permissions), checked 29 december 2026
4. [openai on automatic approval review](https://learn.chatgpt.com/docs/sandboxing/auto-review), checked 29 december 2026
5. [openai on choosing a permission mode](https://learn.chatgpt.com/docs/permission-modes), checked 29 december 2026
6. [openai codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference), checked 29 december 2026
7. [codex help: codex manual](https://learn.chatgpt.com/docs/codex-manual.md), checked 28 december 2026
8. [codex developer settings](https://learn.chatgpt.com/docs/developer-settings), checked 29 december 2026
9. [openai best practices for codex](https://learn.chatgpt.com/guides/best-practices), checked 29 december 2026

## read next

- [**what does the claude code sandbox block?** a read-only file can still give away a key.](https://dusk.bot/guides/claude-code-sandbox)
- [**which claude code alternative should i use?** keep your project rules when you switch.](https://dusk.bot/alternatives/claude-code)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**antigravity vs codex** start with the plan you already pay for.](https://dusk.bot/vs/antigravity-vs-codex)
- [**codex vs copilot for writing and reviewing code** when your chatgpt plan is enough.](https://dusk.bot/vs/codex-vs-copilot)
- [**cursor vs claude code vs codex** the cheapest pair for edits and code review.](https://dusk.bot/vs/cursor-vs-claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
