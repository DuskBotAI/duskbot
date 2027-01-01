---
title: "Claude prompts for work: 12 examples to copy"
description: "Copy 12 Claude prompts for emails, decisions, writing, planning and data. See which line to change, what to review and how to save a prompt."
url: https://dusk.bot/guides/claude-prompts
---

# 12 claude prompts you can copy and use for work

pick one of the 12 prompts below and replace the line in brackets. remove confidential details first.

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-prompts#how-made)

paste it into claude with your material to compare offers, turn notes into a brief or rewrite a draft in your voice. good claude prompts name the job and spell out what you want back. [9] [1]

## how do i write better prompts for claude?

start with what the reader needs to do next. here’s anthropic’s advice in five lines, applied to a factory shift handover. [1]

| what to include | how to use it in a handover |
| --- | --- |
| the source material [1] | if the shift log is long, put it above your question. [1] |
| the background [10] | explain that the incoming crew missed the handover. [10] |
| a specific job [9] | find the faults still holding up production. [9] |
| the evidence [1] | ask for the latest log entry that supports each finding. [1] |
| the format [1] | one row per machine with the fault, owner and conditions for restarting. [1] |

see also: [claude certification](https://dusk.bot/guides/claude-certification)

## where does my data go when i use these prompts?

**as of 29 december 2026, model training is opt-out on free, pro, max and ultra.** [4] team and enterprise have no training by default. [4]

on personal plans such as free and pro, anthropic transfers personal data to its servers in the us, and may send it to other countries. [2]

for commercial products such as enterprise and the api, anthropic stores data in the us. [3] unless agreed otherwise, it may route traffic for processing to the us or selected countries in europe, asia and australia. [3] support work may also take place in other countries. [3]

developer platform users and enterprise users on usage-based billing can choose where their traffic is routed. [3]

## how do i pull decisions out of emails, reports and notes?

**ask for the line where someone agreed.** a proposed date can survive a whole email thread without anyone accepting it.

for long material (20,000 tokens or more), anthropic recommends putting the text above your question in the same message. [1] keep dates and speaker names where you can.

**1. sort out a messy thread**

**before**

```
summarise this email thread.
```

**after**

```
[i need to know whether to book the hall.]
read the thread by date, ignoring quoted duplicates.
quote the latest reply on each condition with sender and date.
group the conditions under agreed, proposed and unresolved.
draft a question for the biggest gap. leave it in chat.
```

look for an old reply that appears new because someone forwarded it. did anyone withdraw an earlier offer?

**2. cut a long document to decisions**

```
[focus on the move to weekend opening.]
for each decision, quote the approval and name its section.
list what changes and when. write “unstated” for missing dates.
put recommendations still awaiting approval at the end.
if nothing was approved, say so.
```

trace the start dates back to the report. a review date can look like a deadline.

**3. turn [meeting notes](https://dusk.bot/use-cases/meeting-notes) into a brief**

```
[write for the designer taking over the booking form.]
turn my notes into a brief covering the goal, deliverable and how we’ll judge the finished work.
keep optional ideas separate. flag missing requirements.
end with the question blocking the first draft, if any.
```

could the designer tell when the work is finished? strike any requirement nobody agreed to.

## how do i compare two offers or find gaps in a plan?

**start with the condition that would change your mind.**

**4. compare two offers**

remove account numbers and any names or prices you can’t share. label each offer with its source. for long offers, fill in both blocks above your question. [1]

```
<document>
  <source>supplier a</source>
  <document_content>[first offer with confidential details removed]</document_content>
</document>
<document>
  <source>supplier b</source>
  <document_content>[second offer with confidential details removed]</document_content>
</document>
```

```
[my priority is delivery before opening day.]
compare the offers side by side on timing, total cost and exclusions.
keep the original figures. flag different quantities or billing periods.
quote each delivery commitment. mark missing fees “unknown”.
say which offer meets my priority or what i need to ask first.
```

look for the event that starts the clock. a supplier promising to dispatch by friday hasn’t promised friday delivery.

**5. find what’s missing in a plan**

```
[the doors must open on saturday.]
work backwards from that outcome. find dependencies the plan takes for granted.
for each, name the task at risk and a way to confirm readiness.
lead with the gap that would take longest to fix. explain why.
```

look for work assigned to someone who’s still waiting on another team. an owner alone won’t fix that delay.

## how can claude help me say something difficult?

**rehearse the conversation first.** if you need a written follow-up, ask for the draft in one message, the review in the next, then the revision. [1]

**6. prepare for a hard conversation**

```
[i want to agree on how much notice we need for shift changes.]
using my notes, write an opening i can say aloud.
describe what happened and its effect. leave motives out.
ask for a specific change. then play my colleague, raise a plausible objection and wait for my reply.
```

cut any accusation you couldn’t back up with an example.

**7. rewrite in my voice**

label your draft and your writing samples separately. anthropic suggests 3 to 5 examples. [1]

```
[this is a follow-up to a colleague.]
rewrite my draft using the rhythm and formality of my samples.
take facts only from the draft. preserve uncertainty and commitments.
return the message alone.
```

read it aloud. did a tentative date turn into a promise?

**8. check my own draft**

```
[the reader needs to approve a revised deadline.]
read my draft as the recipient. tell me what you think i’m asking for.
quote confusing lines and explain the likely misreading.
suggest the smallest fix for each. leave the draft intact.
```

compare the first answer with the action you intended. if they differ, fix the request before polishing the wording.

## how do i turn text into a table or extract data?

**use a table when you want to scan the results.** for an import, spell out the fields and the output format. [1] choose how to represent missing values based on what your importer accepts.

**9. make a table from text**

```
[use columns for item, quantity, unit and delivery date.]
turn the order emails above into a table with one row per item per order.
keep original units. mark missing values “unstated”.
flag possible duplicates without merging them.
```

match a multi-item order to its rows. watch for boxes counted as individual items.

**10. extract receipt data**

```
[extract merchant, date, currency and total.]
return only a valid json array with one object per receipt.
copy values as strings exactly as printed. use null for missing fields.
add a source field with the receipt’s filename or label.
```

match totals to the receipts, especially where a subtotal appears above tax. make sure every receipt has an entry before importing.

## how do i plan my week and make time to learn?

**give claude your fixed commitments first.** pick something you can practise in the time left.

**11. plan a week**

```
[protect mornings for writing.]
use my appointments, tasks and time estimates to draft a weekly timetable here.
keep appointments fixed. ask about missing durations before scheduling.
list what won’t fit. leave my calendar unchanged.
```

look for back-to-back meetings in different places and deadlines that leave no time for someone else to review your work.

**12. learn a topic**

```
[i know how to calculate a mean. teach me when to use a median.]
show two similar cases that call for different choices.
explain which detail matters and why. give me a fresh problem and wait for my answer.
if i struggle, offer a hint before showing the solution.
```

try explaining the difference without borrowing claude’s wording. for the averages example, redo the arithmetic yourself.

## how do i save a prompt in claude?

**use project instructions for rules that belong in every chat in a project.** use a [claude skill](https://dusk.bot/guides/claude-skills) for a job you repeat across projects. [11] [12]

as of 29 december 2026, all plans include projects, with a maximum of five on free. [11]

**save project instructions**

only team and enterprise let you share classic projects. [11] people with view access to a shared classic project can read its instructions and reference material. [5]

these steps are for classic projects. anthropic is moving some pro, max and ultra projects to a new version in beta. [11] projects that move keep your instructions, and every thread starts with them. [11]

keep the original project. deleting it permanently erases its chats from both versions. [11]

1. open your classic project and choose **set project instructions**. [5]
2. paste the lines you want to reuse. leave out today’s thread and the bracketed line. choose **save instructions**. [5]
3. keep reusable writing samples in project knowledge. [11]

**make a custom skill**

as of 29 december 2026, anthropic’s skills overview lists custom uploads on claude.ai only for pro, max, ultra, team and enterprise. [6] its help article includes free in the setup instructions. [8]

since the pages disagree, look for the upload option below if you’re on free. even if it’s missing, you can use anthropic’s built-in skills with code execution enabled. [12]

claude can load a matching skill automatically. write the description narrowly so it applies to the right tasks. [12] [6]

first, on free, pro, max or ultra, open **settings** → **capabilities** and turn on **create and edit files** (called **code execution and file creation** in the older settings layout). [8]

save this as `SKILL.md` in a folder named `thread-decisions`. [6]

```
---
name: thread-decisions
description: Extract decisions when asked to review an email thread.
---
quote the latest confirmation with sender and date.
separate proposals from decisions. flag reversals.
keep any suggested reply in chat.
```

zip the folder itself. [7] choose **plugins** → **add** → **upload plugin**. if your sidebar shows **customize**, use **customize** → **skills** → **+** → **+ create skill** → **upload a skill**. [8]

select the zip and make sure the skill is on. if the upload option is missing at work, your organisation may have disabled skill creation. [8] on team and enterprise, an owner can upload it for the whole organisation instead. [8] [12]

on team, skills are on by default for the organisation, but an owner may still need to turn on cloud code execution and file creation. [8] on enterprise, an owner may need to turn skills on. [8]

on team and enterprise, an owner can open **organization settings** → **plugins & skills** and use the **policy** tab to enable **cloud code execution and file creation** and **skills** if needed. [8]

see also: [best claude skills](https://dusk.bot/guides/best-claude-skills)

## questions

### what if claude gives me a generic answer?

point to a sentence that could describe any project. ask claude to replace it with a detail from your notes and show where that detail came from. you can give that feedback in the same conversation. [10]

### do i need to start a claude prompt with “act as an expert”?

no. a role can help set the tone, but you can describe the job directly. [1] [9] for a draft review, try naming the person who has to approve it.

### can i keep one prompt out of claude’s memory?

yes. before sending the first message in a new chat, open **+** and turn off **memory**. [5] [memory](https://dusk.bot/guides/claude-memory) is off for that chat. [5]

## sources

1. [anthropic’s prompting guide on instructions, examples and evidence](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices), checked 29 december 2026
2. [anthropic’s privacy policy on international data transfers](https://www.anthropic.com/legal/privacy), checked 29 december 2026
3. [anthropic on commercial customer data storage](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 29 december 2026
4. [anthropic’s comparison of model training by claude plan](https://claude.com/pricing), checked 29 december 2026
5. [claude help on project instructions, sharing and memory](https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects), checked 29 december 2026
6. [anthropic on skill files and how claude selects a skill](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview), checked 29 december 2026
7. [claude help on writing and packaging custom skills](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills), checked 29 december 2026
8. [claude help on uploading and enabling skills](https://support.claude.com/en/articles/12512180-use-skills-in-claude), checked 29 december 2026
9. [claude help on giving specific instructions](https://support.claude.com/en/articles/7996853-introduction-to-prompt-design), checked 29 december 2026
10. [claude help on background context and improving a prompt](https://support.claude.com/en/articles/7996857-my-prompt-isn-t-giving-me-a-helpful-answer), checked 29 december 2026
11. [claude help on classic project sharing and the new projects beta](https://support.claude.com/en/articles/9517075-what-are-projects), checked 29 december 2026
12. [claude help on anthropic’s built-in skills and who can use them](https://support.claude.com/en/articles/12512176-what-are-skills), checked 29 december 2026

## read next

- [**what are claude artifacts and how do i share them?** share the work without a public chat link.](https://dusk.bot/guides/claude-artifacts)
- [**how do i use claude for word with tracked changes?** keep the edits you agree with.](https://dusk.bot/guides/claude-for-word)
- [**claude vs chatgpt: which should you use?** five projects or five files per project.](https://dusk.bot/vs/claude-vs-chatgpt)
- [**can claude generate images?** from svg code to a png you can use.](https://dusk.bot/guides/can-claude-generate-images)
- [**how do i write a cover letter with chatgpt that sounds like me?** one good story fits on half a page.](https://dusk.bot/guides/chatgpt-cover-letter)
- [**how do i use chatgpt for content creation?** one customer question, six useful drafts.](https://dusk.bot/guides/chatgpt-for-content-creation)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
