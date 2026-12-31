---
title: "Supabase MCP server setup with read-only access"
description: "Connect Supabase MCP to Claude Code, Claude, Codex or Grok Build. Get the read-only URL for one project and verify access without reading customer rows."
url: https://dusk.bot/mcp/supabase
---

# how to connect supabase mcp to one project

supabase runs its official mcp server at `https://mcp.supabase.com/mcp`. [24] [25]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/supabase#how-made)

sign in with oauth in your browser and choose the organization that owns your project. [26] [15] by default, your app can change rows or drop tables across authorized projects. [1] [2] start with one read-only development project. creating projects or branches can cost money. [1]

## at a glance

| supabase | official |
| --- | --- |
| who makes it [24] | supabase |
| address [25] | `https://mcp.supabase.com/mcp` |
| where it runs [25] | supabase hosts the server |
| sign-in [26] | browser oauth with automatic client registration |
| what you need [27] | a supabase account in the organization that owns your project |
| read-only switch [25] | add read_only=true to the url to allow only read queries |

## connect supabase

keep manual approval on. destructive sql can otherwise run without asking you. [1] [4]

open your development project. copy **Project ID** from **Project Settings** → **General**. replace `YOUR_PROJECT_REF` before connecting. [3]

`https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF&read_only=true&features=database`

`project_ref` removes account tools and limits the session to one project. `read_only=true` runs sql as a read-only postgres user. `features=database` excludes other groups. [1]

you normally approve access yourself. automatic registration can leave other projects within reach of the oauth token. [27] [2] for a one-project token, use the alternatives below before signing in.

**claude code**

run in your project folder

```
claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF&read_only=true&features=database"
```

run in a regular terminal

```
claude /mcp
```

select **supabase** → **Authenticate** and finish signing in through your browser. [1] [5]

using a claude.ai login? open `/mcp` first and turn off any existing supabase connection with broader access. [5]

**claude, on the web and in the desktop app**

claude’s directory connector uses the base url and includes write tools. [9] already connected it? remove it under **Connectors** or disable its tools under **Search and tools**. [8]

on web or desktop, open **Connectors** → **+ Add** → **Add custom connector**. [8]

paste as the server url

```
https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF&read_only=true&features=database
```

choose **Continue** → **OAuth** → **Automatic registration (DCR)** → **Add**. click **Connect** to sign in. [8]

free allows one custom connector. on team or enterprise, ask an owner to add it under **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. [8]

**codex**

run in your terminal

```
codex mcp add supabase --url "https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF&read_only=true&features=database"
```

run if you still need to sign in

```
codex mcp login supabase
```

open `/mcp` inside codex to confirm the connection. [1] [6]

**cursor (now grok build)**

use `.cursor/mcp.json` for one repository or `~/.cursor/mcp.json` for every project. [7]

add supabase to mcpServers

```
{
  "mcpServers": {
    "supabase": {
      "url": "https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF&read_only=true&features=database"
    }
  }
}
```

save and enable supabase under **Customize**. finish browser sign-in. [7]

grok build asks before running tools by default. expand the arrow beside `execute_sql` to read the query. [7]

**dusk bot, which we make**

open **Connect apps** → **MCP servers** → **Add server**. name it `supabase`

paste as the server url

```
https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF&read_only=true&features=database
```

choose **Add**. when the row shows **Needs sign-in**, choose **Sign in** and authorize the organization that owns your project. [21] [15]

look for `list_tables` and `execute_sql` among the supabase tools. if `list_projects` appears, review the address and any other supabase connections. [1]

