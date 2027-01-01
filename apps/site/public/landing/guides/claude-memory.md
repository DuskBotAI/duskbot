---
title: "Claude memory settings | What’s saved and how to delete it"
description: "Find Claude’s saved topics, edit or delete a memory and import memories from ChatGPT. See why deleting a chat can leave a detail behind."
url: https://dusk.bot/guides/claude-memory
---

# how do i see, edit or delete claude memory?

yes, **claude memory is on by default** for free, pro, max and ultra as of 29 december 2026. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-memory#how-made)

go to **settings** → **your claude**, select **open** beside **claude’s memory** and look under **topics** for saved chat memories. [1] deleting a chat leaves its saved topics intact. [1] select a topic to edit or delete it. [1]

## should i use chat search, memory, project instructions or preferences?

use chat search when you need the exact words you agreed on. [1] use memory for background you’d otherwise have to explain again. [1] here’s how to choose if you edit a weekly newsletter.

| feature | what you want | where it applies |
| --- | --- | --- |
| chat search [1] | find last week’s approved subject line and follow the citation back to the draft. [1] | pro, max, ultra, team and enterprise. searches inside a project stay within it. [1] |
| memory [1] | remember that your readers are school librarians and you publish on thursdays. [1] | claude can carry these details into future chats, including on free. [1] |
| project instructions [2] | use sentence case for headlines and write from an editor’s perspective. [2] | replies in the newsletter project |
| profile preferences [3] | keep answers short and put the recommendation first. [3] | personal response preferences and custom styles remain available even in incognito. [3] |

