---
title: "How to run Claude Code 24/7 with your laptop closed"
description: "Start one overnight GitHub task, schedule nightly runs or keep Claude Code on a VPS with tmux. Compare monthly costs and find out why a run stopped."
url: https://dusk.bot/run-claude-code-24-7
---

# how do i run claude code 24/7 with my laptop closed?

to run claude code with your laptop closed, start a cloud job with `claude --cloud "run the tests"` or use `/schedule` for nightly runs. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/run-claude-code-24-7#how-made)

claude pro includes both for $20 a month. no plan guarantees 24 hours of uninterrupted work. usage limits and permission requests can stop a run. [6] [2] for tools that only work on your network, run claude code on an awake server there. [3]

## how much does it cost to run claude code overnight?

**overnight runs cost $0 extra on models included in your claude pro allowance.** cloud sessions and scheduled tasks draw from the same allowance. [1] [2] each total includes the $20 claude pro plan. prices are for personal use, billed monthly, as of 30 december 2026. [6]

| setup | use it for | monthly total with claude pro |
| --- | --- | --- |
| claude code cloud session [1] | one job on a github branch | $20 |
| cloud scheduled task [2] | nightly tests or a review on each new pull request | $20 |
| vps with tmux [3] [10] | a private test database or custom tools | $44 with a 4 gib digitalocean droplet |
| dusk bot on dusk cloud plus [4] [15] | managing jobs across apps from your phone | $40 |
| claude code on your laptop [3] | local files with the laptop plugged in and awake | $20 |

## does claude code keep running when i close my laptop?

**yes, if the work runs in the cloud or on a server.** a local session pauses when your laptop sleeps, even with remote control on. [1] [3]

