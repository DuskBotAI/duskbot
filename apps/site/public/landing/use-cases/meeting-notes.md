---
title: "Turn meeting notes into decisions and action items"
description: "Use a Notion meeting page to recover decisions, agreed owners and open questions. Try a routine that keeps the exact wording beside each action."
url: https://dusk.bot/use-cases/meeting-notes
---

# turn meeting notes into a decision log

**“we could try friday” makes a terrible deadline.** ask a dusk bot to turn your written meeting notes into a decision log.

by [the dusk bot team](https://dusk.bot/about) · checked 20 november 2026 · [how we made this](https://dusk.bot/use-cases/meeting-notes#how-made)

it can read the notion page and put each agreement beside the line that supports it. take unanswered questions back to the room before anyone starts work.

## the routine

**use the notes the participants can correct.** give the bot the notion page for your recurring review.

paste this into a chat with your bot

```
each thursday at noon, read today's dated section on our notion review page at https://www.notion.so/c0b67ca1355243a8888f1b197d2d7ae1. return decisions, accepted actions and open questions here. quote a short line for each decision. for actions, copy the owner and due date only when someone agreed to them. leave either blank when missing.

if two statements disagree, look for a later decision that settles them. if you can't find one, show both lines. skip last week's items. if today's notes are missing or unfinished, say so. leave notion as you found it.
```

**when**

thursdays at noon, after the team finishes writing

**needs**

read only access to notion and a link to the recurring meeting page. paste your own page link into the message.

what comes back looks like this (an example, not a real inbox)

```
example minutes
agreed | keep paper labels for the pilot | “paper for this run”
action | terence will order the labels | due date open
question | switch to foil for the full run? no decision in the notes
```

## what counts as a decision

**a useful recap tells someone what they can act on.** keep suggestions under discussion until the notes record an agreement. look for words like “i'll order” or “let's keep the current version.” a person mentioned in a question hasn't accepted an assignment.

## build the log from the page

**make each entry traceable to the meeting.**

1. open the dated heading in notion and read the blocks beneath it. [1]
2. follow relevant nested notes. mark any section the bot cannot read.
3. put each decision and its supporting line together. pull out actions separately so a decision without an owner stays visible.

## give participants the last word

**take disputed wording back to whoever made the call.** read the proposed action aloud if it changes someone's workload. the meeting chair can settle an ambiguous date or ask for a volunteer. keep the log in chat until that review finishes.

if you need a recording or a transcript from a live call, pick a meeting recorder. this routine starts with text.

## the guard rails

- give the bot read only access to the notes. [2] creating tasks is a separate decision.
- keep personnel discussions out of the page you give it. quote only what the recap needs.
- when the note taker records a correction, use the corrected wording and keep the meeting date with it.

## try it in 2 minutes

1. pick a finished notion meeting page
2. find one suggestion and one agreement
3. ask for each under its own heading
4. match the decision to the original line

## what it looks like

invented notes from a packaging review

before

```
“foil might look better.” later: “paper for this run.” terence offers to order paper labels. someone asks if friday is possible.
```

after the bot

```
the decision log gives the pilot a material and the order an owner. friday stays in the questions until terence accepts it.
```

an illustration with made-up names and numbers.

## what it could save you

a possible 6 minutes per meeting

```
10 minutes writing the recap from notes
- 4 minutes comparing entries with the notes
= 6 minutes per recap
```

a rough estimate. it assumes:

- time a recap of a meeting you usually attend
- include corrections in your review time
- take the original notes in both cases

## mistakes people make

**turning the agenda into minutes**

use the part written during the meeting. an agenda item only shows what people meant to discuss.

**carrying last week's owner forward**

ask who accepted the action this time. leave it open if the notes never say.

## questions

### can it work with notes i typed by hand?

yes. paste the text into chat for a single recap. include the date and who was speaking where that affects the meaning.

### what if a decision happened after the meeting?

add a dated follow-up from the decision maker. ask for a fresh log that distinguishes it from what the group agreed in the room.

## sources

1. [composio: notion actions](https://docs.composio.dev/toolkits/notion), checked 12 november 2026
2. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)

## read next

- [**turn promises in notion meeting notes into tasks** give each task a line in the minutes.](https://dusk.bot/routines/notion-meeting-notes-to-tasks)
- [**a notion bot that keeps the next step easy to find** clearer notes, with a smaller edit scope.](https://dusk.bot/integrations/notion)
- [**turn sales notes into crm updates you can verify** see the old value beside the new one.](https://dusk.bot/use-cases/crm-updates)
- [**give new notion notes a proper home** new notes, under the parent you chose.](https://dusk.bot/integrations/notion/create-notion-page)
- [**ai agents for founders and solopreneurs** a starter team, and the routines to copy.](https://dusk.bot/for/founders)
- [**an ai assistant for students who want to learn** study help that leaves the learning to you.](https://dusk.bot/for/students)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
