---
title: "Is Grok Bot safe? What it can do without asking"
description: "Find out which logins your bots share, when email goes out without a click, how to opt out of training and what to remove before deleting a bot."
url: https://dusk.bot/guides/is-grok-bot-safe
---

# is grok bot safe to use with my accounts?

grok bot is safest for read-only tasks and drafts. [1] **Auto-review** checks risky actions by default, but most actions run without asking you. [2] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/is-grok-bot-safe#how-made)

your personal bots share one cloud computer, including files and logins. [20] use separate accounts to keep client logins apart. [4] turn on **Privacy Mode** to opt out of training. [21]

## when does grok bot wait for my approval?

**auto review is on by default.** a second model can let a risky action run, ask you or block it. [2] it skips memory updates and most settings changes. [22]

members can turn **Auto-review** off unless an enterprise admin enables **Enforce Auto-review**. [22] [22] without enforcement, team bots skip **Auto-review** in slack channels and group chats. [22]

the email examples cover the built-in `mail.grokbot.com` address. on teams, **Agent Email** is off by default. [3]

| action | who decides | what happens |
| --- | --- | --- |
| use an app or run a cloud command [1] [2] | auto review | if it asks, a card shows the action and its inputs |
| an **Ask first** rule applies [1] [2] | the model decides what matches | you choose **Allow** or **Not now** on a match |
| run a desktop command [2] | auto review and you | by default, you see the exact command and can refuse it |
| send an email you requested in chat [1] [3] | auto review | once it clears the message, the email goes out |
| forward mail or send an attachment auto review can't fully read [1] | you | the bot always waits for your approval |
| prepare email during a routine [1] [3] | you | the draft waits for **Send** |

