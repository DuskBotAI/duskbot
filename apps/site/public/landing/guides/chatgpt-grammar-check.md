---
title: "ChatGPT grammar check without losing your voice"
description: "Copy six prompts to fix grammar without losing your voice. See which edits to keep, how to compare drafts in Word and how to save your proofreading rules."
url: https://dusk.bot/guides/chatgpt-grammar-check
---

# how do i get chatgpt to fix my grammar without rewriting me?

**chatgpt can fix grammar, spelling and punctuation, but it can also change wording you meant to keep.** [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/chatgpt-grammar-check#how-made)

in the message box, ask it to change only errors, list every change and leave the rest word for word. paste your draft underneath and send both together.

## what prompt stops chatgpt from rewriting my sentences?

**tell it what must stay exactly as you wrote it.** copy this into a chat and replace the last line with your draft.

```
proofread the draft below.

when proofreading, change only clear errors in grammar, spelling and punctuation. leave the rest word for word. keep my contractions, tone and paragraph breaks. if you’re unsure, flag the phrase and ask me. return the corrected draft, then list every change. if nothing needs fixing, say so.

[paste your draft here]
```

there’s also a [grammar tool on chatgpt’s website](https://chatgpt.com/writing/grammar). paste your text into the writing tool’s prompt box. skip **Polish writing** if you like your wording. that option also works on flow and word choice. [1]

keep a copy of the original. if the reply sounds like someone else wrote it, go back to your draft and use the next prompt.

see also: [chatgpt canvas](https://dusk.bot/guides/chatgpt-canvas), [chatgpt watermarks](https://dusk.bot/guides/chatgpt-watermark)

## how can i see exactly what chatgpt changed?

**ask for a table of corrections and make the edits yourself.** this is especially useful for a [cover letter](https://dusk.bot/guides/chatgpt-cover-letter) where you want every claim to stay yours.

```
find the grammar, spelling and punctuation errors in my draft. give me a table with the original phrase, the smallest correction and the rule behind it. use one row per change. leave out optional style edits. don’t rewrite the draft.

[paste your draft here]
```

**our own example**, taken from the middle of a sentence:

**before**

… if the box of tiles **arrive** by noon, we might knock off early.

**after**

… if the box of tiles **arrives** by noon, we might knock off early.

here’s how we’d judge three possible edits to that sentence.

| proposed change | keep it? | why? |
| --- | --- | --- |
| arrive → arrives | yes | the subject is “box”, which is singular. “of tiles” tells you what’s inside. |
| knock off → finish work | no | the original phrase suits a casual message. |
| might → will | no | you’ve gone from a possibility to a promise. |

if chatgpt gives you a clean copy as well, compare it with the original. its own list of edits is another answer that can contain mistakes. [3]

## what if i need british spelling or want to learn from my mistakes?

**give chatgpt the rule that matters for this particular draft.** pick one of these prompts and paste your text underneath it.

**british spelling**

```
change american spellings to british spellings. use colour, centre and -ise endings where there’s a choice. preserve the spelling of names, titles and direct quotations. list the words you changed. leave my vocabulary and sentence structure alone.
```

**quotes and names that must stay exactly as written**

```
correct grammar and punctuation outside direct quotations. preserve everything inside quotation marks, including apparent mistakes. keep all names, product names, figures and references exactly as written. flag anything suspicious in a separate list. show me every edit.
```

for an interview, compare the final quotes with the transcript yourself. chatgpt can invent quotations and references. [3]

**english is my second language and i want to learn**

```
help me learn from my english mistakes. show me each sentence that contains an error. bold the mistake, give me a correction and explain the rule in plain english. tell me if my original wording is acceptable in casual speech. finish with a practice sentence using the rule i struggled with most. wait for my answer.
```

if you’re working from another language, keep the original beside your [english translation](https://dusk.bot/guides/chatgpt-translate). a sentence can read perfectly and still say the wrong thing.

## how do i get chatgpt to proofread a long document?

**send one section at a time and ask for corrections you can find in the original.** keep the headings and number the paragraphs before you start.

```
this is the final proofread of a longer document. i’ll send it in parts. for each part, list only clear errors, with the heading, paragraph number, original phrase and correction. flag inconsistent spellings and terms separately. keep a running list of preferred spellings. wait for the next part. when i say finished, give me the remaining inconsistencies to resolve.

[paste the first section here]
```

keep your own copy of the spelling list, too. include it with the next section if an earlier decision gets lost.

if a reply stops halfway through, find the last paragraph it covered. send the remaining paragraphs with their original numbers. once you’ve applied the edits, read across the joins between sections. look for repeated sentences and missing transitions.

## can i proofread in microsoft word and compare both versions?

**yes. chatgpt for word works inside your document, and word can show you the differences between two saved copies.** [2] [5]

as of 29 december 2026, openai offers the add-in on every chatgpt plan, including free. [2] your organisation may limit which microsoft 365 add-ins you can use. [2] at work, your microsoft 365 admin must allow the add-in, and your chatgpt admin can turn it off. [2]

1. save a copy of your document. open [openai’s listing in microsoft marketplace](https://marketplace.microsoft.com/en-us/product/office/WA200010215) and select **Get it now**. [2] [4]
2. finish installing, open word and select **ChatGPT** on the ribbon. sign in and choose your workspace if needed. [2]
3. select the passage you want to proofread. put the first prompt in the sidebar, leaving out the line for pasting your draft. change the first line to “proofread the selected text.” [2]

**to compare the files in word for windows**, open both copies. choose **Review** → **Compare** → **Compare two versions of a document (legal blackline)**. [5]

put your first draft under **Original document** and the edited copy under **Revised document**. choose word-level changes and keep the default of showing them in a new document. select **OK**. [microsoft’s comparison tool](https://support.microsoft.com/en-us/word/compare-document-differences-using-the-legal-blackline-option) leaves both source files intact with those settings. [5]

**in google docs**, open the original and choose **Tools** → **Compare documents**. click **Choose document** and select the edited copy. under **Attribute differences to**, enter the name you want on the suggested edits. select **Compare** to see the differences as suggested edits in a new document. [11]

one catch for long reports. the word add-in counts the text it processes and generates towards your plan’s token limits. on plans with a shared allowance, that can leave less [usage for codex and other features](https://dusk.bot/ai-plans/chatgpt-limits). [2]

## how do i save my proofreading rules in chatgpt?

**save the middle paragraph of the first prompt in custom instructions.** start with “when proofreading” so the rule has a clear job. custom instructions are available on every plan. [6]

- **web and desktop:** open **Settings** → **Personalization** → **Custom instructions** → **ChatGPT**. select **Enable custom instructions** if prompted. paste the rule into **ChatGPT instructions** and select **Save**. [6]
- **iphone and android:** open **Settings** → **Customize ChatGPT**. turn on **Enable customization** and paste the rule into **Custom Instructions**. [6]

you can save up to 1,500 characters on free and go, or 5,000 on plus, pro, business, enterprise and education. the proofreading rule fits both limits. [6]

changes apply to new replies in chats that use your instructions, including conversations you already have. earlier replies stay as they were. [6]

## is chatgpt or grammarly better for grammar?

**pick grammarly for underlines as you type across apps. pick chatgpt when you want to discuss a sentence or give detailed editing instructions.** [7] [9]

on windows and mac, [grammarly’s desktop app](https://support.grammarly.com/hc/en-us/articles/4412816078349-Grammarly-for-Windows-and-Grammarly-for-Mac-user-guide) underlines suggested fixes in supported apps and websites. click a marked word to review the change. in word, you may see a list of suggestions instead. [7]

[grammarly’s free plan](https://www.grammarly.com/grammar-check) covers basic grammar, spelling and punctuation. pro adds suggestions about word choice and full-sentence rewrites. [8]

for a single awkward sentence in a chatgpt draft, select it in a writing block on the web. choose **Ask for changes** and describe the problem. use **Undo** if the edit goes too far. available controls depend on your device, plan, model and workspace. [9]

## questions

### what mistakes can chatgpt still miss?

a sentence can be grammatical and say the opposite of what you meant. for example, “we can deliver tomorrow” and “we can’t deliver tomorrow” both read correctly. read promises and deadlines against your notes. verify names, figures and citations against the original sources. chatgpt can sound certain about incorrect facts. [3]

### can i proofread a private email without saving it in chat history?

use a temporary chat and copy the corrected email before leaving. while the chat stays temporary, it won’t appear in your history or train openai’s models. openai may retain it for up to 30 days for safety. remove [details you don’t want to share](https://dusk.bot/guides/things-to-never-tell-chatgpt) before pasting. [10] [9]

### why can’t i find my proofreading chat from word?

the upgraded word add-in saves new conversations in your chatgpt history. the upgrade is rolling out gradually. if you use the classic add-in, open it in word on the device where you started the conversation. classic keeps those chats locally. [2]

## sources

1. [openai’s grammar tool for chatgpt](https://chatgpt.com/writing/grammar), checked 29 december 2026
2. [openai on chatgpt for word, editing and usage limits](https://help.openai.com/en/articles/20001526-chatgpt-for-word), checked 29 december 2026
3. [openai on chatgpt accuracy and invented references](https://help.openai.com/en/articles/8313428-does-chatgpt-tell-the-truth), checked 29 december 2026
4. [openai’s chatgpt add-in on microsoft marketplace](https://marketplace.microsoft.com/en-us/product/office/WA200010215), checked 29 december 2026
5. [microsoft on comparing two documents in word for windows](https://support.microsoft.com/en-us/word/compare-document-differences-using-the-legal-blackline-option), checked 29 december 2026
6. [openai on custom instructions in chatgpt](https://help.openai.com/en/articles/8096356-chatgpt-custom-instructions), checked 29 december 2026
7. [grammarly’s guide to writing suggestions on windows and mac](https://support.grammarly.com/hc/en-us/articles/4412816078349-Grammarly-for-Windows-and-Grammarly-for-Mac-user-guide), checked 29 december 2026
8. [grammarly on proofreading features in free and pro](https://www.grammarly.com/grammar-check), checked 29 december 2026
9. [openai on editing selected text in chatgpt writing blocks](https://help.openai.com/en/articles/20001246-working-with-writing-blocks-and-code-blocks-in-chatgpt), checked 29 december 2026
10. [openai on temporary chats and data controls](https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt), checked 29 december 2026
11. [google on comparing documents in google docs](https://workspaceupdates.googleblog.com/2019/06/compare-docs.html), checked 29 december 2026

## read next

- [**how do i use chatgpt to write and send emails?** write the reply before connecting your inbox.](https://dusk.bot/guides/chatgpt-email)
- [**how do i use chatgpt for content creation?** one customer question, six useful drafts.](https://dusk.bot/guides/chatgpt-for-content-creation)
- [**what are the best chatgpt prompts for work?** a due date nobody agreed to stays blank.](https://dusk.bot/guides/chatgpt-prompts)
- [**how do i use chatgpt to write a resume for a specific job?** get the facts before you paste the ad.](https://dusk.bot/guides/chatgpt-resume-prompts)
- [**claude vs chatgpt: which should you use?** five projects or five files per project.](https://dusk.bot/vs/claude-vs-chatgpt)
- [**what are the best chatgpt apps to connect?** which apps can read, edit or send?](https://dusk.bot/guides/best-chatgpt-apps)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
