---
title: "Okta MCP server setup for read-only group access"
description: "Connect Okta MCP to Claude Code, Claude, Codex or Grok Build with one read scope. Find the managed URL and see when to self-host."
url: https://dusk.bot/mcp/okta
---

# how to connect okta mcp and read group assignments

okta hosts its official managed mcp server at `https://YOUR_OKTA_DOMAIN/mcp`. [32] register an oidc app, enter its client id and sign in through okta with pkce. [2] [24]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/okta#how-made)

only workforce identity orgs qualify for early access. ask your okta account team to enable it. [1] for group assignments, start with `okta.groups.read` alone. [3]

## at a glance

| okta | official |
| --- | --- |
| who makes it [33] | okta |
| address [32] | `https://YOUR_OKTA_DOMAIN/mcp` |
| where it runs [1] | okta hosts the server in its cloud |
| sign-in [19] | openid connect with pkce |
| what you need [1] | okta workforce identity only |
| read-only switch [3] | grant only read scopes to the oidc app |
| cost [1] | direct oidc connections need no okta for ai agents license |

## connect okta

core identity requires universal directory, sso, mfa, adaptive mfa or lifecycle management. okta excludes government moderate, government high and us military orgs. [1]

your client must support mcp `2025-11-25` or `2026-07-28`. [32] enable the early access features your group tools need. for self-service features, a super admin opens **Settings** → **Features** → **Edit**, selects them and clicks **Save**. [24] [25]

skip `okta.groups.manage`. adding someone to a group can give them its apps without an okta confirmation prompt. [3] [4]

sign in with an admin role that can view groups. read-only admin works. [28] [29] the token can read every group your role covers. for a super admin, that means the whole org. [1] [30]

1. in the admin console, click your username at the top right. copy the domain for `YOUR_OKTA_DOMAIN`. [5]
2. open **Applications and Resources** → **Applications** → **Create App Integration** → **Classic experience**. choose **OIDC - OpenID Connect**. [6] for claude web and desktop, we recommend **Web Application** because anthropic hosts both connections and accepts a client secret. [8] [28] choose **Native Application** for the other clients. [2]
3. click **Next**, name the app and select **Authorization code**. enter your client’s callback under **Sign-in redirect URIs**. [2] if you need the client id first, save with a temporary loopback uri and replace it before signing in. [6] [9]
4. **Assignments** defaults to everyone. choose **Limit access to selected groups**, enter a dedicated group of authorized admins and click **Save**. [6] okta bars its built-in **Okta Administrators** group from app assignments. [4]
5. ask a super admin to click **Grant** only for `okta.groups.read` under **Okta API Scopes**. [28] [3] under **General**, confirm **Proof Key for Code Exchange (PKCE)** and copy **Client ID**. for native apps, set **Client authentication** to **None**. [2] [6]
6. for clients that reveal their callback after setup, return to **General** → **General Settings** → **Edit**. replace the temporary entry under **Sign-in redirect URIs** and click **Save**. [6]

access tokens last one hour. [28] for automatic renewal, enable **Refresh Token** under **Grant type**. [26] in codex, grok build and dusk bot (which we make), request `offline_access` as shown below. claude and claude code add it when okta advertises it. [7] [8]

**claude code**

register `http://localhost:8080/callback` in okta. the native app uses pkce, so leave out `--client-secret`. [6] [7]

run in your project’s terminal

```
claude mcp add-json okta '{"type":"http","url":"https://YOUR_OKTA_DOMAIN/mcp","oauth":{"clientId":"YOUR_CLIENT_ID","callbackPort":8080,"scopes":"okta.groups.read"}}'
```

open claude code, type `/mcp` and select okta to sign in. [7]

**claude, on the web and in the desktop app**

open the connectors page, press **+ add**, then **add custom connector**, and paste this address. under sign-in method choose **your own oauth client** and enter your client id and secret.

server address

```
https://YOUR_OKTA_DOMAIN/mcp
```

claude reaches the server from anthropic's cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.

choose **Your own OAuth client** on web and desktop. register `https://claude.ai/api/mcp/auth_callback` and enter the web app’s client id and secret. [8] [28] keep the secret out of chat and git. retire old secrets under **General** → **Client Secrets** → **Inactive**. [27]

**codex**

run in your terminal

```
codex mcp add okta --url https://YOUR_OKTA_DOMAIN/mcp --oauth-client-id YOUR_CLIENT_ID
```

before signing in, open `~/.codex/config.toml` and edit the existing `[mcp_servers.okta.oauth]` section. keep `client_id`. replace `YOUR_CALLBACK_ID` with the id codex printed after `/callback`. delete `/YOUR_CALLBACK_ID` only if codex printed none. [9]

set the same fixed port for the listener and callback

```
callback_port = 8765
callback_url = "http://127.0.0.1:8765/callback/YOUR_CALLBACK_ID"
```

copy the full updated `callback_url`, including any callback id, into okta’s **Sign-in redirect URIs**. click **Save**. [6] [9]

sign in with group read access

