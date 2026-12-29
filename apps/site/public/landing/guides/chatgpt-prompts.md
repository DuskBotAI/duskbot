---
title: "17 ChatGPT prompts for work, with examples you can copy"
description: "Copy 17 work prompts for meetings, writing, decisions and spreadsheets. See a filled-in email example, an Excel formula and three follow-ups for vague replies."
url: https://dusk.bot/guides/chatgpt-prompts
---

# what are the best chatgpt prompts for work?

**give chatgpt a task, the material to use and the result you need.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/guides/chatgpt-prompts#how-made)

for a meeting recap, ask for a table of agreed tasks, owners and deadlines from your notes, with a blank wherever nobody agreed. pick one of the 17 prompts below and replace the brackets. the three short follow-ups at the end help you fix a weak draft.

## what’s a good chatgpt prompt for almost any task?

**1. give chatgpt the job and the reader.** include the next decision if it changes what the reader needs to know. [1]

```
use [notes or source material] to [task]
for [audience].
they need to [next action]. give me
[format and length].
keep [important detail] unchanged.
if a missing fact could change the
result, ask me first.
```

**filled in for a print job**

```
draft a short email to the buyer asking
for proof approval.
lead with the deadline. use only these
notes.
approval needed by noon today.
friday delivery is possible if the proof
clears by noon.
the printer hasn’t guaranteed a delivery
date.
```

**one way to write the email**

can you approve the print proof by noon today? friday delivery is possible if we meet that cutoff. the printer hasn’t confirmed the date yet.

noon is the approval deadline. **possible** is the word to keep beside friday.

| what you need to do | start with | have this ready |
| --- | --- | --- |
| decide what fits this week | prompts 2 to 5 | offers, hard deadlines and blocks of time you can’t move |
| run a meeting or hand work over | prompts 6 to 9 | the decision you need, notes and outstanding questions |
| read a document or trace a number | prompts 10 to 13 | the original file or the column names and rules |
| learn a skill or review a draft | prompts 14 to 17 | a problem to practise on or a brief to compare against |