see also: [grok bot review](https://dusk.bot/guides/grok-bot-review)

## can i give only my expenses bot access to gmail?

**no. connect gmail for receipts and every personal bot can use that mailbox.** [23]

the [gmail connector](https://dusk.bot/guides/grok-bot-connectors) lets a bot read and send mail without seeing your sign-in token. [3] that includes reading one-time codes that land in your inbox. [5]

your primary bot can read connected apps during check-ins without asking. muting **Notifications** won't stop it. [24] disconnect the app for all your bots or ask support to turn off check-ins. [18]

your bots have separate chats and screens. they share cookies, files and command-line credentials. [3] [14] for an isolated computer and separate logins, use a separate grok bot user account. [25] [4]

## can grok bot see my password or card number?

**vault hides passwords from the model. a bot in the grok bot app can see a saved card's number and security code.** [26] [27]

**Vault** needs grok bot 0.75.2 or later. [27] every personal bot can use its contents. [team bots](https://dusk.bot/guides/grok-bot-for-teams) can't use your personal vault. [27] [5]

keep passwords out of chat. use a **Secure Form** after confirming the site it names. [5]

a saved card can fill at checkout without asking each time. [28] to approve each payment yourself, leave **Securely save to Bot's vault** unchecked. no checkbox? don't submit the form. it saves the card automatically. [5] [27]

if you've already saved a card, select it in **Settings → Vault** and choose **Remove**. [5]

## how do i make grok bot ask before emailing a client?

**add an Ask first rule for external email.** a model decides what matches, so it can miss a send. [22] [2]

1. on desktop, go to **Settings → General → Bot**. keep **Auto-review** on. turning it off hides and disables your rules. [13] [28]
2. choose **Custom rules**. under **When Grok Bot wants to:** enter `send email outside the company`. [1]
3. under **It should:** choose **Ask first**, then press **Add Rule**. [1]

**Ask first** wins if **Allow automatically** also matches. [28] a test email could go out, so use a harmless message and an outside address you control. [1] [17] ask the bot to send it. look for the recipient and message on the card, then choose **Not now**. [1]

no card? confirm **Auto-review** is on and look for your rule in **Custom rules**. [1] if you can't risk a send from gmail, leave it disconnected. sign out in the cloud browser and ask for a draft in chat. [1] [3]

the built-in `mail.grokbot.com` address is separate. once you claim it, you can't rename or delete it. [23] anyone can send mail to it. [23]

## how do i stop grok bot from running commands on my laptop?

**set each desktop to Never allow.** your bots can still work on the cloud computer. [1]

in **Settings → Computer → Your computer**, find **Execution on this computer**. if no desktop appears yet, look for **Execution on local computer**. [1]

**Ask every time** is the default. [20] on the first local command prompt, choose **Never** to set **Never allow** for every bot on that desktop. [1] [28]

**Allow once** permits a single command. **Always allow** removes the local prompt for every bot on that desktop. [1] [28] stricter team limits apply. [2]

## where does grok bot keep my data and how do i turn off training?

**turn on Privacy Mode to keep grok bot data out of training.** grok bot still requires cloud storage. [21] [20]

**personal account.** look in your grok build account settings. grok bot's guide gives no personal default or exact menu path. [1] if sign-in asks you to switch from **Privacy Mode (Legacy)**, choose **Privacy Mode**. [8]

the grok build editor's privacy instructions cover code. if you can't confirm your grok bot setting, ask support at `grok.com/help?contact=1` before sharing sensitive files. [9] [13]

**team seat.** ask your admin whether **Privacy Mode** is on. members can't change the team's setting. [21] an admin can enable and enforce **Privacy Mode** in **Settings** on the team dashboard. [10]

spacexsi keeps chats and memories on servers in the us. the cloud computer's encrypted disk holds files and browser sessions there. [7] outside model providers may retain content flagged for abuse. connected services handle data under their terms. [6] [21]

## what happens to files and logins when i delete a bot?

**deleting a bot erases an invoice attached to its chat. a copy on the cloud computer can stay, along with your logins.** [6] [20]

**stop related work.** click the bot's name above the chat on desktop. in **Details**, switch off each routine and look for **Paused**. **Hide from sidebar** leaves routines running. [12] [29]

**removing access affects all your personal bots.** [3] [5] sign out of websites in the cloud browser. select old logins in **Settings → Vault** and choose **Remove**. [1] [5] in **Connect apps**, select the connected count beside the title. choose the app, then **Remove**. revoke access at the service too. [13] [1]

**remove sensitive project files** from `/workspace`. [1] for personal data, request deletion from support with your account email, bot name and file description. [9]

**deletion is permanent.** you lose the bot's profile, chats, memory, routines, attachments and shared facts it saved. its [template link](https://dusk.bot/guides/grok-bot-marketplace) stops working. [29] to proceed, right-click the bot in the sidebar and choose **Delete**. [11]

## can i clear a chat without deleting my account?

**if a blocked message offers Reset, you can restart the conversation and keep the bot.** its memory, files, routines and settings stay. [11] [29]

the grok bot guides give no menu path for permanently erasing an individual chat. enterprise admins can set messages and attachments to expire after 30 to 365 days. that setting starts off and leaves memories intact. [6] [11]

**account deletion permanently removes your grok build account too.** within 30 days, you lose your bots, chats, cloud computer, connected apps and grok build settings. local files stay. [14] [20]

cancel active subscriptions first. if **Billing** shows **Manage in Stripe**, choose it, then **Cancel Subscription**. [15] cancel app store, google play and linked plans separately. [14]

**desktop or web.** for a personal account, go to `grok.com/dashboard` and choose **Settings → More → Delete Account → Delete**. confirm. [14]

**no More?** grok build lists a different path. go to `grok.com/dashboard/my-settings` and find **Danger zone**. next to **Delete account**, choose **Delete**, type `DELETE` and confirm. [15]

**iphone or android.** tap your avatar to open **Settings**. tap your account, then **Delete Account** and confirm. sign in on the browser page, type `Delete` and confirm again. [14]

see also: [move from grok bot](https://dusk.bot/guides/move-from-grok-bot)

## questions

### can a website trick a bot into sharing data?

yes. instructions hidden in emails or web pages can mislead a bot. [17] the cloud computer has internet access by default. blocking a connector leaves the website reachable. on enterprise, admins can restrict destinations with **Network Controls**. [16]

### what does an expired approval mean?

the action didn't run. earlier work stands. [28] approvals for work you start in chat have no timer. background approvals expire after 30 minutes. sending another message in that chat or changing auto review settings also closes the card. ask the bot to try again. [1]

### can my employer see my grok bot messages?

on enterprise, admins can send messages and replies to company systems through **OpenTelemetry Export**. conversation export is off by default. ask your admin whether **Conversation content** is on for any destination. [30] [19]

### how do i get a bot to forget something?

ask the bot what it remembers about you, then tell it which detail to forget. personal bots can save memories without asking. to remove a shared fact completely, ask the bot that saved it. [11]

## sources

1. [grok bot approval cards, custom rules and removing access](https://docs.grok.com/grok-bot/approvals-security-and-privacy), checked 29 december 2026
2. [grok bot action reviews and local command permissions](https://docs.grok.com/grok-bot/security/approvals-and-auto-review), checked 29 december 2026
3. [grok bot browser sessions, connected accounts and email](https://docs.grok.com/grok-bot/computer-and-apps), checked 29 december 2026
4. [grok bot user accounts and computer isolation](https://docs.grok.com/grok-bot/teams-and-enterprises), checked 29 december 2026
5. [grok bot passwords, secure forms and card payments](https://docs.grok.com/grok-bot/vault), checked 29 december 2026
6. [grok bot training, data retention and deletion](https://docs.grok.com/grok-bot/security/data-and-privacy), checked 29 december 2026
7. [grok bot storage locations and security controls](https://docs.grok.com/grok-bot/security), checked 29 december 2026
8. [grok bot sign-in and switching from legacy privacy mode](https://docs.grok.com/grok-bot/get-started), checked 29 december 2026
9. [grok build privacy settings and personal data requests](https://docs.grok.com/build/agents-window/help/security-and-privacy/privacy), checked 29 december 2026
10. [grok build team privacy mode settings](https://docs.grok.com/build/agents-window/enterprise/privacy-and-data-governance), checked 29 december 2026
11. [grok bot memory, conversation resets and bot deletion](https://docs.grok.com/grok-bot/bots), checked 29 december 2026
12. [grok bot routine controls and paused status](https://docs.grok.com/grok-bot/skills-routines-and-automations), checked 29 december 2026
13. [grok bot app removal, expired approvals and support](https://docs.grok.com/grok-bot/troubleshooting), checked 29 december 2026
14. [grok bot account deletion and separate subscriptions](https://docs.grok.com/grok-bot/faq), checked 29 december 2026
15. [grok build account deletion through the dashboard](https://docs.grok.com/build/agents-window/help/account-and-billing/delete-account), checked 29 december 2026
16. [grok bot internet access and limits on connectors](https://docs.grok.com/grok-bot/security/network-and-connectivity), checked 29 december 2026
17. [grok bot protections against instructions hidden in content](https://docs.grok.com/grok-bot/security/recommended-configuration), checked 29 december 2026
18. [grok bot background access and notification settings](https://docs.grok.com/grok-bot/initiative), checked 29 december 2026
19. [grok bot conversation export on enterprise](https://docs.grok.com/grok-bot/security/logging-and-audit), checked 29 december 2026
20. [grok docs: faq](https://docs.grok.com/grok-bot/faq.md), checked 28 december 2026
21. [grok docs: data and privacy](https://docs.grok.com/grok-bot/security/data-and-privacy.md), checked 28 december 2026
22. [grok docs: approvals and auto-review](https://docs.grok.com/grok-bot/security/approvals-and-auto-review.md), checked 28 december 2026
23. [grok bot: computer and apps](https://docs.grok.com/grok-bot/computer-and-apps.md), checked 29 december 2026
24. [grok bot: initiative](https://docs.grok.com/grok-bot/initiative.md), checked 29 december 2026
25. [grok bot: teams and enterprises](https://docs.grok.com/grok-bot/teams-and-enterprises.md), checked 29 december 2026
26. [grok docs: security overview](https://docs.grok.com/grok-bot/security.md), checked 28 december 2026
27. [grok bot: vault and secure sign-in](https://docs.grok.com/grok-bot/vault.md), checked 29 december 2026
28. [grok bot: saved cards and payment approval](https://docs.grok.com/grok-bot/approvals-security-and-privacy.md), checked 28 december 2026
29. [grok bot: hiding bots](https://docs.grok.com/grok-bot/bots.md), checked 29 december 2026
30. [grok bot: enterprise conversation export](https://docs.grok.com/grok-bot/security/logging-and-audit.md), checked 29 december 2026

## read next

- [**which chatgpt alternatives are worth switching to?** what you can take with you when you switch.](https://dusk.bot/alternatives/chatgpt)
- [**what should i use instead of claude?** when to switch and when to wait.](https://dusk.bot/alternatives/claude)
- [**what are the best apps like grok?** where to get news and make a clip for free.](https://dusk.bot/alternatives/grok)
- [**what are the best notebooklm alternatives?** keep your files local and still get citations.](https://dusk.bot/alternatives/notebooklm)
- [**what does human in the loop mean?** decide while you can still change the result.](https://dusk.bot/glossary/human-in-the-loop)
- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
