---
title: "Search Notion with AI: find pages by their titles"
description: "Use AI to find Notion pages and databases by title. Handle similar names, delayed indexing and result pages without mistaking title search for content search."
url: https://dusk.bot/integrations/notion/search-notion-pages-and-databases
---

# find a notion page or database by asking for its title

**get back to the notion page whose title you almost remember.** give the bot a few words and say whether you want a page or a database.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/notion/search-notion-pages-and-databases#how-made)

it searches titles your connection can access, starting with pages by default. it can keep fetching results or list accessible items without a phrase. recently created or shared items can take time to appear.

## where it helps

- **find the policy first.** locate the supplier page before asking about its terms.
- **look for the database itself.** ask for exhibition bookings, rather than pages mentioning exhibitions.
- **spot competing versions.** compare similar planning titles before choosing one.
- **recover a half-remembered page.** use a distinctive phrase from its name.

## the short version

**find the right document before asking what it says.** give the bot a few words from its title. ask for all candidates when several names sound familiar. open the selected policy next to find who approved it.

results arrive in batches. the bot can keep looking or try listing accessible items without a search phrase.

asking for fewer page details makes the result smaller. it does not search document text or values inside a database.

## step by step

1. **connect notion for reading.** allow the search bot read only.
2. **name the kind.** say page or database and give a distinctive title phrase.
3. **pick the right document.** compare the candidate titles before a separate action reads its contents.
4. **schedule only a useful watch.** inspect the routine card and pause it when the version watch stops helping.

see also: [notion](https://dusk.bot/mcp/notion)

## send this to your bot

paste this into a chat with your bot

```
every friday at 09:40, search notion page titles for willowglass supplier policy. fetch results until none remain and list all matching titles and page links here. flag competing candidates for the current policy. if there are no matches, try listing accessible pages without a search phrase. explain that new or recently shared pages may not appear yet. never edit, rename or archive anything. do not call the newest page approved without evidence.
```

**when**

fridays at 09:40

**needs**

notion read only, with access to the pages you want searched

what comes back looks like this (an example)

```
willowglass supplier policy: title matches

- supplier policy, purchasing: needs confirmation
- supplier policy, workshop archive: similar title

page links beside both results. contents not read. no approved version assumed.
```

see also: [when notion last had trouble](https://dusk.bot/status/notion)

## what can go wrong

- **databases need their own search choice.** the default looks for pages and can miss what you meant.
- **new pages may not appear yet.** allow for a delay after creation or sharing.
- **25 results is the default batch.** ask the bot to keep looking if your page is absent.
- **find who signed off.** read the selected policy for its owner and approval before using it.

## permissions and asking first

dusk bot counts **Search Notion pages and databases** as a read: it looks and changes nothing. a bot you allow only to read can use it.

## more a bot can do in Notion

- [summarise a page](https://dusk.bot/integrations/notion/get-page-markdown)
- [add content blocks](https://dusk.bot/integrations/notion/add-multiple-content-blocks)

[everything a bot can do in Notion](https://dusk.bot/integrations/notion)

## mistakes people make

**searching for a sentence from the body**

use words from the title, then read the selected page separately.

**trusting the latest edit date**

ask who approved the policy. a recent edit is a different fact.

give it the odd word from the title. “supplier” finds less noise than “policy”.

## questions

### does this search inside my notion documents?

**no, it searches titles.** find the item first, then ask the bot to read it with a separate action.

### why can i not find a database i just shared?

**it may not appear in search yet.** ask for databases with no title phrase. if it stays missing, treat the result as uncertain.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: a bot's computer](https://dusk.bot/docs/computer)
4. [composio, Notion toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/notion), checked 12 november 2026

## read next

- [**what can an ai assistant do for a startup founder?** see who you owe an answer today.](https://dusk.bot/for/founders)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how do i get ai meeting notes without recording?** who agreed to what, in their own words.](https://dusk.bot/use-cases/meeting-notes)
- [**an airtable assistant that learns the table before writing** read the fields before filling the rows.](https://dusk.bot/integrations/airtable)
- [**an asana assistant for the work between tasks** find the work holding up the handoff.](https://dusk.bot/integrations/asana)
- [**a calendly bot that brings the booking details to the call** open the call with the booking reason.](https://dusk.bot/integrations/calendly)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
