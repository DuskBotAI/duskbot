---
title: "Claude Artifacts | How to save, edit and share them"
description: "Find your saved Claude Artifacts and see which edits you can undo. Learn what a public link reveals, compare exports and try three prompts."
url: https://dusk.bot/guides/claude-artifacts
---

# what are claude artifacts and how do i share them?

**claude artifacts are editable documents, slide decks, designs and tools that open beside your chat.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-artifacts#how-made)

claude saves them automatically at `claude.ai/artifacts` so you can reopen them later. [1] each artifact starts private. [2] use **share** to show the finished work without the chat. [15] on team and enterprise, legacy **share & copy link** also exposes the chat's files and attachments. [2]

## what can i make and export on my claude plan?

for a template, open **share** → **export** or **artifact options** → **export**. [1] as of 29 december 2026, sheets and whiteboards are still rolling out. [1] team and enterprise owners can switch individual templates off in **organization settings** → **artifacts**. [1]

| kind | example | plans | export or send to |
| --- | --- | --- | --- |
| docs [1] | a project brief | all, including free [1] | word, pdf, markdown, html, plain text or google docs [1] |
| slides [1] | a presentation from meeting notes | all [1] | powerpoint, pdf or editable google slides [1] |
| design [1] | a clickable website mockup | all [1] | zip, pdf, png or standalone html [1] |
| sheets [7] | a budget with formulas | all [1] | excel (.xlsx) or csv. you can also send it to google sheets. [7] |
| whiteboards [8] | a launch plan | all. boards stay private on free. [8] | png, or send to miro, lucid or zoho vani [8] |
| custom tools [1] [5] [12] | a calculator or timer | all for creation (beta). [1] [5] saving entries needs a paid plan. [12] | html from the title menu. the exported copy loses its ability to save entries, call claude or use connected apps. [12] |
| data [9] [10] | a sales dashboard | all paid plans (dashboards in beta) [1] [10] | send dashboards to tools including grafana, hex and mixpanel. anthropic doesn't list a download format. [9] [10] |
| motion [1] | an animated product walkthrough | team and enterprise [1] | mp4 or gif [1] |
| 3d builds [11] | a printable desk organiser | pro, max and ultra in beta [1] | stl, 3mf or step. meshes can't export as step. [11] |

