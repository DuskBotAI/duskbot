---
title: "Splunk MCP server setup, URL and encrypted token"
description: "Connect Splunk MCP to Claude Code, Claude, Codex or Grok Build. Get the server URL and encrypted token, then limit access to fired alerts."
url: https://dusk.bot/mcp/splunk
---

# how to connect splunk mcp with an encrypted token

splunk’s official mcp app shows your splunk web address on port 443. [22] [14]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/splunk#how-made)

on splunk cloud, use an address like `https://YOUR_STACK.splunkcloud.com/en-US/splunkd/__raw/services/mcp` with the app’s encrypted bearer token. [23] [14] your role needs `mcp_tool_execute`. the token acts as you, with your existing index access. [1] [2] on fresh 2.2 installs, your app can cancel background searches and delete their results. [12]

## at a glance

| splunk | official |
| --- | --- |
| who makes it [22] | splunk llc |
| address [23] | `https://YOUR_STACK.splunkcloud.com/en-US/splunkd/__raw/services/mcp` |
| where it runs [3] | on your splunk search head or search head cluster |
| sign-in [14] | encrypted mcp token sent as a bearer token |
| what you need [1] | api access and a role with mcp_tool_execute |
| read-only switch [2] | ask your admin to restrict your role to read-only tools |
| cost [24] | searches count toward your splunk license |

## connect splunk

in splunk web, open **Apps** → **Manage Apps**. find **Splunk MCP Server** and its **Version**. eligible cloud deployments include it from 10.6. otherwise, ask your admin to install [splunkbase app 7931](https://splunkbase.splunk.com/app/7931) on your search head. [2] [3]

ask your admin to set up access first. these menus follow 2.2.

1. allow api access. token authentication defaults to off. choose **Settings** → **Tokens** → **Enable Token Authentication**. [3] [4] on cloud, add the client’s source ip to `search-ui` for splunk web. [1]
2. under **Settings** → **Roles**, select a limited role. add `mcp_tool_execute` under **Capabilities**. review **Indexes** → **Included** and inherited access. [1] [5]
3. for the first question, keep only `splunk_list_fired_alerts`. restrict each other tool under **Setting** → **Tools** → **>** → **Edit roles** → **Roles allowed** → **Save**. [1] [8]

these mappings affect everyone. include every role that should keep access. an empty list grants access to everyone with `mcp_tool_execute`. admins with `mcp_tool_admin` bypass restrictions. [1]

skip personal tokens for claude team and enterprise. everyone using the shared connector gets that token’s access. see the oauth option below. [6]

from 2.1, creating your own token takes `mcp_edit_tokens_own` and `edit_tokens_own`. otherwise, ask an admin to issue yours. [7]

open **Splunk MCP Server** → **Setting** → **Encrypted Tokens** → **Create token**. choose a short expiry, then **Create** → **Copy token**. splunk shows it once. [7]

expand **How to set up your MCP client**. use that full url in place of the cloud example, especially on enterprise. keep the token and generated json out of chat and git. [7] [3]

**claude code**

run this in a terminal

```
claude mcp add --transport http splunk https://YOUR_STACK.splunkcloud.com/en-US/splunkd/__raw/services/mcp --header "Authorization: Bearer $SPLUNK_MCP_TOKEN"
```

put your key in `SPLUNK_MCP_TOKEN` first, written `$env:SPLUNK_MCP_TOKEN` in powershell. claude code saves the finished header in your own settings file.

keep `--header` last so it doesn’t consume the server name or url as arguments. [9]

**claude, on the web and in the desktop app**

open the connectors page, press **+ add**, then **add custom connector**, and paste this address. under sign-in method choose **api key**, and send it as **Authorization: Bearer**.

server address

```
https://YOUR_STACK.splunkcloud.com/en-US/splunkd/__raw/services/mcp
```

claude reaches the server from anthropic's cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.

for a personal connection, choose **API key** → **Authorization: Bearer**. paste only the encrypted token because claude adds the prefix. [6]

**codex**

splunk mcp 2.2 lists `MCPAI-279` as a known issue. the native url connection can fail at startup. codex closed its report as a server compatibility issue. [16] [17]

use the `mcp-remote` workaround from the codex issue. this third-party bridge runs locally with node.js and receives your token. [14] [17]

set `SPLUNK_AUTH_HEADER` to `Bearer YOUR_ENCRYPTED_TOKEN` in the environment that starts codex. this keeps spaces out of `args`. [10] [20] replace the example url with yours and replace any existing splunk entry.

paste into ~/.codex/config.toml

```
[mcp_servers.splunk]
command = "npx"
args = [
  "-y",
  "mcp-remote",
  "https://YOUR_STACK.splunkcloud.com/en-US/splunkd/__raw/services/mcp",
  "--header",
  "Authorization:${SPLUNK_AUTH_HEADER}",
]
env_vars = ["SPLUNK_AUTH_HEADER"]
enabled_tools = ["splunk_list_fired_alerts"]
startup_timeout_sec = 30
tool_timeout_sec = 60
```

restart codex. `enabled_tools` limits this connection to fired alerts. [10] [8]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "splunk": {
      "url": "https://YOUR_STACK.splunkcloud.com/en-US/splunkd/__raw/services/mcp",
      "headers": {
        "Authorization": "Bearer ${env:SPLUNK_MCP_TOKEN}"
      }
    }
  }
}
```

set `SPLUNK_MCP_TOKEN` to the encrypted token without `Bearer` in your shell profile or system environment, then restart grok build. [11] grok build asks by default. expand `splunk_run_query` to inspect the index and time range before approving. [11] [8]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://YOUR_STACK.splunkcloud.com/en-US/splunkd/__raw/services/mcp
```