see also: [chatgpt scheduled tasks](https://dusk.bot/guides/chatgpt-scheduled-tasks)

## how do i make a decision and plan my week?

**start with whatever could rule out an option.** a cheap print quote won’t help if the posters arrive after the show.

**2. compare offers.** keep unanswered questions separate from failed requirements.

```
compare [offers] against [requirements].
mark each requirement met, missed or
unknown. quote the relevant line and
name the offer it comes from.
list the questions that could move an
offer out of “unknown”.
recommend a qualifying offer based on
[priority]. if none qualify, say so.
```

**3. challenge your first choice.** ask for something you can find out before committing.

```
i’m leaning toward [choice] because
[reason]. use [evidence] to make the
strongest case against it.
what finding would change the decision?
how could i find out by [deadline]?
```

still choosing between options you dislike? try [brainstorming a different approach](https://dusk.bot/guides/chatgpt-for-brainstorming).

**4. plan the week.** give unfinished work somewhere to go.

```
fit [tasks, time estimates and
deadlines] around [fixed commitments]
within [working hours].
leave [amount of time] open for
surprises. show start and finish times
each day. don’t split [tasks that need
uninterrupted time]. list what won’t
fit.
```

**5. rescue the week.** use this when a new request eats the afternoon.

```
revise [weekly plan] now that [change]
has taken [time]. protect [commitments].
show only what moves, the earliest new
finish dates and who needs to hear about
each change.
```

## what should i ask before a meeting and write afterward?

**go in with a decision to make. leave with a record of who agreed to what.**

**6. prepare the agenda.** move routine updates out of the meeting.

```
i have [minutes] with [attendees] to
settle [decision]. turn [notes] into a
timed agenda.
put anything we can read beforehand in a
separate paragraph. end with the exact
question we need to answer.
```

**7. sort the notes.** a suggestion can sound remarkably like a deadline by the next morning.

```
using only [meeting notes], separate
decisions, suggestions and open
questions.
put each agreed task in a table with its
owner and due date. leave gaps blank.
quote the words showing agreement beside
each task.
list missing owners and dates below the
table as questions.
```

**8. write the follow-up.** lead with the question the reader is waiting on.

```
draft a reply to [email thread] using
[confirmed facts]. answer the last
unanswered question first.
ask for [action] by [deadline]. avoid
promising [unconfirmed detail]. leave it
as a draft.
```

see the [email prompts](https://dusk.bot/guides/chatgpt-email) for other kinds of replies.

**9. hand over unfinished work.** give the person covering you a place to start.

```
turn [work notes] into a handover for
[colleague]. open with where i stopped.
for each unfinished task, give the next
action, the file to open and the point
at which to ask for help. flag missing
details.
```

for a recurring team meeting, try the [meeting notes prompt](https://dusk.bot/use-cases/meeting-notes) with a copy of last week’s minutes. see if it keeps a proposed deadline out of the task list.

**which parts of the print job belong in a handover?**

**action to take**

- ask the buyer for proof approval by noon.

**question to carry over**

- can the printer confirm friday delivery after approval?

**promise to leave out**

- a guarantee that the order will arrive on friday.

## how do i read a long document or make sense of a spreadsheet?

**ask for an answer you can trace back to a passage or a row.** chatgpt can invent quotes and references. compare important ones with the original. [2]

**10. read for a question.** an exception buried at the end could change your answer.

```
use only [document] to answer
[question]. give the short answer first,
then the section heading and a
supporting quote.
look elsewhere in the document for
exceptions. say if it doesn’t cover my
case.
```

**11. compare drafts.** skip wording changes that leave the work untouched.

```
compare [old version] with [new version]
for [team]. show each old rule beside
its replacement and explain what we now
need to do differently.
include rules that disappeared entirely.
```

**12. find the gap in a total.** keep possible duplicates visible until you know why they’re there.

```
compare the sum of [rows with item ids
and amounts] with [reported total]. show
the difference.
list repeated ids and missing amounts
separately. include every numeric amount
in the first calculation.
if an amount is missing, label the sum
incomplete. don’t infer zero.
```

**13. get a spreadsheet formula.** try it on a task due exactly on the cutoff date. that task should stay unflagged.

```
in [spreadsheet app], write a formula
for [cell] that flags open tasks due
before [cutoff date cell].
due dates are in [column] and status in
[column]. flag only rows marked [open
status].
skip blank dates and dates stored as
text. keep the cutoff fixed when i fill
down.
give me a case where the flag appears
and one where it stays blank.
```

## how can i tell if the spreadsheet prompt gave me a good formula?

**try the cases where the answer should stay blank.** for prompt 13, put a due date in `B2`, a status in `C2` and a fixed cutoff date in `F1`. use dates without times. here’s an example for the flag in `D2` in english excel. [7]

```
=IF(AND(C2="open",ISNUMBER(B2),ISNUMBER($F$1),B2<$F$1),"late","")
```

copy the formula down. the row references should change while `$F$1` keeps pointing at your cutoff. [8] a formula with `<=` would also flag work due on the cutoff itself.

| due date | status | expected flag |
| --- | --- | --- |
| day before cutoff | open | late |
| cutoff day | open | blank |
| day before cutoff | closed | blank |
| no date | open | blank |

excel stores dates as numbers. [10] `ISNUMBER` skips text, even if it looks like a date. [9] it also accepts ordinary numbers. look at the date columns before relying on the flags.

for a single formula you can share just the cell addresses and rules. compare excel assistants if you want one to edit the workbook itself.

## how can i learn something new and review my work?

**give yourself a chance to spot the mistake before you read the solution.**

**14. learn a tricky distinction.** changing a single detail makes the difference easier to see.

```
explain [concept] through [a task i
know]. show an example that fits the
definition and a near miss.
change only one detail between them.
explain why it matters.
```

**15. practice on a fresh problem.** leave the answer out of the question.

```
using [study notes], give me a new
situation where i need to apply [skill].
wait for my attempt.
if i’m wrong, give me a hint and let me
try again before showing the solution.
```

**16. review against the brief.** find missing work before spending time on wording.

```
compare [draft] with [brief]. for each
requirement, quote the line that meets
it or mark it missing.
rank the fixes by their effect on
[goal]. leave the draft unchanged.
```

**17. catch overstatements.** look for the small edits that change what you’re claiming.

```
compare [draft] with [original notes].
flag any sentence where a possibility
became a promise or a team result became
my personal achievement.
show the smallest edit that restores the
original meaning.
```

for a job application, use the [resume prompts](https://dusk.bot/guides/chatgpt-resume-prompts) to pin down your contribution. then build your [cover letter](https://dusk.bot/guides/chatgpt-cover-letter) around an example you can explain in an interview.

## how do i save a chatgpt prompt so i can reuse it?

**save the instructions that stay the same. bring fresh notes each time.** choose the narrowest place the instruction applies. here’s who can use each option as of 30 december 2026.

| what you keep repeating | where to save it | who can use it |
| --- | --- | --- |
| a preference for short replies across chats | custom instructions | all plans on web, desktop, ios and android [3] |
| one client’s writing rules and reference files | a project | signed-in free, go, plus, pro, business, enterprise and edu users, subject to workspace settings [4] |
| a repeatable job like turning notes into a task table | a skill | eligible business, enterprise, healthcare and edu users, depending on workspace settings and availability [5] |

**custom instructions on web and desktop.** open **Settings** → **Personalization** → **Custom instructions** → **ChatGPT**. select **Enable custom instructions** if prompted. enter your rule in **ChatGPT instructions** and select **Save**. [3]

**on ios and android**, open **Settings** → **Customize ChatGPT**. turn on **Enable customization** and fill in **Custom Instructions**. [3]

**projects on the web.** hover over **Projects** and select **+** for **New project**. name it and select **Create project**. inside, open **•••** → **Project settings** → **Instructions**. these instructions override your general ones within that project. [4]

**skills.** open **Plugins** → **Skills** → **Add** → **Create with chat**. give it your prompt, explain when to use it and follow the installation steps. chatgpt can then use the skill automatically. [5]

see also: [best chatgpt apps](https://dusk.bot/guides/best-chatgpt-apps)

## what if chatgpt’s answer sounds bland?

**pick the sentence you’d hesitate to send and ask for one change.** try one of these three follow-ups in the same chat. [1]

**too vague?** give the claim a fact to stand on.

```
replace [vague claim] with a detail from
[notes] that only fits this job. if
there isn’t one, cut it.
```

**too formal?** give it a sample of your own writing.

```
rewrite [passage] to match the rhythm
and formality of [something i wrote].
keep the facts from the passage.
```

**too much background?** tell it what the reader already knows.

```
[reader] already knows [background].
open with [decision they face] and cut
anything that won’t help them choose.
```

## questions

### can i ask chatgpt to remember a prompt word for word?

keep the exact wording in custom instructions or project instructions. chatgpt’s memory can miss details from earlier conversations, and what it remembers can change over time. [6]

### how long can my chatgpt custom instructions be?

as of 30 december 2026, free and go allow 1,500 characters. plus, pro, business, enterprise and education allow 5,000. changes apply to new replies in chats that use those instructions, including existing conversations. [3]

### can i save a good chatgpt answer as an example for next time?

yes. in a project chat, open the response’s message menu and choose **Add to project sources**. in a later project chat, point to that example and say which parts to keep. [4]

### how do i run a prompt every week without pasting it again?

for a weekly planning reminder, open **Scheduled** → **New task** in chatgpt on the web if available. [11] for a handover from files in a project folder, dusk bot, the desktop app we make, can run a [weekly routine](https://dusk.bot/scheduled-ai-tasks). local runs need the app open and your computer awake. [12] [13]

## sources

1. [openai’s guide to writing and refining chatgpt prompts](https://learn.chatgpt.com/docs/prompting), checked 30 december 2026
2. [openai on incorrect answers and invented references](https://help.openai.com/en/articles/8313428-does-chatgpt-tell-the-truth), checked 30 december 2026
3. [openai help on custom instructions and character limits](https://help.openai.com/en/articles/8096356-chatgpt-custom-instructions), checked 30 december 2026
4. [openai help on projects, instructions and saved responses](https://help.openai.com/en/articles/10169521-projects-in-chatgpt), checked 30 december 2026
5. [openai help on creating and installing chatgpt skills](https://help.openai.com/en/articles/20001066-skills-in-chatgpt), checked 30 december 2026
6. [openai help on what chatgpt memory retains](https://help.openai.com/en/articles/8590148-memory-in-chatgpt), checked 30 december 2026
7. [microsoft on excel’s IF and AND functions](https://support.microsoft.com/en-us/excel/using-if-with-and-or-and-not-functions-in-excel), checked 30 december 2026
8. [microsoft on fixed and relative cell references](https://support.microsoft.com/en-us/excel/switch-between-relative-absolute-and-mixed-references), checked 30 december 2026
9. [microsoft on testing cell values with ISNUMBER](https://support.microsoft.com/en-us/excel/functions/is-functions), checked 30 december 2026
10. [microsoft on how excel stores dates](https://support.microsoft.com/en-us/excel/functions/date-function), checked 30 december 2026
11. [openai help on setting up scheduled tasks](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 30 december 2026
12. [dusk bot docs on project folders](https://dusk.bot/docs/files-and-apps)
13. [dusk bot docs on schedules and missed runs](https://dusk.bot/docs/routines)

## read next

- [**how do i use chatgpt for content creation?** one customer question, six useful drafts.](https://dusk.bot/guides/chatgpt-for-content-creation)
- [**how do i get chatgpt to fix my grammar without rewriting me?** fix the grammar. keep the voice.](https://dusk.bot/guides/chatgpt-grammar-check)
- [**claude vs chatgpt: which should you use?** five projects or five files per project.](https://dusk.bot/vs/claude-vs-chatgpt)
- [**can chatgpt analyze videos?** a timestamp doesn’t mean it heard the audio.](https://dusk.bot/guides/can-chatgpt-analyze-videos)
- [**can chatgpt edit photos?** change the background. keep the freckles.](https://dusk.bot/guides/can-chatgpt-edit-photos)
- [**can chatgpt make videos?** gifs in chat, realistic video by plugin.](https://dusk.bot/guides/can-chatgpt-make-videos)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