see also: [postgres](https://dusk.bot/mcp/postgres), [terraform](https://dusk.bot/mcp/terraform)

## what it can read and change

the base url enables every supported group except storage. [1] the setup above keeps only database reads. the last column shows what broader access adds. [1]

|  | read | change |
| --- | --- | --- |
| tables and migrations [1] [4] [11] | list tables and migrations, query rows | change or delete rows, drop tables and apply migrations |
| projects and branches [1] [17] | list organizations, projects and branches | create billable projects or branches, pause or restore projects, delete branches or merge into production |
| logs and advisors [1] | query logs and find security or performance issues | no |
| development [1] | get the project url, publishable keys and typescript types | no |
| edge functions [1] | inspect deployed functions | deploy functions or request secret entry in the dashboard when available |
| hosted notebooks [1] | read notebooks and run query cells | change data or schemas, create or permanently delete a notebook for everyone |
| feedback [1] | no | send feedback to supabase or delete it with its returned token |

for billable `create_project` and `create_branch` calls, supabase requests confirmation through a supported form. if forms are unavailable or skipped, the agent quotes the cost in chat. [1]

read-only mode disables feedback. notebooks can run sql even with database tools off. `skip_elicitations` can bypass notebook confirmations. [1]

see also: [when supabase last had trouble](https://dusk.bot/status/supabase)

## a safe first question

paste this into your ai app

```
use supabase mcp to read only pg_tables. which table comes first by name in the public schema? return tablename and rowsecurity, or say if there are no tables.
```

in **Table Editor**, choose `public` from the schema dropdown and find the table. [12] `false` means row level security is off. look for the warning on that table. [11] [13]

if the name is missing, compare `project_ref` with **Project ID**. [3]

## can a database row trick my app into running sql?

a customer can put instructions in a support ticket. your app might follow them and query another customer’s data. that’s [prompt injection](https://dusk.bot/glossary/prompt-injection). [1]

read-only queries can still leak data. reject unrelated queries and review replies before sending them. [1]

## does project_ref limit the oauth token?

no. automatic registration skips scoped grants. [2]

open **Account Settings** → **Access Tokens** → **Generate new token**. **Expires in** defaults to 7 days. rotate the token before then or choose a longer expiry. [3]

under **Resource access** → **Project**, choose your organization and project. set **Database** to **Read only**. add **Migrations** → **Read only** for migration history. leave everything else off. choose **Review access** → **Create token**. [3] [20]

**Database** → **Read only** still lets the token run sql through `execute_sql`. [20] keep `read_only=true` in the url so postgres blocks writes on this connection. [1]

the token acts as you within its permissions. keep it out of chat and git. revoke it under **Access Tokens**. [20]

keep the read-only url and use a bearer header instead of oauth. [1]

- claude: **API key** → **Send as** → **Authorization: Bearer**. paste the token alone. shared connectors share its access. [8]
- claude code: already added supabase? log out with `claude mcp logout supabase` then run `claude mcp remove supabase` first. set `SUPABASE_ACCESS_TOKEN` in your environment. append `--header 'Authorization: Bearer ${SUPABASE_ACCESS_TOKEN}'` to the add command. [5]
- codex: set the same variable. add `bearer_token_env_var = "SUPABASE_ACCESS_TOKEN"` under `[mcp_servers.supabase]` in `~/.codex/config.toml` [6]
- grok build: add `"headers": {"Authorization": "Bearer ${env:SUPABASE_ACCESS_TOKEN}"}` beside `url` in the server entry. [7]
- dusk: add an `Authorization` header with the value `Bearer YOUR_ACCESS_TOKEN` [21]

see also: [supabase](https://dusk.bot/integrations/supabase)

## how do i limit oauth itself to one project?

an organization owner or administrator must create the app. [23] open organization settings → **OAuth Apps** → **Publish OAuth app**. scoped access is in private beta. missing settings? [open a support ticket](https://supabase.com/dashboard/support/new) with your client id. [19]

use a staging app first. you can’t turn off either setting after saving. [18]

- **Which projects can it reach?** → **Let them choose** lets you select one project. [18]
- **Who approves access?** → **Each member, for themselves** lets you approve access within your role. otherwise an owner or administrator must approve it. [18]

request `projects:read` and `database:read`. [2]

- claude code: register `http://localhost:8080/callback` and use the command below. it prompts for the secret. [5]
- claude: register `https://claude.ai/api/mcp/auth_callback` and enter credentials under **Your own OAuth client**. [8]
- codex: run `codex mcp add supabase --url "https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF&read_only=true&features=database" --oauth-client-id YOUR_CLIENT_ID --oauth-client-secret "$SUPABASE_OAUTH_SECRET"` and register the callback it prints. codex saves the secret in `config.toml` so keep it private and out of git. [6]
- grok build: register `http://localhost:8787/callback` for desktop or `https://www.cursor.com/agents/mcp/oauth/callback` for web. add `"auth": {"CLIENT_ID": "YOUR_CLIENT_ID", "CLIENT_SECRET": "${env:SUPABASE_OAUTH_SECRET}"}` beside `url` and keep the literal secret out of `.cursor/mcp.json` [7]
- dusk bot, which we make: enter **Client ID** and **Client secret** under **Sign-in app**. save and register the exact callback url the editor shows. [21]

already added supabase in claude code? run `claude mcp logout supabase` then `claude mcp remove supabase` first. [5]

```
claude mcp add --transport http --client-id YOUR_CLIENT_ID --client-secret --callback-port 8080 supabase "https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF&read_only=true&features=database"
```

select one project at sign-in. [2]

## when can i connect production?

only when you need production evidence. keep all three url limits. ask for counts and exclude secrets or unrelated personal data. [1]

change schemas in development or on a branch. branching requires a paid plan. new branches start without production data by default. [1] [17]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| no supabase tools appear after sign-in [1] | your app may need to reload its tool list. | restart the app and look for `list_tables` |
| the app can’t find `list_projects` [1] | `project_ref` disables account tools. | ask it to call `list_tables` directly on the connected project. |
| `query_logs` is missing [1] [20] | `features=database` excludes debugging tools. | for logs alone, use `features=debugging` and keep the other limits. using a personal access token? also give it **Logs** → **Read only**. add **Advisors** → **Read only** if you need advisors. |
| `403 Forbidden` with a project-scoped oauth grant [2] [3] | the grant may exclude the project in your url. | verify the project id. sign in again and select that project. supabase won’t prompt you automatically. |
| `401 Unauthorized` after a personal access token worked before [3] [20] [22] | the token may have expired or someone revoked it. | create a new token with the same limits. update the bearer header or its environment variable. |

## when a plain integration is simpler

comparing migrations with a linked project? run `supabase migration list --remote` in your repository. compare timestamps in the local and **Remote** columns. [14]

## questions

### can i connect to supabase running locally?

the supabase cli normally serves mcp at `http://localhost:54321/mcp` with fewer tools and no oauth 2.1. [15] for multiple stacks, get the address from `supabase status` [1]

use claude code locally. claude’s remote connectors run from anthropic’s cloud and can’t reach your localhost. [8]

### why did claude skip the supabase sign-in screen?

claude auto-connect skips individual sign-in and consent. you keep your existing supabase permissions. [10]

auto-connect uses claude’s supabase connector at the base url. it includes write tools across projects where your role allows writes. [9] [10] need read-only access? turn off the broader connector’s tools under **Search and tools** and use the read-only url above. [8] [1] a claude owner can remove the broader connector for the whole organization. [8]

both services need team or enterprise plans and admin setup. your emails must match. sign in through supabase sso at least once. [10]

### where can i review or revoke access?

open supabase organization settings → **OAuth Apps** → **Authorized apps** → **Manage app** → **View access**. [16]

revoke a grant tied to you under account settings → **OAuth Apps**. only an owner or administrator can revoke an organization-wide grant. choosing **Revoke access** for the organization ends every grant for that app. [16]

## sources

1. [supabase: mcp setup, tools and security](https://supabase.com/docs/guides/ai-tools/mcp), checked 29 december 2026
2. [supabase: mcp with scoped oauth access](https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration/mcp-scoped-access), checked 29 december 2026
3. [supabase: finding your project reference and scoping access tokens](https://supabase.com/docs/guides/observability/metrics/vendor-agnostic), checked 29 december 2026
4. [supabase: missing sql confirmation prompts](https://supabase.com/kb/troubleshooting/sql-confirmations-do-not-appear-in-your-mcp-client-sQf7Kp), checked 29 december 2026
5. [anthropic: claude code mcp and inherited connectors](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
6. [openai: codex mcp setup and authentication](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
7. [grok build: mcp configuration and tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
8. [anthropic: custom connectors using remote mcp](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
9. [anthropic: supabase connector and server url](https://claude.com/marketplace/plugins/supabase-connector), checked 29 december 2026
10. [supabase: enterprise-managed mcp authorization](https://supabase.com/docs/guides/platform/sso/enterprise-mcp-authorization), checked 29 december 2026
11. [supabase: verifying tables and row level security](https://supabase.com/docs/guides/database/tables), checked 29 december 2026
12. [supabase: selecting a schema in table editor](https://supabase.com/docs/guides/ai/google-colab), checked 29 december 2026
13. [supabase: table editor warnings for disabled row level security](https://supabase.com/blog/supabase-security-2025-retro), checked 29 december 2026
14. [supabase: cli migration list](https://supabase.com/docs/reference/cli/supabase-migration-list), checked 29 december 2026
15. [supabase: local mcp server and cli limitations](https://github.com/supabase/mcp), checked 29 december 2026
16. [supabase: review and revoke oauth app access](https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration/manage-oauth-app-access), checked 29 december 2026
17. [supabase: development branches and production data](https://supabase.com/docs/guides/deployment/branching), checked 29 december 2026
18. [supabase: project selection and irreversible oauth settings](https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration/scoped-access), checked 29 december 2026
19. [supabase: creating an oauth app and private beta access](https://supabase.com/docs/guides/integrations/build-a-supabase-oauth-integration), checked 29 december 2026
20. [supabase: personal access token permissions for each mcp tool](https://supabase.com/docs/guides/platform/personal-access-tokens#mcp-tools), checked 29 december 2026
21. [dusk: custom mcp servers, sign-in apps and callback ports](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
22. [ietf: expired and invalid bearer tokens](https://www.rfc-editor.org/rfc/rfc6750#section-3.1), checked 29 december 2026
23. [supabase: organization roles and oauth app creation permissions](https://supabase.com/docs/guides/platform/access-control.md), checked 29 december 2026
24. [supabase: official mcp server announcement](https://supabase.com/blog/mcp-server), checked 29 december 2026
25. [supabase: hosted mcp address](https://supabase.com/docs/guides/ai-tools/mcp.md), checked 29 december 2026
26. [supabase: mcp authentication](https://supabase.com/features/mcp-server), checked 29 december 2026
27. [supabase: default mcp sign-in and consent](https://supabase.com/blog/claude-issued-enterprise-managed-auth-for-mcp.md), checked 29 december 2026

## read next

- [**how to connect grafana mcp with read-only access** read a dashboard without editing it.](https://dusk.bot/mcp/grafana)
- [**how to connect notion mcp and limit what it can edit** know which pages your ai can edit.](https://dusk.bot/mcp/notion)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
