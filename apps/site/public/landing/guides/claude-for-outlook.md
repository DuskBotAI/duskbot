---
title: "Claude for Outlook setup, permissions and five prompts"
description: "Compare the Outlook add-in and Microsoft 365 connector, choose what Claude can do without asking and copy five prompts to sort mail and draft replies."
url: https://dusk.bot/guides/claude-for-outlook
---

# how do i use claude for outlook without letting it send mail?

**use the claude for outlook add-in to sort unread mail and draft replies.** [1] it leaves replies and meeting invites in outlook until you click **send**. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-for-outlook#how-made)

the microsoft 365 connector can send without asking with **automatically approve**, **always allow** or, on personal accounts in chat, **skip all approvals**. [2] in the connector’s **tool permissions**, turn off sending and forwarding. [2]

## do i need the outlook add-in or the microsoft 365 connector?

as of 29 december 2026, the add-in can sort unread mail and draft replies without the connector. [1] choose the connector if you need to search a shared work inbox. [2]

| what matters | claude for outlook add-in | microsoft 365 connector |
| --- | --- | --- |
| where you type [1] [2] | in the claude pane beside your email in outlook | in claude chat, cowork, the claude mobile apps or inside the outlook add-in. [2] [1] |
| what it reads [1] [2] | the open email, threads, unread mail, attachments and calendar availability. [1] | outlook mail, calendar and onedrive. work or school adds sharepoint and teams. [2] |
| can it send? [1] [2] | no. its own drafts wait for you in outlook. [1] | yes, with write tools. personal accounts have them on by default. work or school connections are read-only without them. [2] |
| claude plan [1] [2] [7] | all paid plans, including ultra. [10] [7] free lets you install the add-in but you can’t finish signing in. [1] organisations can also use the add-in without claude accounts through amazon bedrock, google cloud vertex ai or microsoft foundry. [1] those platforms don’t support the microsoft 365 connector hosted by anthropic. [1] | free, pro, max and ultra for either account type. team and enterprise for work or school only. [2] |
| microsoft account [1] [2] | every mailbox must be on exchange online through microsoft 365. [1] anthropic doesn’t say whether personal outlook.com, hotmail or live accounts qualify for the add-in. [1] | one work, school or personal microsoft account at a time. [2] for outlook.com, hotmail or live, choose **personal account**. [2] |
| shared inboxes [1] [2] [3] | your own mailbox only. shared and delegated mailboxes are unsupported. [1] | work or school can search shared mailboxes you have access to. [3] personal accounts can’t. [2] |

