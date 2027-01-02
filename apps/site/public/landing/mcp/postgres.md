---
title: "Postgres MCP server setup with a read-only role"
description: "Connect Postgres MCP Pro to Claude Code, Claude Desktop, Codex or Grok Build. Limit reads to two columns and verify access without fetching orders."
url: https://dusk.bot/mcp/postgres
---

# how to connect postgres mcp with a read-only role

postgresql has no official mcp server, and crystal dba’s community server allows writes by default. [2] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/postgres#how-made)

run postgres mcp pro with `uvx postgres-mcp --access-mode=restricted` and a dedicated postgres login in `DATABASE_URI`. [30] [1] without the flag, auto-approved queries can delete rows if the role allows it. [1] [12] use postgres 15 or later and limit the role first. [1]

## at a glance

| postgres mcp pro | community made |
| --- | --- |
| who makes it [31] | crystal dba, now maintained by johann schleier-smith |
| command [30] | `uvx postgres-mcp --access-mode=restricted` |
| where it runs [31] | on your computer over stdio |
| sign-in [1] | postgres login in the connection uri |
| what you need [1] | postgres 15 or later |
| read-only switch [1] | use --access-mode=restricted and a separate role with only the grants you need |

## connect postgres mcp pro

use python 3.12 or later and install `uv` for `uvx`. [1] [6] used this server before? change `postgres-mcp` to `postgres-mcp@0.4.0` below to avoid cached versions with security flaws. [7] [5]

have your admin review `PUBLIC` grants. every login gets them, including function execution by default. [9] [12] restricted mode in 0.4.0 can still call user-defined functions whose only required argument is a row type or a type like `anyelement`. [5]

in `psql`, have your admin connect to `demo_shop` and run this once. replace the database, schema, table and columns throughout. [8] [9]

```
create role mcp_reader login;
alter role mcp_reader set default_transaction_read_only = on;
grant connect on database demo_shop to mcp_reader;
grant usage on schema public to mcp_reader;
grant select (id, status) on public.orders to mcp_reader;
```

if the reader must never call one of those functions, revoking `PUBLIC` access can break your app. first grant execution to every role that needs it. replace `app_login` and the function signature in this example. [9] [29]

```
grant execute on function public.f(public.orders) to app_login;
revoke execute on function public.f(public.orders) from public, mcp_reader;
```

transactions now start read-only for this login. [10] [11] set its password in `psql` with `\password mcp_reader` [13]

for a command running on your computer, add this line to `~/.pgpass` on macos or linux, or `%APPDATA%\postgresql\pgpass.conf` on windows. match the host, port and database in `DATABASE_URI`. [1] [14]

```
localhost:5432:demo_shop:mcp_reader:YOUR_PASSWORD
```

replace `YOUR_PASSWORD` locally. keep it out of chat and git. on macos and linux, run `chmod 0600 ~/.pgpass` [14]

**claude code**

run this in a terminal

```
claude mcp add postgres --env DATABASE_URI=postgresql://mcp_reader@localhost:5432/demo_shop -- uvx postgres-mcp --access-mode=restricted
```

swap the example values for your own.

if your old `postgres` entry runs `@modelcontextprotocol/server-postgres`, remove it first with `claude mcp remove postgres` [4] [15]

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "postgres": {
      "command": "uvx",
      "args": [
        "postgres-mcp",
        "--access-mode=restricted"
      ],
      "env": {
        "DATABASE_URI": "postgresql://mcp_reader@localhost:5432/demo_shop"
      }
    }
  }
}
```

use [claude desktop](https://dusk.bot/guides/claude-desktop-mcp-servers). publishing port `8000` for claude web gives anyone who reaches it your role’s access. [16] [1]

**codex**

run this in a terminal

```
codex mcp add postgres --env DATABASE_URI=postgresql://mcp_reader@localhost:5432/demo_shop -- uvx postgres-mcp --access-mode=restricted
```

in `~/.codex/config.toml` set `default_tools_approval_mode = "prompt"` under `[mcp_servers.postgres]` to require query approval. [17] restricted mode marks `execute_sql` read-only, so `"writes"` can skip the prompt. [18] [17]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "postgres": {
      "type": "stdio",
      "command": "uvx",
      "args": [
        "postgres-mcp",
        "--access-mode=restricted"
      ],
      "env": {
        "DATABASE_URI": "postgresql://mcp_reader@localhost:5432/demo_shop"
      }
    }
  }
}
```

