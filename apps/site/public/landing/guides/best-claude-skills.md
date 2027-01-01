---
title: "Best Claude skills by task | 9 picks, 4 built in"
description: "Compare nine Claude skills by job, licence and setup. See which four are built in, where to find the rest and how to spot a risky download."
url: https://dusk.bot/guides/best-claude-skills
---

# what are the best claude skills to install?

our first picks are `internal-comms` for weekly updates and `skill-creator` for a routine you keep explaining to claude. [14]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/best-claude-skills#how-made)

**you can skip the downloads for word, excel, powerpoint and pdf.** [18] with code execution on, claude uses those four built-in skills automatically when you ask for the file. [1]

## which claude skill fits my job?

we picked nine anthropic skills for distinct jobs, and the first four come with claude. [17] [18] we read what each does and the licence for its github example. nobody here ran a contest. the examples can behave differently from the versions in claude. [17]

| skill | maker and github licence | what it does | where to get it | what you need |
| --- | --- | --- | --- | --- |
| excel (xlsx) [1] | anthropic, apache 2.0 [17] | build a spreadsheet with working formulas [14] | built into claude | your figures and how to calculate each total |
| word (docx) [1] | anthropic, apache 2.0 [17] | turn a draft into a word document [1] | built into claude | notes or a draft and the layout you want |
| powerpoint (pptx) [1] | anthropic, apache 2.0 [17] | make a slide deck [1] | built into claude | the audience, main point and supporting material |
| pdf [1] | anthropic, apache 2.0 [17] | create a pdf or process an existing one [1] | built into claude | the original file or content for a new one |
| internal-comms [2] [3] | anthropic, apache 2.0 [3] | draft team updates, newsletters and incident reports [14] | claude skills list or `skills/internal-comms` on github [17] | the facts, intended readers and preferred format |
| skill-creator [2] [4] | anthropic, apache 2.0 [4] | turn your instructions into a skill folder with its supporting files [14] | claude skills list or `skills/skill-creator` on github [17] | a repeatable task and an example of a good result |
| frontend-design [2] [5] [6] | anthropic, apache 2.0 [6] | choose a layout, type and colours for an interface [5] | claude skills list or `skills/frontend-design` on github [17] | a brief with real content if you have it [5] |
| webapp-testing [2] [7] [8] | anthropic, apache 2.0 [8] | test a local web app and capture browser screenshots [17] [7] | claude skills list or `skills/webapp-testing` on github [17] | a local app, python and playwright for the github example [7] |
| mcp-builder [2] [9] [10] | anthropic, apache 2.0 [10] | build an mcp server that gives claude tools for an external service [17] [9] | claude skills list or `skills/mcp-builder` on github [17] | the service’s api details and either python (fastmcp) or typescript (mcp sdk) [9] |

## which skill should i try first?

**start with the part of a job you keep doing by hand.** if you spend friday afternoon sorting project notes into a report, try `internal-comms`. it includes a format for progress, plans and problems. [14]

```
use internal-comms to turn these notes into a friday update for my team. put each item under progress, plans or problems. name an owner only if the notes do. flag any decision we need from the reader. draft it here without sending it.

[paste notes here]
```

try it with notes that mention a delay without naming the person responsible. does the draft leave the owner open? that’s a useful way to judge whether you’d keep the skill.

if you keep correcting the same things, give `skill-creator` your rules and a finished report you’re happy to share. it can package those instructions for reuse. [14]