see also: [claude image generation](https://dusk.bot/guides/can-claude-generate-images), [claude motion](https://dusk.bot/guides/claude-motion)

## where are my saved artifacts and how do i make another one?

**open your library on the web or desktop if you have an individual plan.** select **artifacts** if you see tabs. [1] on team and enterprise, it's the **artifacts** page at `claude.ai/artifacts`. [1] you don't need to remember which conversation you started in.

ask for an artifact in any chat, choose a template under **output** in the message box or start in **artifacts**. [1] claude requires you to be at least 18 and in a supported location. [14]

if chat won't create or edit one, look for **create and edit files** in the updated settings layout or **cloud code execution and file creation** in the older one. [1]

on free, pro, max and ultra, turn it on in **settings** → **capabilities**. [1] on team and enterprise, ask an owner to turn it on in **organization settings** → **capabilities**. [1]

before adding confidential notes, review your privacy settings. anthropic lists model training as opt-out on free, pro, max and ultra. it's off by default on team and enterprise. [13]

## how do i edit an artifact or restore an earlier version?

**ask for a change in chat or edit the template directly.** you can type in a doc, revise a slide or move elements around a design. [1] for a single paragraph, highlight it in a doc and select **edit with claude**. [1]

**editing an earlier chat message can cost you everything that came after it.** send a new message asking for a separate artifact if you want to keep both drafts. [1]

how you get an older version back depends on what you made.

- **docs**. docs have version history, but anthropic's guide doesn't say how to restore an earlier version. [17]
- **slides**. press `cmd+z` on mac or `ctrl+z` on windows to undo an edit or bring back a deleted slide. [1] anthropic's guides don't mention version history for slides. [1] [5]
- **design**. claude design has no version history yet. [16] press `cmd+z` on mac or `ctrl+z` on windows to undo an edit. [16] to keep a copy, ask claude to save the current design before trying a different approach. [16]
- **sheets**. use **undo** on claude's update card right away. it disappears a few seconds after you return to the sheet or once you edit a cell. [7] restoring an older sheet removes later edits. [7] export a copy first to be safe. then open **version history** to restore it. [7]
- **data dashboards**. a restore changes the dashboard for everyone. open **version history**, preview a revision and select **restore**. [9]
- **3d builds**. select the version number at the top, pick a revision and click **restore this version**. [11]

in the editing beta on some pro, max and ultra accounts, requests count toward your own usage limits as soon as you start typing. [1] the beta isn't available in docs, sheets, whiteboards, motion or data. [1]

select the claude icon inside an artifact to request an edit. [1] each such edit saves a new version. select **undo** to reverse it. [1]

## how do i share a claude artifact and take the link back?

**a shared tracker can look empty when you're signed out and reveal every shared entry once you sign in.** outsiders with the public link can read those entries but can't change them. [2] remove sensitive figures that claude copied into the artifact from another app, too. [12]

most public artifact links open without signing in. that includes most docs created after 4 pm pacific time on 14 december 2026. older docs and all sheets require sign-in. public links give view access to docs and sheets. [2]

on the web or desktop, open the artifact's **share** menu, choose who can open it and copy the link. [2]

- free accounts must be at least 30 days old to share by link. only docs, slides and sheets qualify. [2]
- pro, max and ultra let you choose **anyone with the link** or invite people by email. email invitations are in beta on all three plans as well as team and enterprise. anyone you forward the invitation to can accept it, and each invitation works for one person only. [2]
- team and enterprise let you restrict access to signed-in coworkers. an owner controls external sharing. [2]

**to stop link access**, open **shared** → the menu beside **copy link** → **only people invited**. [2] open each remaining guest's access level and choose **remove**. deleting the original chat can leave the artifact shared. to be sure, delete the artifact itself. [2]

signed-in people who open a public link and editors you invite can make their own copies of most artifacts. [4] each copy is private. taking away their access doesn't delete those copies. [2] [4]

public chat links are available only on free, pro, max and ultra. [3] a public **chat** link exposes a snapshot of the conversation without attachments. anyone can read it without an account. [3]

if claude used your linked accounts in personal finance, anyone with the link can see financial figures in your messages, replies, charts and artifacts. [3] turn the link off under **settings** → **privacy** → **shared chats**. copies and screenshots survive. [3]

## do people using my artifact use up my claude allowance?

**no. when people use claude in your artifact, their requests count toward their own [claude usage limits](https://dusk.bot/ai-plans/claude-limits).** [1]

on pro, max and ultra, nobody else can use claude or connected apps through an artifact's “anyone with the link” setting. on team and enterprise, the same restriction applies to outsiders and signed-out visitors. [2]

signed-in visitors using claude in a published legacy artifact use their own allowance. [2] on team and enterprise, coworkers using your artifact add no cost for you. [1] sharing a claude-powered artifact costs you nothing extra and needs no api key. [1] the app runs on anthropic's infrastructure. [1]

on pro, max, ultra, team and enterprise, artifacts on the web and desktop can read and change data through [connected apps](https://dusk.bot/guides/claude-connectors). [1] claude asks for approval the first time and remembers your choices. your organization can require approval each time. turn off tools the artifact doesn't need. [1]

people normally use their own connections. [2] live sharing on a data dashboard lets coworkers see everything a shared query returns, even if it isn't on the page. [9] they can also change the query's parameters and run it again with your access. [9] on team and enterprise, an owner can turn off live sharing for the whole organization. [1]

## what can't a claude artifact do?

- the mobile apps can't change sharing settings. [2]
- you can't install template artifacts or legacy artifacts as desktop apps. [6]
- you can't open an installed artifact offline. [6]
- you can't share home screen widgets. [2]
- outsiders and signed-out visitors can't use claude or connected apps through an **anyone with the link** artifact. [2]
- once you unpublish a legacy artifact, you can't publish it again. [2]

see also: [claude code artifacts](https://dusk.bot/guides/claude-code-artifacts)

## how much data can a claude artifact save?

**the default limit is 100 mb or 25,000 saved records per artifact, whichever comes first.** [1] keeping entries between visits requires pro, max, ultra, team or enterprise on the web or desktop. [1]

saving the artifact and saving what you type into it are separate. for a reading tracker, ask claude to keep each title and your progress between visits.

shared storage gives people the same entries. personal storage separates them, but the owner or an editor could change the tool to read yours. [1]

file uploads have separate limits. each file can be up to 20 mb, or 2 mb for an svg. an artifact can hold up to 5,000 files and 1 gb in total across everyone who uploads. [1]

legacy storage only works after publication. it holds up to 20 mb of text and can't store images or files. [1]

## what are three useful claude artifacts to make first?

**try a workshop budget, an opening [slide deck](https://dusk.bot/guides/claude-slides) or a timer for the exercises.** these [prompts](https://dusk.bot/guides/claude-prompts) need no private files.

**a budget you can adjust.** headcount is the input you'll vary. room hire is a fixed cost.

```
make a claude sheet for a workshop. give me inputs for room hire, headcount and supplies per person. show the formulas for total cost and cost per seat. leave cost per seat blank until headcount is positive.
```

**opening slides that give the room time to think.**

```
make a claude slides deck for a workshop on giving useful feedback. open with a vague comment on a draft. ask the group to rewrite it. reveal a specific rewrite on the next slide and explain what the writer can do with it.
```

**a timer that keeps the whole session on track.**

```
build a custom timer artifact. let me name each exercise and set its length. show time left for this exercise and for the whole workshop. add pause, resume and skip. when i skip an exercise, update the finishing time. use no connected apps or ai calls.
```

## questions

### why does my artifact say publish instead of share?

**publish means you're looking at a legacy artifact made in chat before 16 september 2026.** [1]

on free, pro, max and ultra, anyone with the published link can open and use it without an account. features that call claude require sign-in. [2] select **publish** and copy the link. [2]

save any entries you need before taking it down. **unpublish** permanently erases personal and shared storage, revokes access and prevents you from publishing that artifact again. [2]

on team and enterprise, **share & copy link** also exposes the original chat's attachments and files. only signed-in members of your organization can open it. project artifacts require project access too. revoke access through **share** → **unshare**. [2]

### can i make my own copy of someone else's claude artifact?

yes, though you can't copy docs, sheets, whiteboards, data or motion from outside your organization. [4] sign in and choose **make your own** in **explore** or **duplicate** on the artifact's page. [4]

your copy is private. comments stay behind. saved entries carry over only from organization artifacts where you could see them. [4] the public collection isn't available in the eu or uk. [5]

### can i install a claude artifact and use it offline?

you can install one in claude desktop (beta), but not use it offline. [6] installed artifacts need an internet connection and a signed-in claude desktop account. the web and mobile apps don't support installed artifacts. [6] the installation beta excludes template artifacts, legacy artifacts and live cowork artifacts. on enterprise, it's off until an owner turns it on. [6]

be careful with **full access to this computer**. it lets an installed app run programs and change or delete files without asking each time. [6]

### what do i do if a claude artifact shows an error?

look beside the error for **try fixing with claude**. select it to put the error details into a new message, then send it. describe what you clicked and what you expected to happen. claude can attempt a repair, though some errors need more troubleshooting. [1]

## sources

1. [anthropic on creating, editing and storing claude artifacts](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them), checked 29 december 2026
2. [anthropic on sharing artifacts and revoking access](https://support.claude.com/en/articles/9547008-share-artifacts), checked 29 december 2026
3. [anthropic on what public chat links expose](https://support.claude.com/en/articles/16762437-public-links-for-shared-chats), checked 29 december 2026
4. [anthropic on copying artifacts from explore](https://support.claude.com/en/articles/18944521-use-explore-to-find-and-make-your-own-artifacts), checked 29 december 2026
5. [anthropic on artifact examples and regional availability](https://claude.com/features/artifacts), checked 29 december 2026
6. [anthropic on installing artifacts and computer permissions](https://support.claude.com/en/articles/18516354-install-an-artifact-as-an-app), checked 29 december 2026
7. [anthropic on claude sheets exports and version history](https://support.claude.com/en/articles/18324300-get-started-with-claude-sheets), checked 29 december 2026
8. [anthropic on exporting and sharing claude whiteboards](https://support.claude.com/en/articles/18324319-get-started-with-claude-whiteboards), checked 29 december 2026
9. [anthropic on restoring dashboards and sharing live data](https://support.claude.com/en/articles/17454700-get-started-with-claude-data), checked 29 december 2026
10. [anthropic on sending dashboards to analytics tools](https://claude.com/resources/articles/dashboards-and-motion), checked 29 december 2026
11. [anthropic on claude 3d builds exports and restoring versions](https://support.claude.com/en/articles/19151300-get-started-with-claude-3d-builds), checked 29 december 2026
12. [claude academy on custom tools, saved entries and html exports](https://academy.claude.com/tutorials/build-custom-artifacts-with-claude), checked 29 december 2026
13. [anthropic on model training defaults by plan](https://claude.com/pricing), checked 29 december 2026
14. [anthropic on age and location requirements](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 29 december 2026
15. [claude academy on sharing work without the conversation](https://academy.claude.com/tutorials/collaborate-with-your-team-in-claude-artifacts), checked 29 december 2026
16. [anthropic on undoing edits and keeping copies in claude design](https://support.claude.com/en/articles/14604416-get-started-with-claude-design), checked 29 december 2026
17. [anthropic on claude docs and version history](https://support.claude.com/en/articles/16923645-get-started-with-claude-docs), checked 29 december 2026

## read next

- [**how do i install and use claude for excel?** follow a total back to its source cells.](https://dusk.bot/guides/claude-for-excel)
- [**can lawyers use claude for legal work?** ask for the clause and the page.](https://dusk.bot/guides/claude-for-legal-work)
- [**how do i use claude for outlook without letting it send mail?** claude drafts the reply. you click send.](https://dusk.bot/guides/claude-for-outlook)
- [**does anthropic offer free access to claude for teachers?** a school login isn’t permission to share records.](https://dusk.bot/guides/claude-for-teachers)
- [**how do i use claude for word with tracked changes?** keep the edits you agree with.](https://dusk.bot/guides/claude-for-word)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
