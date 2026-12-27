---
title: "Build a Friday wins summary from completed Todoist tasks"
description: "Use completion dates from one Todoist project to draft a weekly wins note. Keep task titles as evidence and leave room for the work your list never captured."
url: https://dusk.bot/routines/friday-wins-summary
---

# remember what you finished before friday slips away

**friday is a bad time to reconstruct monday from memory.** ask a bot to read what you completed in one todoist project this week.

by [the dusk bot team](https://dusk.bot/about) · checked 20 november 2026 · [how we made this](https://dusk.bot/routines/friday-wins-summary#how-made)

it groups the finished tasks into a short wins note and puts the original titles underneath. you can see what you did without turning a ticked box into a claim about results.

## the message

paste this into a chat with your bot

```
at 4 pm each friday, read completed todoist tasks for my project called "bindery work" from just after last friday’s 4 pm cutoff through this friday at 4. use my time zone and completion dates.

draft up to three wins here. group tasks only when their titles point to the same piece of work. use plain past tense. under each win, give the original task titles and completion days. mention how many other completed tasks you left out. skip routine housekeeping unless your job says to include it.

never edit tasks or share the recap. never infer a customer result from a task title. stay quiet when the full read turns up only housekeeping or nothing completed. tell me if the history is incomplete.
```

**when**

friday at 4 pm, covering completions since the previous friday cutoff

**needs**

todoist read only for tasks completed in the chosen project during a date window [3]. enter your own todoist project name.

## what comes back

an example, not a real run

```
wins for the week · bindery work
prepared the repair samples for louise hart.
- tuesday: cut linen swatches for louise hart
- thursday: mount louise hart’s repair samples

finished the stock count.
- monday: count remaining blue boards

left out: two routine supply runs.
```

## make it yours

- **choose the audience before the wording.** ask for first person if you keep a personal work journal.
- **define housekeeping in your own terms.** leave out routine supply runs unless deliveries are the work you report on.
- **give a long handoff room.** ask for one win with its supporting tasks if that project dominated your week.

## when it goes wrong

- **something due next month shows up this week.** that is correct if you finished it this week. use the completion date, even when the due date differs.
- **the recap says a client approved the samples.** look at the task verb. “prepare” supports preparation. approval needs separate evidence.

## count the work between two fridays

**give the recap a fixed cutoff so late friday work has somewhere to go.** a task you finish after this week’s cutoff belongs in next week’s note. starting on monday would quietly lose it.

if most of your work never reaches todoist, write the recap yourself. use the completed list as a memory aid.

## questions

### how do i keep a long project from looking like five separate wins?

**group by the thing you finished.** buying paper, cutting sheets and binding a sample can support one finished sample. keep each original title underneath.

### can unfinished work go in the note?

**keep it out of the wins list.** add your own progress sentence after reading the draft if someone needs to know what is still underway.

## sources

1. [dusk bot docs: routines](https://dusk.bot/docs/routines)
2. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
3. [composio: todoist actions](https://docs.composio.dev/toolkits/todoist), checked 20 november 2026

## read next

- [**pick tomorrow’s first todoist task tonight** one first move for tomorrow morning.](https://dusk.bot/routines/todoist-evening-plan)
- [**a todoist bot for deciding what gets tomorrow morning** pick a first task without moving every date.](https://dusk.bot/integrations/todoist)
- [**draft the weekly report from the work log in google docs** let dated notes carry the weekly report.](https://dusk.bot/routines/google-docs-weekly-report-draft)
- [**a weekly newsletter draft from the sources you choose** your sources, a draft, your final say.](https://dusk.bot/use-cases/newsletter)
- [**a sunday evening preview of next week's calendar** clashes and crunch days, flagged every sunday.](https://dusk.bot/routines/weekly-calendar-preview)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
