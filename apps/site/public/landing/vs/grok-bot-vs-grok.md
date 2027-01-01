---
title: "Grok Bot vs Grok and when you need Premium"
description: "Grok answers questions in chat. Grok Bot can fetch invoices behind a login. See what the X Subscription's Premium plan includes and how to avoid paying twice."
url: https://dusk.bot/vs/grok-bot-vs-grok
---

# what's the difference between grok bot and grok?

use grok to ask questions in chat without paying. [1] use grok bot to fetch invoices on a cloud computer that keeps your files and sign-ins between jobs. [2] [8]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/vs/grok-bot-vs-grok#how-made)

they're separate apps from spacexsi. [4] the x subscription's premium plan is the first to include grok bot, at $30 a month. [3]

## the short version

### pick grok bot if

- you want a bot to fetch an invoice behind a login and file it in google drive. [2] [8]
- you want to watch the browser work and take over when a site asks for a passkey. [2]

### pick grok if

- the invoice is already in gmail. you want to know why the total went up. [7] [5]
- you want to compare a public x post with sources from the web. [23] [24]

## which grok app should i open?

|  | Grok Bot | Grok |
| --- | --- | --- |
| where to start [4] [1] | macos, windows and linux. phones need ios 18+ or android 9+ | grok.com or the grok app on ios or android |
| what you can hand over [8] [5] | a link to a private site the bot can sign in to | a pdf or spreadsheet you want to ask questions about |
| where the work happens [2] [1] | a cloud computer your bots share, with a browser, files and a terminal | a conversation with your uploads and connected apps |
| gmail access [2] [20] [7] | can send mail. by default, you review drafts first | read-only to start. drafts and sending need more permissions |
| model [4] | the app chooses a model for each task | grok 4.7 in expert mode, and in fast mode for subscribers [25] |
| new individual plans [3] [1] [4] | premium, super or ultra on the x subscription | limited chat on the free plan. paid plans raise limits |

