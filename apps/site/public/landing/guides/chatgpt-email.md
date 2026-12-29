---
title: "ChatGPT email guide for writing and sending replies"
description: "Copy six email prompts, see a before and after, and learn how to connect Gmail or Outlook, approve sends and control what ChatGPT remembers."
url: https://dusk.bot/guides/chatgpt-email
---

# how do i use chatgpt to write and send emails?

**chatgpt can write an email from your notes without access to your inbox.** [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/chatgpt-email#how-made)

on the web, plus, pro, business and enterprise users can send drafts from chat through a connected gmail or outlook account. [2] chatgpt can also read messages from a connected inbox. [3] choose **Always ask** where available to approve each read and send. [4]

## what can chatgpt do with my email on my plan?

**you only need to connect your inbox if you want chatgpt to work with the mail in it or send from your address.** [1] [2] these are the options as of 29 december 2026. app access also varies by region, device, model and workspace. [6]

| job | what chatgpt can do | what you need |
| --- | --- | --- |
| write an email [1] [5] | turn notes into a draft you can edit and copy | the email writer or a chat, without a mailbox connection |
| read gmail [3] [11] | search threads, read your sent mail to match your style and draft replies | a gmail connection with access to those messages |
| read outlook [7] | find messages by sender, subject or date and read their full text | an outlook email connection and any required microsoft approvals |
| send from chat [2] | send a draft through your connected gmail or outlook account | plus, pro, business or enterprise on the web |
| act on new gmail [8] | start a task when mail arrives, filtered by sender or subject | eligible plus, pro, business, enterprise or edu accounts. enterprise and edu need admin approval. free and go are excluded |

## what should i tell chatgpt to get a good email?

**start with the reply you want back.** if you need someone to pick a date, say which dates they can choose from.

open [chatgpt’s email writer](https://chatgpt.com/writing/email-writer) to choose a tone and length. [1] you can use it without logging in. [1] or paste this prompt into a chat and replace the brackets.

```
write an email to [who they are and how i know them].

i want them to [action] by [deadline, if any].
they already know [what we’ve discussed].
the new information is [facts they need now].

keep it under [word count] words. sound [tone].
include a subject line and put the request near the start.
use my wording where it works. ask me about missing facts before drafting.

my notes: [paste notes]
```

for a reply, include the question you’re answering. leave out the old signatures and anything private that has no bearing on the answer.

if you already have an opening you like, keep it. ask chatgpt to write only the part you’re stuck on.

see also: [chatgpt prompts](https://dusk.bot/guides/chatgpt-prompts)

## what can i paste into chatgpt for a difficult email?

**tell it where you draw the line.** a polite refusal still needs to say no. an apology shouldn’t promise a refund you haven’t agreed to.

**say no**

```
decline [request] warmly and clearly. my reason is [reason]. don’t offer another date or leave the decision open. thank them for asking.
```

**chase an unpaid invoice**

```
write a friendly reminder about invoice [reference] for [amount], due [date]. ask when i can expect payment. if they’ve paid, ask for the payment reference.
```

confirm the invoice is still outstanding before sending a [payment reminder](https://dusk.bot/use-cases/invoice-follow-up).

**answer an angry customer**

```
reply to [complaint]. acknowledge what went wrong in their words. explain what i can do now: [action]. give the next update time: [time]. don’t promise anything else.
```

**ask for a favour**

```
ask [person] to help with [task] by [date]. explain why i thought of them and how much time it should take: [estimate]. make it easy to decline.
```

**shorten a long email**

```
cut this email to [word count] words. move the request to the first paragraph. keep every deadline, amount and condition. list anything important you cut below the draft.

[paste email]
```

## what does a better follow-up look like?

**give the reader a question they can answer in a few words.** in our invented example, a bakery has already offered two order sizes. it needs the final count by thursday.

**before**

hi lena, i wanted to follow up on our conversation about the pastries for friday and see where things stand with the final numbers. i’d appreciate it if you could get back to me at your earliest convenience.

**after**

**subject** friday’s pastries, 24 or 36?

hi lena, could you reply with 24 or 36 by noon thursday? i’ll bake that many for friday’s pickup.

both versions ask for a final count. the second gives lena the choices and tells her when the bakery needs an answer.

on the web, select a sentence in the writing block and choose **Ask for changes** to revise that part. you can also type directly into the draft or select **Undo**. [5]

## how do i connect gmail or outlook to chatgpt?

**connect the account that already has the messages you need.** [9] start on the web if you also want to send drafts from chat. [2]

1. open **Settings** → **Plugins**. choose **Gmail** or **Outlook Email**. [3] [9]
2. select **Install plugin** if shown, then **Connect** if prompted. [9]
3. sign in to the intended google or microsoft account. read the requested permissions before approving access. [9]
4. in a chat, type `@` and choose the app, or find it under **+**. [6]

start with a thread you know. give the sender, a phrase from the subject and a date range. ask for the latest unanswered question and a draft reply in chat.

if outlook misses a message, narrow the dates and use a distinctive keyword. a broad search can leave messages out. [7]

openai doesn’t give a complete plan list for ordinary inbox searches. finding a plugin in the directory doesn’t guarantee your account can use it. [6] [9]

for a crowded inbox, try the [email triage prompt](https://dusk.bot/use-cases/email-triage). for new gmail messages from a particular sender, use a [chatgpt scheduled task](https://dusk.bot/guides/chatgpt-scheduled-tasks) on an eligible plan. [8]

see also: [best chatgpt apps](https://dusk.bot/guides/best-chatgpt-apps)

## can chatgpt send emails without asking me first?

**yes, some app permissions let supported actions run without another approval.** [4] when you send a draft from a web chat, you choose whether to send it. [2]

review the sender, recipients and message first. to finish in your mail app instead, choose **Open in email** or **Copy** where available. [5]

for ongoing access, open **Settings** → **Plugins** on the web. choose the app, then **Permission**. turn off **Use for all accounts** if you want different rules for different inboxes. [4]

under **Connected accounts**, choose the mailbox and a permission. select **Save** if shown. [4]

- **Always ask** asks before reading mail or making changes. [4]
- **Allow read-only tools** lets chatgpt read without asking. it still asks before making changes. [4]
- **Allow low-risk tools** is the default unless another setting applies. a send may need approval or be denied. [4]
- **Allow all tools**, where offered, can let supported actions run without another prompt. [4]

if you want chatgpt to find emails on its own but want the final say on replies, choose **Allow read-only tools**. [4]

## does openai use my gmail to train chatgpt?

**openai says it generally excludes data pulled directly from connected google apps, and information derived from it, from model training and ads.** [11]

the exceptions matter when you’re writing email. openai lists three. [11]

- you copy, paste or upload google data yourself.
- chatgpt includes the information in its response.
- you submit the conversation as feedback.

on the web, open **Settings** → **Data controls** and turn off **Improve the model for everyone**. openai says this keeps app data out of model improvement even when it appears in a chat. [11] [12]

data sharing starts on for personal free, plus and pro accounts. openai doesn’t state the go default in its data controls guide. [12] business, enterprise and edu workspace content stays out of training by default. [12]

one catch remains. giving a response a thumbs up or down can make the whole conversation eligible for training, even after you opt out. [12]

## how do i disconnect gmail or outlook?

**disconnecting stops future access through that account. it leaves existing chats and saved memories in place.** [9]

1. open **Settings** → **Plugins** and select the email app. [9]
2. under **Connected accounts**, open **•••** beside the right address. if that list is missing, look under **Connection** or the plugin’s **•••** menu. [9]
3. select **Disconnect**. other connected accounts can stay active. [9]

if you only want to stop a gmail alert, pause or delete its task. disconnecting gmail also stops related mailbox monitoring. [11]

review **Memory** under **Settings** → **Personalization** separately. remove any saved details you no longer want and [delete the relevant chats](https://dusk.bot/guides/delete-chatgpt-history). [11]

## questions

### why can chatgpt read my email but not send it?

reading and sending need different access. openai lists web sending for plus, pro, business and enterprise. [2] on a work account, ask your admin to review the enabled action and the permissions granted by google or microsoft. you may need to reconnect after approval. [7] [11]

### what if chatgpt stopped responding while sending an email?

look in the sending account’s sent mail before trying again. an interrupted response can leave the outcome unclear. if you can’t confirm what happened, stop there to avoid sending a duplicate. [10]

### can chatgpt send from a shared outlook mailbox?

yes, for supported shared or delegated mailboxes. give the exact mailbox address and connect a microsoft account that already has access. microsoft permissions determine whether the message goes out as that mailbox or on its behalf. shared mailbox sends support plain text, and chatgpt can’t retrieve attachments from those mailboxes. [7]

### can i forward one email to chatgpt without connecting my inbox?

yes. on plus, pro and business, you can set up an email address for your chatgpt dot. forward the thread to that address alone and ask for a draft. your dot can read what you forward without gaining access to the rest of your inbox. enterprise email is off by default during the admin preview. [13]

your dot can send without asking again if your instructions cover both the message and its recipients. [13]

## sources

1. [openai’s chatgpt email writer](https://chatgpt.com/writing/email-writer), checked 29 december 2026
2. [openai release notes on sending email from a web chat](https://help.openai.com/en/articles/6825453-chatgpt-release-notes), checked 29 december 2026
3. [openai on reviewing gmail and outlook inboxes and drafting replies](https://learn.chatgpt.com/use-cases/manage-your-inbox), checked 29 december 2026
4. [openai help on app permissions and approval settings](https://help.openai.com/en/articles/20001495-managing-app-permissions-in-chatgpt), checked 29 december 2026
5. [openai help on editing and sending email drafts in writing blocks](https://help.openai.com/en/articles/20001246-working-with-writing-blocks-and-code-blocks-in-chatgpt), checked 29 december 2026
6. [openai help on connected apps and availability](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt), checked 29 december 2026
7. [openai help on outlook email permissions and shared mailboxes](https://help.openai.com/en/articles/12512241-outlook-email-and-calendar-apps-in-chatgpt), checked 29 december 2026
8. [openai help on incoming gmail triggers and eligible plans](https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt), checked 29 december 2026
9. [openai help on connecting and disconnecting app accounts](https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt), checked 29 december 2026
10. [openai help on missing permissions and interrupted email actions](https://help.openai.com/en/articles/20001497-troubleshooting-plugins-and-apps-in-chatgpt), checked 29 december 2026
11. [openai help on google app data, training, ads and memory](https://help.openai.com/en/articles/10408842-google-app-data-controls-faq), checked 29 december 2026
12. [openai help on data controls and the feedback exception](https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt), checked 29 december 2026
13. [openai help on forwarding email to a chatgpt dot](https://help.openai.com/en/articles/20001732-set-up-and-use-your-dots-email), checked 29 december 2026

## read next

- [**how do i get chatgpt to fix my grammar without rewriting me?** fix the grammar. keep the voice.](https://dusk.bot/guides/chatgpt-grammar-check)
- [**can ai draft gmail replies without sending them?** one draft per unanswered thread.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**can chatgpt analyze videos?** a timestamp doesn’t mean it heard the audio.](https://dusk.bot/guides/can-chatgpt-analyze-videos)
- [**can chatgpt edit photos?** change the background. keep the freckles.](https://dusk.bot/guides/can-chatgpt-edit-photos)
- [**can chatgpt make videos?** gifs in chat, realistic video by plugin.](https://dusk.bot/guides/can-chatgpt-make-videos)
- [**how do i write a cover letter with chatgpt that sounds like me?** one good story fits on half a page.](https://dusk.bot/guides/chatgpt-cover-letter)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
