---
title: "5 Grok Bot prompts to copy, each with a stop rule"
description: "Copy five Grok Bot prompts for morning briefs, Gmail drafts, competitor research, travel and meetings. See what to connect and where each job stops."
url: https://dusk.bot/guides/grok-bot-prompts
---

# five grok bot prompts for everyday work

tell grok bot what to read, what matters and where to stop. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/grok-bot-prompts#how-made)

try this chief of staff prompt in chat with gmail and google calendar connected. [1] [3] “which of today’s meetings moved overnight? link the emails and show the old and new times. flag clashes here. don’t reply or edit my calendar.”

## how do i turn a vague request into a grok bot prompt?

name the result you want and the step you’ll handle yourself. [12] connect only the apps you need. every personal bot on your account can use them. [13] your primary bot can read them during check-ins without you asking. [11] [14]

| vague request | connect or provide | what to ask for | stop rule |
| --- | --- | --- | --- |
| be my chief of staff [1] [3] | gmail, google calendar, slack and google drive | list overnight changes that need my decision today | keep the brief in chat |
| sort my inbox [1] [3] | gmail | group unread mail by deadline and draft urgent replies | save drafts in gmail. don’t send |
| watch our competitors [1] [8] | release notes, pricing links and any earlier prices | list this week’s launches and price changes with links | don’t publish the report |
| plan my trip [1] [3] | dates, budget and public travel sites | pair each flight with a hotel and show the full cost | don’t reserve or pay |
| prep me for my call [1] [4] | google calendar, gmail and notes you attach | fit the guests, promises and open questions on one page | don’t contact guests or edit the invite |

