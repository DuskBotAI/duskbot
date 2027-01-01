---
title: "Claude for small business pricing, setup and approvals"
description: "Compare Pro with the cost of two Team seats, install the Small Business plugin and draft an overdue invoice reminder you can review before sending."
url: https://dusk.bot/guides/claude-for-small-business
---

# what is claude for small business and what do pro and team cost?

**claude for small business is a plugin for paid claude plans.** it runs in cowork and needs a pro, max, ultra, team or enterprise plan. [13] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-for-small-business#how-made)

start with pro at $20 a month if you work alone. [4] choose team for shared billing and control over connected apps. [4] try drafting an overdue invoice reminder first. [10]

## what can claude do for my business and which apps does it use?

as of 29 december 2026, anthropic counts **43 workflows and 37 partner connectors**. [13] [2] the 27 integrations in its update were additions, including shopify, xero, gusto, square, stripe and zapier. [13] here are six jobs you can start with.

| job | apps it can use | what you get back |
| --- | --- | --- |
| chase invoices [1] | intuit quickbooks, paypal or xero | a list of overdue invoices in priority order and a draft reminder for each |
| close the month [1] [3] | xero, stripe and shopify | payments that don’t match your books and a report for your accountant |
| prepare payroll [1] | gusto and quickbooks | a cash check for payroll and a run ready for you to submit |
| follow up leads [1] | hubspot and google calendar | a list of people to call first and talking points for each call |
| quote a job [1] [3] | google drive, canva and docusign | a priced proposal built from your site notes and photos |
| answer a complaint [1] | microsoft 365 (add its connector separately), shopify or square | a draft reply that takes the customer’s order history into account |

## which claude plan should i buy for a small business?

