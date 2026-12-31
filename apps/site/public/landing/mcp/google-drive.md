---
title: "Google Drive MCP server setup and sharing permissions"
description: "Connect Google Drive MCP to Claude, Claude Code, Codex or Grok Build. Limit access, see which files it reads and find out who can open a link."
url: https://dusk.bot/mcp/google-drive
---

# how to connect google drive mcp with read-only access

google runs the official google drive mcp server at `https://drivemcp.googleapis.com/mcp/v1`. [19]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/google-drive#how-made)

register an oauth client in google cloud, then sign in with google. [26] your drive role still applies. with write access, the app can edit private files without asking. google normally asks before sharing and always asks before moving files to trash. [1] [2]

## at a glance

| google drive | official |
| --- | --- |
| who makes it [19] | google |
| address [19] | `https://drivemcp.googleapis.com/mcp/v1` |
| where it runs [28] | google hosts the remote server |
| sign-in [26] | google oauth 2.0 with a client id and secret you register first |
| what you need [28] | a google cloud project with an ai-agent oauth client |
| read-only switch [29] | grant only drive.readonly to view and download files across your drive |
| cost [24] | standard tier includes 5,000 free drive mcp requests per day per project |

## connect google drive

choose your access before signing in.

- **names and sharing**: where your app accepts scopes, replace `drive.readonly` below with `drive.metadata.readonly`. [3] [4] metadata and search results can include text snippets. ask the app to set `excludeContentSnippets=true` on both calls. [3] [22]
- **file contents**: grant only `https://www.googleapis.com/auth/drive.readonly` to view and download all your drive files. leave both `drive` and `drive.file` unchecked. the first allows changes across your drive, the second on files the app creates or you open with it. [4] [5]

