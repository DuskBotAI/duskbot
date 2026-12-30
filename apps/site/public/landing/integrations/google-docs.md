---
title: "Google Docs AI assistant for drafts and editorial review"
description: "Turn dated notes into a weekly draft, find conflicting promises across briefs, and catch leftover instructions before a Google Doc reaches a client."
url: https://dusk.bot/integrations/google-docs
---

# a google docs bot for the draft that needs a second read

**catch the delivery date that changed between the brief and the proposal.** give a dusk bot the google docs links for the brief and the proposal.

by [the dusk bot team](https://dusk.bot/about) · edited 20 nov 2026 · sources read 20 nov 2026 · [how we made this](https://dusk.bot/integrations/google-docs#how-made)

ask it to quote both passages so you can settle the date. the same bot can turn dated notes into a weekly draft or find instructions left over from a template.

## what a bot can do in Google Docs

**start with the source paragraph.** a sentence is easier to fix when you know which document and tab it came from. use plain text for a first read and the document structure when headings or tabs matter.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Search Documents | read | find briefs with the working title and narrow them by modification date |
| Get document by id | read | read the tabs and headings behind a disputed passage |
| Get document plain text | read | pull wording from a chosen tab, including text in tables |
| Get Drive File Metadata | read | look up the title for a specific file id |
| Copy Google Document | change | make a named working copy of the approved template |
| Update Document Section Markdown | change | append an approved report to the working copy |

composio, the connection service behind dusk bot's apps, lists **48 Google Docs actions** (version 20261116_00, read 20 november 2026 [3]). dusk bot treats 8 as reads, 0 as sends and 40 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [google docs outages, day by day](https://dusk.bot/status/google-docs)

## connect Google Docs

1. open **Connected apps** in the sidebar.
2. pick Google Docs and sign in on Google Docs's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Google Docs.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**give the bot the master and the working draft as separate links.** label them in chat. connect google docs under connected apps and choose the bot that edits with you. try a read first. ask which tab contains the delivery promise and have it quote the line.

## routines to copy

**decide which document has the final say.** paste the links into chat before starting a routine. tell the bot what you call each document so the instructions below refer to the right files.

### weekly report from dated notes

```
every friday at 2, read this week's entries in <notes doc link>. draft the weekly report here under shipped, delayed and awaiting a decision. put the source heading beside each item. leave out undated notes unless i confirm the week.
```

fridays at 14:00 · a report you can trace to the original notes

### proposal against the signed brief

```
on tuesdays at 10, compare the delivery dates and included revisions in <proposal link> with those in <signed brief link>. quote each conflicting pair here with its tab and heading. ask which wording wins. leave both files alone.
```

tuesdays at 10:00 · pairs of promises for the account owner to settle

### template leftovers

```
each weekday at 4, read <proposal link> including its tables and footers. find bracketed instructions, sample client names and blank fee fields. quote the surrounding words here so i can find them. keep the master intact.
```

weekdays at 16:00 · a punch list for the last editorial pass

see also: [weekly google docs report](https://dusk.bot/routines/google-docs-weekly-report-draft), [client onboarding](https://dusk.bot/use-cases/client-onboarding)

## what it asks you first

**decide where a draft can become an edit.** a draft in chat leaves the document alone. copying the master and inserting text are writes. neither comes with a send approval. for hands-on editing, put “ask me before you change anything” in the routine and name the working copy.

see also: [content repurposing](https://dusk.bot/use-cases/content-repurposing)

## what it cannot do

- **promise a clean replacement on the first try.** the section update can insert new text while leaving the old passage. read the result before retrying.
- **preserve page layout in plain text.** that action gives a best-effort rendering. open the actual document for a final layout review.
- **approve a disputed fee.** if two sources disagree, the account owner needs both quotes. choosing a number requires their decision.

## when to open the document yourself

**do the final visual proof in google docs.** a text review can find a missing fee. it can't tell you from plain text how a table breaks across pages. if your only job is lining up the signature block, skip the bot.

see also: [job applications](https://dusk.bot/use-cases/job-applications)

## what it looks like

an example from a proposal review.

before

```
elise's brief says “delivery by 18 june.” the proposal's timing table still says “11 june.”
```

after the bot

```
timing table: 11 june. signed brief, delivery: 18 june.
which date belongs in the proposal?
```

an illustration with made-up names and numbers.

## questions

### where does a copy of my report template go?

**the copy starts in the root of your google drive.** give it a distinct title when you ask for it. use its link for subsequent edits.

### can it review a draft without writing in it?

**yes. give the bot read access to docs.** ask for the exact sentence, the source heading and a proposed replacement in chat.

## sources

1. [dusk bot docs: connected apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [composio, Google Docs toolkit (catalog version 20261116_00)](https://docs.composio.dev/toolkits/googledocs), checked 20 november 2026

## read next

- [**how do i connect google drive to claude?** ask for the current copy in drive.](https://dusk.bot/integrations/google-drive)
- [**which ai data analyst should i use?** ask for the formula behind the total.](https://dusk.bot/guides/best-ai-for-data-analysis)
- [**how do i use a google sheets bot from chat?** a blank stock count is different from zero.](https://dusk.bot/integrations/google-sheets)
- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