1. connect github at [claude.ai/code](https://claude.ai/code) and grant access to your repository. choose only that repository. the alternative, `/web-setup`, gives access to all repositories your `gh` login can reach. [1]
2. push your current branch, including the failing test. with the claude github app on the repository, `claude --cloud` clones that branch and sees only what you pushed. without the app, claude code can upload your local repository instead, including uncommitted changes to tracked files. [1]
3. in your project folder, run the command below. replace `api` with your test folder.

```
claude --cloud "run the tests in api on a new branch.
fix one failure at a time. commit each fix and push only the new branch.
don't change the public api, delete tests or push to main.
stop when all tests pass or the same test fails 3 times.
list what you changed and what you skipped."
```

keep the **stop when** line. it's an instruction, so don't count on it to cap spending. if you use pro, open **settings** and **usage** in claude. review any paid usage credits and the monthly spending limit. [13]

before you close the lid, open the session at [claude.ai/code](https://claude.ai/code) and look for the failing test by name. if the test needs a file you never added to git, the cloud copy won't have it. [1]

to start from your phone, tap **code** in the claude app. choose the repository and branch, then send the task. [18]

see also: [when your laptop is closed](https://dusk.bot/agents-when-laptop-closed)

## does putting claude code in the background move it to the cloud?

**no. your laptop still runs a local job after `/bg`.** remote control lets you steer that job from a phone. neither moves the work off a sleeping laptop. [12] [3]

say a release test failed on your laptop. you need the result before you get back. pick the command by what the test needs.

| what the test needs | where to run it | what to verify before you leave |
| --- | --- | --- |
| a change you pushed to github | `claude --cloud` with a prompt [1] | the cloud session can see the failing test |
| a database only your server can reach | `claude --remote-control` inside tmux there [3] [17] | the server can run the test after you disconnect |
| a file that exists only on your laptop | `/bg` on the laptop [12] | the laptop will stay awake |

**if you need the result on your phone, try it while you're still at your desk.** open the session on mobile and ask for the branch and the name of the failed test. [18]

## how do i run claude code every night?

**use `/schedule` in a local claude code session or open [scheduled tasks](https://claude.ai/code/routines).** these tasks run in the cloud. [2]

1. choose the repository and a daily start time in your time zone. leave a gap after the last build you want to test. [2]
2. **name the branch in the prompt.** otherwise each nightly run starts from a fresh copy of the default branch. [2] try “run the api tests on the release branch. for each failure, give me the command to reproduce it. leave the files alone.”
3. remove any connectors the tests don't need. claude code includes all your connected claude.ai connectors by default. [2]
4. click **create**, then **run now**. open the run in **history** to see which tests ran. [2]

each [cloud schedule](https://dusk.bot/guides/claude-scheduled-tasks) has a minimum interval of one hour. your account can start 100 scheduled runs an hour. extra scheduled runs wait. [2] to review pull requests as they open, choose a github event. you can also start a task with an api call. [2]

**which limit applies to a nightly test?**

**scheduled**

- 100 starts an hour across your account
- extra runs wait

**run now**

- 30 starts an hour per task, shared with api triggers
- extra requests fail

**out of usage**

- without usage credits, new runs can fail
- wait for your limit to reset

limits as of 30 december 2026. the same task also counts one-off restarts toward its 30. run now has a separate cap of 100 per hour across your account. [2]

## how do i keep claude code running on a vps after i disconnect?

**start claude code inside tmux on the server.** tmux keeps the session alive when you disconnect from ssh. screen works too. [3]

claude code needs at least 4 gb of memory. [9] a basic digitalocean droplet with 4 gib costs $24 a month. [10] allow more memory for large builds.

start with a fresh server. give it access only to the files and test databases you need. install claude code and tmux, then copy your project over. use your own login and folder below.

1. connect with `ssh you@your-server`
2. start a session with `tmux new -s claude`
3. open your project with `cd your-project`
4. run `claude --remote-control` and give claude the task
5. press **ctrl+b**, release both keys, then press **d**. wait for tmux to say it detached. [17]

**try reconnecting before you leave.** close ssh, sign back in and run `tmux attach -t claude` to find the same session. [17] detach again. a reboot ends the session. you handle updates and backups.

[remote control on your phone](https://dusk.bot/claude-code-from-your-phone) needs a paid claude login. in `/config`, turn on **push when actions required** for permission requests and questions. [3]

if you use an api key, skip remote control. run `claude` in step 4 and reconnect over ssh. [3]

see also: [always-on cost calculator](https://dusk.bot/tools/always-on-cost)

## why did claude code stop overnight?

**claude code can spend the night waiting for permission.** look for a question in the last run. [1] [2] new scheduled sessions in anthropic's cloud usually start in auto mode. claude can still ask after repeated blocks. [2]

- **no scheduled run.** if github access expires, claude code skips runs. reconnect within 72 hours and the schedule resumes. after that, reconnect and switch the task back on. [2]
- **usage limit reached.** run `/usage` to see how much of your plan remains. [13] pro, max and team have five-hour and weekly limits. [6] [14] verified ultra accounts have a weekly limit and no five-hour limit. [6]
- **local session offline.** wake the laptop and let it reconnect. if you closed the interactive terminal, run `claude --continue` in the project folder, then `/remote-control` if needed. [3]
- **cloud environment expired.** reopen the session at [claude.ai/code](https://claude.ai/code). the conversation survives, but you can lose edits and commits you never pushed. [1]

## does anthropic allow unattended claude code jobs?

**yes. anthropic offers cloud sessions and scheduled tasks on paid claude plans.** [1] [2]

as of 30 december 2026, anthropic's consumer terms prohibit automated access unless you use an anthropic api key or anthropic permits it. [7] pro, max and ultra limits assume ordinary individual use. [8]

you can sign in with your own plan on a hosted computer. the host must meet anthropic's conditions and run the unmodified claude code app. a third party can't route other people's requests through your plan. [8]

for heavy automation or a service your team shares, consider the [api](https://dusk.bot/guides/claude-subscription-vs-api). you pay by usage. set a workspace spending limit in claude console before the first night. [13] read anthropic's current terms before you choose. [7] [8]

## when would i use dusk bot?

**use dusk bot when you want a bot with a job, like a morning brief on overnight failures.** it runs claude code for you on your computer, your own server or dusk cloud. for one github fix, anthropic's cloud session is simpler. [1]

we make dusk bot, a desktop app for running ai bots. each bot has a name, memory and routines. you can text it from your phone. [5] [20]

if you choose claude, you sign in to anthropic's official claude code app yourself. you can also add an api key. [5] either way, you pay for claude separately from hosting. [21]

- **[dusk cloud](https://dusk.bot/pricing) plus** costs $20 a month. the computer sleeps when idle and wakes in seconds. [4] [15]
- **[your own server](https://dusk.bot/docs/your-own-server)** costs whatever the host charges. use ubuntu 22.04 or 24.04 with 4 gb of memory, since claude code needs that much. [9] paste one line and wait about ten minutes. there are no ports to open, and the app is free for personal use. [19]

a new bot starts on **Full access**. through composio, gmail sends wait for your yes by default. messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to review each one. this setting doesn't cover clicks on a website or a pasted app token. [22]

![The Computer panel in dusk bot shows the current computer online and an option to add a cloud computer or a server.](https://dusk.bot/art/shots/computer.webp?v=3dc119ed)

the computer panel shows where your bots run. on your own computer, routines pause while it sleeps. [16]

## questions

### can claude code run for 24 hours straight?

a server can stay up all day, but claude code can still stop at a plan limit or wait for permission. [3] [6] for a job that needs to start every night, use a cloud scheduled task. [2]

### can i move a running claude code session to the cloud?

in claude desktop, open the session menu in the **code** tab and choose **continue in cloud**. in a terminal, `claude --cloud` with a prompt starts a new session. it leaves your current conversation behind. [1]

### how do i run claude code in the background?

type `/bg` in claude code to free up your terminal. run `claude agents` to find the session again. the job still runs on that computer, so keep it awake. [12]

### can i run claude code every 15 minutes?

yes, in a running session. try `/loop 15m look for new test failures`. if claude is busy, it runs once when idle. recurring loops expire after 30 days on version 2.1.330 or later. earlier versions give you 7 days. [11]

## sources

1. [claude code docs: cloud sessions](https://code.claude.com/docs/en/claude-code-on-the-web), checked 30 december 2026
2. [claude code docs: cloud scheduled tasks](https://code.claude.com/docs/en/routines), checked 30 december 2026
3. [claude code docs: remote control](https://code.claude.com/docs/en/remote-control), checked 30 december 2026
4. [dusk bot pricing](https://dusk.bot/pricing)
5. [dusk bot docs: getting started](https://dusk.bot/docs/getting-started)
6. [claude pricing](https://claude.com/pricing), checked 30 december 2026
7. [anthropic consumer terms](https://www.anthropic.com/legal/consumer-terms), checked 30 december 2026
8. [claude code docs: legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), checked 30 december 2026
9. [claude code system requirements](https://code.claude.com/docs/en/setup), checked 30 december 2026
10. [digitalocean basic droplet prices](https://www.digitalocean.com/pricing/droplets), checked 30 december 2026
11. [claude code loops and scheduled tasks in a session](https://code.claude.com/docs/en/scheduled-tasks), checked 30 december 2026
12. [claude code background sessions and agent view](https://code.claude.com/docs/en/agent-view), checked 30 december 2026
13. [claude code usage and spending limits](https://code.claude.com/docs/en/costs), checked 30 december 2026
14. [claude team plan limits](https://support.claude.com/en/articles/9266767-what-is-the-team-plan), checked 30 december 2026
15. [dusk cloud hosting](https://dusk.bot/docs/dusk-cloud)
16. [dusk bot routines](https://dusk.bot/docs/routines)
17. [tmux getting started](https://github.com/tmux/tmux/wiki/Getting-Started), checked 30 december 2026
18. [claude code on mobile](https://code.claude.com/docs/en/mobile), checked 30 december 2026
19. [dusk bot on your own server](https://dusk.bot/docs/your-own-server)
20. [dusk bot phone app](https://dusk.bot/docs/phone)
21. [dusk bot account and billing](https://dusk.bot/docs/account-and-billing)
22. [dusk bot docs, app permissions](https://dusk.bot/docs/files-and-apps)

## read next

- [**how do i schedule a claude code routine?** what runs while the laptop sleeps?](https://dusk.bot/guides/claude-code-routines)
- [**what is an always-on ai agent?** will the report be ready by 7 am?](https://dusk.bot/glossary/always-on-ai-agent)
- [**when should i use claude code agent teams?** give each reviewer half the question.](https://dusk.bot/guides/claude-code-agent-teams)
- [**claude code exited with code 1. what went wrong?** find the error behind the number.](https://dusk.bot/guides/claude-code-exited-with-code-1)
- [**how do i use claude code for marketing?** does a $50 order qualify?](https://dusk.bot/guides/claude-code-for-marketing)
- [**claude code for non-developers** was saturday ever confirmed?](https://dusk.bot/guides/claude-code-for-non-developers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