```
codex mcp login okta --scopes okta.groups.read
```

for refresh tokens, use `codex mcp login okta --scopes okta.groups.read,offline_access` instead. [9] [26]

**cursor (now grok build)**

for grok build desktop, register `http://localhost:8787/callback` in okta. replace `YOUR_OKTA_DOMAIN` and `YOUR_CLIENT_ID` below. the native app needs no client secret. [6] [10]

use .cursor/mcp.json for one project or ~/.cursor/mcp.json for all projects

```
{
  "mcpServers": {
    "okta": {
      "url": "https://YOUR_OKTA_DOMAIN/mcp",
      "auth": {
        "CLIENT_ID": "YOUR_CLIENT_ID",
        "scopes": ["okta.groups.read"]
      }
    }
  }
}
```

if the file already has `mcpServers`, add only the `okta` entry inside it. for refresh tokens, add `"offline_access"` to `scopes`. save and complete sign-in in your browser. [10] [26]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://YOUR_OKTA_DOMAIN/mcp
```

press **sign in** when it asks. your client id and secret go under **sign-in app**.

under **Sign-in app**, enter **Client ID** and set **Scopes** to `okta.groups.read` or `okta.groups.read offline_access` for refresh tokens. save, then register the redirect uri the editor shows before signing in. [11] [26]

look for `read_group` in your app’s tools. if `manage_group` appears, review your grants before continuing. [3]

see also: [terraform](https://dusk.bot/mcp/terraform), [grafana](https://dusk.bot/mcp/grafana)

## what it can read and change

this setup allows group reads only. your admin role limits which groups you can see. every action below also needs its matching scope. [1] [12]

|  | read | change |
| --- | --- | --- |
| groups [3] | members, assigned apps and group rules with `okta.groups.read` | add or remove members and delete groups with `okta.groups.manage` |
| users [13] | account status and enrolled factors with `okta.users.read` | reset factors, suspend users or permanently delete deactivated accounts with `okta.users.manage` |
| policies [14] | sign-on policies and rules with `okta.policies.read` | change mfa rules or delete policies with `okta.policies.manage` |
| system log [15] | sign-in events by user and time with `okta.logs.read` | no |

## a safe first question

paste this into your ai app

```
which apps does okta assign directly to the Everyone group? give up to three app names or say none. skip member details and make no changes.
```

match each name under **Directory** → **Groups** → **Everyone** → **Applications**. [4] [16]

if the names differ, verify the org domain and group. [5]

## managed or self-hosted?

direct oidc needs no local install or okta for ai agents license. the catalog route through agent gateway requires that license. [1] [18]

for a sandbox, okta also publishes an open source stdio server. enable **Device Authorization** on a native app and grant `okta.groups.read`. private cloud tenants need private key jwt instead. [19] [20]

with python 3.13+ and uv installed, add a stdio server in your client. use `uvx` as the command and `okta-mcp-server` as its argument. set `OKTA_ORG_URL`, `OKTA_CLIENT_ID` and `OKTA_SCOPES=okta.groups.read` in its environment. [20]

connect one at a time. their tools overlap. [21]

## will okta ask before deleting a user?

with mcp `2025-11-25`, the managed server skips confirmation, even for permanent deletion. [1] [13]

with `2026-07-28`, okta asks in a dialog or chat. type `cancel` to stop a chat request. [1]

the self-hosted server refuses deletions if your client can’t ask. [20]

## can i restrict lookups to one group?

**Assignments** limits who connects. `okta.groups.read` can expose other groups, their members and assigned apps within your permissions. [2] [3]

ask for a custom admin role with **View groups** limited to the groups you need. [31] keep separate oidc apps for readers and admins. [2]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| okta rejects the redirect uri [6] [9] | the callback differs from the registered address. | match the host, port and path under **General** → **Sign-in redirect URIs**. in codex, match `callback_port` to the port in `callback_url`. |
| sign-in works but `read_group` is missing [3] [12] [24] | okta hides tools outside your token scopes. your org also needs early access for the tools. | confirm early access, grant and request `okta.groups.read`, then reconnect. |
| `read_group` appears but group lookups fail [28] [29] [31] | okta can issue the scope even when your account lacks permission to view groups. | sign in with an assigned admin account that can view those groups. read-only admin works. |
| an older configuration uses `manage_group` for lookups [3] [22] | release `2026.50.1` split reads from writes. | move group lookups to `read_group` before january 31, 2027. keep write tools off. |
| okta returns `429` [1] [21] | your org hit 100 mcp requests per minute or another okta api limit. | pause and retry with one group. |

## when a plain integration is simpler

need to see who gets one app? open **Applications and Resources** → **Applications** and select it. under **Assignments** → **Filters**, choose **Groups** or **Users**. [17]

## questions

### can i use an okta api token?

no. the managed server requires oauth 2.0 and rejects api keys. [2]

### does signing in to claude through okta connect my directory?

no. enterprise-managed authorization can skip individual oauth prompts for [claude connectors](https://dusk.bot/guides/claude-connectors). directory access needs its own grants. [23] [2]

## sources

1. [okta: managed mcp server eligibility and confirmations](https://help.okta.com/mcp/en-us/content/topics/mcpserver/mcpserver.htm), checked 29 december 2026
2. [okta: create an oidc app with pkce](https://help.okta.com/mcp/en-us/content/topics/mcpserver/oidc-pkce-browser-based.htm), checked 29 december 2026
3. [okta: managed mcp group tools and scopes](https://help.okta.com/mcp/en-us/content/topics/mcpserver/group-management.htm), checked 29 december 2026
4. [okta: groups and application access](https://help.okta.com/oie/en-us/content/topics/users-groups-profiles/usgp-about-groups.htm), checked 29 december 2026
5. [okta: find your org domain](https://developer.okta.com/docs/guides/find-your-domain/main/), checked 29 december 2026
6. [okta: oidc app settings and default assignments](https://help.okta.com/oie/en-us/content/topics/apps/apps_app_integration_wizard_oidc.htm), checked 29 december 2026
7. [anthropic: claude code oauth client id, callback port and scopes](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
8. [anthropic: custom connectors and oauth registration](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
9. [openai: codex oauth clients, callbacks and scopes](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
10. [grok build: static oauth credentials and redirects](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
11. [duskbotai: custom mcp servers with registered apps](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
12. [okta: scope-based tool loading](https://help.okta.com/mcp/en-us/content/topics/mcpserver/scope-based-tool-loading.htm), checked 29 december 2026
13. [okta: managed mcp user management](https://help.okta.com/mcp/en-us/content/topics/mcpserver/user-management.htm), checked 29 december 2026
14. [okta: managed mcp policy management](https://help.okta.com/mcp/en-us/content/topics/mcpserver/policy-management.htm), checked 29 december 2026
15. [okta: managed mcp system log queries](https://help.okta.com/mcp/en-us/content/topics/mcpserver/system-log-management.htm), checked 29 december 2026
16. [airtable: finding the applications tab on an okta group](https://support.airtable.com/articles/1437991116-managing-users-via-idp-sync), checked 29 december 2026
17. [okta: view app assignments by group or user](https://help.okta.com/oie/en-us/content/Topics/apps/apps-manage-assignments.htm), checked 29 december 2026
18. [okta: direct connections and agent gateway licensing](https://help.okta.com/mcp/en-us/content/topics/mcpserver/get-started.htm), checked 29 december 2026
19. [okta: compare managed and self-hosted deployments](https://developer.okta.com/docs/guides/okta-open-source-mcp-server/main/), checked 29 december 2026
20. [okta: self-hosted server installation, scopes and confirmations](https://github.com/okta/okta-mcp-server), checked 29 december 2026
21. [okta: managed mcp best practices](https://help.okta.com/mcp/en-us/content/topics/mcpserver/best-practices.htm), checked 29 december 2026
22. [okta: december 2026 tool changes and migration deadline](https://help.okta.com/mcp/en-us/content/topics/releasenotes/mcpserver/versions/release-mcp-2026-50-1.htm), checked 29 december 2026
23. [anthropic: enterprise-managed connector authorization through okta](https://claude.com/resources/articles/enterprise-managed-auth), checked 29 december 2026
24. [okta: early access and protocol prerequisites](https://help.okta.com/mcp/en-us/content/topics/mcpserver/oidc-app-setup.htm), checked 29 december 2026
25. [okta: enable self-service early access features](https://help.okta.com/oie/en-us/content/Topics/security/manage-ea-and-beta-features.htm), checked 29 december 2026
26. [okta: refresh token grants and offline access](https://developer.okta.com/docs/guides/refresh-tokens/main/), checked 29 december 2026
27. [okta: manage and retire oidc client secrets](https://help.okta.com/oie/en-us/content/topics/apps/oauth-client-cred-mgmt.htm), checked 29 december 2026
28. [okta: oauth app types, admin permissions and silent downscoping](https://developer.okta.com/docs/guides/implement-oauth-for-okta/main/), checked 29 december 2026
29. [okta: read-only administrator permissions](https://help.okta.com/en-us/content/topics/security/administrators-read-only-admin.htm), checked 29 december 2026
30. [okta: super administrator access](https://help.okta.com/oie/en-us/content/topics/security/administrators-super-admin.htm), checked 29 december 2026
31. [okta: custom administrator permissions for viewing groups](https://help.okta.com/en-us/Content/Topics/Security/custom-admin-role/about-role-permissions.htm), checked 29 december 2026
32. [okta: mcp client configuration](https://help.okta.com/mcp/en-us/content/topics/mcpserver/mcp-client-configuration-overview.htm), checked 29 december 2026
33. [okta: managed mcp server release announcement](https://help.okta.com/mcp/en-us/content/topics/releasenotes/mcpserver/versions/release-mcp-2026-08-2.htm), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to connect splunk mcp with an encrypted token** see what fired without opening the logs.](https://dusk.bot/mcp/splunk)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