for a one-off report, a [well-written prompt](https://dusk.bot/guides/claude-prompts) may be all you need.

see also: [chatgpt prompts](https://dusk.bot/guides/chatgpt-prompts)

## where can i find claude skills?

**look in your skills list first.** on desktop, open **customize** → **skills**, or **plugins** if that’s what your sidebar shows. [11]

to see skills in claude, make sure code execution is on. [18]

- on free, pro, max and ultra, go to **settings** → **capabilities**. turn on **code execution and file creation**, also called **create and edit files**. [1]
- on team, skills are on by default at the organization level. [1] if skills are missing on team or enterprise, ask an owner to open **organization settings** → **plugins & skills** → **policy**. both cloud code execution and file creation and skills need to be on. [1]
- on enterprise with custom roles, at least one must include **code execution and file creation**. [11]

as of 29 december 2026, anthropic says its full github example collection is available on paid claude.ai plans. [17] on the free plan, you can enable example skills too, but anthropic doesn’t promise the entire collection there. [1] [17]

on github, open the `anthropics/skills` repository and look inside `skills` for the exact folder name in the table. [2]

## how can i tell if a skill from a stranger is safe?

**read the files before you add it.** don’t count on anthropic to review skills shared with you or those you upload yourself. [11]

on enterprise, a skill shared directly with you can arrive already turned on if it passes automated checks. [1] if that happens, choose **turn off** in the notice while you review the files. [1]

hidden instructions can make claude take actions you didn’t request. a malicious package can send private data elsewhere. [1]

- [ ] install only from sources you trust. [11]
- [ ] read `SKILL.md` from top to bottom. find what starts the skill and what it tells claude to do next. [11]
- [ ] inspect the scripts, images and other files. look up any software the skill asks claude to install. [1]
- [ ] find every outside service it contacts. work out what data would leave the chat and why that service needs it. [1]
- [ ] leave it off if you can’t explain an instruction or verify where a file goes.

claude runs skills in a sandbox, which can have internet access. [11] [12]

as of 29 december 2026, claude can install packages from approved sources by default on free, pro, max and ultra. [12] on the web and desktop, turning on **allow network egress** under **settings** → **capabilities** gives claude access to outside data. [12] anthropic doesn’t say that turning it off blocks those package installs. [12]

on team, network access is on by default for package managers only. on enterprise, it’s off by default. team and enterprise owners can turn off **allow network egress** under **organization settings** → **capabilities**. [12]

with that owner setting off, sandbox code has no internet access on team and enterprise. [12] connectors, artifacts and enabled mcp integrations can still send data. [12]

see also: [claude code plugins](https://dusk.bot/guides/claude-code-plugins)

## how do i add a skill in claude?

**directory skills turn on immediately and claude can use them automatically, so read the files first.** [19]

1. for anthropic’s examples, open the matching github folder in the table and read `SKILL.md` and the other files. [2] [17] in claude, open **skills** → **+** → **browse skills**. choose **add** on the skill you reviewed. [19]
2. type a slash in the message box and select the skill to use it by name. [11] for a downloaded folder, follow the [claude skills upload guide](https://dusk.bot/guides/claude-skills).

## how many claude skills are too many?

**in claude code, the skill list has a character budget of 1% of the model’s context window.** [16] when the list overflows, the skills you use least lose their descriptions first. [16] claude can then miss a skill because it no longer sees the keywords that match your request. [16]

as of 29 december 2026, claude code also limits each skill’s description and `when_to_use` to 1,536 characters combined. [16] run these commands one at a time to find skills worth turning off. [16]

```
/doctor
/skill-doctor
```

anthropic’s claude.ai help gives no count. [11] claude starts with each available skill’s name and a short description. it reads the full instructions when your request matches. [11]

scripts and reference files come later, when the instructions call for them. [11]

use overlap as your signal to thin the list. read the descriptions of your enabled skills and think of a request you make often. if several sound equally likely to handle it, turn off the ones you rarely use.

for example, keep a weekly update skill if it knows your team’s format. disable a second one that promises to handle every kind of business writing. try the same notes again and compare the drafts.

## which claude skills should i skip?

**skip a skill that duplicates something you already have or needs access you can’t justify.**

- **another office file bundle.** ask the built-in excel skill for a workbook first. change an input and see whether the totals update. that tells you more than a screenshot of the finished sheet. [14]
- **a skill that promises to do everything.** anthropic recommends keeping distinct jobs in separate skills. [1]
- **a developer tool for a design problem.** if the page looks wrong, start with [frontend-design](https://dusk.bot/guides/claude-design-skill). reach for `webapp-testing` when you need to reproduce a problem in a browser. [5] [7]
- **a server builder when you need an existing connection.** look through [claude connectors](https://dusk.bot/guides/claude-connectors) first. `mcp-builder` is for writing the server that provides those tools. [9] [11]

## questions

### can i edit a skill i installed from the directory?

directory skills are view-only. if the skill’s menu offers **download**, save a copy, change the instructions and upload it as your own skill. [11]

### do claude skills work in claude code too?

yes. skills also work in claude code. [1] pro, max, ultra, team and enterprise include claude code. [15] enterprise seats include no usage, so anthropic bills claude code use separately at standard api rates. [20] claude’s free plan doesn’t include claude code. [15]

to install anthropic’s example skills directly in claude code, run these commands one at a time. [17]

```
/plugin marketplace add anthropics/skills
/plugin install example-skills@anthropic-agent-skills
```

for the document skills, use this as the second command. [17]

```
/plugin install document-skills@anthropic-agent-skills
```

as of 29 december 2026, claude code v2.1.273 or later can load enabled skills from the same claude account. [1] if you set only `DISABLE_TELEMETRY` or `DO_NOT_TRACK`, sync needs v2.1.341 or later. [16] it looks for changes about every 10 minutes. [1]

this sync doesn’t work with an api key alone or a cloud provider such as amazon bedrock. [1] [16] it also stops if you set `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` or point `ANTHROPIC_BASE_URL` at a non-anthropic host. [16] sessions in bare mode or `--safe-mode` don’t sync either. [16]

sync is one-way, from your claude account to claude code. to stop it, set `syncClaudeAiSkills` to `false` in claude code settings. [1]

### does anthropic scan every skill for malicious code?

no. enterprise offers automatic scanning for eligible uploads and edits. it doesn’t cover every existing skill or scan mcp servers. a passing result can still miss behaviour you didn’t intend. [13]

### what happens if i remove a claude skill?

removing a skill you created or uploaded deletes it for you and anyone you shared it with. download a copy first if you want to keep it. a directory skill can be added again later. removing a skill shared directly with you turns it off and leaves it in your list. [11]

you can’t remove a skill that’s part of an installed plugin or one your organization requires or manages. [11]

## sources

1. [anthropic on using skills, built-in file tools and claude code sync](https://support.claude.com/en/articles/12512180-use-skills-in-claude), checked 29 december 2026
2. [anthropic’s individual skill folders on github](https://github.com/anthropics/skills/tree/main/skills), checked 29 december 2026
3. [anthropic’s internal-comms licence](https://raw.githubusercontent.com/anthropics/skills/main/skills/internal-comms/LICENSE.txt), checked 29 december 2026
4. [anthropic’s skill-creator licence](https://raw.githubusercontent.com/anthropics/skills/main/skills/skill-creator/LICENSE.txt), checked 29 december 2026
5. [anthropic’s frontend-design instructions and design brief](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md), checked 29 december 2026
6. [anthropic’s frontend-design licence](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/LICENSE.txt), checked 29 december 2026
7. [anthropic’s webapp-testing instructions for python and playwright](https://raw.githubusercontent.com/anthropics/skills/main/skills/webapp-testing/SKILL.md), checked 29 december 2026
8. [anthropic’s webapp-testing licence](https://raw.githubusercontent.com/anthropics/skills/main/skills/webapp-testing/LICENSE.txt), checked 29 december 2026
9. [anthropic’s mcp-builder instructions for python and typescript](https://raw.githubusercontent.com/anthropics/skills/main/skills/mcp-builder/SKILL.md), checked 29 december 2026
10. [anthropic’s mcp-builder licence](https://raw.githubusercontent.com/anthropics/skills/main/skills/mcp-builder/LICENSE.txt), checked 29 december 2026
11. [anthropic on finding, using, editing and removing skills](https://claude.com/docs/skills/overview), checked 29 december 2026
12. [anthropic on sandbox network access and controls by plan](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude), checked 29 december 2026
13. [anthropic on enterprise skill scanning and what it misses](https://support.claude.com/en/articles/15927065-get-started-with-skill-and-plugin-scanning), checked 29 december 2026
14. [anthropic’s internal-comms instructions and weekly update format](https://claude.com/skills), checked 29 december 2026
15. [anthropic’s plan comparison and claude code availability](https://claude.com/pricing), checked 29 december 2026
16. [anthropic on claude code skill descriptions, listing limits and account sync](https://code.claude.com/docs/en/skills), checked 29 december 2026
17. [anthropic’s github instructions for installing skill collections in claude code](https://raw.githubusercontent.com/anthropics/skills/main/README.md), checked 29 december 2026
18. [claude help: what are skills](https://support.claude.com/en/articles/12512176-what-are-skills), checked 29 december 2026
19. [claude help: browse skills](https://support.claude.com/en/articles/14328846-browse-skills-connectors-and-plugins-in-one-directory), checked 29 december 2026
20. [claude help: what is the enterprise plan](https://support.claude.com/en/articles/9797531-what-is-the-enterprise-plan), checked 30 december 2026

## read next

- [**how do i connect claude to roblox studio?** the switch is already in studio.](https://dusk.bot/guides/claude-roblox-studio)
- [**which claude scheduled tasks run with your laptop closed?** a local folder can keep a report waiting.](https://dusk.bot/guides/claude-scheduled-tasks)
- [**how do claude usage credits work?** set a cap before your next reply.](https://dusk.bot/guides/claude-usage-credits)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
