---
title: "HubSpot stale deals to bring to your pipeline review"
description: "Build a Monday review list from one HubSpot pipeline. See each untouched deal’s stage, last edit and recorded next step before asking the owner about it."
url: https://dusk.bot/routines/hubspot-stale-deals
---

# find open hubspot deals nobody has updated in two weeks

**bring one question to pipeline review for each deal that hasn’t changed in two weeks.** this routine finds open hubspot deals by their last record edit.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/routines/hubspot-stale-deals#how-made)

it puts the stage and the recorded next step beside each name. the owner can then tell you whether the deal stalled or someone forgot to update it.

## the message

paste this into a chat with your bot

```
each monday at 8:30am, review the hubspot deals in my wholesale sales pipeline (id 614829). read its stages and search all result pages for open deals last modified at least 14 days ago. exclude closed deals.

in our chat, list the oldest untouched records first. give the deal id and name, stage label, last edit date and recorded next step. for a blank next step ask what the buyer and owner agreed to do next. never infer lost interest. never move a stage, edit a field or contact the buyer.

say nothing if the complete search finds no matches. tell me if you cannot read the pipeline or finish the results.
```

**when**

mondays at 8:30am before the sales meeting, in your team’s time zone

**needs**

hubspot read only for pipeline stages and deal searches with deal properties. use the name and id of your sales pipeline.

see also: [crm updates](https://dusk.bot/use-cases/crm-updates), [salesforce](https://dusk.bot/integrations/salesforce)

## what comes back

an example, not a real run

```
monday review · wholesale sales
4318 · clive reed studio · proposal · last edited 29 october
next step on file: buyer to confirm the sample size.
review question: did the buyer confirm, or does someone still owe them a sample?
```

## make it yours

- **match the sales cycle.** two quiet weeks may be ordinary in procurement. choose a longer cutoff for that pipeline.
- **start with one stage.** if proposals tend to drift, name that stage and leave early enquiries for another meeting.
- **limit reading time.** ask for the oldest five and a count of the remaining matches. keep the deal ids for follow-up.

## when it goes wrong

- **a tidy record hides a stalled sale.** any recent deal edit can move it outside this search. use last modification only to measure record age.
- **a closed stage has an unfamiliar label.** read the chosen pipeline’s stage definitions and closed status. don’t infer that a deal is open from its stage name.

## a question the owner can actually answer

**read the next step aloud before asking for a new close date.** “buyer to confirm sample size” gives the owner something concrete to follow up on. “still on track?” gives them room to guess.

if you need proof of the last customer conversation, a stale-record routine is the wrong pick. examine the relevant correspondence with the owner.

## questions

### does the cutoff run from the close date?

**use the deal’s last modification time.** the close date answers a different question. a deal due next month can still have an old next step. [1]

### can i use it without giving the bot permission to edit deals?

**yes.** it reads pipeline stages and searches deal properties. choose read only for hubspot and enter any agreed changes yourself. [3]

## sources

1. [composio: hubspot actions](https://docs.composio.dev/toolkits/hubspot), checked 12 november 2026
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)

## read next

- [**a hubspot assistant for the customer handover** know the account before the kickoff call.](https://dusk.bot/integrations/hubspot)
- [**prepare a client onboarding brief before kickoff** bring the scope and the gaps to kickoff.](https://dusk.bot/use-cases/client-onboarding)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**which ai agents keep working when your laptop is closed?** what keeps running, on which plan, at what price.](https://dusk.bot/agents-when-laptop-closed)
- [**what is an ai routine?** give the repeat job a finish line.](https://dusk.bot/glossary/ai-routine)
- [**what is an always-on ai agent, and how do you keep one running?** five ways to keep one running.](https://dusk.bot/glossary/always-on-ai-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
