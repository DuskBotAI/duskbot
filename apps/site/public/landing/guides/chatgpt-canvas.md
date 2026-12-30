---
title: "What replaced ChatGPT Canvas? How to edit in chat"
description: "Find out why ChatGPT Canvas disappeared, how to edit drafts and run code in chat, and where to save a document you can keep working on."
url: https://dusk.bot/guides/chatgpt-canvas
---

# where did chatgpt canvas go and what replaced it?

**writing blocks and code blocks replaced chatgpt canvas, the separate editor for drafts and code.**

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/chatgpt-canvas#how-made)

ask for an editable draft in chat, then select a paragraph on the web and choose **Ask for changes**. [3] openai announced the switch for gpt-5.5 instant and gpt-5.5 thinking on 28 may 2026. [1]

## how do i do what i used to do in canvas?

**start with the reply that contains your draft or code.** the controls depend on the block, device, plan, model and workspace settings. openai doesn’t give a plan-by-plan list for each button. [3]

| what you did in canvas | how to do it now | what to watch for |
| --- | --- | --- |
| edit one paragraph [3] | on the web, highlight it in a writing block and select **Ask for changes**. | leave the text unselected to request changes across the whole draft. |
| open a full-screen editor [3] | select **Open editor** for more room on the web. | supported code blocks can also open full screen. |
| run python [3] | select **Run** on a supported python block. read the output in the console. | select **Stop** to interrupt a running program. |
| preview html [3] | select **Preview** to see the page. select **Code** to return to the source. | a preview that needs outside resources may ask to connect. |
| share the result [3] [4] | use **Copy** for the draft alone. to send a link, use the sharing option on an individual reply if available. | read the preview first. a conversation link can include earlier messages and files. |
| restore an earlier version [2] [3] | in a writing block, use **Undo** for your last edit and **Redo** to bring it back. | openai doesn’t say blocks have canvas’s version history. keep a copy before a big rewrite. |
| save a word document [3] [5] [12] | on plus, pro or an eligible business, enterprise or edu account, ask chatgpt to create a `.docx` file. select **Work** first if you see separate tabs. | on free or go, or if you have a writing block without **Download**, use **Copy** and paste the draft into word. |

