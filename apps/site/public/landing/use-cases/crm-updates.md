---
title: "How to turn sales call notes into accurate HubSpot updates"
description: "Copy a HubSpot prompt that pairs each proposed edit with the buyer’s words. See when to change the next step and when to leave the forecast alone."
url: https://dusk.bot/use-cases/crm-updates
---

# how can ai update my crm from sales call notes?

match the call notes to the hubspot deal by its record id. ask ai for a table with each current value, proposed edit and the words that support it.

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 30 dec 2026 · [how we made this](https://dusk.bot/use-cases/crm-updates#how-made)

a new demo date can change the next step while the close date stays put. [4] dusk bot, a desktop app for running ai bots, can draft that table using a read-only hubspot connection through composio. [1] [2]

## the routine

**start with a call where you know which field should change.** open **Connect apps** in dusk bot. link [hubspot](https://dusk.bot/integrations/hubspot) through your own composio account. allow only **Get deal** for this bot. it can request current and previous values for the fields you name. [1] [5]

put the call date, time, time zone and deal’s **Record ID** above each note in `sales-call-log.md`. add the buyer’s request and the rep’s reply on separate lines. give the bot the project folder with that file. [2] send this message in chat.

paste this into a chat with your bot

```
every weekday at 5 pm, read today's entries in sales-call-log.md in the project folder. group the notes by hubspot deal record id and put calls in time order. if the call time or time zone is missing, ask the rep before comparing. flag missing or conflicting references. never guess from the company name.

use Get deal to read each matched deal's next step, close date and amount. include currency. for a field where the note and the record disagree, ask for its history. flag any change made after the call.

show a table here with the deal reference, field, old value, proposed value and the exact words behind the proposal. keep dates and currencies as written. skip values that already match. if the buyer only asked a question or the field changed after the call, ask the rep instead of proposing an edit.

leave all records and files alone. never send a message. report missing data and failed lookups. if the log is readable and there are no entries today, stay quiet.
```

**when**

weekdays at 5 pm, after the team adds its call notes

**needs**

the dated call log, deal references and a composio connection limited to Get deal

what comes back looks like this (an example, not a real inbox)

```
deal 804 · next step
current · send samples
proposed · arrange a fitting
evidence · bernadette received the samples and asked for a tuesday fitting.

ask the rep · does the quote for the second order belong on a separate deal?
```

see also: [hubspot stale deals](https://dusk.bot/routines/hubspot-stale-deals), [ai sales agent](https://dusk.bot/guides/ai-sales-agent)

## which hubspot fields should change after a call?

**put the next action in Next step.** hubspot uses **Close date** for the expected or actual close and **Amount** for the value in the deal’s currency. [4] a request for a new quote gives you a task. the buyer may never accept it.

| what happened on the call | proposed next step | leave alone until confirmed |
| --- | --- | --- |
| the buyer asks for a fitting on tuesday | offer a time for tuesday | close date |
| the buyer requests a price for a larger order | prepare a separate quote | amount and currency |
| the buyer says finance must review the quote | find the finance contact | stage and probability |

ask the rep to resolve amounts that appear as ranges. a blank in the call notes gives you no reason to clear a field.

## what if a customer has several deals open?

**use the unique Record ID on the deal.** hubspot assigns it to that record. [4] a company name can match a renewal and a new order. read the deal name back to the rep before accepting a proposal.

if the conversation moved between both deals, split the [meeting notes](https://dusk.bot/use-cases/meeting-notes) before you run the review. put a reference on each part. park anything you can't assign under questions for the rep.

## what if a teammate changed the deal after the call?

**look at the field history before replacing anyone's work.** composio's **Get deal** can return current and past values for selected fields. [5] ask for the next step’s history if the old value looks wrong.

reopen the live deal before applying a proposal. if the value in chat differs from the one on screen, leave the field alone until the owner resolves it. a clean comparison at 5 pm can be stale by the time you read it.

**which version of the next step should the rep keep?**

1. **the call** the buyer asks to move the fitting.
2. **a later update** a teammate enters the agreed time in hubspot.
3. **your review** keep the confirmed time. the call note came first.

example of a proposal that would undo a later correction.

## when is a scheduled crm review worth setting up?

**use a schedule when the team keeps writing notes in different words.** if a form already collects a confirmed amount in the right currency, map that field directly.

as of 30 december 2026, a dusk bot work license for one person costs $12 monthly on your computer, plus any ai charges. [6] read the next run time on the schedule card and choose **Run now** in the bot's side panel. keep your computer awake with the app open for the scheduled review. [3]

## the guard rails

- keep this comparison on a read-only composio connection. a pasted hubspot token goes straight to hubspot. the same restrictions don't cover that route. leave browser access out of the job.
- omit personal details you don't need. your prompts go to the ai provider you choose. [7]
- give the forecast owner the last word on stage, probability and amount. a buyer's interest alone doesn't settle any of them.

## how do i keep a second order out of the forecast?

**give the new request its own question.** the first order below is for uniforms. the buyer has asked for another price.

call note for deal 804

```
bernadette received the samples and asked for a tuesday fitting. she also wants a price for outfitting another store.

current next step · send samples
```

what the rep can update

```
next step · arrange a fitting
close date · unchanged. tuesday is the requested fitting day.
amount · unchanged. no second order confirmed.

ask the rep whether to open a separate deal for the new store.
```

an illustration with made-up names and numbers.

## questions

### can the agent update hubspot directly?

yes. composio offers **Update deal**. [1] leave it off for this routine. if you later allow edits, choose **Ask for approval** before granting write access. a new bot defaults to **Full access**, so edits can otherwise go through without asking. [8]

### what if the buyer calls back with a correction?

keep both notes with their times and the same deal reference. mark the correction and ask the rep to confirm it. don't merge two different amounts into an average.

### what if a call comes in after the 5 pm review?

run a separate comparison for that date. tomorrow's routine reads only tomorrow's entries. if calls routinely run late, move the review or ask for all entries since the previous weekday’s cutoff.

## sources

1. [composio: hubspot actions](https://docs.composio.dev/toolkits/hubspot), checked 30 december 2026
2. [dusk bot docs: files and connected apps](https://dusk.bot/docs/files-and-apps)
3. [dusk bot docs: routines](https://dusk.bot/docs/routines)
4. [hubspot's definitions of deal fields](https://knowledge.hubspot.com/properties/hubspots-default-deal-properties), checked 30 december 2026
5. [composio Get deal and property history](https://docs.composio.dev/toolkits/hubspot.md), checked 30 december 2026
6. [work license and ai billing](https://dusk.bot/pricing)
7. [where prompts go](https://dusk.bot/docs/privacy-and-data)
8. [dusk bot permissions](https://dusk.bot/docs/computer)

## read next

- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**a salesforce assistant that checks the record first** deal reviews with the record beside them.](https://dusk.bot/integrations/salesforce)
- [**a lead research bot that explains why each company fits** a shortlist with reasons, not guesses.](https://dusk.bot/use-cases/lead-research)
- [**how can i use an ai agent for shopify order questions?** same order number. different customer.](https://dusk.bot/for/ecommerce)
- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**how can product managers use ai to decide what to ship?** a closed ticket can still mean a pilot.](https://dusk.bot/for/product-managers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