for your account alone, open [personal mode](https://console.cloud.google.com/auth/overview/personal?apis=ws,wsmcp,tasksmcp&clientType=web&isAgent=true). choose a project, name your **Web application** and keep **Use this client for an AI-powered agent** on. under **Authorized redirect URIs** → **+ Add URI**, enter the callback from your app’s instructions. [1]

accept the policy and click **Continue**. save the client id and secret privately, outside chat and git. personal mode enables core workspace services. for drive alone or multiple users, follow [google’s manual setup](https://developers.google.com/workspace/drive/api/guides/configure-mcp-server#enable-apis). [1] [6]

web clients default to online access. where you can set scopes, `offline_access` lets your app renew access without asking every hour. omit it if you prefer to sign in again. [1]

**claude code**

register `http://localhost:8080/callback` in google cloud. replace `YOUR_CLIENT_ID` below. enter the secret at the masked prompt. [8]

run in your terminal

```
claude mcp add-json drive '{"type":"http","url":"https://drivemcp.googleapis.com/mcp/v1","oauth":{"clientId":"YOUR_CLIENT_ID","callbackPort":8080,"scopes":"https://www.googleapis.com/auth/drive.readonly offline_access"}}' --client-secret
```

sign in with google

```
claude mcp login drive
```

already connected through claude.ai? look in `/mcp` first. [8]

**claude, on the web and in the desktop app**

register `https://claude.ai/api/mcp/auth_callback` in google cloud. open **Connectors** → **+ Add** → **Add custom connector**. [1] [9]

on team and enterprise, an owner adds it under **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. [9]

paste as the remote server url

```
https://drivemcp.googleapis.com/mcp/v1
```

click **Continue**. choose **OAuth** → **Your own OAuth client**. enter the id and secret. click **Add**, then **Connect**. claude requests the permissions the server advertises. [9]

on google’s consent screen, keep only permission to view and download all your drive files (`drive.readonly`). uncheck both `drive` and `drive.file` for read-only access. [4] [5]

google’s sign-in server doesn’t list `offline_access`, so claude won’t request it automatically. [25] [9] expect to reconnect about every hour without a refresh token. [1]

google lists pro, max, team and enterprise for this server. anthropic allows one custom connector on free but doesn’t confirm drive mcp there. [1] [9]

**codex**

register `http://127.0.0.1:5555/callback` in google cloud. replace both credentials locally. codex stores the secret in this file. [10]

add to your private ~/.codex/config.toml

```
[mcp_servers.drive]
url = "https://drivemcp.googleapis.com/mcp/v1"
scopes = ["https://www.googleapis.com/auth/drive.readonly", "offline_access"]

[mcp_servers.drive.oauth]
client_id = "YOUR_CLIENT_ID"
client_secret = "YOUR_CLIENT_SECRET"
callback_url = "http://127.0.0.1:5555/callback"
callback_port = 5555
```

sign in from your terminal

```
codex mcp login drive
```

**cursor (now grok build)**

for grok build desktop, register `http://localhost:8787/callback` in google cloud. set `DRIVE_CLIENT_ID` and `DRIVE_CLIENT_SECRET` in your environment. [11]

merge into .cursor/mcp.json for this project

```
{
  "mcpServers": {
    "drive": {
      "url": "https://drivemcp.googleapis.com/mcp/v1",
      "auth": {
        "CLIENT_ID": "${env:DRIVE_CLIENT_ID}",
        "CLIENT_SECRET": "${env:DRIVE_CLIENT_SECRET}",
        "scopes": ["https://www.googleapis.com/auth/drive.readonly", "offline_access"]
      }
    }
  }
}
```

save and complete browser sign-in. use `~/.cursor/mcp.json` for every project. [11]

**dusk bot, which we make**

first, limit access under each bot’s **Tools** → **Access** → **MCP servers**. existing bots inherit all enabled global servers by default. [12]

open **Connect apps** → **MCP servers** → **Add server**. [12]

paste the server url

```
https://drivemcp.googleapis.com/mcp/v1
```

click **Add**, then open **Edit details** on the saved server. [12]

under **Sign-in app**, enter the id and secret. set **Scopes** to `https://www.googleapis.com/auth/drive.readonly offline_access` and save. [12]

copy the redirect uri the editor shows. add it under **Google Auth Platform** → **Clients** → your client → **Authorized redirect URIs**. return and click **Sign in** if it appears. [6] [12]

connected without **Sign in**? ask the first question below. a tool call that returns `401` with sign-in details also reveals **Sign in**. otherwise see the `401` or `403` fix below. [12] [18]

open a google doc you own. choose **Share** → **Copy link**. paste the link above the first question below. leave sharing unchanged. [7]

see also: [sharepoint](https://dusk.bot/mcp/sharepoint), [gmail](https://dusk.bot/mcp/gmail), [find file in google drive](https://dusk.bot/integrations/google-drive/find-file), [move a file in google drive](https://dusk.bot/integrations/google-drive/move-file)

## what it can read and change

google lets personal accounts read without another confirmation. work accounts may need approval for outside files. the changes below require write access. [2] [4]

|  | read | change |
| --- | --- | --- |
| files and folders [1] [20] [22] | find files by title or folder | create, copy, rename, move or trash files |
| sharing [15] [23] | list who has access and their roles | invite a person or group, or let anyone with the link in |
| comments [1] [14] | read threads in docs, sheets and slides | reply or resolve a thread |
| versions [1] [21] | list earlier revisions | replace the contents of an uploaded non-google-format file, including text files |

`trash_file` leaves the file in **Trash**. right-click it there and choose **Restore** within 30 days. [27] [13]

## a safe first question

paste this into your ai app

```
for the google drive link above, call only get_file_metadata with includeRichMetadata=true and excludeContentSnippets=true. return the title and visibility code. can anyone with the link open it without signing in? change nothing.
```

compare **Share** → **General access**. `UNLISTED` means **Anyone with the link**. `PUBLIC` also opens without sign-in. `PRIVATE` means **Restricted**, even when named people have access. [3] [7]

`PUBLIC_TO_DOMAIN` covers the owner’s domain. `UNLISTED_TO_DOMAIN` also requires the link. neither grants anonymous access. [3]

if the title differs, compare the file id in the link.

## which files can google drive mcp read?

`read_file_content` reads google docs, sheets and slides, pdf, doc, docx, xlsx, pptx, opendocument text, spreadsheets and presentations, png, jpeg and `text/*` files. [14]

video needs a transcript. very large files can return partial text. set `includeComments=true` to get comments inline with the text (docs, sheets and slides only). [14]

## can i turn an editor into a viewer?

`share_file` can raise an existing role. asking it to grant `reader` leaves an editor’s rights intact. [15]

open **Share** in drive and change their role there. if they inherit edit access from a folder, change the folder permissions or move the file into a private folder. [7]

watch for [prompt injection](https://dusk.bot/glossary/prompt-injection) in shared documents. before approving a share, compare the recipient and role with your request. [1]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| sign-in stalls during automatic registration [9] [18] | google requires a registered oauth client. | enter your google cloud client id and secret. in claude, select **Your own OAuth client**. |
| the tools appear but the first call returns `401`, `403` or `invalid token` [1] [18] | google lists tools before sign-in. your client may also lack the agent setting. | finish oauth. verify the scopes and enable **Google Drive API** and **Drive MCP API**. under **Google Auth Platform** → **Clients**, select **Use this client for an AI-powered agent**. |
| `redirect_uri_mismatch` [6] [10] | the callback differs from the one google expects. | match the host, port and full path in **Authorized redirect URIs**, including any suffix codex adds. |
| google asks you to sign in again every hour [1] [9] | your web client may lack a refresh token. | in claude, reconnect when prompted. where your app lets you set scopes, request `offline_access` alongside your drive scope or use `access_type=offline`. if you already granted access, remove the app in [google account connections](https://myaccount.google.com/connections) and sign in again. |
| `MissingRequiredClientCapability` [2] [19] | google needs an approval form your app cannot show. | use `https://drivemcp.googleapis.com/mcp/v1self` for limited results. it still includes write tools. handle sharing in drive. |

see also: [when google drive last had trouble](https://dusk.bot/status/google-drive)

## when a plain integration is simpler

already using google drive in [claude’s connectors](https://dusk.bot/guides/claude-connectors)? for one document, click **+** → **Add from Google Drive** and paste its link. [16]

## questions

### can i change one spreadsheet cell?

add google’s separate sheets mcp server at `https://sheetsmcp.googleapis.com/mcp/v1` and sign in with write access. `update_values` accepts a range such as `B4`. grant `drive.file` for files the app can edit or `spreadsheets` for broader access. [17] [18]

### how do i undo an always allow decision?

open [workspace studio settings](https://studio.workspace.google.com/settings) → **Permissions** → **Non-Google**. click **Remove** beside the rule. [2]

revoking access in [google account connections](https://myaccount.google.com/connections) blocks the app. saved approvals can survive for 90 days. [2]

### when does google charge for drive mcp?

standard includes 5,000 free requests per project each day. the quota resets at midnight pacific time. on the scaled tier, google starts charging from the first successful request on april 1, 2027. [24]

## sources

1. [google: configure the drive mcp server](https://developers.google.com/workspace/drive/api/guides/configure-mcp-server), checked 29 december 2026
2. [google: workspace mcp approvals and saved permissions](https://developers.google.com/workspace/guides/mcp-elicitation), checked 29 december 2026
3. [google: file metadata, snippets and link visibility](https://developers.google.com/workspace/drive/api/reference/mcp/tools_list/get_file_metadata), checked 29 december 2026
4. [google: choose drive api scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), checked 29 december 2026
5. [google: choosing individual oauth permissions](https://developers.google.com/identity/protocols/oauth2/resources/granular-permissions), checked 29 december 2026
6. [google: manage oauth clients and redirect uris](https://support.google.com/cloud/answer/15549257?hl=en), checked 29 december 2026
7. [google: share and manage access to drive files and folders](https://support.google.com/drive/answer/7166529?hl=en), checked 29 december 2026
8. [anthropic: claude code mcp credentials and callbacks](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
9. [anthropic: custom connectors using remote mcp](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
10. [openai: codex mcp oauth registration and scopes](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
11. [grok build: static oauth credentials and desktop callback](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
12. [duskbotai: custom mcp servers and registered sign-in apps](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
13. [google: restore files from drive trash](https://support.google.com/drive/answer/1716222?hl=en), checked 29 december 2026
14. [google: supported file types and comment retrieval](https://developers.google.com/workspace/drive/api/reference/mcp/tools_list/read_file_content), checked 29 december 2026
15. [google: share files and raise access levels](https://developers.google.com/workspace/drive/api/reference/mcp/tools_list/share_file), checked 29 december 2026
16. [anthropic: google workspace connectors](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors), checked 29 december 2026
17. [google: update spreadsheet values through sheets mcp](https://developers.google.com/workspace/sheets/api/reference/mcp/tools_list/update_values), checked 29 december 2026
18. [google: workspace mcp authentication and troubleshooting](https://developers.google.com/workspace/guides/configure-mcp-servers), checked 29 december 2026
19. [google: drive mcp toolsets by endpoint](https://developers.google.com/workspace/drive/api/reference/mcp), checked 29 december 2026
20. [google: rename and move drive files](https://developers.google.com/workspace/drive/api/reference/mcp/tools_list/update_file), checked 29 december 2026
21. [google: upload a file revision](https://developers.google.com/workspace/drive/api/reference/mcp/tools_list/upload_file_revision), checked 29 december 2026
22. [google: search drive files and folders](https://developers.google.com/workspace/drive/api/reference/mcp/tools_list/search_files), checked 29 december 2026
23. [google: list file permissions](https://developers.google.com/workspace/drive/api/reference/mcp/tools_list/get_file_permissions), checked 29 december 2026
24. [google: drive mcp usage limits and billing dates](https://developers.google.com/workspace/drive/api/guides/quotas), checked 29 december 2026
25. [google: sign-in server supported scopes](https://accounts.google.com/.well-known/openid-configuration), checked 29 december 2026
26. [google: workspace mcp client registration](https://developers.google.com/workspace/guides/configure-mcp-servers.md.txt), checked 29 december 2026
27. [google: trash a drive file](https://developers.google.com/workspace/drive/api/reference/mcp/tools_list/trash_file), checked 29 december 2026
28. [google: remote drive mcp server](https://developers.google.com/workspace/drive/api/guides/configure-mcp-server.md.txt), checked 29 december 2026
29. [google: drive read-only scope](https://developers.google.com/workspace/drive/api/guides/api-specific-auth.md.txt), checked 29 december 2026

## read next

- [**how do i connect google drive to claude?** ask for the current copy in drive.](https://dusk.bot/integrations/google-drive)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
