---
title: "Claude Code insights and how to use the report"
description: "Run /insights in Claude Code, find the HTML report, see which sessions count and turn a recurring mistake into a project rule or skill."
url: https://dusk.bot/guides/claude-code-insights
---

# how do i run /insights in claude code?

claude code’s `/insights` reviews recent sessions on this machine using your plan or api tokens. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-insights#how-made)

to generate the html report, type `/insights` at the claude code prompt and press Enter. [1] the report at `~/.claude/usage-data/report.html` shows where requests went wrong and suggests fixes. [2]

## should i use /insights, /usage or team analytics?

use `/insights` to find work you keep having to redo. use `/usage` to see what’s eating into your allowance. [1] [2]

for the team or enterprise dashboard, click your initials at the bottom left of claude.ai. choose **analytics → claude code**. owners and primary owners have access on both plans. enterprise admins can also view usage analytics. [4]

commands and dashboard options from the docs, read 29 december 2026.

| what you want to know | where to look | what you get |
| --- | --- | --- |
| why you keep correcting claude [1] [2] | `/insights` | a review of recent work, including misunderstood requests and buggy code. generating it uses tokens |
| what to try differently [1] [2] | `/insights` | suggestions based on how you use claude code across projects on this machine |
| how much the current session cost [2] | `/usage` → **session** | token counts and an estimated cost. the estimate isn’t your subscription bill |
| which tools use your allowance [2] | `/usage` → **plan usage breakdown** | shares for skills, subagents, plugins and mcp servers on pro, max, ultra, team and enterprise |
| your activity over time [1] | `/usage` → **stats** | your activity figures. `/stats` opens this tab directly |
| which skills your team uses [4] | **analytics → claude code → usage** | top skills, tool use and sessions by agent type. the figures refresh daily |
| how many merged pull requests include claude’s work [3] [4] | **analytics → claude code → productivity** | contribution figures require the github integration and repositories on github.com. zero data retention rules them out |
| how much each api user spent [3] | `platform.claude.com/claude-code` → **team insights** | estimated spend by user or api key. use the console’s cost page for actual charges |

## how do i run /insights and open the html report?

**open claude code on the computer where you did the work.** the command works on any plan with any provider. cloud sessions don’t offer it. [2] [1]

if you’re at your shell prompt, start an interactive session first. [8]

```
claude
```

inside claude code, type `/` to open the command menu. type `insights` to narrow the list. pressing Enter starts the analysis and uses tokens on your usual account. [1] [2]

```
/insights
```

follow the report link in claude’s reply. to read it again, open `~/.claude/usage-data/report.html` in your browser. claude code also saves a dated copy of each run in that folder. [2] [9]