under **edit details**, add a header called `Authorization` whose value is `Bearer` and your key.

look for `splunk_list_fired_alerts` in your app’s tools. if you requested alerts alone and see other tools, review the role mappings before proceeding. [1] [8]

see also: [grafana](https://dusk.bot/mcp/grafana), [okta](https://dusk.bot/mcp/okta), [databricks](https://dusk.bot/mcp/databricks), [kubernetes](https://dusk.bot/mcp/kubernetes)

## what it can read and change

claude **Research** can call tools without further approval. fresh 2.2 installs enable background searches and cancellation. upgrades leave those tools off. [6] [12]

ask your admin to restrict machine data lake (`mdl_`), enterprise security (`es_`) and observability (`o11y_*`) tools by role wherever available. [1] [8]

|  | read | change |
| --- | --- | --- |
| alert rules [2] [8] | read schedules, trigger conditions and throttle settings | no |
| fired alerts [2] [8] | list recent firings by app or severity | no |
| users, kv store and config [8] | list all users with roles and authentication details, kv store stats, knowledge objects and instance info | no |
| quick searches [2] [8] | run searches and read matching events and aggregates with `splunk_run_query` | no, with the default safe commands |
| saved searches [8] [18] | run reports, alerts and searches by name with `splunk_run_saved_search` | review the saved search before running it. splunk gives no read-only guarantee |
| background searches [12] | fetch results by search id | start a job or cancel it and delete its results |
| mdl promotions (eligible cloud deployments only) [8] [19] | preview data and list promotion jobs | start or cancel eligible jobs, pause or resume eligible streaming promotions |

long or repeated searches can increase charges under your splunk license. [24] after cancellation, rerun the search for a new `sid`. otherwise, results last 30 minutes by default. [12]

## a safe first question

paste this into your ai app

```
use only splunk_list_fired_alerts. what’s the newest unexpired alert you can see? return only its name, app, time and severity, or say none. don’t open the results.
```

compare the newest row in **Activity** → **Triggered Alerts**. clear the **App** and **Severity** filters. [2] [13]

missing an alert? it needs **Add to Triggered Alerts**. entries expire after 24 hours by default. [13]

## which port does splunk mcp use?

splunk web uses 443. existing direct connections can use `https://YOUR_SPLUNK_HOST:8089/services/mcp` with management port access. [3] [14] on cloud, that route uses `search-api` instead of `search-ui`. [1]

## how do we give each claude user their own login?

oauth is for splunk cloud only. for claude web, desktop and claude code, use cloud 10.7 or later. splunk’s compatibility table lists mcp server 2.2.0 or later for web and desktop. [15] [19]

ask your admin to open **Settings** → **Authentication methods** → **Splunk OAuth Clients** → **New OAuth Client**. set the client authentication method to `client_secret_post`. [15] [19]

if **Splunk OAuth Clients** is missing, ask splunk support to enable oauth. save the client secret immediately. splunk shows it once. [15]

**claude web and desktop**

register `https://claude.ai/api/mcp/auth_callback` as the redirect uri. in [claude connectors](https://dusk.bot/guides/claude-connectors), choose **OAuth** → **Your own OAuth client**. enter the client id and secret. each user signs in separately. [6] [15]

**claude code 2.1.114 or later**

register `http://localhost:8787/callback` as the redirect uri. use a free port that matches the command below. [9] [15]

if you added splunk with a token above, run `claude mcp remove splunk` first. deactivate the old token once no other client needs it. [21] [7]

```
claude mcp add --transport http --callback-port 8787 --client-id YOUR_CLIENT_ID --client-secret splunk YOUR_MCP_URL
```

paste the client secret when prompted. open `~/.claude.json` and find the `splunk` entry. add `"scopes": "openid offline_access"` inside its `oauth` block. claude code has no flag for this. [9] [15]

save the file. run `/mcp` inside claude code and sign in to splunk in your browser. [9]

## how do i revoke one token?

open **Setting** → **Encrypted Tokens**. select the token’s three-dot menu and choose **Deactivate**. deleting the encryption key invalidates everyone’s existing tokens. [7]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| a regular splunk rest token fails [7] [14] | splunk expects an encrypted mcp token. | create one inside the mcp app. send the `Bearer` prefix only once. |
| claude can’t reach splunk over your vpn [6] | remote connectors run from anthropic’s cloud, even on desktop. | allow anthropic’s ip ranges on port 443 or use an eligible enterprise mcp tunnel. |
| claude code reports `Query argument scope is required` [9] [15] | the oauth request lacks the scopes splunk requires. | in `~/.claude.json` set `oauth.scopes` to `openid offline_access` for `splunk`. run `/mcp` again. |
| codex reports `Transport channel closed, when send initialized notification` [16] [17] | splunk lists a compatibility issue with codex’s native http connection, `MCPAI-279`. | replace the native url entry with the `mcp-remote` configuration in the codex steps above. restart codex. |
| your token stops working before its expiry [7] | the encryption key can expire first. | ask your admin to review **Setting** → **Encrypted Tokens** → **Encryption key**. get a replacement token under a valid key. |

## when a plain integration is simpler

investigating one incident? open **Activity** → **Triggered Alerts**. filter by **App** and **Severity**. share only the alert name and time you need help interpreting. [13]

## questions

### do i need splunk ai assistant?

no. it adds tools like `saia_explain_spl`. core searches work without it. [1] [8]

### why did splunk run the wrong saved search?

when two apps share a search name, splunk picks the first app alphabetically. pass `app` alongside `saved_search_name` to choose the right one. [18]

## sources

1. [splunk: mcp server 2.2 setup and role mapping](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/set-up-and-connect-to-splunk-mcp-server/set-up-the-splunk-mcp-server), checked 29 december 2026
2. [splunk: alert tools, permissions and safe search commands](https://www.splunk.com/en_us/blog/artificial-intelligence/splunk-mcp-server-2-0.html), checked 29 december 2026
3. [cisco: splunk mcp server installation and setup](https://www.cisco.com/c/en/us/support/docs/observability/splunk-platform/splunk-cloud/8/SPLK056783-splunk-mcp-server-2-0-new-features-and-setup-guide.html), checked 29 december 2026
4. [splunk: enable or disable token authentication](https://help.splunk.com/en/splunk-cloud-platform/administer/manage-users-and-security/10.9/authenticate-into-the-splunk-platform-with-tokens/enable-or-disable-token-authentication), checked 29 december 2026
5. [splunk: roles, capabilities and inherited index access](https://help.splunk.com/en/splunk-cloud-platform/administer/manage-users-and-security/10.9/manage-splunk-platform-users-and-roles/create-and-manage-roles-with-splunk-web), checked 29 december 2026
6. [anthropic: custom connector credentials, network access and approvals](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
7. [splunk: create and revoke encrypted mcp tokens](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/set-up-and-connect-to-splunk-mcp-server/manage-encrypted-tokens-for-splunk-mcp-server), checked 29 december 2026
8. [splunk: mcp server 2.2 tools and search limits](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/use-and-manage-mcp-server-tools/mcp-server-tools), checked 29 december 2026
9. [splunk: claude code connection, oauth and header order](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/connect-splunk-mcp-server-to-other-products-and-clients/connect-claude-to-splunk-mcp-server), checked 29 december 2026
10. [openai: codex mcp tool permissions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
11. [grok build: mcp credentials and tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
12. [splunk: background search defaults and cancellation](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/use-and-manage-mcp-server-tools/run-long-running-searches-with-splunk-mcp-server), checked 29 december 2026
13. [splunk: triggered alerts and retention](https://help.splunk.com/en/splunk-cloud-platform/alert-and-respond/alerting-manual/10.9/view-and-update-alerts/triggered-alerts), checked 29 december 2026
14. [splunk: web endpoint and encrypted bearer token configuration](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/set-up-and-connect-to-splunk-mcp-server/connecting-to-the-mcp-server-and-settings), checked 29 december 2026
15. [splunk: oauth client registration and compatibility](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/connect-splunk-mcp-server-to-other-products-and-clients/oauth-for-mcp-server), checked 29 december 2026
16. [splunk: mcp server 2.2 known codex issue](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/release-notes/known-issues), checked 29 december 2026
17. [openai codex: splunk handshake failure and mcp-remote workaround](https://github.com/openai/codex/issues/20982), checked 29 december 2026
18. [splunk: saved search app selection](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/use-and-manage-mcp-server-tools/run-saved-search), checked 29 december 2026
19. [splunk: claude oauth requirements, 2.2 release notes and mdl eligibility](https://help.splunk.com/en/splunk-cloud-platform/mcp-server-for-splunk-platform/2.2/release-notes/mcp-server-release-notes), checked 29 december 2026
20. [mcp-remote: authorization headers and spaces in codex arguments](https://github.com/punkpeye/mcp-remote), checked 29 december 2026
21. [anthropic: remove an existing claude code server before adding oauth credentials](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
22. [splunkbase: splunk mcp server](https://splunkbase.splunk.com/app/7931), checked 29 december 2026
23. [pulumi: example splunk cloud web endpoint](https://www.pulumi.com/docs/ai/agents/integrations/splunk/index.md), checked 29 december 2026
24. [splunk tech talks: mcp search charges](https://community.splunk.com/t5/Splunk-Tech-Talks/Splunk-MCP-amp-Agentic-AI-Machine-Data-Without-Limits/bc-p/758048), checked 29 december 2026

## read next

- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i get a claude api key?** your key gets a separate bill.](https://dusk.bot/guides/claude-api-key)
- [**claude code --dangerously-skip-permissions: what it does, and safer ways** what still prompts in bypass mode.](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
