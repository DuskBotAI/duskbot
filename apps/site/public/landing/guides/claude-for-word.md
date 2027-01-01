---
title: "Claude for Word with tracked changes and comments"
description: "Install the Claude add-in for Microsoft Word, verify tracked changes and use four prompts to tighten a draft, redline clauses and answer comments."
url: https://dusk.bot/guides/claude-for-word
---

# how do i use claude for word with tracked changes?

**claude for word is an add-in you install from microsoft appsource.** [1] in tracked changes mode, claude turns each edit into a revision you can accept or reject. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-for-word#how-made)

as of 29 december 2026, anthropic’s pricing table includes ultra and excludes the free plan. [8] the word guide names only pro, max, team and enterprise. [1] [12] on ultra, try the one-word tracking test below.

## should i use the word add-in, claude docs or a file upload?

choose the add-in if someone expects a redline back. anthropic’s guides for docs and chat don’t promise word revisions or replies to existing word comment threads. [2] [3]

| where to work | what you need to do | what you get back |
| --- | --- | --- |
| word add-in [1] | review someone else’s markup and flag the changes worth discussing. [1] | revisions in word’s reviewing pane when tracking is on, plus replies in the original comment threads. [1] |
| claude docs [2] | write a first draft alongside teammates and claude in real time. [2] | a shared draft you can take into word through **share** → **export** → **word (.docx)**. [2] |
| upload in claude chat [3] | turn a word report into a presentation. [3] | a downloadable file. chat file creation allows 30 mb per file for uploads and downloads. connected apps have separate limits. [3] |

## how do i add claude to microsoft word?

**look for claude for microsoft 365 in microsoft appsource.** [1] to use a claude account, you must be at least 18 and in a supported location. [10]

first, match your copy of word to the requirements.

- **windows:** microsoft 365 subscription, word version 2205, build 15202.10000 or later. [1]
- **mac:** word version 16.61, build 22040100 or later, running on macos 13.3 or later. [1]
- **web:** word in a current browser also works on older versions of macos. [1]

older desktop builds, perpetual or volume licences for word 2016 and 2019, word for ipad and word for android are out. [1]

if you have an old `.doc` file, save it as `.docx` before using the add-in. [1]

1. open the appsource listing and select **get it now**. [1]
2. in word, open **tools** → **add-ins** on mac or **home** → **add-ins** on windows or the web. [1] [13]
3. activate claude and sign in with your claude account. [1]

