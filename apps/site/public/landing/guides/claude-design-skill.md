---
title: "Claude design skill or Claude Design? How to choose"
description: "Compare Claude Design, frontend-design and canvas-design. Find the install menu and copy a complete SKILL.md for your own brand."
url: https://dusk.bot/guides/claude-design-skill
---

# do i need claude design or a claude design skill?

**use claude design in the app to make a prototype or a one-pager.** [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-design-skill#how-made)

a design skill is a folder of instructions claude loads when your request matches its description. [4] pick `frontend-design` for a web interface or `canvas-design` for a poster. [1] [2]

## which claude design skill should i use?

start with the job. take a cinema that needs a booking screen, a poster and a fresh programme every week. anthropic publishes `frontend-design` and `canvas-design` as separate examples in its public skills repository. [17]

| what you want | what to use | what to ask for |
| --- | --- | --- |
| a booking flow you can click through [3] | claude design | mock up the seat picker, then edit it on the canvas beside your chat. [3] |
| a better layout for the booking website [1] | `frontend-design` | plan the type, colours and layout around the film listings before writing the code. |
| a poster for the foyer [2] | `canvas-design` | make a static piece of artwork with minimal text, as a png or pdf. |
| a weekly programme in the cinema’s house style [4] | your own design skill | keep the type and spacing the same when the films change. [4] |

## where do i find claude design?

**open a chat and choose output → design in the message box.** [3] the separate site closed on 14 december 2026. its old address now opens claude. [18]

as of 29 december 2026, claude design is on by default on free, pro, max, ultra, team and enterprise. [3] on team and enterprise, your organization also needs to have artifacts turned on. [13] if your enterprise organization uses custom roles, your role needs access to artifacts too. [13] you can start without installing a skill.

try a brief that gives you something to click.

```
mock up a mobile booking screen for a small cinema. show the cinema screen at the top of the seating plan. when i pick a seat, put its row and number on the booking button. let me switch showings if the film is sold out.
```

the design opens as an [artifact](https://dusk.bot/guides/claude-artifacts). leave a comment on the button to change its wording. use chat to change the whole booking flow. if claude misses a comment, paste it into chat. [3]

need a poster file? claude design can export a png or pdf too, under **share → export**. [3] pick `canvas-design` when you want the skill’s approach to composition and artwork. [2]

## what should i check before adding someone else’s skill?

**read the whole folder before you turn it on.** a skill can carry code and tell claude to install other software. [6]

- start with the author. for anthropic’s examples, look for `anthropics/skills` on github. open `SKILL.md` and read when the skill wants to run. [4]
- inspect the scripts, the packages they need and any bundled images. follow references to other files. [6]
- look for web addresses and instructions to send files elsewhere. a rule about headline spacing has no reason to upload your client’s deck. [6]

in claude chat, the skill folder goes into claude’s isolated computing environment. [4] code there can still reach the internet if network settings allow it. hidden instructions could trick claude into sending out data it can read. that’s one risk of [prompt injection](https://dusk.bot/glossary/prompt-injection). [7]

on free, pro, max and ultra, network access is on for package installs from approved sources. [7] **allow network egress** under **settings → capabilities** controls access to external data sources. [7]

by default, team allows access only to package managers and enterprise has network access off. [7] on team and enterprise, an owner can block internet access for code by turning off **allow network egress** under **organization settings → capabilities**. [7] connectors and artifacts can still send data. [7]

before you use a confidential brief, look at your training settings. as of 29 december 2026, anthropic lists model training as opt-out on free, pro, max and ultra, and “None by default” on team and enterprise. [8] on free, pro and max, the switch is under **settings → privacy → help improve our ai models**. [9]

see also: [best claude skills](https://dusk.bot/guides/best-claude-skills), [claude image generation](https://dusk.bot/guides/can-claude-generate-images)

## how do i add a design skill in the claude app?

**look in your skills list first.** on free, pro, max and ultra, you can turn on example skills and upload your own. [6] anthropic’s repository readme says all its examples are available on paid claude plans. [19] if you’re on the free plan and don’t see `frontend-design`, use the zip instructions in step 2. [6]

**step 1.** make sure code execution is on for your plan. [6]

- on an individual plan, open **settings → capabilities**. turn on **code execution and file creation**, called **create and edit files** in the newer layout. [6]
- on team and enterprise, an owner must make sure **cloud code execution and file creation** and **skills** are on under **organization settings → plugins & skills → policy**. [6] on team, skills are on by default for the organization. [6]
- if you have custom roles on enterprise, at least one must include **code execution and file creation**. [5]

**step 2.** open **plugins** in the sidebar, or **customize → skills** in the older layout. [4] if the skill is already there, select **turn on** or **enable**. if it’s in the directory, choose **add** on its listing. [5]

if it’s missing, open `github.com/anthropics/skills` and choose **code → download zip**. [14] [15] unzip it, then zip only the `frontend-design` or `canvas-design` folder inside `skills/` and upload it in step 3. [4]

before uploading on team or enterprise, ask an owner to make sure **user-created skills** or **members can create plugins** is on. [4] if you have custom roles on enterprise, at least one must also include **create skills**. [4]

**step 3.** for a downloaded skill or your own file, choose **add → upload skill**. if that choice is missing, use **add → upload plugin** and select the zip containing your skill folder. [4] [6]

if your sidebar still says **customize**, use **customize → skills → + → + create skill → upload a skill** in step 3 instead. [6]

**step 4.** turn the uploaded skill on. to pick it yourself in a chat, type `/` in the message box and select its name. [5]

as of 29 december 2026, claude’s free plan doesn’t include claude code. [8] in claude code, add anthropic’s marketplace once, then install its example skills as a set. [14]

```
/plugin marketplace add anthropics/skills
/plugin install example-skills@anthropic-agent-skills
```

see also: [frontend design skill](https://dusk.bot/guides/claude-code-frontend-design-skill)

## how do i write a design skill for my own brand?

**write down the corrections you keep making.** put them in `SKILL.md` below a short header that tells claude when to use them. [4]

here’s a complete example for a fictional cinema. it borrows colours from anthropic’s brand example. the layout rules and bans are choices for this programme. [4]

```
---
name: lantern-programme
description: Apply Lantern Cinema's house style when creating or revising its weekly film programme.
---

# lantern cinema weekly programme

## colours
- use white paper and charcoal #2e2e2e for body text.
- set film titles in navy #004e89.
- reserve coral #ff6b35 for the rule below the cinema name.

## type
- cinema name: montserrat bold, 32pt.
- film titles: montserrat bold, 24pt.
- times and notes: open sans regular, 11pt.

## spacing and layout
- leave a 0.5 inch margin on every side.
- align all film titles to the same left edge.
- leave a blank line between listings.
- keep each time and booking status with its film title.
- wrap long titles before reducing the type size.

## bans
- no gradients, drop shadows or extra typefaces.
- never use colour alone to indicate a sold-out showing.
- never invent a screening time or a film description.

before delivery, compare every listing with the original brief.
```

save it as `lantern-programme/SKILL.md`. if you rename the folder, change `name` to match. use lowercase letters, digits and hyphens, up to 64 characters. [4]

the skill uploader accepts a single `.md` file with `name` and `description`, a `.skill` file or a zip. [4] for a zip, compress the folder itself. when you open the archive, you should see `lantern-programme/` first, with `SKILL.md` inside. [4]

for a personal skill in [claude code](https://dusk.bot/guides/claude-skills), save the file at `~/.claude/skills/lantern-programme/SKILL.md`. [4]

## how can i tell if the design skill helped?

**give claude the same brief in separate chats, once with the skill off and once with it on.** leave the house rules out of the prompt so you can see what the skill contributes.

```
make a one-page pdf of this week’s lantern cinema programme using these sample listings.

afternoon: low tide
evening: the last train from the end of the world, sold out
```

look at the longer title first. does it wrap cleanly? can you tell which film sold out if you print in black and white? did claude add a time you never gave it?

if claude overlooks the skill, select it by name and repeat the brief. if that works, revise the `description` to include the words you normally use for the job. [4] [5] if it loads and still shrinks the title, tighten the rule about wrapping.

## questions

### what licence do anthropic’s design skills use?

anthropic says many skills in its public repository use the apache 2.0 licence. [19] the individual `LICENSE.txt` files for `frontend-design` and `canvas-design` both list apache 2.0. [10] [11] read the licence in another skill’s folder before assuming the same terms apply.

### do i need a brand skill if i have a claude design system?

you can skip the skill if your design system already covers the colours, type and components you want in new designs and [slide decks](https://dusk.bot/guides/claude-slides). [12] a skill can still carry job-specific rules, such as how to mark a sold-out film.

as of 29 december 2026, design systems are in beta on pro, max, ultra, team and enterprise. an enterprise owner has to enable them. free includes claude design but leaves out design systems. [12] [3]

### does claude design have its own weekly limit?

no. as of 29 december 2026, design work shares usage limits with your other claude work, including claude code. [3] if you run out of included usage, wait for the reset or use usage credits if you’ve enabled them. [3]

on usage-based enterprise plans, the seat fee includes no usage. anthropic bills all usage separately at api rates, so there’s no included allowance to reset. [16] older enterprise plans with standard or premium seats still include an allowance. [16]

### can i edit a design skill from the directory?

directory skills are view-only. if the skill’s menu offers **download**, save a copy, edit its instructions and upload it as your own skill. [5]

## sources

1. [anthropic’s frontend-design instructions for web interfaces, typography and layout](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md), checked 29 december 2026
2. [anthropic’s canvas-design instructions for static png and pdf artwork](https://raw.githubusercontent.com/anthropics/skills/main/skills/canvas-design/SKILL.md), checked 29 december 2026
3. [anthropic on starting, editing and exporting a claude design](https://support.claude.com/en/articles/14604416-get-started-with-claude-design), checked 29 december 2026
4. [anthropic on writing, packaging, uploading and testing custom skills](https://claude.com/docs/skills/how-to), checked 29 december 2026
5. [anthropic on finding, enabling and selecting skills in the app](https://claude.com/docs/skills/overview), checked 29 december 2026
6. [anthropic on skill availability, upload permissions and security risks](https://support.claude.com/en/articles/12512180-use-skills-in-claude), checked 29 december 2026
7. [anthropic on network access and data risks during code execution](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude), checked 29 december 2026
8. [anthropic’s plan comparison and model training defaults](https://claude.com/pricing), checked 29 december 2026
9. [anthropic on changing the model improvement privacy setting](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
10. [anthropic’s apache 2.0 licence for frontend-design](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/LICENSE.txt), checked 29 december 2026
11. [anthropic’s apache 2.0 licence for canvas-design](https://raw.githubusercontent.com/anthropics/skills/main/skills/canvas-design/LICENSE.txt), checked 29 december 2026
12. [anthropic on applying a design system to designs and decks](https://support.claude.com/en/articles/14604397-set-up-your-design-system-in-claude-design), checked 29 december 2026
13. [anthropic on the artifacts requirement for claude design on team and enterprise](https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude), checked 29 december 2026
14. [anthropic’s public skills repository and claude code installation commands](https://github.com/anthropics/skills), checked 29 december 2026
15. [github on downloading a repository as a zip](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives), checked 29 december 2026
16. [anthropic on enterprise usage billing and older seat allowances](https://support.claude.com/en/articles/11526368-how-am-i-billed-for-my-enterprise-plan), checked 29 december 2026
17. [anthropic github: skills directory](https://github.com/anthropics/skills/tree/main/skills), checked 29 december 2026
18. [claude changelog: design built into claude](https://claude.com/changelog/claude-design-built-into-claude), checked 29 december 2026
19. [anthropic github: skills readme](https://raw.githubusercontent.com/anthropics/skills/main/README.md), checked 29 december 2026

## read next

- [**12 claude prompts you can copy and use for work** twelve prompts. one line to change.](https://dusk.bot/guides/claude-prompts)
- [**how do i connect claude to roblox studio?** the switch is already in studio.](https://dusk.bot/guides/claude-roblox-studio)
- [**which claude scheduled tasks run with your laptop closed?** a local folder can keep a report waiting.](https://dusk.bot/guides/claude-scheduled-tasks)
- [**how do claude usage credits work?** set a cap before your next reply.](https://dusk.bot/guides/claude-usage-credits)
- [**claude code remote control: how to use it from your phone** approve commands while you're away.](https://dusk.bot/claude-code-from-your-phone)
- [**how do i run claude code 24/7 with my laptop closed?** one job tonight or a run every night.](https://dusk.bot/run-claude-code-24-7)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