see also: [claude skills](https://dusk.bot/guides/claude-skills)

## how do i edit or delete one claude memory?

**leave memory on while you remove individual entries.** deleting the conversation that created an entry won’t remove it from the topics list. [1]

1. open **settings** → **your claude**. beside **claude’s memory**, select **open** → **topics**. the older settings layout puts the list under **settings** → **memory**. [1]
2. select a topic to read the whole entry. use the edit icon to correct an old deadline, or choose **delete** to remove the entire topic. [1]
3. if you want the text gone from your history too, delete the chats where it appears. even a full memory reset leaves those messages in place. [1]

some of claude duet’s working notes are missing from **topics** and any copy you make from that list. anthropic doesn’t say whether the memory `.zip` export includes them. [5] a full account export includes them on pro, max and ultra. [9]

deleting your claude duet data turns off **always allow** for every saved login and disconnects 1password, link and shop pay. [10] duet’s scheduled tasks stop, but scheduled tasks in projects keep running. some artifacts and files may remain. [10] to remove those working notes, delete your claude duet data. [1]

if the old deadline comes up again, look for a citation in claude’s reply. when claude uses chat search, the citation leads to the original chat and the option to delete it. [1] if there’s no citation, look for the deadline under **topics** and edit or delete the saved entry. [1]

these settings cover the claude app on the web, desktop and the latest mobile app. [claude code memory](https://dusk.bot/guides/claude-code-memory) works separately. [1]

## what does claude remember without asking?

claude can save individual topics as you talk, without waiting for the conversation to end. [1] those topics can include your job, ongoing work, people you mention, places and how you like to work. [1]

for a detail you want to carry forward, ask directly. [1]

```
remember this for future chats. i edit a weekly newsletter for school librarians. our publication day has moved from tuesday to thursday. replace the old day in your memory.
```

**some subjects start off excluded.** these include health, race, ethnicity, religion, politics and gender identity. [1] to include them going forward, turn on **settings** → **your claude** → **include sensitive topics in memory**. claude won’t go back through earlier chats to add them. [1]

on ios and android, update the app first. older versions don’t save sensitive topics or show the notice above the message box. [1]

claude says it never saves government id numbers, criminal history, financial account numbers or immigration status to memory, even if you ask. [1] that restriction concerns memory. the words you typed can still be in the conversation.

## how do i turn off claude memory or reset it?

**pause to keep your entries or reset to erase them permanently.** [1] export a copy first if you might need it. the export option disappears once memory is off. [5]

open **settings** → **your claude** and switch off **generate memory from chats**. claude gives you a choice. [1]

- **pause memory** keeps the entries. claude stops using them and saving new ones. chats during the pause stay out of memory after you resume. [1]
- **reset memory** permanently erases all saved memories, including those in projects. there’s no undo. select **reset memory** and confirm **reset memory**. [1]

resuming memory turns sensitive topics on too. [1] if you want them off, switch off **include sensitive topics in memory** as soon as you resume. choose **pause sensitive topics** to keep existing entries or **reset sensitive topics** to erase them. [1]

past chat search has its own switch. turn off **search and reference chats** under **settings** → **your claude**, or **settings** → **capabilities** on mobile, if you want to stop those lookups too. [1]

## can claude use project memories outside the project?

**yes. a detail saved in a project can come up in an ordinary chat.** [1] a project can also draw on ordinary chat memories, though it can’t use another project’s memories. [1]

before starting confidential client work, open the project’s page → **memory** and turn off **use account memory** to keep the two sets of memories separate. [1]

put the client’s style guide in project knowledge and its standing editorial rules in project instructions. [2] keep a change for a single edition in [that edition’s prompt](https://dusk.bot/guides/claude-prompts).

## how do i keep one chat out of memory?

**turn off memory for that chat if you want to reopen it later.** [3] use incognito if you also want it out of your chat history. [1]

**keep the chat.** before sending your first message, open **+** → **memory** and switch it off. [3] on mobile, look under **more** if necessary. the switch locks once you send a message. [1]

this also works inside projects. claude won’t use or add memories in that conversation. [1] a later chat on pro, max, ultra, team or enterprise can still find it through search (inside a project, only from that project). [1]

**leave it out of history.** you can’t reopen an incognito chat once you close it. [3] anthropic retains it for 30 days by default, potentially longer under enterprise retention settings. team and enterprise owners can access it through organisation exports. [3]

start a new chat outside a project and select the ghost icon at the top right. [1] incognito skips existing memories and saves no new ones. [3]

## does turning off memory stop claude from training on my chats?

**no. model training has a separate setting.** as of 29 december 2026, model improvement is opt-out on free, pro, max and ultra. it’s on unless you turn it off. [6]

on a personal account, open **settings** → **privacy** and turn off **model improvement** to opt out of routine model improvement. [4]

when it’s on, anthropic can use the whole conversation, including material you paste into it. incognito chats stay out of model improvement even with the setting on. [4]

even with model improvement off, anthropic can use chats flagged for safety review to train models that detect policy violations. separate training opt-ins still apply. [4]

before rating a reply, know that anthropic can keep the associated conversation for up to five years and use feedback for training. [4]

[team and enterprise](https://dusk.bot/ai-plans/claude-team-and-enterprise) come under anthropic’s commercial terms. [7] those terms prohibit anthropic from training models on customer content. [8] anthropic doesn’t train its models on your chats by default on those plans. [6] the optional development partner program covers only claude code sessions through anthropic’s own api. it excludes claude app chats. [11]

## how do i import memory from chatgpt or export it from claude?

**ask chatgpt or another assistant for a copy of what it remembers, then paste the details you want into claude’s import box.** [5]

as of 29 december 2026, imports work on the web and desktop for free, pro, max, ultra, team and enterprise. enterprise accounts using legacy memory are excluded. [5]

1. in claude, open **settings** → **your claude** → **import**. [5]
2. claude’s **import** screen shows anthropic’s recommended prompt. [5] send that prompt or this shorter alternative to the assistant you’re leaving.

```
list the memories you have saved about me and the context you have learned from our chats. include my current work, recurring projects, tools and preferences for replies. leave out sensitive personal details and confidential client information. put each item on its own line in one code block. flag anything you’re unsure about.
```

1. read the result before sharing it with claude. remove old instructions, private details and guesses you don’t want carried over.
2. paste the edited text and choose **add to memory**. review the individual entries under **topics**. [5]

imports are experimental. claude can miss entries, especially personal details unrelated to work. [5] add anything important that’s missing through **tell claude what to change** in the memory panel. [5]

**to take your memory out of claude**, keep memory on. on the web or desktop, open **settings** → **your claude** and select **export** beside **export memory**. you’ll get a `.zip` containing markdown files. [5]

if export is missing, data exports may be blocked. team and enterprise members need **allow members to export their own data** enabled. owners don’t see this option. [5]

see also: [claude vs chatgpt](https://dusk.bot/vs/claude-vs-chatgpt)

## questions

### why do i see a memory summary instead of topics?

look for **generate memory from chat history** or **settings** → **capabilities** → **memory**. those identify the legacy version. it refreshes its summary within 24 hours and removes deleted conversations from that summary. [1] the newer version keeps individual entries after a chat is deleted. [1]

### is claude memory on by default at work?

on team and enterprise, owners control availability in **organization settings** → **capabilities**. most organisations created on or after 31 october 2026, pacific time, start with memory on unless you previously opted out. [1]

for older organisations, anthropic plans to enable it on 19 january 2027 for members who haven’t chosen a setting. an owner can keep it off for everyone by switching it off in **organization settings** → **capabilities** before then. [1]

memory doesn’t start on for hipaa-enabled organisations, organisations on claude’s government platforms or claude for teachers organisations. the change may also depend on your organisation’s custom data retention settings. [1]

### does claude cowork use my chat memory?

yes, when [claude cowork](https://dusk.bot/vs/claude-chat-vs-cowork) runs in the cloud. details from those tasks can also carry back into chat. cowork sessions running locally on your computer don’t use chat memory. [1]

### can i recover a detail claude removed from memory automatically?

on pro, max and ultra, claude periodically reviews saved entries and can move outdated details under **history**. look there first. for lines claude removed during a review, contact support within 14 days to request a restore. anthropic keeps those lines for up to 30 days and doesn’t guarantee recovery. [1]

pausing or resetting memory stops the background review. anthropic usually deletes the lines it kept within a week, so ask for help before you pause or reset. [1]

## sources

1. [anthropic on chat search, saved topics and memory controls](https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context), checked 29 december 2026
2. [anthropic on project knowledge and instructions](https://support.claude.com/en/articles/9517075-what-are-projects), checked 29 december 2026
3. [anthropic on incognito chats and retention](https://support.claude.com/en/articles/12260368-use-incognito-chats), checked 29 december 2026
4. [anthropic on consumer chat data, feedback and model training](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 29 december 2026
5. [anthropic on importing and exporting claude memory](https://support.claude.com/en/articles/12123587-import-and-export-your-memory-from-claude), checked 29 december 2026
6. [anthropic’s plan comparison and model training defaults](https://claude.com/pricing), checked 29 december 2026
7. [anthropic on commercial terms for team and enterprise accounts](https://support.claude.com/en/articles/9267385-does-anthropic-act-as-a-data-processor-or-controller), checked 29 december 2026
8. [anthropic’s commercial terms of service](https://www.anthropic.com/legal/commercial-terms), checked 29 december 2026
9. [anthropic on claude duet working notes in account exports](https://support.claude.com/en/articles/9450526-export-your-claude-data), checked 29 december 2026
10. [anthropic on deleting claude duet data and scheduled tasks](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet), checked 29 december 2026
11. [anthropic on the development partner program and which data it covers](https://support.claude.com/en/articles/11174108-about-the-development-partner-program), checked 29 december 2026

## read next

- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)
- [**how do i get chatgpt wrapped for 2026?** your highlights and your real chat counts.](https://dusk.bot/guides/chatgpt-wrapped)
- [**does claude have a family plan?** pay for the people who need pro.](https://dusk.bot/guides/claude-family-plan)
- [**can lawyers use claude for legal work?** ask for the clause and the page.](https://dusk.bot/guides/claude-for-legal-work)
- [**does anthropic offer free access to claude for teachers?** a school login isn’t permission to share records.](https://dusk.bot/guides/claude-for-teachers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