see also: [claude for excel](https://dusk.bot/guides/claude-for-excel)

## is it safe to use claude on a file someone emailed me?

**use the add-in only with files you trust.** a stranger’s attachment, a downloaded template or a draft from the other side can carry hidden instructions. [1]

look beyond the visible paragraphs. instructions can hide in text, headers, footers, comments and tracked changes. [1] this is called [prompt injection](https://dusk.bot/glossary/prompt-injection). it can trick claude into exposing private information through a search or changing figures and contract terms. [1]

claude asks for confirmation on operations it identifies as risky. anthropic also warns that unsupervised actions can cause damage without verification. decline unexpected requests to search or access files. [1]

selecting a paragraph limits the edit. [1] claude can still read the open document, including footnotes, tables, bookmarks and comments. [1]

with a direct claude sign-in, the add-in uploads files to anthropic when you attach them, before you send the message. [7] if **code execution and file creation** is off or the add-in can’t read your organisation’s settings, it reads files locally. the model still receives the content claude reads and any attached images. [7]

## how do i know claude is tracking changes?

**make one small replacement and find both halves of it in word.** anthropic doesn’t say tracking starts on or identify a switch in the add-in. [1]

1. save a spare copy of a trusted document. type `begin` on a line of its own before you enable tracking.
2. in word, choose **review** → **track changes** → **for everyone**. on windows, look in the **tracking** group. [4]
3. select `begin` and give claude this request.

```
replace the selected word with start as a tracked change. leave everything else alone.
```

1. on windows, open **review** → **reviewing pane**. on mac, choose **review** → **markup options** → **balloons** → **show all revisions inline**. on the web, choose **review** → **markup view** → **all markup**. [4]

look for `begin` as a deletion and `start` as an insertion. [1] if you see a red line in the margin, switch from **simple markup** to **all markup**. on windows, make sure **show markup** → **insertions and deletions** is selected. [4]

still seeing only the new word? undo with `ctrl+z` on windows or `cmd+z` on mac. [1] confirm that **review** → **track changes** is set to **for everyone**. [4] select `begin` again and ask claude to make the replacement as a tracked change. wait until you can see both revisions before handing over a whole section.

## how do i tighten a draft without losing the numbering?

**select the passage first.** claude can edit that selection and keep the surrounding paragraph styles and numbering. [1]

**tighten the prose**

```
tighten the selected paragraph using tracked changes. cut repetition and use active verbs where the writer names who acts. keep every date, amount, exception and qualification. leave quoted text alone.
```

**redline against an approved standard**

paste the wording your team approved into the request. give claude a way to flag a difference it can’t settle.

```
compare the selected clause with the standard below. show each difference and explain its effect in plain language. use tracked changes to restore the approved wording where it fits. flag conflicts with other clauses for me to review. don’t invent fallback wording.

approved standard:
[paste approved wording here]
```

**keep the list intact**

```
edit only the selected list items. keep their current numbering levels and paragraph styles. afterwards, report skipped or repeated numbers and references that point to the wrong item. leave renumbering to me.
```

## can claude reply to comments in word?

**yes. claude can follow each thread to the passage it refers to, edit that passage and reply with an explanation.** anthropic doesn’t say it automatically resolves the thread. [1]

word handles comments separately from tracked changes. a reply alone tells you nothing about whether the edit was tracked. [4]

```
work through the open reviewer comments one at a time. make each agreed edit as a tracked change and reply in its thread with what changed. if a comment asks for a decision or conflicts with another comment, list it here for me. leave all threads open.
```

open **review** → **show comments** → **list** to see active and resolved threads together. select a comment to highlight its passage. once the reply matches the edit, use **more thread actions** to resolve it. [5]

## what should i look over before i accept all?

**if the next reader expects a redline, leave claude’s revisions pending.** to remove tracked changes, accept or reject them. choosing **no markup** temporarily hides revisions without removing them. [6]

for a clean copy, work through the changes individually first. use **review** → **tracking** → **next** on windows to move through them without accepting anything. [4]

- compare each revision with the approved wording. [1] read the deletions for exceptions, deadlines and words such as `may` and `must`.
- follow each changed cross-reference to its destination. compare defined terms with the names used in the rest of the document. [1]
- compare amounts and dates with the original. read each comment beside the sentence it concerns.
- on windows, select **file** → **info** → **check for issues** → **inspect document** to look for remaining markup, hidden text and personal details before sending a clean copy. [6]

client work needs a human review. verify litigation filings and audit documents independently. keep sensitive or privileged material behind appropriate access controls. for [contract review](https://dusk.bot/guides/claude-for-legal-work), keep legal and financial decisions with the people responsible for them. [1]

## what happens to my conversation when i close word?

**the add-in keeps chat history in your browser’s local database.** it stays on that device and survives reinstalling the add-in. [1]

reopen the document and the last conversation returns. choose **new chat** to start over. a renamed or copied file can offer the earlier conversation through **continue**. [1]

after the september and october 2026 microsoft 365 updates on windows, some users saw an empty chat history. their earlier chats stayed on the device, but the add-in opened a different storage folder. the **instructions** field can come back empty too. [7]

**don’t clear the office add-in cache.** that deletes the earlier chats. [7] for conversations you can still open and need to keep, choose **⋮** → **download transcript**. you can’t import the transcript back into the add-in. [7]

keep a separate copy of the text under **⋮** → **settings** → **instructions**. ask your it team to restore the earlier storage folder. restoring it brings back chat history but leaves you to enter your instructions again. [7]

the add-in keeps up to 50 recent conversations per user, organisation and office app in each history store. older chats drop off automatically. **settings** → **chat history** → **delete all** clears your saved chats in that app. separate memory notes can remain. [7]

if your browser profile runs out of space, the add-in deletes the oldest conversations to make room. office on macos and safari handle this differently. when a conversation no longer fits, the add-in stops saving it. you lose messages after the last save. [7]

when you connect directly to anthropic, it receives your messages, the document content claude reads and any files the add-in uploads. clearing local history leaves anthropic’s copies alone. [1]

anthropic normally deletes inputs and outputs from its servers within 30 days, with exceptions. cached data can remain for hours afterwards. the add-in doesn’t inherit your organisation’s custom retention period. [1]

attachments have a separate expiry. files normally expire 28 days after upload. files uploaded before 15 september 2026 had no expiry. if anthropic won’t accept an expiry for your organisation, new uploads have none either. the add-in itself doesn’t delete uploaded files. [7]

the add-in also sends usage information to anthropic and error reports to sentry. with a claude account sign-in, turning off **third-party analytics** in your organisation’s claude settings stops error reports and most usage events once those settings load. [7] anthropic’s storage guide gives no equivalent switch for personal pro, max or ultra accounts. [7]

anthropic lists model training as “opt-out” on the free plan, pro, max and ultra, and “none by default” on team and enterprise. [8] on a personal account, review **settings** → **privacy** → **help improve our ai models** before sharing work material. [9]

see also: [claude for outlook](https://dusk.bot/guides/claude-for-outlook)

## questions

### does claude for word work on ultra?

yes. as of 29 december 2026, anthropic’s pricing table includes claude for microsoft 365 on ultra, and its overview covers all paid plans. [8] [11] the word guide and redlining announcement name only pro, max, team and enterprise. [1] [12] on ultra, try the one-word tracking test in the add-in before editing a draft.

### why can’t i find the claude add-in after my company installed it?

ask your microsoft 365 admin to confirm that they assigned it to you and that office store access is enabled. if the store is disabled, admins can deploy a custom manifest. that route can take up to 72 hours to appear, and you may need to restart word. [1]

### does claude for word have a separate usage allowance?

no. it draws on your existing [claude usage limits](https://dusk.bot/ai-plans/claude-limits). the add-in can also offer fewer models than claude on the web. your organisation’s model permissions still apply. [1]

### can i save editing instructions for every word document?

yes. open **settings** in the claude sidebar and enter your preferences under **instructions**. put recurring rules there, such as your spelling conventions or citation style. word keeps those instructions separate from excel and powerpoint. [1] keep a copy in case a [windows update leaves the field empty](https://dusk.bot/guides/claude-for-word#what-happens-to-my-conversation-when-i-close-word). [7]

## sources

1. [anthropic on installing claude for word, reviewing edits and handling documents](https://claude.com/docs/office-agents/word), checked 29 december 2026
2. [anthropic on collaborative editing and word exports in claude docs](https://support.claude.com/en/articles/16923645-get-started-with-claude-docs), checked 29 december 2026
3. [anthropic on file creation, conversions and upload limits in chat](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude), checked 29 december 2026
4. [microsoft on turning on track changes and viewing revisions in word](https://support.microsoft.com/en-us/word/training/track-changes-in-word), checked 29 december 2026
5. [microsoft on viewing and resolving modern comments in word](https://support.microsoft.com/en-us/word/using-modern-comments-in-word), checked 29 december 2026
6. [microsoft on accepting revisions and inspecting a document before sharing](https://support.microsoft.com/en-us/word/accept-or-reject-tracked-changes-in-word), checked 29 december 2026
7. [anthropic on microsoft 365 add-in storage, attachments and diagnostics](https://claude.com/docs/office-agents/data-storage), checked 29 december 2026
8. [anthropic on microsoft 365 access and model training defaults by claude plan](https://claude.com/pricing), checked 29 december 2026
9. [anthropic on changing model improvement privacy settings](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
10. [anthropic on minimum age and supported locations for claude](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 29 december 2026
11. [anthropic on availability of claude for microsoft 365](https://claude.com/claude-for-microsoft-365), checked 29 december 2026
12. [anthropic on the plans named for claude for word redlining](https://claude.com/changelog/claude-for-word-redlining), checked 29 december 2026
13. [microsoft on finding the add-ins menu in word on the web](https://learn.microsoft.com/en-us/office/dev/add-ins/testing/sideload-office-add-ins-for-testing), checked 29 december 2026

## read next

- [**how do i make slides with claude?** pick the app that keeps your charts editable.](https://dusk.bot/guides/claude-slides)
- [**12 claude prompts you can copy and use for work** twelve prompts. one line to change.](https://dusk.bot/guides/claude-prompts)
- [**claude vs chatgpt: which should you use?** five projects or five files per project.](https://dusk.bot/vs/claude-vs-chatgpt)
- [**claude vs copilot for word and excel** copilot can use claude in word and excel.](https://dusk.bot/vs/claude-vs-copilot)
- [**can claude generate images?** from svg code to a png you can use.](https://dusk.bot/guides/can-claude-generate-images)
- [**how do i write a cover letter with chatgpt that sounds like me?** one good story fits on half a page.](https://dusk.bot/guides/chatgpt-cover-letter)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
