---
title: "What’s the ChatGPT WhatsApp number and where does it work?"
description: "Message ChatGPT on WhatsApp at +1-800-242-8478. See which country codes qualify, why a reply may not arrive and how WhatsApp Business replies work."
url: https://dusk.bot/integrations/whatsapp
---

# can i still use chatgpt on whatsapp?

you can still message chatgpt on whatsapp at **+1-800-242-8478** if your number’s country code qualifies. you don’t need a chatgpt account. [5]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/whatsapp#how-made)

openai’s help centre lists the european economic area and türkiye (+90). its whatsapp page also names switzerland, which the help centre leaves out. [5] [6] even eligible numbers may have to wait. if you can’t get a reply, use [chatgpt on the web](https://chatgpt.com/). [5]

## what a bot can do in WhatsApp

**scan [openai’s qr code](https://chatgpt.com/features/chatgpt-in-whatsapp/) to start a whatsapp chat with chatgpt.** look for the verified 1-800-chatgpt contact, then type or dictate your question. [5] [6]

openai brought whatsapp messaging back in some countries after the 15 january 2026 shutdown. [7] [5] openai lists us and canadian numbers for calls only. [5]

| what do you want to do? | what to use | what you need |
| --- | --- | --- |
| ask chatgpt a question | openai’s whatsapp contact, +1-800-242-8478 | an eligible whatsapp number. usage limits apply. [5] |
| text your own ai assistant in whatsapp | openclaw | link whatsapp web and run openclaw on your computer or server. [8] [9] |
| draft replies to customers | dusk bot | whatsapp business and a work license. the license costs $12 a month on your computer. ai usage is separate. [10] [14] |

dusk bot is a desktop app for running ai bots. choose chatgpt for your bot, then give it **read only** access to whatsapp business. it can draft replies in dusk bot’s chat without permission to send them. [11] [1]

before you allow sending, set **Sending on your behalf** to **Ask every time**. the table and setup steps below assume you’ve done this. without a sending rule, a new bot on **Full access** can send up to 25 messages a day without asking. [3]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get phone numbers | read | find the id for your business number. the bot needs the id to send a reply |
| Get business profile | read | read the address, website and contact details customers see for that number |
| Get WhatsApp Message History | read | look up a message id and request delivery events, timestamps and errors |
| Get message templates | read | find the appointment reminder by name and language before drafting a new one |
| Get template status | read | use the template id to see whether it’s approved, pending or rejected |
| Get media info | read | get an attachment’s file type and size. the download link expires after 5 minutes |
| Send message | send: emails wait for your yes, the rest can go out alone | reply in your own words within 24 hours of the customer’s last message [12] |
| Send template message | send: emails wait for your yes, the rest can go out alone | send an approved template to start a conversation or follow up after 24 hours [12] |

composio, the connection service behind dusk bot's apps, lists **127 WhatsApp actions** (version 20261105_00, read 12 november 2026 [15]). dusk bot treats 51 as reads, 15 as sends and 61 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like send message.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [small business owners](https://dusk.bot/for/small-business-owners)

## connect WhatsApp

1. open **Connected apps** in the sidebar.
2. pick WhatsApp and sign in on WhatsApp's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your WhatsApp.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**use the whatsapp business account for the number your customers message.** in dusk bot, click **Connect apps** and link your own composio account. choose the bot in **Connected apps** and set whatsapp to **read only**. [1]

```
list our whatsapp business numbers with their ids. show me the profile for the support number. if you can’t tell which number that is, ask me. list our appointment reminders by language and quote each template’s status. don’t change or send anything.
```

## routines to copy

**these routines only need read access to whatsapp business.** send one to your bot. to try it before the next shift, open the routine in the bot’s side panel and choose **Run now**. [2]

### which customers still need a reply?

```
every day at 4 pm, read the support handover file in your project folder. list unanswered questions in the customer’s words. look up delivery events for any whatsapp message ids in the file. flag missing text or history. draft replies here. mark missing order details for me to fill in. refer refunds outside policy to me. don’t send anything.
```

daily at 16:00 · open questions, draft replies and missing order details

### which appointment reminders can we use?

```
every weekday at 8 am, list our whatsapp business appointment reminders by name and language. flag any status other than APPROVED. quote the status and any reason for rejection. tell me if every version is approved or if you found no reminders. don’t edit templates or send messages.
```

weekdays at 08:00 · template status by language in this chat

### do customers see the right contact details?

```
every monday at 9 am, compare our whatsapp business numbers and profiles with the approved contact details in your memory notes. show each difference here, with the approved detail beside the one customers see. if the note is missing, ask me for it. don’t edit the profiles.
```

mondays at 09:00 · differences between the approved details and the live profiles

see also: [intercom](https://dusk.bot/integrations/intercom)

## what it asks you first

**dusk bot’s sending rules cover connected apps.**

a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

- **templates.** dusk bot counts **Create message template** as a send, even before you use it. **Upsert message template** can create one too, but counts as an edit. when sending a message or reminder, review the recipient and wording before tapping **Allow**.
- **edits.** on **Full access**, the bot can edit a template or profile without asking. keep whatsapp read only, or choose **Ask for approval** to review changes. [1] [3]
- **browser clicks.** if the bot clicks **Send** on a web page, the message can go out without a prompt.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

these settings let you review both profile edits and customer replies through the whatsapp business connection.

## what it cannot do

- **read your personal whatsapp inbox or family groups.** the connection only supports whatsapp business.
- **send a customer reply with read-only access.** the bot can still write a draft in dusk bot’s chat. [1]
- **run a handover on a sleeping laptop.** leave dusk bot open and the computer awake. dusk cloud wakes up for scheduled work. [2]

## when do i need a whatsapp business template?

**use an approved template to start a conversation or once 24 hours have passed since the customer’s last message.** each new message from the customer restarts the clock. your own replies don’t. [12]

say the customer writes at 4 pm on monday. at 3 pm on tuesday, you can still reply in your own words. by 5 pm you need a template, unless the customer has written again. [12]

get the customer’s permission before sending reminders. if you automate replies, give customers a clear way to reach a person. [12]

## can chatgpt read my whatsapp chats through dusk bot?

**no. the connection can’t read personal chats or fetch a transcript from whatsapp business.** the history lookup returns ids by default. ask for delivery events to see timestamps and errors. [15]

put the customer’s question in the handover file so the bot can draft a reply.

a delivery receipt tells you the message arrived. to find out whether the parcel shipped, use the order record. connect [shopify](https://dusk.bot/integrations/shopify) or [hubspot](https://dusk.bot/integrations/hubspot) separately if the bot needs that information. [1]

## how do i text my own ai assistant on whatsapp?

**choose openclaw if you want your assistant to answer inside whatsapp.** openclaw recommends a separate number. its qr code links whatsapp web as a device. [8]

if you already run openclaw, use `openclaw channels login --channel whatsapp` to get the code. keep the gateway running so the assistant can reply. [8] [9]

you can’t text your own dusk bot on whatsapp. to message your bots and get notifications for replies, questions and approvals, use the dusk bot phone app. [4]

## questions

### can i call the chatgpt whatsapp number instead?

yes, you can call +1-800-242-8478 from a us or canadian number in a supported country. openai includes 30 minutes of calls a month. your carrier may charge you. [5]

### when did chatgpt return to whatsapp in türkiye?

openai restored whatsapp messaging for numbers starting with +90 on 27 october 2026. you may still have to wait for access. [5]

### can i use my chatgpt plan with openclaw on whatsapp?

yes. as of 28 december 2026, openai lists openclaw among the apps that can use an eligible chatgpt go, plus, pro or business plan. requests count towards your existing allowance. [13] you still need to link whatsapp to openclaw separately. [8]

### how do i pair dusk bot with my phone?

get dusk bot from the app store on iphone. on android, [download the .apk](https://dusk.bot/download). it isn’t on google play yet. to pair with your computer, scan the code. keep the computer awake with dusk bot open. for dusk cloud, sign in with the same email on your phone. your computer can stay off. [4]

## sources

1. [dusk bot docs, files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs, routines](https://dusk.bot/docs/routines)
3. [dusk bot docs, approval and sending](https://dusk.bot/docs/computer)
4. [dusk bot docs, phone](https://dusk.bot/docs/phone)
5. [openai help centre, 1-800-chatgpt calling and whatsapp availability](https://help.openai.com/en/articles/10193193-1-800-chatgpt-calling-and-messaging-chatgpt-with-your-phone), checked 28 december 2026
6. [openai, chatgpt in whatsapp and the qr code](https://chatgpt.com/features/chatgpt-in-whatsapp/), checked 28 december 2026
7. [openai, january 2026 whatsapp transition](https://openai.com/index/chatgpt-whatsapp-transition/), checked 28 december 2026
8. [openclaw, linking whatsapp and choosing a number](https://docs.openclaw.ai/channels/whatsapp), checked 28 december 2026
9. [openclaw, where the assistant and gateway run](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
10. [dusk bot plans and work licenses](https://dusk.bot/pricing)
11. [dusk bot docs, choosing an ai](https://dusk.bot/docs/getting-started)
12. [whatsapp business messaging policy, customer service window and templates](https://whatsappbusiness.com/policy/), checked 28 december 2026
13. [openai, sign in with chatgpt and plan limits in other apps](https://learn.chatgpt.com/docs/sign-in-with-chatgpt), checked 28 december 2026
14. [dusk bot docs, billing and ai usage](https://dusk.bot/docs/account-and-billing)
15. [composio, WhatsApp toolkit (catalog version 20261105_00)](https://docs.composio.dev/toolkits/whatsapp), checked 12 november 2026

## read next

- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**how do i use ai to label gmail messages in bulk?** archive the notices. keep the replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [**can ai draft gmail replies without sending them?** one draft per unanswered thread.](https://dusk.bot/integrations/gmail/create-email-draft)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
