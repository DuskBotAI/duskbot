---
title: "Claude Code with Conductor on Mac, from setup to merge"
description: "Run Claude Code and Codex side by side on Mac. See which account pays, what goes to the cloud and what you lose when you delete a workspace."
url: https://dusk.bot/guides/claude-code-conductor
---

# do i need conductor to run claude code in parallel?

conductor is a third-party mac app from meta that runs claude code and codex side by side. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-conductor#how-made)

for parallel claude sessions alone, claude code already has git worktrees. [3] in conductor, give each independent task its own workspace so it gets a separate branch and copy of the files. [2]

## when should i use conductor or claude code on its own?

if you’d merge one change and reject the other, give them separate branches. if you want codex to review claude’s unfinished edit, open both chats in the same conductor workspace. [2]

| what you want | where to start | what to do |
| --- | --- | --- |
| claude code and codex on independent fixes [1] [2] | conductor | create a workspace for each fix. review the branches separately |
| a second opinion on an unfinished change [2] [13] | one conductor workspace | open another chat there. both agents can read and edit the same files |
| separate files in each terminal [3] | claude code worktrees | start each session with `--worktree` from the same git repository |
| one list of local background jobs [4] | claude code agent view | open `claude agents` to see which jobs need a reply |
| claude chats side by side without a terminal [5] | claude desktop | open the `Code` tab. right-click a session and choose `Open in` > `Split view` |
| separate branches in claude desktop [5] | the `Worktree` switch under the prompt box, or at the bottom of `Runs on` if the box is centered | turn it on before starting each session. it starts off by default |
| claude working with your laptop shut [5] [6] | claude code cloud sessions | choose `Cloud` in the desktop app. usage counts against your claude plan |
| a shared workspace where teammates can prompt agents [7] [25] | conductor cloud | use a github repository and a conductor plan with cloud access |

