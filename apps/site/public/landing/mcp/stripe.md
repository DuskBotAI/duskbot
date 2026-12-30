---
title: "Stripe MCP server setup with read-only access"
description: "Connect Stripe MCP to Claude Code, Claude, Codex or Grok Build. Start with one sandbox invoice and see which changes need your approval."
url: https://dusk.bot/mcp/stripe
---

# how to connect stripe mcp to a sandbox

stripe hosts its official mcp server at `https://mcp.stripe.com`. [22] sign in to stripe with oauth in your browser. [1] stripe can preselect **Write**. [5]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/stripe#how-made)

start with read-only access to one sandbox. [2] with live write access and automatic tool approval, your app can void an invoice without asking. [1] you can’t undo it. [23] stripe asks you to confirm refunds. [24]

## at a glance

| stripe | official |
| --- | --- |
| who makes it [1] | stripe |
| address [1] | `https://mcp.stripe.com` |
| where it runs [22] | stripe hosts the server |
| sign-in [1] | oauth with your stripe account |
| what you need [1] | an admin controls mcp access separately for live mode and sandboxes |
| read-only switch [2] | at sign-in, choose read for what you need and none for everything else |

## connect stripe

1. in stripe’s account picker, choose **Switch to sandbox**. pick a general sandbox. legacy test mode shares some settings with live mode. [3] [4] no sandbox listed? ask an admin for access or choose **Create sandbox** with the sandbox administrator, administrator, developer or sandbox user role. [3] [4]
2. if mcp is off, ask an admin to open [mcp and cli access](https://dashboard.stripe.com/settings/mcp-and-cli-access) in that sandbox and turn on **Allow MCP access through OAuth**. [1] [2]
3. turn on tool approval in your app. [1] at stripe sign-in, select only that sandbox. under **Permissions requested**, set **All permissions** to **None**. use the › arrows to find **Invoices** and set only that row to **Read**. [2] [6]

the write tool still appears with read-only access. a blocked write can open another consent screen. stripe can preselect **Write** again, so check your permissions before clicking **Authorize**. [5] [2]

**claude code**

run this in a terminal

```
claude mcp add --transport http stripe https://mcp.stripe.com
```

then open claude code, type `/mcp`, pick **stripe** and sign in.

stripe’s plugin already includes mcp. [1] with a claude.ai login, look for stripe in `/mcp` first. adding the same server locally hides the [claude connector](https://dusk.bot/guides/claude-connectors). [8]

**claude, on the web and in the desktop app**

on team or enterprise, an owner adds stripe first. find **Stripe** in **Connectors** and select **Connect to Claude** or **Add**. [1] [9]

sign in to stripe. in chat, open **+** → **Connectors** or **Plugins** and turn on **Stripe**. [9]

for another safeguard, set `stripe_api_write` to **Blocked** under stripe’s **Tool permissions**. [9] [1]

**codex**

run in your terminal

```
codex mcp add stripe --url https://mcp.stripe.com
```

then run `codex mcp login stripe` and sign in to stripe. [1] [10]

under `[mcp_servers.stripe]` in `~/.codex/config.toml` set `default_tools_approval_mode = "prompt"` so codex asks before every stripe call. [10] for invoice lookups, add `enabled_tools = ["stripe_api_search", "stripe_api_details", "stripe_api_read"]` to exclude write tools. [10] [1]

**cursor (now grok build)**

for mcp and stripe’s skills, open **Customize** in the sidebar. find **Stripe**, select **Install** and choose project scope. [12] [1]

for mcp alone, merge this into `~/.cursor/mcp.json` instead. [1] [11]

stripe for all projects

```
{
  "mcpServers": {
    "stripe": {
      "url": "https://mcp.stripe.com"
    }
  }
}
```

sign in to stripe when prompted. [1] grok build asks before each call by default. expand `stripe_api_write` to review the action and amount. [11]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://mcp.stripe.com
```

press **sign in** when it asks.

in stripe, open **Workbench** → **Logs** → **MCP tool calls**. filter by your app to see requests and responses. [7]

see also: [zapier](https://dusk.bot/mcp/zapier), [read an invoice in stripe](https://dusk.bot/integrations/stripe/retrieve-invoice), [salesforce](https://dusk.bot/mcp/salesforce)

## what it can read and change

signing in moves no money. tools default to the account you authorize. your stripe role limits the access you can grant. [1] [2]

the last column needs write access. [1]

|  | read | change |
| --- | --- | --- |
| invoices [1] [6] | read invoices and line items | create, finalize or void an invoice |
| refunds [1] [13] | list refunds or look one up | request a full or partial refund |
| coupons [1] [19] | look up a coupon | create or delete it. existing discounts stay in place |
| subscriptions [1] [21] | find a subscription | update or cancel it. you can’t restart a canceled subscription |

## a safe first question

paste this into your ai app

```
in my stripe sandbox, use stripe_api_read to fetch the newest invoice by creation date with limit=1. what are its id, status and livemode? if there are no invoices, say so. make no changes.
```

expect `livemode` to be `false`. [14] in the same sandbox, paste the returned `in_` id into dashboard search or open **Invoices** to compare its status. [15] [18]

empty sandbox? look for a successful `stripe_api_read` in **MCP tool calls**. [7]

see also: [stripe status](https://dusk.bot/status/stripe)

## why can a refund need two approvals?

your app approves a tool call. stripe separately asks you to confirm the refund. the same `stripe_api_write` tool can finalize invoices without that second prompt. [1]

with oauth, open stripe’s link and review the payment and amount. after you select **Approve**, tell your app to retry that same request. unapproved requests expire after 24 hours. [1]

agent keys follow different rules. when a designated reviewer approves a refund, stripe completes it automatically. [20]

## will my restricted api key keep working?

from 11 january 2027, stripe mcp rejects full-access secret keys and restricted keys without the **Agent** badge. use oauth for interactive work. [1]

for automation, choose **API keys** → **Create secret key** → **Giving an AI agent access to operate your account**. choose custom permissions and grant only the reads you need. [16]

anyone holding that key can use its permissions. store it in a secrets vault, outside chat and git. send it as a bearer token in `Authorization`. [16] [1]

to revoke it, open **API keys** → **⋯** → **Expire key** and confirm. [16]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| a sandbox invoice is missing [17] | stripe leaves invoices from test clocks out of unfiltered invoice lists. | ask for invoices filtered by that sandbox customer’s id. |
| stripe asks you to sign in again after 14 days [1] | refreshing the token doesn’t extend the original session. | reconnect stripe and choose your sandbox permissions again. |
| stripe won’t connect on your work network [1] | your network may block external mcp servers. | ask your it team to allow connections to `mcp.stripe.com` |
| the app says `open` but stripe shows **Past due** [18] | stripe can show a more detailed badge for an open invoice. | hover over the badge in **Invoices** for details. |

## when a plain integration is simpler

need one list for bookkeeping? filter **Invoices** in stripe and click **Export** to download a csv. [18]

## questions

### can i look up a seller’s payment with stripe connect?

use a platform agent key with only the connected-account permissions you need. send the seller’s account id in the `Stripe-Account` header. stripe doesn’t support oauth for calls on a connected account’s behalf. [1]

### how do i disconnect live mode but keep my sandbox?

switch to the live account. open **User settings** → **OAuth sessions**. beside your app, select **⋯** → **Revoke access**. your sandbox session stays active. [1]

## sources

1. [stripe: mcp setup, tools and human confirmation](https://docs.stripe.com/mcp), checked 29 december 2026
2. [bicycle: stripe oauth consent screen and permissions](https://docs.bicycle.ai/docs/connectors-available/setup/stripe/), checked 29 december 2026
3. [stripe: manage sandboxes in the dashboard](https://docs.stripe.com/sandboxes/dashboard/manage), checked 29 december 2026
4. [stripe: general sandboxes and legacy test mode](https://docs.stripe.com/testing-use-cases), checked 29 december 2026
5. [wojciech wentland: stripe read-only grants and repeat consent](https://dev.to/desty2k/restricting-mcp-connectors-to-read-only-access-57pf), checked 29 december 2026
6. [stripe: api permissions for invoices](https://docs.stripe.com/keys/permissions-reference), checked 29 december 2026
7. [stripe: mcp tool call logs in workbench](https://docs.stripe.com/workbench/overview), checked 29 december 2026
8. [anthropic: claude code and duplicate mcp connections](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
9. [anthropic: connect and manage tools in claude](https://claude.com/docs/connectors/getting-started), checked 29 december 2026
10. [openai: codex mcp tool permissions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
11. [grok build: mcp configuration and tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
12. [grok build: install plugins and choose project scope](https://docs.grok.com/build/agents-window/plugins.md), checked 29 december 2026
13. [stripe: create a full or partial refund](https://docs.stripe.com/api/refunds/create), checked 29 december 2026
14. [stripe: invoice list order, fields and limits](https://docs.stripe.com/api/invoices/list), checked 29 december 2026
15. [stripe: dashboard search filters](https://docs.stripe.com/dashboard/search), checked 29 december 2026
16. [stripe: create, restrict and expire agent api keys](https://docs.stripe.com/keys), checked 29 december 2026
17. [stripe: test clock invoices missing from list results](https://docs.stripe.com/search), checked 29 december 2026
18. [stripe: invoice status badges and csv exports](https://docs.stripe.com/invoicing/dashboard/manage-invoices), checked 29 december 2026
19. [stripe: deleting a coupon](https://docs.stripe.com/api/coupons/delete), checked 29 december 2026
20. [stripe: default approval rules for agent keys](https://docs.stripe.com/account/approvals), checked 29 december 2026
21. [stripe: subscription cancellation and recovery](https://docs.stripe.com/billing/subscriptions/cancel), checked 29 december 2026
22. [stripe: ai repository](https://github.com/stripe/ai), checked 29 december 2026
23. [stripe: void an invoice](https://docs.stripe.com/api/invoices/void), checked 29 december 2026
24. [stripe: agent access and money movement](https://stripe.com/blog/give-your-agents-controlled-access-to-analyze-your-data-and-move-funds), checked 29 december 2026

## read next

- [**a stripe bot that reads billing before money moves** billing context before a money decision.](https://dusk.bot/integrations/stripe)
- [**how to connect zendesk mcp for read-only ticket lookup** one ticket lookup, no write access.](https://dusk.bot/mcp/zendesk)
- [**manus alternatives when you want a different ai bill** compare the allowance and the job.](https://dusk.bot/alternatives/manus)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**how do i cancel my chatgpt subscription?** your receipt tells you where to cancel.](https://dusk.bot/guides/cancel-chatgpt-subscription)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