see also: [grok bot safety](https://dusk.bot/guides/is-grok-bot-safe)

## where do i paste a grok bot prompt?

**send it in a private chat with your bot.** [4] these steps use the grok bot desktop app on macos, windows or linux. [2]

1. choose **Connect apps** in the sidebar. find and add the [apps you need](https://dusk.bot/guides/grok-bot-connectors) for the job. [3]
2. choose **Authorize** or **Authenticate** when asked. finish signing in through your browser. look for the app under **Installed**. [3]
3. select your bot in the sidebar. type `@` to attach the app, then paste your prompt. [4] [13]

see also: [grok bot marketplace](https://dusk.bot/guides/grok-bot-marketplace), [grok bot for windows](https://dusk.bot/guides/grok-bot-for-windows)

## how do i get a morning brief with only overnight changes?

**in the morning, ask what changed overnight and what needs you today.** [15] swap in your slack channel. add yesterday’s sign-off time, your time zone and a link to the project brief below the prompt. [4]

```
read gmail, google calendar, #team in slack and the
google drive brief linked below. since i signed off
yesterday, what changed that needs my decision today?
combine repeats. show what changed, the deadline and
a source link. name any source you couldn't read.
reply here only. don't post or edit anything.
```

if the brief comes back empty, ask which sources it reached. a quiet night and a disconnected inbox can look the same.

## can grok bot leave replies in gmail drafts?

**yes. ask for the list in chat and the drafts in gmail.** [3] [15] a draft saved in gmail keeps your signature. skip the extra sign-off. [13]

```
group unread gmail threads here by reply due today,
reply later or no reply needed. quote each deadline.
flag requests with no date.
save gmail drafts only for replies due today.
skip threads that already have a draft. leave off the
sign-off. don't send, archive or label anything.
```

**in chat**, look for **Needs approval** on an editable draft card. [4] grok bot drafts outgoing messages for review by default. [16] if you turned drafts off for that bot, ask it to turn them back on before you start. [4]

**in gmail**, look for the saved replies in the mailbox you connected. gmail connects one mailbox at a time. [13] to switch, disconnect it and authorize the other mailbox. [3]

## how do i catch launches and price changes each week?

**ask for launch links and a dated price before and after each change.** [15] paste the links and last week’s report if you have it. [4]

```
read the pricing pages and release notes for the three
companies linked below. link to this week's launches.
compare prices with last week's report. match plan,
currency and billing period. date and link both prices.
if there's no earlier price, list today's as a starting
point. reply here only. don't publish anything.
```

the routine’s **Test** button runs the job for real. it can change files, call connected tools and use up part of your allowance. [17]

once the comparison looks right, ask grok bot to [repeat it every friday](https://dusk.bot/guides/grok-tasks) using the previous report. [8]

click the bot’s name above the chat. under **Details**, select the routine and read **When to run**. choose **Edit** if the timing is wrong. [8] a new schedule waits for the next run time. [17]

your primary bot can switch an active routine that only reports its findings to an event trigger without asking. you could get reports more than once a week. [14]

approval requests from routines expire after 30 minutes. [5] requests for work you started in chat have no timer. [12]

## how do i compare flights and hotels without booking?

**ask for a shortlist that ends before checkout.** [15] swap in your destination and preferred neighborhood.

```
ask for my departure airport, dates and budget first.
use public sites to compare flights to austin and hotels
near downtown. skip overnight flights.
show two options with arrival times, links and the total
for flights and the full stay. flag any missing fees.
don't sign in, hold a room, book or pay.
```

a card saved in **Vault** can fill in at checkout without asking each time. [12] if you want to approve every payment, keep your card out of **Vault**.

leave **Securely save to Bot's vault** unchecked. [9] if the form has no checkbox, don’t submit it. it saves the card straight to **Vault**. [18]

on grok bot 0.75.2 or later, go to **Settings → Vault**, select a saved card and choose **Remove**. [9]

## what goes in a one-page meeting brief?

**list who’s attending, what you last discussed and what’s still open.** [15] change the meeting time and attach your notes in chat. [4]

```
find today's 2 pm meeting in google calendar. if several
match, ask which one. use the invite, my attached notes
and the latest gmail thread with the guests.
on one page, list the decision, attendees, last agreement
and open questions. link each promise to its source.
don't contact guests or change the invite.
```

if a proposal appears as a promise, ask for the exact line where the other person agreed. move it back to open questions if there isn’t one.

## when should i add an ask first rule?

**add a rule before a job could send mail, publish a post or spend money.** [5] **Auto-review** is on by default. [19] most actions run without asking you. [5]

1. on desktop, go to **Settings → General**. under **Bot**, leave **Auto-review** on and choose **Custom rules**. [5]
2. under **When Grok Bot wants to:**, enter a single action such as `send email from gmail`. [5] [6]
3. under **It should:**, choose **Ask first** and press **Add Rule**. [5]

a model decides what matches, so a rule can miss an action. [19] when a rule catches one, the approval card offers **Allow** and **Not now**. [12] turning off **Auto-review** hides your custom rules and stops using them. [12]

## questions

### why can’t grok bot read gmail when it says added?

**Added** confirms installation. you may still need to sign in. [13] on desktop, choose **Connect apps** and select gmail. for **Needs auth** or **Disconnected**, choose **Authenticate** and finish in your browser. once it says **Connected**, send a new message asking it to try again. [7]

### can i reuse a grok bot prompt without scheduling it?

yes. ask the bot to save the steps, sources and stop rule as a skill. [8] give the skill a name and ask for it by name next time. [17] a routine sets when the work runs. [8]

### how do i stop grok bot halfway through a task?

message the bot directly with `Stop now`. that won’t undo actions it already took. [16] closing your laptop leaves cloud work running. [20]

### which x subscription plans include grok bot?

premium, super and ultra include grok bot. plus doesn’t. [10] each routine run uses some of your allowance. [8] after the shared weekly pool runs out, [extra usage](https://dusk.bot/guides/grok-bot-pricing) can draw on prepaid credits. [10]

## sources

1. [grok bot use cases and starter prompts](https://docs.grok.com/grok-bot/use-cases), checked 29 december 2026
2. [grok bot desktop setup and first task](https://docs.grok.com/grok-bot/get-started), checked 29 december 2026
3. [grok bot app connections, gmail drafts and calendar access](https://docs.grok.com/grok-bot/computer-and-apps), checked 29 december 2026
4. [grok bot chat, draft cards and stopping work](https://docs.grok.com/grok-bot/chat-and-collaboration), checked 29 december 2026
5. [grok bot approval cards and custom rules](https://docs.grok.com/grok-bot/approvals-security-and-privacy), checked 29 december 2026
6. [how grok bot decides which actions need approval](https://docs.grok.com/grok-bot/security/approvals-and-auto-review), checked 29 december 2026
7. [grok bot fixes for app sign-in and connection errors](https://docs.grok.com/grok-bot/troubleshooting), checked 29 december 2026
8. [grok bot skills and scheduled routines](https://docs.grok.com/grok-bot/skills-routines-and-automations), checked 29 december 2026
9. [grok bot vault and saved payment cards](https://docs.grok.com/grok-bot/vault), checked 29 december 2026
10. [grok bot plans, weekly usage and cloud work](https://docs.grok.com/grok-bot/faq), checked 29 december 2026
11. [when grok bot reads connected apps without a request](https://docs.grok.com/grok-bot/initiative), checked 29 december 2026
12. [grok docs: approvals](https://docs.grok.com/grok-bot/approvals-security-and-privacy.md), checked 28 december 2026
13. [grok bot: computer and apps](https://docs.grok.com/grok-bot/computer-and-apps.md), checked 29 december 2026
14. [grok bot: initiative](https://docs.grok.com/grok-bot/initiative.md), checked 29 december 2026
15. [grok docs: use cases](https://docs.grok.com/grok-bot/use-cases.md), checked 28 december 2026
16. [grok bot: review a draft](https://docs.grok.com/grok-bot/chat-and-collaboration.md), checked 29 december 2026
17. [grok bot: testing routines](https://docs.grok.com/grok-bot/skills-routines-and-automations.md), checked 29 december 2026
18. [grok bot: saving payment cards](https://docs.grok.com/grok-bot/vault.md), checked 29 december 2026
19. [grok docs: auto-review](https://docs.grok.com/grok-bot/security/approvals-and-auto-review.md), checked 28 december 2026
20. [grok docs: faq](https://docs.grok.com/grok-bot/faq.md), checked 28 december 2026

## read next

- [**what's the difference between grok bot and grok?** grok bot can sign in and fetch the invoice.](https://dusk.bot/vs/grok-bot-vs-grok)
- [**what can hermes agent do?** start with tomorrow's plans.](https://dusk.bot/guides/hermes-agent-use-cases)
- [**how much does n8n cost?** a whole workflow counts as one execution.](https://dusk.bot/ai-plans/n8n)
- [**how much does zapier cost?** one lead can use several tasks.](https://dusk.bot/ai-plans/zapier)
- [**grok bot vs chatgpt** both can work with your laptop shut.](https://dusk.bot/vs/grok-bot-vs-chatgpt)
- [**grok bot vs hermes agent** both can run while your laptop sleeps.](https://dusk.bot/vs/grok-bot-vs-hermes-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