see also: [why chatgpt is slow](https://dusk.bot/guides/why-is-chatgpt-so-slow), [chatgpt prompts](https://dusk.bot/guides/chatgpt-prompts)

## why is chatgpt canvas missing from the tools menu?

**openai removed canvas from gpt-5.5 instant and thinking on 28 may 2026.** its release notes said paid users could keep using it “for a limited time through legacy models”. [1]

that explains the old instructions to pick **Canvas** from the tools menu or type “use canvas”. both describe the earlier editor. [1] [2]

openai’s announcement didn’t say which legacy models still had canvas. [1] here’s what happened to three models it confirmed could use canvas.

- **gpt-4o** launched with canvas. [2] openai retired it from regular chats on 13 february 2026. business, enterprise and edu kept it in custom gpts until 3 april 2026. [6]
- **gpt-4.5** supported canvas for writing and code. [7] on 28 may 2026 openai said gpt-4.5 would retire from chatgpt after a 30-day sunset period. [1] [9]
- **o3** supported canvas too. [8] openai set its chatgpt retirement for 26 august 2026. [9]

the retirement dates for gpt-4.5 in late june and o3 in august have passed. none of these three models is still available in chatgpt. [6] [9]

on 14 october 2026 openai announced it is retiring gpt-5.5 from chatgpt, work and codex. [9]

as of 29 december 2026, openai’s us pricing table still lists canvas. its projects guide mentions it too. [10] [11] neither tells you which current model opens it. don’t buy a different plan on the strength of that row.

## how do i edit a draft in a writing block?

**ask for a draft you can edit directly in the conversation.** chatgpt can put emails, messages and longer documents in writing blocks. [3]

try our invented book swap notice.

```
turn these notes into an editable writing block. give each point its own paragraph.

bring a book you’re ready to give away.
you can take a book even if you don’t bring one.
leave unclaimed books on the returns cart.
```

1. on the web, click inside the draft to type your own edits. select **Open editor** if you want more room. [3]
2. highlight the paragraph about taking a book. select **Ask for changes** in the toolbar. the selected words appear in the message box. [3]
3. send the instruction below.

```
change only this paragraph. lead with the invitation to take a book. make it clear that coming empty-handed is fine.
```

read the other paragraphs before you copy the notice. if you want a [grammar review](https://dusk.bot/guides/chatgpt-grammar-check) across the whole draft, leave the text unselected and ask for it in chat. [3]

if chatgpt gives you an ordinary reply, ask it to put the same words in a writing block you can edit. openai doesn’t guarantee a block for every request. [3]

## how do i run python or preview html without canvas?

**ask for a code block, then look for Run or Preview on the block itself.** supported blocks also let you edit the code directly. [3]

here’s our invented counting example.

```
write a python code block that counts each kind of book in this list. keep the list in the code and print the totals.

["paperback", "hardcover", "paperback"]
```

1. select **Run**. the console should show two paperbacks and one hardcover. [3]
2. change the last paperback to a hardcover and run it again. the totals should swap.
3. ask for a web preview in the same chat.

```
make a single html page in a code block. show the latest book counts as bars with a label and total beside each. keep all styles in the file and use no outside resources.
```

select **Preview**. if you already see the bars, look for **Code** to get back to the html. [3]

**no preview button?** the block may already show the preview. the format or your workspace settings can also rule it out. supported previews include html, react and svg. [3]

**no run button?** openai lists python for running code in a block. workspace admins can control execution and network access. [3]

## what happened to my old chatgpt canvases?

**openai doesn’t say whether old canvases still open, keep their versions or turn into writing blocks.** it does say conversations can continue with a newer model after the original one retires. [6] [12]

start with the conversation that held your work.

1. open **Search** in the sidebar. on the web, press `Ctrl+K` on windows or `Cmd+K` on mac. [13]
2. search for a phrase from your original message or the chat title. use **All** if a filter hides the result. [13]
3. open the conversation. if you can still read the draft, copy it somewhere safe before asking for changes.

search works on every signed-in plan on the web, ios and android. [archived chats](https://dusk.bot/guides/chatgpt-archived-chats) can appear in results. deleted chats can’t be recovered through search. [13]

## where can i keep a page and come back to it?

**use space for a document people can edit together, sites for a website and a word file for a copy you can take away.** [14] [15]

**an editable page in chatgpt.** choose **Save as Page** on the writing block if it appears. in work or codex, you can also ask chatgpt to make a page from the conversation. find it later under **Space** → **Your items**. open **All** first if needed. [3] [14]

space requires age 18 or older. it’s available on pro, business and enterprise, and rolling out to eligible plus accounts. business and enterprise workspaces with data residency in canada or the united arab emirates are still waiting. [14]

create pages on the web or desktop. you can edit them on ios and android too. sharing requires a signed-in recipient with space access. there are no public page links. [14]

**a website people can visit.** on plus, pro, business or enterprise, open a web or desktop chat. select **Work** if you see separate tabs. describe the website and include `@Sites`. [15]

review the preview, deploy the site, then choose **Share** → **Link access**. new sites start private. **Public** appears only when allowed. enterprise admins must enable public publishing. [15]

building and editing count toward [codex usage](https://dusk.bot/ai-plans/chatgpt-limits). hosting usage is separate. [15]

**a draft on free or go.** in a project chat, open the reply’s menu and select **Add to project sources**. you can reuse it in future chats in that project. [11]

## how do i get a word file instead of a chat reply?

**ask for a word document by its file extension, `.docx`.** attach a reference document if you want the same layout. [5]

on plus, pro and eligible business, enterprise and edu accounts, use work’s tools on the web, mobile or desktop. workspace permissions apply. free and go don’t include work on web or mobile. [12]

if you see separate [chat and work tabs](https://dusk.bot/vs/chatgpt-work-vs-chat), choose **Work** first. in a combined chat, you can start on **Instant**. [5]

```
create a downloadable word document (.docx) from the latest draft. keep my wording and headings. put the notice on one page. leave out our conversation and your editing notes.
```

open the file and review the layout. look in **Library** or **Space** for a cloud copy. if you saved it locally, return to the folder on that computer. [5]

if all you need is the text, select **Copy** on the writing block and paste it into your own document. [3]

## questions

### does chatgpt save edits i make inside a block?

yes. chatgpt saves edits to supported writing and code blocks with the conversation after a short delay. it can use your changes in the next reply. copy anything you want to keep before leaving a temporary chat. [3]

### can i share a draft without sharing the rest of my chat?

yes. copy the draft or share an individual reply if that option appears. review the preview before sending the link. anyone with a personal account’s shared link can read the shared content. a managed workspace link can include later messages too. [4]

### can i still edit a page if i hit my chatgpt plus limit?

yes. if your plus account has space, you can keep editing the page by hand after reaching your message limit. [14]

### can i format text in a writing block?

yes. on the web, select text and use the toolbar for bold, italics, headings, links, numbered lists, bullet points or checklists. [3]

## sources

1. [openai’s chatgpt release notes on canvas, writing blocks and model retirements](https://help.openai.com/en/articles/6825453-chatgpt-release-notes), checked 29 december 2026
2. [openai’s original introduction to canvas](https://openai.com/index/introducing-canvas), checked 29 december 2026
3. [openai help on writing blocks and code blocks in chatgpt](https://help.openai.com/en/articles/20001246-working-with-writing-blocks-and-code-blocks-in-chatgpt), checked 29 december 2026
4. [openai help on sharing conversations and individual replies](https://help.openai.com/en/articles/7925741-sharing-conversations-and-scheduled-tasks-in-chatgpt), checked 29 december 2026
5. [openai help on creating and editing documents in chatgpt](https://help.openai.com/en/articles/20001278-creating-and-editing-documents-spreadsheets-and-presentations-with-chatgpt), checked 29 december 2026
6. [openai on retiring gpt-4o and other chatgpt models](https://help.openai.com/en/articles/20001051-retiring-gpt-4o-and-other-chatgpt-models), checked 29 december 2026
7. [openai on gpt-4.5 and its canvas support](https://openai.com/index/introducing-gpt-4-5/), checked 29 december 2026
8. [openai’s o3 and o4-mini system card on supported tools](https://deploymentsafety.openai.com/o3/appendix), checked 29 december 2026
9. [openai model release notes on the retirements of o3 and gpt-5.5](https://help.openai.com/en/articles/9624314-model-release-notes), checked 29 december 2026
10. [chatgpt us pricing and feature comparison](https://chatgpt.com/pricing/), checked 29 december 2026
11. [openai help on projects and saving replies as project sources](https://help.openai.com/en/articles/10169521-projects-in-chatgpt), checked 29 december 2026
12. [openai help on choosing a model and work access by plan](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt), checked 29 december 2026
13. [openai help on finding old chats, projects and files](https://help.openai.com/en/articles/10056348-finding-your-chats-projects-and-files-in-chatgpt), checked 29 december 2026
14. [openai help on creating, editing and sharing pages in space](https://help.openai.com/en/articles/20001549-getting-started-with-space-in-chatgpt), checked 29 december 2026
15. [openai help on chatgpt sites, publishing and usage limits](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites), checked 29 december 2026

## read next

- [**claude vs chatgpt: which should you use?** five projects or five files per project.](https://dusk.bot/vs/claude-vs-chatgpt)
- [**how do i write a cover letter with chatgpt that sounds like me?** one good story fits on half a page.](https://dusk.bot/guides/chatgpt-cover-letter)
- [**how do i use chatgpt for content creation?** one customer question, six useful drafts.](https://dusk.bot/guides/chatgpt-for-content-creation)
- [**how do i use chatgpt to write a resume for a specific job?** get the facts before you paste the ad.](https://dusk.bot/guides/chatgpt-resume-prompts)
- [**does chatgpt have a watermark?** a watermark can’t tell you who wrote it.](https://dusk.bot/guides/chatgpt-watermark)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
