---
title: "What replaced Claude Code Ultraplan? Local and cloud planning"
description: "Anthropic removed /ultraplan in Claude Code 2.1.222 on August 4, 2026. Here's how to review a plan in your browser and bring it back to your terminal."
url: https://dusk.bot/guides/claude-code-ultraplan
---

# what happened to claude code ultraplan?

claude code ultraplan was a cloud planning command that anthropic removed on 4 august 2026 in version 2.1.222. [1] [7] use plan mode instead. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-ultraplan#how-made)

to review the plan in your browser, open `claude.ai/code` and choose **plan** before sending the task. [3] to work locally, start claude code with `--permission-mode plan` in your project folder. [5]

## what can i use instead of /ultraplan?

if claude needs to see changes you haven't pushed, plan in your terminal. a new session in the browser starts from the branch you pick on github. [3]

commands from the docs, read 28 december 2026. [4] [5]

| what you want | command or menu | what to expect |
| --- | --- | --- |
| the old cloud shortcut [1] [2] | /ultraplan has been removed | claude code 2.1.222 (4 august 2026) also dropped the `ultraplan` keyword and the **refine with ultraplan** option |
| a local plan [5] | `claude --permission-mode plan` | review the proposal locally. press CtrlG to edit the plan yourself |
| browser review [3] | at `claude.ai/code`, pick the repository and branch, then **+**, **permission mode**, **plan** | claude drafts the plan in the cloud. approve it there to start editing on the cloud branch |
| a local copy of the cloud session [4] | `claude --teleport` from the same repository | pick the conversation. further messages in your terminal stay local |

## how do i get the old ultraplan browser review?

the closest match is a cloud session in **plan** mode. [2] ultraplan used to send your task from the terminal to the cloud. [7] now you can start in the browser and close your laptop while claude drafts the plan. [4]

1. sign in at `claude.ai/code` and connect github if asked. for a private repository, install the claude github app on the account or organization that owns it. [3]
2. if a form asks you to create your first cloud environment, keep the defaults and select **create & finish**. [3]
3. choose the repository below the message box. if the box sits in the middle of the window, open the folder menu and pick **repositories**. select the branch that has your changes. [3]
4. open **+** in the message box. choose **permission mode**, then **plan**. if that option is missing, use the mode dropdown in the box. [5]
5. describe what should change and what must keep working. press Enter. [3]

for example, say a payment retry sends a duplicate receipt. ask claude to plan a fix that still lets customers request another copy. if the proposal blocks every repeat send, ask for a revision.

decide where you want the edits **before you approve**. approve in the browser to start work in the cloud. to make the changes on your computer, leave the proposal open and bring the conversation back to your terminal. [3] [4]

## how do i bring a cloud plan back to my terminal?

use teleport to copy the conversation. sign in to the same claude account and open the same repository in your terminal. a fork won't work. commit local changes first or stash them when prompted. [4]

```
claude --teleport
```

pick the session with your plan. to skip the picker, open the session menu in your browser instead. choose **open in**, then **terminal (copy command)**. paste the command in your terminal. [4]

before asking for edits, look for the plan and confirm the branch.

- **missing details?** claude may have summarized earlier messages in a long conversation. copy the exact wording you need from the browser. [4]
- **wrong branch?** teleport can only fetch a branch the cloud session has pushed. if you see `was not checked out` in the terminal, stop any running commands in that checkout and follow the instructions claude prints. [4]

to [follow the local session from your phone](https://dusk.bot/claude-code-from-your-phone), use remote control and keep your computer awake. the original cloud chat won't show your local work. [3] [4]

## how do i use plan mode without leaving my terminal?

start claude code in plan mode from your project folder. claude reads the files there and proposes changes. its file tools usually wait for approval, though shell commands can still change files during planning. [5]

```
claude --permission-mode plan
```

already in a session? at the regular prompt, press ShiftTab to cycle through modes. look for **plan mode on** in the status bar. if the cycle skips plan, use the command above in a new session. [5]

describe the task. when the plan appears, you can edit the proposal or let claude start work. [5]

- choose **no, keep planning** to tell claude what to change.
- press CtrlG to rewrite a step in your editor.
- choose **yes, manually approve edits** to review each edit individually.

to leave without approving, press Esc at the approval prompt first. then press ShiftTab to switch modes. pressing ShiftTab while the approval prompt is open **approves the plan**. [5]

see also: [codex plan mode](https://dusk.bot/guides/codex-plan-mode), [claude code plan mode](https://dusk.bot/guides/claude-code-plan-mode)

## does /plan always switch claude code into plan mode?

no. if the command opens a sidebar, claude keeps its current permissions. that can include editing files while you read the plan. in these sessions, ShiftTab skips plan mode too. [5]

where there's no sidebar, you can enter plan mode at the claude code prompt with this command. you can also put it at the start of your request. [5] [7]

```
/plan
```

the sidebar can appear in claude code 2.1.346 or later if you start in fullscreen with at least 110 columns. [5]

to comment on a step there, leave the input empty and press →. pick a line with the up or down arrow, type your comment and press Enter. pressing Enter on an empty prompt starts the work. [5]

## questions

### do i need the claude ultra plan to get ultraplan?

no. ultra is a [claude subscription](https://dusk.bot/ai-plans/claude). upgrading won't bring back the removed command. [6] [2] you can already plan in the cloud on pro, max, ultra or team. enterprise users need a seat that includes claude code. your organization can also restrict cloud access. [4]

### did anthropic rename ultraplan to ultracode?

no. [ultracode](https://dusk.bot/guides/claude-code-ultracode) is a setting that makes claude plan a workflow for each substantial task. [8] if you want to read and revise a proposal before claude starts, choose plan mode. [7]

### can i move a plan i've already started in the terminal to the cloud?

you can move the plan by saving it in the repository and pushing it to your branch. start a new cloud session on that branch and tell claude which file to read. the terminal can't transfer the whole conversation to the cloud. [4]

## sources

1. [claude code changelog for version 2.1.222, 4 august 2026](https://code.claude.com/docs/en/changelog), checked 28 december 2026
2. [anthropic's ultraplan removal notice](https://code.claude.com/docs/en/ultraplan), checked 28 december 2026
3. [claude code cloud setup, branch selection and plan mode](https://code.claude.com/docs/en/web-quickstart), checked 28 december 2026
4. [anthropic's cloud session and teleport instructions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 28 december 2026
5. [claude code permission modes, plan approval and sidebar controls](https://code.claude.com/docs/en/permission-modes), checked 28 december 2026
6. [claude code features by subscription, including ultra](https://code.claude.com/docs/en/feature-availability), checked 28 december 2026
7. [claude code help: commands](https://code.claude.com/docs/en/commands), checked 28 december 2026
8. [claude code help: workflows](https://code.claude.com/docs/en/workflows), checked 28 december 2026

## read next

- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**hermes agent vs claude code** claude pro includes claude code.](https://dusk.bot/vs/hermes-agent-vs-claude-code)
- [**what are the best claude skills to install?** four of these are already in claude.](https://dusk.bot/guides/best-claude-skills)
- [**when should i use claude code agent teams?** give each reviewer half the question.](https://dusk.bot/guides/claude-code-agent-teams)
- [**claude code exited with code 1. what went wrong?** find the error behind the number.](https://dusk.bot/guides/claude-code-exited-with-code-1)
- [**how do i use claude code for marketing?** does a $50 order qualify?](https://dusk.bot/guides/claude-code-for-marketing)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
