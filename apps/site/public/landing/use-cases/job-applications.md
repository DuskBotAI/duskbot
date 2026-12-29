---
title: "An AI job application assistant that shows its evidence"
description: "Match job requirements to your own work in Google Docs. Copy a prompt that separates what you did from team results and flags gaps before you apply."
url: https://dusk.bot/use-cases/job-applications
---

# how can i use ai to answer job application questions?

give an ai job application assistant the exact question and a list of projects you worked on.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/use-cases/job-applications#how-made)

ask for an answer with a source beside each claim and a separate list of skills it couldn't verify. dusk bot, a desktop app for running ai bots, can read those notes in google docs. [1] [2] personal use on your computer costs $0, plus any ai charges. [5]

## the routine

**give the bot a place to look for your next application.** keep the posting, question and word limit in a document called `roles to apply for`. mark the role you want to work on as `next`. put your own project notes in a second document called `work examples`.

in dusk bot, choose **Connect apps**. link [google docs](https://dusk.bot/integrations/google-docs) through your own composio account and give the bot read-only access. send the links to both documents with this message. [1] [2]

paste this into a chat with your bot

```
each wednesday at 6 pm, read the role marked next in my google doc called roles to apply for. stay quiet if none is marked. if several have that mark, ask me which one i want.

copy the employer, exact question and word limit. read my work examples doc. for each requirement, list what i personally did, what the team achieved and what you couldn't find. include the source heading for every match.

draft a first-person answer using the strongest example. stay under the word limit if there is one. put the evidence and any questions for me below the answer. never add tools, dates, qualifications or results. leave everything in this chat. don't edit the documents, open a hiring portal, contact anyone or submit anything.
```

**when**

wednesdays at 6 pm. remove the next mark yourself after reviewing the draft.

**needs**

links to the job postings and your work examples, plus read-only google docs access

what comes back looks like this (an example, not a real inbox)

```
stockroom lead · example screening answer

i taught seasonal staff how to spot a misplaced item. i showed them how to match the code on the bin to the shelf guide i wrote.

evidence · work examples, winter intake
open question · did you supervise staff after training?
```

## what should i put in my work examples?

**choose a task you could explain on a call tomorrow.** give it a heading. add the problem, what you did yourself, who else helped and what happened next. remove confidential names and details.

| the role asks for | evidence to look for | what to ask before claiming more |
| --- | --- | --- |
| training staff | a walkthrough you led or a guide you wrote | did you also supervise their work? |
| managing a budget | spending decisions you could approve | did you own the budget or prepare the figures? |
| improving a process | a step you changed and the result you observed | did anyone measure how much time it saved? |

if you already have a [resume draft](https://dusk.bot/guides/chatgpt-resume-prompts), use it to find projects worth describing. a job title alone won't tell the bot what you did.

## how do i tailor the answer to the question?

**match the verb in the question to an action in your notes.** if the employer asks how you taught someone, show the part of the lesson that made the task clear. a list of tools won't answer that question.

1. compare each sentence with the heading the bot cited. put team results in the team's voice.
2. remove any number you can't trace to a record. describe the change directly instead.
3. paste only the finished answer into the employer's form. use its word counter if it has one. keep the prompts and source notes out of your application.

see also: [form filling](https://dusk.bot/use-cases/form-filling)

**who can take credit for a team project?**

**say what you did**

- wrote the shelf guide
- led the walkthrough

**credit the team**

- updated the induction program
- covered the extra shifts

**leave out without proof**

- managed the department
- cut training time in half

example for a stockroom role. use your own record of the work.

## can i try the prompt without scheduling it?

**yes. attach a copy of the posting and your notes in chat.** replace the first paragraph of the prompt with a request to read the attachments once. remove the reference to google docs too. [2]

for more applications, send the weekly version and read the schedule card. try **Run now** in the bot's side panel. the app must be open and your computer awake for local runs. [3]

## should i let ai submit job applications for me?

**keep the final submission in your hands.** follow the employer's rules for ai assistance. if they ask for your unaided writing, write it yourself. skip this routine for bulk applications.

read every sentence aloud before you submit. if the first follow-up question would force you to backtrack, change the verb or choose a better example.

## the guard rails

- keep the connection read only. leave hiring portals, browser access and recruiter email out of this job. **Ask for approval** adds a pause before file changes and commands. [4]
- answer questions about eligibility, work authorization and personal declarations yourself. keep identity documents out of the writing sample.
- remove client details and other private material before sharing notes. your messages go to the ai provider you choose. [6]

## how can i show leadership without claiming i managed staff?

**show the part of the job you led.** here the applicant can describe training new hires. the notes say nothing about managing their shifts.

work examples · winter intake

```
warren wrote the shelf guide and led the walkthrough for seasonal staff. he showed them how to spot misplaced items by comparing the bin code with the guide.

the team updated induction and covered the extra shifts.
```

draft for a question about training

```
i wrote a shelf guide for seasonal staff and led their first stockroom walkthrough. i showed them how to spot a misplaced item by comparing its bin code with the guide.
```

an illustration with made-up names and numbers.

## mistakes people make

**turning the employer's wish list into your skills list**

use the posting to choose evidence. only your own history can support the claim.

**adding a percentage to make a story sound stronger**

describe an observable result you can explain. add a number only if your records support it.

## questions

### what if i have no direct experience with a requirement?

give the nearest relevant example if the question allows it. name the gap. teaching someone to use a system doesn't mean you administered it.

### can i reuse the same draft for another company?

reuse the evidence and start again from the new question. one employer may ask what went wrong. another may want to know how you taught someone to handle it.

### can i use the same notes for a cover letter?

yes. pick the project that best explains why you want this role. keep the detailed examples for screening questions. try a [cover letter prompt](https://dusk.bot/guides/chatgpt-cover-letter) for the first draft.

## sources

1. [composio: google docs actions](https://docs.composio.dev/toolkits/googledocs), checked 30 december 2026
2. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [dusk bot docs: a bot’s computer](https://dusk.bot/docs/computer)
5. [dusk bot prices and ai billing](https://dusk.bot/pricing)
6. [where your prompts go](https://dusk.bot/docs/privacy-and-data)

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**draft the weekly report from the work log in google docs** let dated notes carry the weekly report.](https://dusk.bot/routines/google-docs-weekly-report-draft)
- [**where did chatgpt canvas go and what replaced it?** the editor moved into the reply.](https://dusk.bot/guides/chatgpt-canvas)
- [**how do i use chatgpt for content creation?** one customer question, six useful drafts.](https://dusk.bot/guides/chatgpt-for-content-creation)
- [**how do i get chatgpt to fix my grammar without rewriting me?** fix the grammar. keep the voice.](https://dusk.bot/guides/chatgpt-grammar-check)
- [**what are the best chatgpt prompts for work?** a due date nobody agreed to stays blank.](https://dusk.bot/guides/chatgpt-prompts)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