see also: [status of outlook.com, the personal mailbox](https://dusk.bot/status/outlook)

## which versions of outlook work with claude?

**use outlook on the web, new or classic outlook on windows, or outlook on mac.** the desktop apps need a microsoft 365 subscription. every version needs exchange online. [10]

- mac needs macos 13.3 or later. on an older mac, use outlook on the web in a current browser. [1]
- the add-in excludes ios, android, on-premises exchange and perpetual or volume-licensed outlook 2016 and 2019. anthropic hasn’t tested those editions of 2021 or 2024, including office ltsc. [1]
- adding gmail, yahoo, icloud, imap or pop mail to outlook won’t make those accounts compatible. [1]

claude requires you to be at least 18 and in a supported location. [4]

## where does my email go, and can it train claude?

**when you connect directly to anthropic, the add-in sends the mail claude reads as part of your prompt.** your microsoft access token stays in the browser. [1]

outlook chat history stays on your device. anthropic normally deletes its copies of add-in inputs and outputs within 30 days, with exceptions. clearing local history doesn’t erase those copies. [1]

anthropic’s outlook guide doesn’t say whether it uses mail the add-in reads to train models. [1]

for commercial customers, including enterprise and api customers, anthropic stores data in the us. by default, it may route traffic to the us, europe, asia and australia for processing. anthropic covers consumer plans separately. [5]

the connector keeps retrieved results that form part of a saved chat. [6] in some organisations, claude can save copies of certain files and email attachments outside microsoft 365. changing microsoft 365 permissions or retention rules doesn’t remove those copies. [6]

anthropic lists model training as opt-out on free, pro, max and ultra, and off by default on team and enterprise. [7]

on consumer plans, anthropic excludes raw connector content from training data. email text you paste directly into a chat can be included if model improvement is on or you opt in separately. anthropic may also use chats flagged for safety review to train safety models. [8]

see also: [claude for excel](https://dusk.bot/guides/claude-for-excel)

## how do i install claude for outlook?

**install it from microsoft appsource using the account that owns your outlook mailbox.** [1]

1. find **claude for outlook** in appsource and select **get it now**. [1]
2. open outlook and select an email from someone you trust. find **claude** using the instructions below and sign in with your claude account. [1]
3. **web or new windows**. open **apps** on the message or **more apps** on the ribbon, then **claude**. [1]
4. **classic windows**. set **view → reading pane** to **right** or **bottom**. look under **home** or **all apps**. [1]
5. **mac**. set **view → reading pane** to **right** or **below**. look on the toolbar or under **…**. [1]
6. select **connect mailbox** to enable search, inbox sorting and calendar lookups. if microsoft requires approval, choose **copy link for your admin**. [1]

an admin can deploy the add-in through **microsoft 365 admin center → settings → integrated apps**. a global administrator or cloud application administrator grants microsoft graph access separately, once for the organisation. [1]

while you wait, **continue without mailbox access** lets you work on the open email, unless your organisation requires a sensitivity label check. whole threads and inbox searches stay unavailable. [1]

## what can claude do in outlook without asking?

**claude can read more than 25 emails without asking.** the limit is 25 listings per step, and one request can take several steps. [1]

it can open messages it finds. selected emails and the open conversation don’t count towards the 25. [1]

a stranger can hide instructions in a signature, attachment or message body. this is [prompt injection](https://dusk.bot/glossary/prompt-injection). claude could follow them and prepare a reply you never requested. [1]

the add-in can move mail to deleted items unless your admin disables deletion. [1] before asking it to sort mail, set these controls.

1. beside **+** in the message box, open the permission menu and choose **ask before edits**. [1]
2. leave **settings → always allow mailbox search** off. claude then asks before keyword or date searches and larger listings in a single step. [1] when it’s on, claude also reads the subject, sender, date and preview of up to five emails involving or mentioning the sender. for sent mail, it uses the first other recipient. [1]
3. under **+ → connectors**, switch off connectors you don’t need. signing out leaves saved approvals and permission choices on the device, even for another account. [1]

if you use the microsoft 365 connector inside the add-in, sending mail through it requires approval every time. [1] connector searches have their own permissions. [1] see [how claude connectors work](https://dusk.bot/guides/claude-connectors) if you use several apps together.

read the draft and recipient list before clicking **send**. the add-in won’t interrupt you to catch a mistake. [1]

see also: [outlook](https://dusk.bot/integrations/outlook)

## how do i connect claude to outlook.com or a shared mailbox?

**use the microsoft 365 connector and turn off the tools that can send mail.** claude normally asks before sending in chat and cowork. [2] **automatically approve** or a saved **always allow** can change that, as can **skip all approvals** for personal accounts in chat. [2]

some scheduled tasks and claude code routines can send without asking if an admin chooses **always allow**. [2]

turning off sending doesn’t disable the connector’s separate tools for deleting messages and drafts. [1] on personal accounts, claude can move mail to **deleted items**. [2]

- **personal outlook.com, hotmail, live or msn**. in claude on the web, open **connectors → microsoft 365 → connect → personal account** and sign in. no admin setup is needed. [2]
- **work or school**. a microsoft entra global administrator must approve access once. team and enterprise also need a claude organisation owner to enable the connector. then choose **connectors → microsoft 365 → add → work or school account** and sign in. [2]

open **connectors → microsoft 365 → tool permissions**. [2] turn off sending, forwarding and sending saved drafts. on work or school accounts, also turn off **set automatic replies**. leave drafting enabled if you want replies saved in outlook. [2] [3]

microsoft 365 automatically emails attendees when the connector creates or updates an event. turn off the calendar tools that create, change, delete or respond to events. [3]

for read-only access, disable every write tool. check **tool permissions** again when new tools appear. [2] [3] ask for reply text in chat and paste it into outlook yourself.

the connector limits writes, sends and recipients per user. [3] emails it sends carry a header marking them as agent-initiated. [2]

## what are five useful prompts for claude in outlook?

**start with a list of what needs your attention before letting claude move anything.** the add-in can group unread messages and suggest replies for your review. [1]

for [morning inbox triage](https://dusk.bot/use-cases/email-triage), try this first.

```
group my unread mail into decisions i need to make, replies you could draft and things that can wait. give a reason for each. leave every message where it is.
```

find mail you can safely file away.

```
list calendar responses i could archive. exclude any with a question, a personal note or a proposed time change. show me the list before moving anything.
```

untangle a long thread.

```
separate proposed dates from confirmed dates in this thread. cite the email where each decision was made. tell me who still owes an answer.
```

compare an attachment with the request.

```
compare the quantities in the attached spreadsheet with the order in this email. list any differences and tell me which rows you couldn’t read.
```

prepare a reply without making a commitment.

```
draft a reply to the sender alone. ask for the missing delivery date and a breakdown of the revised fee. don’t agree to either change. leave the reply unsent.
```

## why isn’t claude working in outlook?

**if claude can read the open email but can’t search your inbox, start with microsoft graph approval.** if attachments and draft edits fail too, look at the browser next. [1]

- **get it now keeps looping.** sign into appsource with the same microsoft account you use in outlook. if it still loops, ask your admin to allow store installs or deploy the add-in. [1]
- **the button is missing.** select a message first, then restart desktop outlook. [1]
- **the pane keeps showing a sign-in code.** you can’t complete sign-in on claude’s free plan. [1] if you belong to a paid work organisation, choose **try a different account** in the browser. [1]
- **search, attachments and draft edits fail together.** update chrome or edge if it’s version 137 or earlier. on windows, update the edge webview2 runtime too. restart and look for a content blocker if the problem persists. [1]
- **claude stops when you switch emails.** pin the pane at the top before starting. microsoft says outlook.com doesn’t support pinning add-in panes. [1] pinning the ribbon button does something different. stay on the original email when the request concerns that message alone. [1]

## questions

### can claude write outlook replies in my style?

yes. **settings → writing style → learn my writing style** lets claude read recent sent mail once to build a writing guide. you can edit the guide or describe your preferred tone in chat. signing out deletes the local guide and outlook chat history. [1]

### can claude read pdf attachments in outlook?

the add-in reads word and excel attachments ending in `.docx` and `.xlsx` directly. for a pdf, save it and upload it through the sidebar. [1] the microsoft 365 connector can’t draft, send or forward emails with attachments. [2]

### why can’t the microsoft 365 connector find an email i archived?

the microsoft 365 connector searches the archive folder in your primary mailbox. it misses the separate online archive, where a company retention policy may have moved older messages. [3] move the message back into a folder in your primary mailbox, or open it in outlook and paste its text into the chat. [2]

### can i recover an email claude deleted?

if it’s still in **deleted items**, select it in new outlook and choose **home → move → inbox**. [9] if it’s missing, click **recover** next to **recover items deleted from this folder**. if the message is available, tick its box and choose **home → restore**. [9]

## sources

1. [anthropic on the outlook add-in, installation, permissions and data retention](https://claude.com/docs/office-agents/outlook), checked 29 december 2026
2. [anthropic on connecting personal, work and school microsoft accounts to claude](https://support.claude.com/en/articles/15183774-connect-to-microsoft-365), checked 29 december 2026
3. [anthropic on microsoft 365 admin consent, shared mailboxes and write permissions](https://support.claude.com/en/articles/12542951-set-up-the-microsoft-365-connector), checked 29 december 2026
4. [anthropic on claude’s age and location requirements](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 29 december 2026
5. [anthropic on commercial customer data storage and processing locations](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 29 december 2026
6. [anthropic on data retained by the microsoft 365 connector](https://support.claude.com/en/articles/12684923-microsoft-365-connector-security-guide), checked 29 december 2026
7. [anthropic’s comparison of model training defaults by claude plan](https://claude.com/pricing), checked 29 december 2026
8. [anthropic on consumer model training and content retrieved through connectors](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 29 december 2026
9. [microsoft support on recovering deleted outlook messages](https://support.microsoft.com/en-us/outlook/mail/recover-and-restore-deleted-items-in-outlook), checked 29 december 2026
10. [claude changelog: outlook availability](https://claude.com/changelog/claude-for-outlook-generally-available), checked 29 december 2026

## read next

- [**how do i use claude for word with tracked changes?** keep the edits you agree with.](https://dusk.bot/guides/claude-for-word)
- [**can claude generate images?** from svg code to a png you can use.](https://dusk.bot/guides/can-claude-generate-images)
- [**how do i use chatgpt to write and send emails?** write the reply before connecting your inbox.](https://dusk.bot/guides/chatgpt-email)
- [**what are claude artifacts and how do i share them?** share the work without a public chat link.](https://dusk.bot/guides/claude-artifacts)
- [**can lawyers use claude for legal work?** ask for the clause and the page.](https://dusk.bot/guides/claude-for-legal-work)
- [**does anthropic offer free access to claude for teachers?** a school login isn’t permission to share records.](https://dusk.bot/guides/claude-for-teachers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