- **mac.** in finder, choose **go → go to folder**. paste `~/.claude/usage-data/` and press Return. [12]
- **windows.** open `%USERPROFILE%\.claude\usage-data\` in file explorer and look for `report.html`. [5]

## does /insights send anything to a model?

**yes. your usual model provider runs the analysis under your regular account.** the report lives on your computer, and the analysis counts against your plan or api usage. [2]

claude code keeps local conversations in `~/.claude/projects/`. each transcript can contain your messages, tool calls and their results. that includes file contents a tool read and anything a command printed. [5] [6]

if your project restricts sending session material to a model provider, review that restriction before running the report. the location of the html file tells you where to find the result, not who processed it.

if you only need to [reduce token usage](https://dusk.bot/guides/reduce-claude-code-token-usage), start with the usage breakdown. at the claude code prompt, type the following. [2]

```
/usage
```

press d for the last 24 hours or w for the last 7 days. a recommendation’s percentage tells you how much usage it affects. you won’t necessarily save that percentage by following it. [2]

## how far back does claude code insights look?

**the default cleanup period is 30 days. a report can cover fewer sessions than you expect.** claude code normally removes old terminal transcripts after that much inactivity. [6] [7]

three things determine what you’ll find in the report.

- **where you worked.** `/insights` leaves out sessions from other devices and claude.ai. if you split work between a laptop and a desktop, read the report on each machine. [2]
- **what’s still on disk.** the `cleanupPeriodDays` setting controls how long claude code keeps terminal transcripts. raising it won’t bring back files that claude code already deleted. [7]
- **which sessions qualify.** each run analyzes up to 200 sessions it hasn’t analyzed before. it skips very short sessions. [2]

look at the header before drawing conclusions. in anthropic’s example, `200 sessions (412 total)` means the report covers 200 of the 412 sessions. the larger number includes sessions the report left out. [2]

if you changed the retention period, the [claude code settings guide](https://dusk.bot/guides/claude-code-settings) can help you find the file you edited.

## how do i turn a suggestion into a rule or a skill?

**save a rule for a decision you keep explaining. make a skill for a review you keep repeating.** claude code can load project rules across sessions. a skill holds instructions for a particular job. [10] [11]

suppose the report points to misunderstood requests about monthly revenue. your shop counts a sale when the customer pays. an order placed in march and paid in april belongs in april’s revenue.

**save the decision.** at the claude code prompt, open the memory menu and select the project’s `CLAUDE.md` file. [10]

```
/memory
```

add a line like this to the file.

```
- group revenue by `paid_at`. use `created_at` for order counts.
```

the [claude code memory guide](https://dusk.bot/guides/claude-code-memory) explains where to put instructions that apply across projects.

**save the review.** if you often ask claude to inspect revenue queries, create `.claude/skills/review-revenue/SKILL.md` in the project. the setting below keeps claude from starting the skill on its own. [11]

```
---
description: review a monthly revenue query for date mistakes
disable-model-invocation: true
---
read revenue.sql without editing it.
identify the date column in each filter and grouping.
trace an order placed in march and paid in april.
flag any line that keeps the payment out of april revenue.
```

use your query’s filename in place of `revenue.sql`. running the skill adds its instructions to the conversation and uses tokens. [11] at the claude code prompt, type the name of the skill folder with a slash in front. [11]

```
/review-revenue
```

the example asks about filters as well as grouping. a query can group by payment date and still lose april’s sale by filtering on the order date first.

see also: [claude code best practices](https://dusk.bot/guides/claude-code-best-practices), [claude skills](https://dusk.bot/guides/claude-skills)

## why won’t /insights open my report?

**look for a new copy in `~/.claude/usage-data/` before spending tokens on another run.** if you find one, open the html file directly. [5] [2]

if the file is missing or the command stops, get your installed version from your shell. [8]

```
claude --version
```

- **the link won’t open on windows or the path contains spaces.** v2.1.335 fixed both cases. [9]
- **claude says the report is ready, but there’s no new file.** before v2.1.325, claude code could say this when no session qualified. if you have only very short chats, wait until you have a longer session to review. [9] [2]
- **analysis fails on a saved conversation.** v2.1.334 fixed a failure caused by a tool call with no name. v2.1.136 fixed crashes from malformed tool inputs. [9]

if your version predates the fix, [update claude code](https://dusk.bot/guides/update-claude-code) before trying again.

## how do i delete an insights report?

**remove both copies of the latest report if you want it gone.** keep a backup first if you’ll need that exact report again. permanently deleting both files leaves you without that copy. [2] [13]

1. open `~/.claude/usage-data/` on the machine that generated the report. [5]
2. for the latest run, select `report.html` and the timestamped copy from the same run. for an older report, select its dated copy. [2]
3. move the selected files to the trash. on a mac, you can press Command+Delete. emptying the trash permanently deletes its contents. [13]

removing the whole `usage-data/` folder also removes past reports and cached analysis. leave `~/.claude/projects/` alone if you want to resume your conversations and keep project memory. [5]

if you’d prefer to wait, claude code removes reports older than `cleanupPeriodDays` at startup. the default is 30 days. [2]

## questions

### why does /insights recommend auto mode?

claude code v2.1.281 added an estimate of how many recent permission prompts auto mode could have handled. [9] the report can show it when auto mode is available and you ran most recent sessions without it. [2] use the estimate to decide which interruptions deserve a closer look.

### does the 30-day limit apply to claude desktop and cowork?

from v2.1.248, claude code normally keeps transcripts of sessions you started or most recently continued in desktop or cowork regardless of age. `desktopSessionCleanupPeriodDays` gives them an age limit. managed retention settings and certain healthcare configurations can still apply the regular cleanup period. [5] [7]

### why does /insights fail on bedrock, vertex or foundry?

older versions could fail when your account couldn’t reach the default opus model. v2.1.269 fixed that problem on bedrock, vertex, foundry and gateway deployments by using the session model there instead. [9] if that matches your setup, look at the installed version before changing model access.

### what happened to /cost and /stats?

claude code combined them into `/usage` in v2.1.118. both shortcuts still work. [9] at the claude code prompt, `/stats` takes you straight to the stats tab. `/cost` also opens `/usage`. [1] neither shortcut starts an insights report.

## sources

1. [claude code commands and the slash menu](https://code.claude.com/docs/en/commands), checked 29 december 2026
2. [insights reports, token costs and usage breakdowns](https://code.claude.com/docs/en/costs), checked 29 december 2026
3. [claude code team and api analytics](https://code.claude.com/docs/en/analytics), checked 29 december 2026
4. [opening the team and enterprise analytics dashboard](https://support.claude.com/en/articles/12883420-view-usage-analytics-for-team-and-enterprise-plans), checked 29 december 2026
5. [where claude code keeps reports and session data](https://code.claude.com/docs/en/claude-directory), checked 29 december 2026
6. [how claude code stores local transcripts](https://code.claude.com/docs/en/data-usage), checked 29 december 2026
7. [transcript cleanup and retention settings](https://code.claude.com/docs/en/settings-reference), checked 29 december 2026
8. [starting claude code and finding its version](https://code.claude.com/docs/en/cli-reference), checked 29 december 2026
9. [claude code command changes and report fixes](https://code.claude.com/docs/en/changelog), checked 29 december 2026
10. [editing project instructions and rules](https://code.claude.com/docs/en/memory), checked 29 december 2026
11. [creating and running a project skill](https://code.claude.com/docs/en/skills), checked 29 december 2026
12. [opening a folder by its path in finder](https://support.apple.com/guide/mac-help/go-directly-to-a-specific-folder-on-mac-mchlp1236/mac), checked 29 december 2026
13. [moving files to the trash and deleting them on mac](https://support.apple.com/guide/mac-help/delete-files-and-folders-on-mac-mchlp1093/mac), checked 29 december 2026

## read next

- [**how do i use the frontend design skill in claude code?** give claude a reason to pick that layout.](https://dusk.bot/guides/claude-code-frontend-design-skill)
- [**how do i use claude code game studios on my own?** play the first level before you plan the rest.](https://dusk.bot/guides/claude-code-game-studios)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)
- [**what does /simplify do in claude code?** clean up the code. review the edits.](https://dusk.bot/guides/claude-code-simplify)
- [**should i use superpowers in claude code?** what happens after you approve the plan.](https://dusk.bot/guides/claude-code-superpowers)
- [**should i use aitmpl or make my own claude code template?** read the files before you install them.](https://dusk.bot/guides/claude-code-templates)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
