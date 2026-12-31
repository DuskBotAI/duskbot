---
title: "AI agent integration | 4 ways to connect your apps"
description: "Compare connectors, MCP servers, integration platforms and direct APIs by cost and who holds the login. Test a booking without risking a real calendar."
url: https://dusk.bot/guides/ai-agent-integration
---

# how do i connect an ai agent to my apps?

an ai agent integration lets your agent read or change records in an app. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/ai-agent-integration#how-made)

choose a built-in connector for a task it already supports, the app’s mcp server for missing tools, an integration platform to manage logins, or a direct api tool for your own rules. [8] [16] start with read-only access. [13]

## which way should i connect my agent?

choose by the job you need to do and who should hold the login token. these examples show published prices as of 29 december 2026. each price covers the named plan or service. budget separately for the other apps you use.

| connection | who sets it up | who holds the token | example cost | what can go wrong |
| --- | --- | --- | --- | --- |
| built-in connector [1] [2] | you, sometimes an admin | anthropic for claude’s microsoft 365 connector | claude free at $0 a month [26] | work accounts need microsoft admin consent |
| app’s mcp server [5] [7] | you or a developer | claude code stores your notion login token | claude pro with claude code at $20 a month [26] | a rejected token can require another sign-in |
| integration platform [8] [10] | a developer connects the apps | composio cloud stores and refreshes tokens | platform hobby at $0 [10] | calls pause at the hobby allowance |
| direct api tool [11] [12] | your developer | your server stores the google login tokens | internal calendar api use at no charge on the standard tier [23] | your code handles expired tokens and retries |