grok build asks by default. expand the arrow beside `execute_sql` to see which columns the query requests. [3] [1] if enterprise policy blocks the server, ask your admin to allow the full `uvx` command under **Team Settings** → **MCP Configuration**. [3]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add postgres --env DATABASE_URI=postgresql://mcp_reader@localhost:5432/demo_shop -- uvx postgres-mcp --access-mode=restricted
```

on this computer, the command uses the password file above. leave the password out of the pasted command. [14] [19]

the server runs `select 1` when it connects. it can still list tools after a failed login. [19] [18] run the first question below and confirm `demo_shop` and `mcp_reader` before relying on the connection. [20]

see also: [supabase](https://dusk.bot/mcp/supabase), [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers)

## what it can read and change

these limits assume restricted mode and the grants above. [1] [9]

|  | read | change |
| --- | --- | --- |
| order data [1] [9] | read `id` and `status` with `execute_sql` | no inserts, updates or deletes |
| table structure [18] [27] [28] | see `id`, `status` and the table’s indexes with `get_object_details`. this login sees no constraints | no schema changes |
| query plans [1] [22] | see how postgres plans a query with `explain_query` | no changes to rows |
| indexes [1] [22] | compare hypothetical indexes with `hypopg` | no new indexes on disk |

## a safe first question

paste this into your ai app

```
can i read order status, edit it or delete orders? use postgres mcp to run only this query.

select current_database(), current_user,
  has_column_privilege('public.orders', 'status', 'select') as can_read,
  has_column_privilege('public.orders', 'status', 'update') as can_edit,
  has_table_privilege('public.orders', 'delete') as can_delete;