**count the people who will use claude.** if you employ a whole crew but handle the office work yourself, start with pro. it’s the first individual plan that lets you hand off and [schedule tasks](https://dusk.bot/guides/claude-scheduled-tasks). [4]

pro costs $200 for a year paid up front. [4] if you already have max or ultra, you can install the plugin on that plan too. [1]

[claude team](https://dusk.bot/ai-plans/claude-team-and-enterprise) covers 2 to 150 people. [4] you get one bill, single sign-on and a way to manage which apps staff can connect. [4]

say you and your bookkeeper each need a standard seat. here’s the cost before tax, as of 29 december 2026. [4]

```
monthly billing
2 × $25 = $50

annual billing
2 × $20 × 12 = $480 up front
```

annual billing commits you to paying for the whole year at once. [4] start monthly if you’re still finding out which jobs you’ll repeat.

when you hit a usage limit, you can wait for it to reset. paid plans also let you turn on usage credits at standard api rates. [4]

## will claude use my customer data to train its models?

**on team and enterprise, anthropic doesn’t train on your business data by default.** [3] on individual plans, including pro, model training is opt-out. [4]

there’s a useful distinction for invoices. anthropic excludes raw data it retrieves through a connector from model improvement. [7] on free, pro and max, details you copy into a conversation can qualify for training. [7]

cowork reaches connected services through anthropic’s cloud. [5] claude can read whatever the account you connect has permission to see. [3] give it an account with access to the records the job needs.

anthropic says it stores commercial customer data in the us and can process it elsewhere. [8] its consumer privacy policy allows transfers to the us and other countries. [6]

for a first run, remove bank details and customer addresses from your spreadsheet. keep the invoice numbers so you can match the answers to your books.

see also: [claude cowork pricing](https://dusk.bot/guides/claude-cowork-pricing)

## when does claude ask before it acts?

**the plugin tells claude to ask before sending, posting or paying.** [1] your permission settings can let it proceed without a fresh yes. [1]

as of 29 december 2026, anthropic is rolling out **auto** as the default on pro, max, ultra and team. in that mode, even a tool marked **needs approval** can run if claude’s safety review lets it through. [9]

for customer messages and money, set both permissions before your first job.

1. choose **manual** in the message box. [9]
2. after you connect the app, open **connectors**, select it and open **permissions** → **tool permissions**. [9] remove any standing approvals. **always allow** for a tool or its group overrides **always ask**, even if you granted it in chat or on your phone. [9]
3. where available, choose **always ask** for each tool that can send a message or change a record. unless overridden, this makes claude ask before each use in cowork, even in auto mode. [9] on team and enterprise, your organization’s settings take precedence. [9]

if you don’t see **always ask**, keep manual mode. **always allow** can cover actions that send or delete items. quickbooks can also change records without asking each time in auto or skip mode. [10]

a scheduled task may finish without using a tool set to **always ask**. [9] look in your sent mail before you assume a reminder went out.

**keep payroll submission and tax filing with a person.** claude can prepare payroll for you to submit. it doesn’t file anything on your behalf. [3] have a qualified accountant review financial and tax decisions. [10]

## how do i install the claude small business plugin?

add **small business** from the plugin library on the web or in claude desktop. [1] you need to be at least 18 and in a supported location to use claude. [11]

on team and enterprise, an owner may need to add a connector before you can use it. [1]

1. if you see separate **chat** and **cowork** tabs, select **cowork** first. open **customize** in the left sidebar. [5]
2. choose **plugins** → **discover**. find **small business** and click **add**. [5] [1]
3. run the setup command in cowork. [13]

```
/smb-onboard
```

1. describe your business when claude asks. [1] connect the app you need and pick the first job. [13] before you run it, follow the approval steps above to review the app’s permissions. you can find more apps later in [claude connectors](https://dusk.bot/guides/claude-connectors).

prefer to leave your accounts disconnected? anthropic says every workflow can start from a spreadsheet or a forwarded email. [3] for invoice reminders, an export of outstanding invoices gives you a way to try the job without granting access to your ledger.

## how do i get claude to chase an overdue invoice?

**ask for the unpaid list first, then pick one customer for a draft.** an outstanding invoice may still be within its payment terms.

intuit’s quickbooks plugin is available in the us on web and desktop across claude plans. some features depend on your quickbooks subscription. on team and enterprise, an owner or primary owner must add the plugin and connector first. [10]

small business includes quickbooks as a default connector. [1] steps 1 and 2 use intuit’s separate plugin to get the new connector that replaces the one retiring in january 2027. [10] if you’ve already connected the new one, skip to step 3.

outside the us, start at step 3 with a spreadsheet of outstanding invoices or a forwarded email. [3]

1. in **plugins**, search for **quickbooks**, select **intuit quickbooks** and click **add**. choose **finish setup** if it appears. [10]
2. sign in with intuit, select the right company and review the permissions before granting access. [10]
3. in **cowork**, type `/` and choose the small business plugin’s **invoice-chase** skill. [1] [5] with quickbooks connected, ask claude to find the customers who owe you money. [10]

```text list unpaid invoices whose due date has passed. show the customer, invoice number, due date and remaining balance. flag partial payments and missing dates separately. make no changes and send nothing.```

1. open one invoice in quickbooks or your own accounting software. compare its balance with the list. [10] look for a recent payment or an agreed extension. if the figures disagree, stop and resolve the difference in your books.
2. replace the bracketed text below and ask for the reminder. [10]

```text draft a short email here about invoice [invoice number]. include the due date and remaining balance. ask when we can expect payment. give the customer a way to tell us if they’ve already paid. leave out late fees and payment links. do not send it.```

> in quickbooks, **allow for all scheduled runs** lets later runs make changes without asking. if you approve a rule that adds transactions automatically, future matches go into your books without another prompt. [10] in cowork, avoid **allow for all tasks**. [10]

1. review the recipient and amount yourself. if cowork proposes an action you need, choose **allow for this task**. choose **deny** for a send or a change to the books you didn’t request. [10]

send the finished email yourself. before repeating the job, see whether your accounting software already has a reminder due for that invoice.

see also: [claude for legal work](https://dusk.bot/guides/claude-for-legal-work)

## when is a cheaper tool enough?

**if every overdue customer gets the same email, use the reminder feature you already pay for.** quickbooks online can send reminders automatically for unpaid invoices you’ve previously emailed. [12]

those reminders go out without a separate review. to set the timing, open **settings** → **account and settings** → **sales** → **reminders** → **edit**, then turn on **automatic invoice reminders**. [12] open the **reminder 1** dropdown and switch it on. choose the number of days and whether to send it before or after the due date. [12]

if you occasionally need help wording a difficult reply, try [claude’s free plan](https://dusk.bot/guides/claude-free-plan) with the customer details removed. [4] model training is opt-out on the free plan too. [4] plugins generally work on free, but anthropic’s installation guide for small business says you need a paid plan. [5] [1]

skip the automation altogether when a customer disputes the work or you’ve agreed to different payment terms. read the correspondence and settle what’s owed before another reminder goes out.

## questions

### why does the small business plugin show 35 connectors instead of 37?

as of 29 december 2026, anthropic’s marketplace description says 37 partner connectors. the same listing shows 35 under **what’s included**. anthropic doesn’t explain the difference there. [2] the marketplace also lists 44 skills, while anthropic counts 43 workflows. [2] [13] look for your app by name before buying a plan.

### can i keep using the old quickbooks connector?

anthropic says the older connector stops working in january 2027. add the **intuit quickbooks** plugin and sign in with your intuit account. quickbooks labs users also need to sign in again. [10]

### can i give one employee more claude usage than everyone else?

yes. team lets you mix standard and premium seats. [4] a premium seat has five times the usage of a standard seat. [4] it costs $125 per month when billed monthly. [4] with annual billing, one premium seat costs as much as five standard seats. here’s the monthly rate per premium seat before tax. [4]

```
5 × $20 = $100
```

### how do i disconnect quickbooks from claude?

open **plugins**, find **intuit quickbooks**, open its three-dot menu and select **disconnect**. [10]

## sources

1. [claude academy on small business plan requirements, installation, workflows and approvals](https://academy.claude.com/tutorials/how-to-install-the-claude-for-small-business-plugin), checked 29 december 2026
2. [anthropic’s small business marketplace listing and connector counts](https://claude.com/marketplace/plugins/small-business), checked 29 december 2026
3. [anthropic on closing the books and preparing proposals with claude](https://claude.com/solutions/small-business), checked 29 december 2026
4. [anthropic on claude plan features, seat options and training defaults](https://claude.com/pricing), checked 29 december 2026
5. [claude help on plugins and how cowork connects to external services](https://support.claude.com/en/articles/13837440-use-plugins-in-claude), checked 29 december 2026
6. [anthropic’s consumer privacy policy on international data transfers](https://www.anthropic.com/legal/privacy), checked 29 december 2026
7. [anthropic’s privacy center on model training and data from connectors](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 29 december 2026
8. [anthropic’s privacy center on commercial data storage and processing locations](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 29 december 2026
9. [claude help on cowork approval modes and per-tool permissions](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), checked 29 december 2026
10. [claude help on connecting quickbooks, approving changes and replacing the older connector](https://support.claude.com/en/articles/18795823-use-intuit-quickbooks-in-claude), checked 29 december 2026
11. [claude help on minimum age and supported locations](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 29 december 2026
12. [intuit on setting up automatic invoice reminders in quickbooks online](https://quickbooks.intuit.com/learn-support/en-us/help-article/invoicing/send-invoice-reminders-automatically-manually/L84cQjpxo_US_en_US), checked 29 december 2026
13. [anthropic on the small business plugin running in claude cowork](https://claude.com/changelog/claude-for-small-business-27-integrations), checked 29 december 2026

## read next

- [**does claude have a family plan?** pay for the people who need pro.](https://dusk.bot/guides/claude-family-plan)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**a claude cowork alternative when you want more ai choices** platform support is no longer the whole story.](https://dusk.bot/alternatives/claude-cowork)
- [**when should i use claude cowork vs claude code?** one pro plan covers both tools.](https://dusk.bot/vs/claude-cowork)
- [**what are the best ai agents for small business?** start with the software you already pay for.](https://dusk.bot/guides/ai-agents-for-small-business)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