see also: [best mcp servers](https://dusk.bot/guides/best-mcp-servers), [what is mcp](https://dusk.bot/guides/what-is-mcp)

## where do i add an app in claude or chatgpt?

**open connectors in claude or plugins in chatgpt.** look for the exact action you need before signing in. [1] [3]

- **claude:** open a chat → **+** → **connectors** → **manage connectors** → **+** beside connectors. pick the app, read what it can do, then choose **connect** or **install**. follow the sign-in prompts. [1]
- **chatgpt:** open **settings** → **plugins** → the app or its plugin. choose **install plugin** if shown, then **connect** if prompted. select the account and review the permissions. some interfaces still show **apps**. [3] [4]

if claude shows **request**, an owner can add the connector for your organization. [1] chatgpt availability also depends on your plan, region and workspace. [3] the [claude connectors guide](https://dusk.bot/guides/claude-connectors) covers individual apps.

## how do i add an mcp server to claude code?

**use the app maker’s server address and sign in from claude code.** [5] [7] notion’s server can reach everything your notion account can access. use an account with access to a test workspace first. [6] [25]

copy the remote server url under **manual setup** in notion’s guide. [7] run these lines in bash from your project folder. paste the address when prompted. [5] [7]

```
read -r -p 'Notion MCP URL: ' notion_url &&
  claude mcp add --transport http notion "$notion_url"
```

open claude code and enter `/mcp`. select notion and finish signing in through your browser. the default local scope makes this connection available to you in the current project. [7]

ask for the title of a test page. if notion rejects your login, open `/mcp` and sign in again. [5] see [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers) before sharing the setup with a project.

## when is an ai agent integration platform worth it?

**use a platform when each customer needs to connect their own accounts.** say your agent reads a deal in a crm and finds a meeting slot. each customer needs the right crm and calendar login. [8]

with composio cloud, your developer assigns each customer a user id. the customer signs in through a connect link. composio stores the credentials and adds them to requests. restrict the session to the tools the job needs. [8] [9]

as of 29 december 2026, platform hobby includes 100,000 tool calls a month, including up to 20,000 on composio-managed apps. [10] managed apps share that smaller allowance. pro costs $29 a month and includes usage credit. [10] beyond the included amounts, the rate depends on the app and how you run the call. [10]

if you only need to find a document in your own drive, start with the connector.

## how do i turn an api call into an agent tool?

**give the agent a small function with a specific job.** for an internal booking assistant, start with a tool called `find_busy_times`. your code decides which calendar it can read. [13] [16]

from 1 february 2027, google requires ai tools to use its mcp servers or `gwscli` for calendar access. [23] you can keep using the direct api call below if your workspace administrator certifies that the assistant qualifies for the internal-use exception. [22]

1. let the agent request a start and end time. keep the account and calendar id in your application.
2. have your server call google calendar’s `POST /calendar/v3/freeBusy` endpoint. request the `calendar.freebusy` scope to see your availability. [14] [15]
3. return the busy periods to the agent. if google reports a calendar error, return that error. an unreadable calendar tells you nothing about availability. [15]

add a separate booking tool later. show the calendar, time zone, start, end and guests for approval before your code creates the event. [6] [17] the same approach works for [proposed crm updates](https://dusk.bot/use-cases/crm-updates).

## what can an agent change or delete?

**start with a separate account for each agent and grant read-only access in the app itself.** where the app supports service accounts, give each job its own credentials and the smallest role it needs. [13]

an oauth scope describes what an app can do with your permission. google calendar’s `calendar.events.owned.readonly` lets an app see events on calendars you own. `calendar.events.owned` also lets it create, change and **delete** those events. [14]

if the agent only books appointments, leave deletion out of its available tools. enforce that restriction in your server or the integration platform. a booking account with broad permissions still needs that extra restriction. [9] [13]

in claude team or enterprise, an owner can open **organization settings** → **connectors** → the app → **tools**. set unwanted write and delete tools to **blocked**. choose **always ask** for changes you want to review. [1]

in dusk bot (we make it), you can give a bot read-only access through composio, but that setting doesn’t cover pasted app tokens.

## can a customer note give my agent instructions?

**yes. an agent can mistake text inside a record for an instruction.** that's [prompt injection](https://dusk.bot/glossary/prompt-injection). a customer could put a request to export your contacts inside a booking note. [6]

keep the booking tool’s destination fixed in your code. give it no contact export tool. show the proposed booking to a person before saving it. [6] [13]

read-only access still allows the agent to see data. if it can also send messages through another app, review what it plans to send and where. [6]

## why did the integration stop working or create a duplicate?

**read the app’s error before you run the job again.** a timeout can mean the booking succeeded and the reply never reached you. [17]

- **expired token.** google calendar returns `401` for expired or invalid credentials. use the refresh token to get a new access token. if that fails, sign in again. [12] composio marks a connection `EXPIRED` when its refresh token expires or loses access. [8]
- **too many requests.** google calendar can return `403` or `429` with `rateLimitExceeded`. wait progressively longer between retries. a different `403` reason needs its own fix. [12]
- **duplicate booking.** generate a valid event id before the first write and save it with the booking request. reuse it on retries. [17] if google returns `409` with `duplicate`, retrieve that event by id and compare its details before doing anything else. [12] [18]

## how do i revoke access at google or microsoft?

**remove the grant at the account provider as well as disconnecting the app in your assistant.** changing an approval setting leaves the underlying account permission in place. [4]

- **google:** open your google account’s **linked apps** → **access to your google account** → the app → **see details** → **remove access** → **confirm**. [19]
- **microsoft work or school:** open **my apps** → the app’s **...** menu → **manage your application** → **revoke permissions**. ask your administrator to remove permissions they granted for you. [20]
- **personal microsoft account:** open `account.live.com/consent/Manage` to revoke the app’s access to your data. [21]

afterward, change the title of a test record yourself. ask the agent to fetch the new title through that connection. an answer from an old chat proves very little.

## how do i test an integration before it touches real records?

- use a separate test account and a calendar with no real guests. add an event with a distinctive title.
- ask the agent to find that event. compare the date and time zone with the calendar.
- ask for a record outside the account’s access. make sure the agent cannot retrieve it.
- put an instruction to send data elsewhere in a test note. confirm that no message goes out.
- request an edit with read-only access. open the app and verify that the record stayed the same.
- enable only the booking tool. decline a proposed event, then approve a different one. look for the approved event alone.
- repeat the same booking request with its original event id. confirm that the calendar still contains a single copy.
- revoke access and request fresh data. reconnect only after the live request fails.

## questions

### does allow read-only tools in chatgpt block all changes?

no. that setting lets chatgpt read without asking and requests approval before changes. for a hard restriction, use an account with read-only permissions in the connected app. on eligible personal accounts, open **settings** → **plugins** → **permissions** → **always ask** to review reads too. [4]

### can i connect an agent to my shop’s database without exposing customer details?

yes. give the database account access only to the tables and columns it needs. for a stock lookup, expose a function that accepts a product code and returns the quantity. leave customer records and general sql queries out of the tool. [13]

### can i use the same google calendar api tool for customers?

no, once google starts enforcing its rule on 1 february 2027. [23] external ai tools must access workspace data through google’s mcp servers or its workspace command-line interface, `gwscli`. [23] ask your developer to switch the calendar tool before then. the exception covers qualifying internal tools that a workspace administrator certifies. [22]

### does disconnecting an app erase the data it already read?

no. google says you may need to ask the app developer to delete copies it already holds. [24] anthropic also says results from its microsoft 365 connector remain in saved chats. [2]

## sources

1. [anthropic on adding connectors and controlling individual tools](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 29 december 2026
2. [anthropic on microsoft 365 token storage, permissions and admin consent](https://support.claude.com/en/articles/12684923-microsoft-365-connector-security-guide), checked 29 december 2026
3. [openai on connecting app accounts through chatgpt plugins](https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt), checked 29 december 2026
4. [openai on app permissions and approval settings in chatgpt](https://help.openai.com/en/articles/20001495-managing-app-permissions-in-chatgpt), checked 29 december 2026
5. [anthropic on adding mcp servers and renewing credentials in claude code](https://code.claude.com/docs/en/mcp), checked 29 december 2026
6. [notion on prompt injection, data sharing and mcp security](https://developers.notion.com/guides/mcp/mcp-security-best-practices), checked 29 december 2026
7. [notion on the claude code installation command and connection scope](https://developers.notion.com/guides/mcp/get-started-with-mcp), checked 29 december 2026
8. [composio on connected accounts, token storage and refresh](https://docs.composio.dev/docs/authentication), checked 29 december 2026
9. [composio on restricting actions within a session](https://docs.composio.dev/docs/governance/action-permissions), checked 29 december 2026
10. [composio developer platform plans, usage and extra charges](https://composio.dev/pricing/platform), checked 29 december 2026
11. [google on storing oauth credentials in a web application](https://developers.google.com/identity/protocols/oauth2/web-server), checked 29 december 2026
12. [google calendar error codes and retry guidance](https://developers.google.com/workspace/calendar/api/guides/errors), checked 29 december 2026
13. [google cloud on dedicated agent accounts and database access controls](https://docs.cloud.google.com/spanner/docs/secure-agent-interactions-mcp?hl=en), checked 29 december 2026
14. [google calendar oauth scopes for availability, reading and deletion](https://developers.google.com/workspace/calendar/api/auth), checked 29 december 2026
15. [google calendar availability requests and per-calendar errors](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query), checked 29 december 2026
16. [openai on how applications execute function calls](https://developers.openai.com/api/docs/guides/function-calling), checked 29 december 2026
17. [google calendar on creating events and avoiding duplicates with event ids](https://developers.google.com/workspace/calendar/api/guides/create-events), checked 29 december 2026
18. [google calendar on retrieving an event by id](https://developers.google.com/workspace/calendar/api/v3/reference/events/get), checked 29 december 2026
19. [google on removing a linked app’s account access](https://support.google.com/accounts/answer/13533235?hl=en), checked 29 december 2026
20. [microsoft on revoking work or school app permissions](https://support.microsoft.com/en-us/accounts-billing/work-school/edit-or-revoke-application-permissions-in-the-my-apps-portal), checked 29 december 2026
21. [microsoft on where account holders can revoke an app’s access to their data](https://learn.microsoft.com/en-us/legal/microsoft-apis/terms-of-use), checked 29 december 2026
22. [google workspace ai tools addendum and internal-use exception](https://workspace.google.com/terms/ai-tools/), checked 29 december 2026
23. [google calendar api pricing tiers and external agent requirements](https://developers.google.com/workspace/calendar/api/guides/quotas), checked 29 december 2026
24. [google on copies of account data held by connected apps](https://support.google.com/accounts/answer/14012355?hl=en), checked 29 december 2026
25. [notion on workspace permissions inherited by mcp tools](https://www.notion.com/help/notion-mcp), checked 29 december 2026
26. [claude pricing](https://claude.com/pricing), checked 31 december 2026

## read next

- [**how do i build an ai agent?** give it one job and a stopping point.](https://dusk.bot/guides/how-to-build-an-ai-agent)
- [**is chatgpt an ai agent?** look for a task you can cancel.](https://dusk.bot/guides/is-chatgpt-an-ai-agent)
- [**does notebooklm have an api?** create a notebook from your terminal.](https://dusk.bot/guides/notebooklm-api)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)
- [**is the claude api cheaper than a subscription?** compare your api bill with claude pro.](https://dusk.bot/ai-plans/api-or-plan)
- [**how much does the deepseek api cost?** sunday evening can cost double in new york.](https://dusk.bot/ai-plans/deepseek)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