```

in pgadmin as `mcp_reader`, run the same sql in **Tools** → **Query Tool**. expect `demo_shop`, `mcp_reader`, `true`, `false`, `false` in **Data Output**. [20] [21]

if either write returns `true`, stop and review grants to `mcp_reader` and `PUBLIC`. [9]

## why skip the original postgres mcp server?

the mcp project archived `@modelcontextprotocol/server-postgres`. datadog found a sql injection flaw that let queries bypass its read-only transaction and run writes. [4]

## does local mean the rows stay on my machine?

the local server sends sql to postgres. your model provider receives tool results. [31] [22]

ask for counts by status when you only need totals. keep customer notes out of the grant. row text can carry [prompt injection](https://dusk.bot/glossary/prompt-injection). [22]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| the server never starts because the app can’t find `uvx` [3] [6] | the app needs `uvx` on its `PATH` or the full path to the executable. | run `which uvx` on macos or linux, or `where.exe uvx` on windows. put the full path in `command` and restart the app. |
| your app lists the tools but queries fail [18] [13] [14] | the server starts even if postgres refuses the connection. | run `psql -w -h localhost -p 5432 -U mcp_reader -d demo_shop` to connect without prompting. match the first four fields in your password file. |
| `select *` fails on `public.orders` [9] [24] | the table has columns outside your grant. | request only `select id, status from public.orders limit 1` |
| the owner sees orders but your query returns none [25] | row security can hide rows from `mcp_reader` even with a select grant. | ask the owner which select policy covers `mcp_reader`. |
| `Error validating query` after asking for a plan with `analyze` set to `true` [22] [23] | restricted mode refuses plans that run the query. | ask for `explain_query` with `analyze` set to `false`. |

## when a plain integration is simpler

need help with a join? run `\d public.orders` in `psql` and share only the relevant column types and foreign keys. [13]

## questions

### do i need postgres extensions?

ordinary queries work without them. `get_top_queries` needs `pg_stat_statements`. index simulations need `hypopg`. [1]

### how do i turn off this login?

have an admin run `alter role mcp_reader nologin;` to block new connections. [8] [10] they can end existing `mcp_reader` sessions with `pg_terminate_backend` [26]

## sources

1. [crystal dba: postgres mcp pro setup and tools](https://github.com/crystaldba/postgres-mcp), checked 29 december 2026
2. [count: postgres mcp server choices](https://count.co/ai/postgres-mcp), checked 29 december 2026
3. [grok build: mcp commands, tool approval and enterprise allowlists](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
4. [datadog security labs: read-only bypass in the reference server](https://securitylabs.datadoghq.com/articles/mcp-vulnerability-case-study-SQL-injection-in-the-postgresql-mcp-server/), checked 29 december 2026
5. [crystal dba: security fixes and remaining limits in 0.4.0](https://github.com/crystaldba/postgres-mcp/releases/tag/v0.4.0), checked 29 december 2026
6. [astral: installing uv](https://docs.astral.sh/uv/getting-started/installation/), checked 29 december 2026
7. [astral: uvx versions and caching](https://docs.astral.sh/uv/concepts/tools/), checked 29 december 2026
8. [postgresql: create role](https://www.postgresql.org/docs/current/sql-createrole.html), checked 29 december 2026
9. [postgresql: grant](https://www.postgresql.org/docs/current/sql-grant.html), checked 29 december 2026
10. [postgresql: alter role](https://www.postgresql.org/docs/current/sql-alterrole.html), checked 29 december 2026
11. [postgresql: transaction defaults](https://www.postgresql.org/docs/current/runtime-config-client.html), checked 29 december 2026
12. [postgresql: privileges](https://www.postgresql.org/docs/current/ddl-priv.html), checked 29 december 2026
13. [postgresql: psql commands and connection options](https://www.postgresql.org/docs/current/app-psql.html), checked 29 december 2026
14. [postgresql: the password file](https://www.postgresql.org/docs/current/libpq-pgpass.html), checked 29 december 2026
15. [anthropic: managing servers in claude code](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
16. [anthropic: remote and local connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
17. [openai: codex mcp tool approvals](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
18. [crystal dba: startup and sql tool permissions](https://github.com/crystaldba/postgres-mcp/blob/v0.4.0/src/postgres_mcp/server.py), checked 29 december 2026
19. [crystal dba: connection pool and startup query](https://github.com/crystaldba/postgres-mcp/blob/v0.4.0/src/postgres_mcp/sql/sql_driver.py), checked 29 december 2026
20. [postgresql: session and privilege functions](https://www.postgresql.org/docs/current/functions-info.html), checked 29 december 2026
21. [pgadmin: query tool and data output](https://www.pgadmin.org/docs/pgadmin4/latest/query_tool.html), checked 29 december 2026
22. [crystal dba: data exposure and restricted mode](https://github.com/crystaldba/postgres-mcp/blob/v0.4.0/SPEC.md), checked 29 december 2026
23. [crystal dba: restricted sql rules](https://raw.githubusercontent.com/crystaldba/postgres-mcp/v0.4.0/src/postgres_mcp/sql/safe_sql.py), checked 29 december 2026
24. [postgresql: select privileges](https://www.postgresql.org/docs/current/sql-select.html), checked 29 december 2026
25. [postgresql: row security policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html), checked 29 december 2026
26. [postgresql: ending a session](https://www.postgresql.org/docs/current/functions-admin.html), checked 29 december 2026
27. [postgresql: which table constraints a role can see](https://www.postgresql.org/docs/current/infoschema-table-constraints.html), checked 29 december 2026
28. [postgresql: which columns a role can see](https://www.postgresql.org/docs/current/infoschema-columns.html), checked 29 december 2026
29. [postgresql: revoking function execution privileges](https://www.postgresql.org/docs/current/sql-revoke.html), checked 29 december 2026
30. [claude world: restricted postgres mcp launch command](https://github.com/claude-world/claude-world-examples/blob/main/examples/mcp-setup.md), checked 29 december 2026
31. [crystal dba: local transport](https://raw.githubusercontent.com/crystaldba/postgres-mcp/v0.4.0/SPEC.md), checked 29 december 2026

## read next

- [**which databricks mcp server should i connect?** ask genie. keep table writes off.](https://dusk.bot/mcp/databricks)
- [**how to connect notion mcp and limit what it can edit** know which pages your ai can edit.](https://dusk.bot/mcp/notion)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