see also: [grok bot review](https://dusk.bot/guides/grok-bot-review)

## do i pay for grok and grok bot separately?

**no. the x subscription includes both apps on premium, super and ultra.** free and plus don't include grok bot. [4] on the qualifying plans, grok, grok bot and grok build share a [weekly allowance](https://dusk.bot/ai-plans/grok-limits). [26]

on desktop, open **Settings → Usage & billing** in grok bot. look under **My plan** and **Usage limits**. [19]

| your plan | how to get in |
| --- | --- |
| premium, super or ultra | sign in to grok bot with the account that holds your plan. [17] [21] |
| legacy grok build pro, pro+ or ultra | sign in with that grok build account. it already includes grok bot. [4] |
| individual supergrok, supergrok plus, supergrok heavy or x premium+ | linking is permanent. [27] confirm the grok build account first, then choose **Link Grok Account** on **Get Started with Grok Bot**. supergrok lite can't link. [4] [9] |

[legacy supergrok](https://dusk.bot/ai-plans/is-supergrok-worth-it) and grok bot have separate usage meters. [27] if you also pay for grok build, both subscriptions keep billing. grok bot uses the larger allowance. [4]

## do i need grok bot to find a missing invoice?

**grok can read an invoice attached to a gmail message.** [7] if the email sends you to a supplier's billing portal, use the browser in grok bot. [2]

in **grok**, open `grok.com/connectors` and choose **New Connector**, then **Gmail**. sign in with google and approve the permissions. [7] the base connection is read-only. [28] ask grok to search for `has:attachment` and the supplier's name. [7] on business or enterprise, ask your admin to enable the connector if it's missing. [6]

**before you sign in to the portal**, make sure every personal bot can have that access. they all share the login and any files you download. [2] to approve every payment, keep your card out of **Vault**. saved cards can fill in at checkout without asking each time. [29]

in **grok bot**, add google drive under **Connect apps** and sign in. if you see **Needs auth** on desktop, choose **Authenticate**. [2] paste the supplier's portal link in chat and ask the bot to fetch the pdf without paying the bill. [8] [13]

if a passkey blocks the download, choose **Open computer**, then **Take control**. finish that step and tell the bot to continue. [9]

## can i schedule a task in grok chat?

**yes. grok automations can run on a schedule or a trigger.** [25] you can keep files, instructions and automations together in a project. [25]

grok's chat faq gives no minimum plan for scheduling. [5]

for a monthly visit to the billing portal, use a [grok bot routine](https://dusk.bot/guides/grok-tasks). [2] [10] saving to google drive creates a new file even when the name matches. [30] try these instructions once in chat. [2] [8]

- find the latest invoice number on the supplier's site.
- search the supplier's drive folder for that number. if the file exists, return its link.
- otherwise, save the pdf under that number and link it here. don't pay the bill or email anyone.

once the link opens the right bill, ask the bot to repeat monthly. click its name, open **Details**, select the routine and read **When to run**. choose **Edit** to fix the schedule. [10]

your primary bot can switch its active reporting routines to event triggers without asking. they can then run at any hour. [31] the invoice routine above doesn't qualify because it writes to google drive. [12]

the first run waits until the scheduled time. [32] **Test** can change files and uses your allowance. [32] [10] if the button is missing, ask for a single run in chat. [10]

see also: [agent vs agentic ai](https://dusk.bot/vs/ai-agent-vs-agentic-ai)

## what keeps running when i close my laptop?

**grok bot keeps working in the cloud, including on jobs you started in chat.** [27] for commands on your mac or windows computer, the default is **Ask every time**. [13]

**Auto-review** is on by default. most cloud actions go ahead without a prompt. [13] [14] to review invoice emails, open **Settings → General** on desktop. under **Bot**, open **Custom rules**. enter `send an invoice by email` and choose **Ask first**, then **Add Rule**. [13]

a model decides what matches the rule. **Ask first** guides the reviewer but can't guarantee a pause before every send. [14]

an approval card for a job you started in chat has no timer. a routine's card expires after about 30 minutes. [13] [27] if you see **Expired**, the action didn't run. ask the bot to retry it. [13]

## what can my other bots see?

**your personal bots share files and browser sessions on the same cloud computer.** sign in to the supplier's site for your expenses bot and your other bots can use that login too. [2]

each bot keeps separate conversations and can save memories without asking. a few facts, like your time zone, carry across bots. [11] your primary bot can read connected apps during check-ins without a request. disconnecting an app removes it for every bot. [31] [12]

**grok chat** syncs conversations across devices. its faq doesn't name a storage country. [1] [5] spacexsi may use chats for training. to opt out, turn off **improve the model** under **Profile → Settings → Data Controls**. [5] [33] spacexsi says it neither stores nor trains on gmail data fetched through grok's connector. [7]

**grok bot** keeps conversations on spacexsi servers and the cloud computer's files and browser sessions in the us. **Privacy Mode** excludes bot data from training. cloud storage is still required. [15] [4]

see also: [groq vs grok](https://dusk.bot/vs/groq-vs-grok)

## can both apps look up posts on x?

**yes. grok can search public x posts and the live web.** [23] ask it to compare a supplier's announcement with the prices on its website. open the sources in the answer to verify the change. [24] [23]

grok bot can read public posts and find who quoted them without connecting an x account. [34] [2] for bookmarks or direct messages, add the x plugin in **Connect apps** and sign in. the plugin needs x api credits on your developer account. [2] [34]

## how we checked

we compared spacexsi's guides for grok chat and grok bot, including what each app can do with the same email. we checked the current subscription rules separately from the older supergrok linking instructions. sources read on 29 december 2026.

## questions

### can i pick the model for a grok bot task?

no. grok chat uses grok 4.7 in expert mode, and in fast mode for subscribers. [25] grok bot picks a spacexsi or third-party model without revealing which one. [4] the x subscription covers bot usage from the weekly pool. in grok build, third-party models on premium, super and ultra use prepaid credits from the first request. [3] [22]

### can i bring my grok preferences into grok bot?

yes. in grok bot on desktop, open **Settings → General** and choose **Start import** under **Import**. paste the prompt into grok, review the answer and paste it into the second box. **Add to memory** sends it to your primary bot and opens that chat. [11]

### does a grok bot trial turn into a paid subscription?

it depends on where you started it. if the web or desktop app offers **Start trial**, the credit lasts up to 7 days and never converts to a paid plan. [27] [4] an ios app store trial converts unless you cancel before it ends in **Apple ID → Subscriptions**. [16]

### what happens when i run out of weekly usage?

on the x subscription, extra work draws from prepaid credit. open **Usage** at `grok.com/dashboard` for the next reset date. [17] [22] **Auto Top-up** runs only if you enable and save it. [18] turning it off stops automatic charges. extra work can still spend prepaid credit until it runs out or expires. [35]

on an individual plan, open **Billing & invoices** at `grok.com/dashboard/billing`. under **Additional usage credits**, click **Edit** next to **Monthly additional usage limit**. the cap counts paid usage, not credit purchases. leave it unset for no cap. [35] [18]

## sources

1. [spacexsi's introduction to grok chat](https://docs.grok.com/grok/overview), checked 29 december 2026
2. [grok bot's cloud computer, browser and connected apps](https://docs.grok.com/grok-bot/computer-and-apps), checked 29 december 2026
3. [the x subscription prices and included products](https://docs.grok.com/x-subscription/pricing), checked 29 december 2026
4. [grok bot plans, model selection and account linking](https://docs.grok.com/grok-bot/faq), checked 29 december 2026
5. [grok chat features, file analysis and data controls](https://docs.grok.com/grok/faq), checked 29 december 2026
6. [connecting apps to grok chat](https://docs.grok.com/grok/connectors), checked 29 december 2026
7. [gmail permissions and privacy in grok chat](https://docs.grok.com/grok/connectors/gmail-google-calendar), checked 29 december 2026
8. [how grok bot moves files between apps](https://docs.grok.com/grok-bot/files-and-results), checked 29 december 2026
9. [grok bot sign-in and taking control of the browser](https://docs.grok.com/grok-bot/get-started), checked 29 december 2026
10. [creating, testing and editing grok bot routines](https://docs.grok.com/grok-bot/skills-routines-and-automations), checked 29 december 2026
11. [what bots remember and how to import preferences](https://docs.grok.com/grok-bot/bots), checked 29 december 2026
12. [what the primary bot reads without being asked](https://docs.grok.com/grok-bot/initiative), checked 29 december 2026
13. [grok bot approval cards and local computer permissions](https://docs.grok.com/grok-bot/approvals-security-and-privacy), checked 29 december 2026
14. [how auto-review decides which actions need approval](https://docs.grok.com/grok-bot/security/approvals-and-auto-review), checked 29 december 2026
15. [grok bot storage locations and training settings](https://docs.grok.com/grok-bot/security/data-and-privacy), checked 29 december 2026
16. [grok bot mobile subscriptions and apple trials](https://docs.grok.com/grok-bot/mobile), checked 29 december 2026
17. [grok bot access under the x subscription](https://docs.grok.com/x-subscription/grok-bot), checked 29 december 2026
18. [prepaid credit and automatic top-ups](https://docs.grok.com/x-subscription/prepaid-balance), checked 29 december 2026
19. [finding your plan and usage in grok bot](https://docs.grok.com/grok-bot/settings-and-notifications), checked 29 december 2026
20. [grok bot's default message drafts and review controls](https://docs.grok.com/grok-bot/chat-and-collaboration), checked 29 december 2026
21. [choosing the right account at grok bot sign-in](https://docs.grok.com/x-subscription/grok-bot-sign-in), checked 29 december 2026
22. [weekly usage and charges for third-party models](https://docs.grok.com/x-subscription/usage-limits), checked 29 december 2026
23. [spacexsi: consumer faq](https://spacexsi.com/legal/faq), checked 28 december 2026
24. [grok: product page](https://grok.com/product/grok), checked 28 december 2026
25. [grok: changelog](https://grok.com/product/grok/changelog), checked 28 december 2026
26. [grok docs: grok bot on the x subscription](https://docs.grok.com/x-subscription/grok-bot.md), checked 28 december 2026
27. [grok bot: account linking](https://docs.grok.com/grok-bot/faq.md), checked 28 december 2026
28. [grok: gmail permissions](https://docs.grok.com/grok/connectors/gmail-google-calendar.md), checked 29 december 2026
29. [grok bot: saved cards and payment approval](https://docs.grok.com/grok-bot/approvals-security-and-privacy.md), checked 29 december 2026
30. [grok bot: saving files to google drive](https://docs.grok.com/grok-bot/files-and-results.md), checked 29 december 2026
31. [grok bot: initiative](https://docs.grok.com/grok-bot/initiative.md), checked 29 december 2026
32. [grok bot: first scheduled run](https://docs.grok.com/grok-bot/skills-routines-and-automations.md), checked 29 december 2026
33. [grok: safety](https://grok.com/safety), checked 28 december 2026
34. [grok bot: public x search](https://docs.grok.com/grok-bot/computer-and-apps.md), checked 29 december 2026
35. [the x subscription: prepaid balance](https://docs.grok.com/x-subscription/prepaid-balance.md), checked 29 december 2026

## read next

- [**grok vs chatgpt** from the first post to the final report.](https://dusk.bot/vs/grok-vs-chatgpt)
- [**which apps can i connect to grok bot?** your bots share the apps you connect.](https://dusk.bot/guides/grok-bot-connectors)
- [**how much does grok bot cost?** $30 a month, or $300 for the year.](https://dusk.bot/guides/grok-bot-pricing)
- [**five grok bot prompts for everyday work** you get the draft. you decide what goes out.](https://dusk.bot/guides/grok-bot-prompts)
- [**claude vs chatgpt vs gemini vs grok** one pick per job and a pair worth keeping.](https://dusk.bot/vs/claude-chatgpt-gemini-grok)
- [**grok bot vs chatgpt** both can work with your laptop shut.](https://dusk.bot/vs/grok-bot-vs-chatgpt)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