see also: [claude code /fork](https://dusk.bot/guides/claude-code-fork)

## what do i need to install conductor?

**you need a mac, a github sign-in and an account for the coding agent you want to run.** [8] conductor bundles claude code and codex. its desktop app doesn’t support windows or linux. [8] [9]

download conductor from `conductor.build`, drag the app into `Applications` and open it. follow the setup prompts for github and your agent. [8]

the similarly named `superbasicstudio/claude-conductor` organizes project documentation. `gemini-cli-extensions/conductor` is a plugin for planning and implementing features from specifications. [26] [27]

even for a local project, confirm your github sign-in from the mac terminal. [8]

```
gh auth status
```

if that fails, sign in from the same terminal, then restart conductor. [11]

```
gh auth login
```

already have a local git project with no remote? since conductor v0.102.1, you can add it without creating a github repository. [29] conductor cloud still requires a github repository. [7]

see also: [claude code in tmux](https://dusk.bot/guides/claude-code-tmux)

## is conductor free if i already pay for claude?

**the local app is free to use. your coding account pays for the model usage.** [9] conductor can use your claude pro or max subscription. [12] codex can use an openai api key or an existing subscription. [22]

1. open `Settings` > `Agents` > `Claude Code` and choose `CLI auth` to use your existing login. [10]
2. look at the sign-in status in that panel. for codex, open `Settings` > `Agents` > `Codex` and choose its sign-in method separately. [10]

**an api key can put the work on a separate bill.** look for `ANTHROPIC_API_KEY` in `Settings` > `Environment` and in the shell that launched conductor. claude code can use that key even when you have a subscription. [10] [12]

at the claude code prompt, see which account is active before starting more work. [12]

```
/status
```

compare [claude subscription and api costs](https://dusk.bot/guides/claude-subscription-vs-api) if you have both.

conductor cloud requires conductor pro, teams or enterprise. [7] as of 29 december 2026, conductor lists no extra compute fee on those plans. it plans to charge for cloud compute based on usage. [7] team access requires an invitation. you still bring a subscription or key for the agent. [7]

## how do i start my first claude code workspace?

**open a git repository in conductor and it creates the first workspace for you.** [2] use a project you trust. local agents can run commands and change files with your mac account’s permissions. [16]

1. choose `Open project` for a local repository or `Open GitHub project` for one on github. [2]
2. find the new branch in the sidebar. for a repository with a remote, conductor fetches from `origin` and starts from the configured base branch. your unfinished local edits won’t be there. [13]
3. open `Settings`, select the repository and choose `Scripts`. put the project’s dependency installation command in `Setup script` for future workspaces. [14]
4. open the workspace and start a claude code chat. mention the file that needs the fix and say how to verify it. [2]

for example, type this in the workspace chat after confirming which account will pay for the request.

```
fix the receipt date in Receipt.tsx. use the customer’s time zone. add a test for a purchase just before midnight. run that test and show me the diff. leave the changes uncommitted.
```

for an unrelated search bug, press Cmd+Shift+N to create another workspace. to start from an existing branch, choose `...` beside `New workspace` > `Branches` and select it. [2] [13]

## what can conductor see on my mac and in the cloud?

**local chats stay on your mac, while conductor stores cloud chats and can access the code in cloud workspaces.** [17] [18]

- **local.** model requests go straight to your provider. conductor keeps chat history in `~/Library/Application Support/com.conductor.app.production`. anyone with access to your mac account can reach that history. [17]
- **cloud.** the workspace runs in a vercel sandbox in `us-east-1`. [7] conductor can access code, logs and chat history. [18] agents can read secrets you give the workspace. [16]
- **analytics.** conductor sends feature usage and error information to posthog. an optional chat title feature can send your first message to another ai provider. [17] [18]

on your mac, `Settings` > `Account` > `Enterprise data privacy` disables features including generated chat titles and custom mcp servers. that setting doesn’t work in cloud workspaces. [17]

melty, inc., the company named in conductor’s privacy notice, says it doesn’t use customer data from the app to train models. your model provider has its own terms. [18] [17]

quitting conductor ends local sessions. cloud jobs can keep running, but the sandbox sleeps after 20 minutes without activity and stops after 23 hours and 50 minutes even when busy. files and chats survive sleep. restart interrupted builds and resend unfinished requests. [7] [19]

## how do i merge a fix or throw away a workspace?

**merge the branch to keep the fix. archive the workspace to put it aside.** you can restore an archive from `History` in the sidebar, including its chat. [21]

**to merge**, press Cmd+Shift+D to review the diff. run the project’s tests in the workspace terminal. leave a comment on any line you want the agent to revisit. [21]

creating a pull request shares your change on github. remove secrets and unrelated edits first. press Cmd+Shift+P to create the request. open `Checks` and wait for approval, passing tests and resolved comments before merging. [21]

**before archiving**, open `Settings` > your repository > `Git`. inspect `Delete branch on archive` and `Archive on merge`. the first can remove the branch. the second can start cleanup as soon as you merge. [20]

conductor v0.44.0 added a commit for uncommitted changes on archive. [30] the archive excludes the agent’s scratch folder. copy out anything you need there, then click the workspace’s archive button in the sidebar. [23]

**deleting a workspace also deletes its chat messages and attachments** as of v0.105.0. [23] if archiving fails, avoid `Delete anyway` while you still need those files. fix the archive script first. [24] [11]

## how do i run parallel claude code sessions without conductor?

**use a worktree for separate files or agent view to manage background jobs.** if you prefer a window, [claude desktop](https://dusk.bot/guides/claude-code-gui) also supports both parallel sessions and worktrees. [5]

claude code added `--worktree` in v2.1.49. [31] from a trusted git repository, run this in each terminal. leaving out the name gives each new worktree a generated name. [3]

```
claude --worktree
```

before exiting, copy out any ignored files you need. claude code can remove a clean worktree even when it contains your only copy of an ignored `.env` file. [3]

[agent view](https://dusk.bot/guides/claude-code-agent-view) arrived in v2.1.139 as a research preview. [4] each background session consumes your claude allowance. by default, claude can commit and push its worktree changes. tell it you’ll handle commits and pushes yourself if you want to review first. [4]

open agent view from your shell.

```
claude agents
```

each new prompt at the bottom starts another session. to reply to an existing one, select its row and press Space. interactive chats in other terminals appear only after you move them to the background. [4]

## questions

### why is my .env.local file missing in conductor?

open `Settings` > your repository > `Misc` > `Files to copy`. conductor defaults to `.env*` for new local workspaces. a `.worktreeinclude` file at the repository root takes precedence, and custom patterns replace the default. [15]

include `.env.local` if git ignores it and the workspace needs it. use development credentials. local agents can read the copied file. [15] [16]

### why can’t i open the same branch in another workspace?

git allows one working tree per checked-out branch. from a terminal in the repository, list the folders and branches to find the one already using it. [3] [11]

```
git worktree list
```

open that workspace to continue the work. for an independent experiment, create a new branch based on the existing one. [11]

### why does the second workspace say the port is in use?

both copies of the app may be asking for the same port. open `Settings` > your repository > `Actions` and use `CONDUCTOR_PORT` if your server accepts a custom port. [14]

for a project that starts with `pnpm dev` and accepts `--port`, put this in the action’s command field. [14]

```
pnpm dev --port $CONDUCTOR_PORT
```

### what does new conductor in the sidebar do?

since conductor v0.107.0, `New Conductor` starts a chat that can create workspaces, assign work to other agents and bring decisions back to you. [28] if you want claude to coordinate the work inside claude code, see how [agent teams](https://dusk.bot/guides/claude-code-agent-teams) differ from independent sessions.

## sources

1. [conductor from meta and the agents it runs](https://www.conductor.build/docs), checked 29 december 2026
2. [creating a first conductor workspace and sharing a branch](https://www.conductor.build/docs/first-workspace), checked 29 december 2026
3. [claude code worktrees, file isolation and cleanup](https://code.claude.com/docs/en/worktrees), checked 29 december 2026
4. [claude code agent view, background edits and usage](https://code.claude.com/docs/en/agent-view), checked 29 december 2026
5. [parallel sessions and worktrees in claude desktop](https://code.claude.com/docs/en/desktop), checked 29 december 2026
6. [claude code cloud sessions and eligible plans](https://code.claude.com/docs/en/claude-code-on-the-web), checked 29 december 2026
7. [conductor cloud plans, hosting and compute fees](https://www.conductor.build/docs/cloud/faq), checked 29 december 2026
8. [installing conductor and signing in on macos](https://www.conductor.build/docs/installation), checked 29 december 2026
9. [conductor’s included agents and who bills for usage](https://www.conductor.build/docs/reference/harnesses), checked 29 december 2026
10. [choosing a claude code or codex login in conductor](https://www.conductor.build/docs/guides/providers), checked 29 december 2026
11. [fixing conductor sign-in, branch and archive failures](https://www.conductor.build/docs/troubleshooting/issues), checked 29 december 2026
12. [claude code subscriptions and api billing in conductor](https://www.conductor.build/docs/reference/harnesses/claude-code), checked 29 december 2026
13. [conductor workspace branches and starting commits](https://www.conductor.build/docs/concepts/workspaces-and-branches), checked 29 december 2026
14. [conductor setup scripts and workspace ports](https://www.conductor.build/docs/guides/configure-settings), checked 29 december 2026
15. [which ignored files conductor copies into local workspaces](https://www.conductor.build/docs/reference/files-to-copy), checked 29 december 2026
16. [conductor local permissions and cloud sandbox access](https://www.conductor.build/docs/reference/security-and-permissions), checked 29 december 2026
17. [conductor chat storage, analytics and privacy settings](https://www.conductor.build/docs/reference/privacy), checked 29 december 2026
18. [melty’s conductor privacy notice and model training policy](https://www.conductor.build/privacy), checked 29 december 2026
19. [conductor cloud sleep and maximum sandbox lifetime](https://www.conductor.build/docs/cloud/working-with-cloud-workspaces), checked 29 december 2026
20. [conductor repository settings for branch deletion and archiving](https://www.conductor.build/docs/reference/settings), checked 29 december 2026
21. [reviewing, merging and restoring conductor workspaces](https://www.conductor.build/docs/concepts/workflow), checked 29 december 2026
22. [codex subscriptions and openai api keys in conductor](https://www.conductor.build/docs/reference/harnesses/codex), checked 29 december 2026
23. [conductor v0.105.0 changes to scratch files and deleted chats](https://www.conductor.build/changelog/0.105.0-gpt-6-3-astra), checked 29 december 2026
24. [conductor v0.50.0 deletion option after an archive failure](https://www.conductor.build/changelog/0.50.0-steering), checked 29 december 2026
25. [sharing conductor cloud workspaces with teammates](https://www.conductor.build/docs/cloud/collaboration), checked 29 december 2026
26. [superbasic studio’s claude conductor documentation framework](https://github.com/superbasicstudio/claude-conductor), checked 29 december 2026
27. [the conductor plugin for working from specifications](https://github.com/gemini-cli-extensions/conductor), checked 29 december 2026
28. [conductor v0.107.0 and the new conductor sidebar action](https://www.conductor.build/changelog/0.107.0-introducing-conductors), checked 29 december 2026
29. [conductor v0.102.1 local git projects](https://www.conductor.build/changelog/0.102.0-muse-code-in-conductor), checked 29 december 2026
30. [conductor v0.44.0 archive changes](https://www.conductor.build/changelog/0.44.0-new-sidebar-rebuilt-composer-codex-checkpoints), checked 29 december 2026
31. [claude code v2.1.49 worktree flag](https://code.claude.com/docs/en/changelog), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
