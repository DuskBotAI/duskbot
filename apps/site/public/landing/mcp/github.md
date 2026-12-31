---
title: "GitHub MCP server setup and read-only permissions"
description: "Connect GitHub MCP to Claude Code, Claude, Codex or Grok Build. Choose a fine-grained token, limit access to one repo and read a pull request safely."
url: https://dusk.bot/mcp/github
---

# how to connect github mcp to one repo

github runs its official mcp server at `https://api.githubcopilot.com/mcp/` on every github plan. [2] [21]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/github#how-made)

sign in with a fine-grained personal access token (pat). [5] [6] the default tools can merge pull requests and delete files if your token allows it. [1] repo deletion requires admin access and **Administration** write on your token. organization policy can still block it. [10]

## at a glance

| github | official |
| --- | --- |
| who makes it [26] | github |
| address [2] | `https://api.githubcopilot.com/mcp/` |
| where it runs [1] | github hosts the remote server |
| sign-in [15] | personal access token, or oauth through an app registered with github |
| what you need [21] | enterprise managed users need an enterprise admin to enable personal access tokens |
| read-only switch [2] | append /readonly to the server path to remove write tools |
| cost [21] | available on every github plan |

## connect github

reviewing a pull request? replace the address below with `https://api.githubcopilot.com/mcp/x/pull_requests/readonly` for read-only pr tools. [2]

on claude team or enterprise, only owners and enterprise roles with **Manage access to Libraries** can add connectors. everyone using one shares its api key’s access. limit a dedicated account’s read-only token to repos everyone may see. use claude code for personal access. [7] [19]

if your organization requires sso, sign in before creating the token. [15]

1. in github, click your profile picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**. [3]
2. name it and set an expiration. keep public repositories only for the example. [3]
3. private repo? choose its **Resource owner**. under **Repository access**, pick **Only select repositories** and select that repo. [3]
4. under **Permissions**, give **Pull requests** read-only access for that private repo. click **Generate token**. [3] [4] your organization may require approval. [3]

the token acts as you. keep it out of chat and git. revoke it under **Fine-grained tokens** with **Delete**. [3] [6]

**claude code**

in bash or zsh, run `export GITHUB_PAT_TOKEN='YOUR_GITHUB_PAT'` first. in windows powershell, run `$env:GITHUB_PAT_TOKEN = 'YOUR_GITHUB_PAT'` instead. replace `YOUR_GITHUB_PAT` with your token and use the matching command below. [19]

your shell fills in the token. claude code saves the full header, including the token, in plain text in `~/.claude.json` [5] [19]

avoid `--scope project` because it writes the token to your repo’s `.mcp.json` [5]

bash or zsh in your project’s terminal

```
claude mcp add --transport http github https://api.githubcopilot.com/mcp/ --header "Authorization: Bearer $GITHUB_PAT_TOKEN"
```

windows powershell in your project’s terminal

```
claude mcp add github --transport http https://api.githubcopilot.com/mcp/ --header "Authorization: Bearer $env:GITHUB_PAT_TOKEN"
```

restart claude code. run `/mcp` and look for the checkmark beside `github` [5] [19]

github recommends `add-json` from version 2.1.1. anthropic also lists the http command above. [5] [19]

**claude, on the web and in the desktop app**

open the connectors page, press **+ add**, then **add custom connector**, and paste this address. under sign-in method choose **api key**, and send it as **Authorization: Bearer**.

server address

```
https://api.githubcopilot.com/mcp/
```

claude reaches the server from anthropic's cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.

skip the built-in github integration for prs and try a [custom connector](https://dusk.bot/guides/claude-connectors). [18] neither maker confirms the bearer token route for github in claude. github recommends local docker on desktop because remote oauth needs a registered app. [7] [19]

**codex**

run this in a terminal

```
codex mcp add github --url https://api.githubcopilot.com/mcp/ --bearer-token-env-var GITHUB_PAT_TOKEN
```

make `GITHUB_PAT_TOKEN` available to the process that starts codex. bearer authentication skips browser login. [6] [16]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "github": {
      "url": "https://api.githubcopilot.com/mcp/",
      "headers": {
        "Authorization": "Bearer ${env:GITHUB_PAT_TOKEN}"
      }
    }
  }
}
```

remote http needs cursor 0.48.0 or later. set `GITHUB_PAT_TOKEN` in the environment grok build starts from, then restart it so it can fill in the header. [8] [9]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

server address

```
https://api.githubcopilot.com/mcp/
```

under **edit details**, add a header called `Authorization` whose value is `Bearer` and your key.

for read-only prs, look for `pull_request_read` in github’s tools and confirm `merge_pull_request` is absent. [1] [13]

see also: [playwright](https://dusk.bot/mcp/playwright), [sentry](https://dusk.bot/mcp/sentry)

## what it can read and change

github’s api rejects writes your token lacks permission for. [14] [15]

|  | read | change |
| --- | --- | --- |
| pull requests [1] | read diffs, changed files and review threads | open a draft, request a review or merge |
| issues [1] | find comments and sub-issues | assign, label or close an issue |
| files [1] | read contents and line history | commit an edit or delete a file |
| repositories [1] [10] | search repos and inspect branches and commits | create, fork or delete a repo |

you have 90 days to restore a repo. other repos in its fork network block self-service recovery. only paid plans can request github support’s help. only org owners can restore org repos. team permissions don’t return. [11]

## a safe first question

paste this into your ai app

```
use only github mcp to read pull request #4148 in github/github-mcp-server. which file changed? return its path, lines added and lines deleted. make no changes.
```

open **Files changed** on that pull request. expect `README.md` with zero additions and one deletion. [12]

if different, confirm the repo and pr number. public reads don't prove private access. [3]

## how do i read both issues and pull requests?

use `https://api.githubcopilot.com/mcp/readonly` for all five default toolsets without writes or extra headers. [2] [13]

for issues and prs alone, keep `Authorization` at the base address and add both headers. [13]

```
X-MCP-Toolsets: issues,pull_requests
X-MCP-Readonly: true
```

- claude code: if you already added github, run `claude mcp remove github` first, then append `--header "X-MCP-Toolsets: issues,pull_requests" --header "X-MCP-Readonly: true"` to the setup command. [5]
- codex: under `[mcp_servers.github]` in `~/.codex/config.toml` add `http_headers = { "X-MCP-Toolsets" = "issues,pull_requests", "X-MCP-Readonly" = "true" }` [16]
- claude: remove the existing connector first. when you add it again, use **Other options** → **Add extra header** for each. on team or enterprise, ask an owner to do this in **Organization settings** → **Connectors**. [7]
- grok build: add both to `headers` in `mcp.json` alongside `Authorization` [9]

for private issues, grant **Issues** read access too. [20]

## why can i see a merge tool with a read-only token?

github can't filter tools by fine-grained token permissions. the api enforces them on each call. [14]

the `/readonly` suffix removes write tools even when you request them by name. [13]

## will the app ask before posting a comment?

grok build asks by default. [9] claude code 2.1.283 and later defaults to auto mode in interactive terminal and vs code sessions. a second model can approve actions for you. [22] codex’s default, `auto`, prompts for some tools and lets others through. [23] [24]

in claude, **Allow always** skips future prompts for that tool. **Research** can run connector tools without further approval. use a `/readonly` address first. [7]

`X-MCP-Lockdown: true` filters public contributions from people without push access to reduce [prompt injection](https://dusk.bot/glossary/prompt-injection) risk. it’s a best-effort filter. other tools can still retrieve hidden content. lockdown leaves token permissions unchanged, so keep your token read-only. [13]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| github returns `401 Unauthorized` [5] [6] [7] [9] | the token may have expired or github may have revoked it. | replace `GITHUB_PAT_TOKEN` and restart codex or grok build. for claude code, run `claude mcp remove github` and repeat setup with the new token. in claude, remove and re-add the connector. |
| public prs work but the company repo is missing [3] | a `pending` token can only read public resources. | confirm the owner and repo under **Fine-grained tokens**. ask an organization admin to approve the request. |
| claude opens an oauth flow that won't finish [1] [7] [19] | github requires a registered app for remote oauth. | try re-adding the connector with **API key** → **Authorization: Bearer**. paste the token alone. neither maker confirms this route for github. if it fails, use claude code or github’s local docker setup on desktop. |
| github connects but workflow runs are missing [2] [13] [25] | the default toolsets leave out github actions. the actions address serves only that toolset. | keep your existing server. add `https://api.githubcopilot.com/mcp/x/actions/readonly` as a second server named `github-actions`. grant the token **Actions** read access for private repos. |
| the server stops connecting after you narrow the tools [1] [13] | an unknown name in `X-MCP-Tools` prevents startup. | put `pull_request_read` in `X-MCP-Tools` and groups like `pull_requests` in `X-MCP-Toolsets`. |

see also: [github status](https://dusk.bot/status/github)

## when a plain integration is simpler

already signed in with `gh`? run `gh pr diff --name-only` in your checkout to list files on the current branch’s pr. drop `--name-only` to read the patch. [17]

## questions

### do i need a paid copilot seat?

no. github free covers pr reads. copilot cloud agent tools need a paid copilot license. [21]

### does claude’s built-in github integration read pull requests?

no. **Add from GitHub** syncs branch files. claude skips pull requests and commit history. [18]

### which address works for github enterprise?

enterprise cloud with data residency uses `https://copilot-api.YOUR_SUBDOMAIN.ghe.com/mcp` as its endpoint. github enterprise server requires the local server with `GITHUB_HOST` pointing to your instance’s https address. [1]

## sources

1. [github: official mcp server and tool reference](https://github.com/github/github-mcp-server), checked 29 december 2026
2. [github: remote addresses, toolsets and headers](https://github.com/github/github-mcp-server/blob/main/docs/remote-server.md), checked 29 december 2026
3. [github: creating and limiting personal access tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens), checked 29 december 2026
4. [github: pull request api permissions](https://docs.github.com/en/rest/pulls/pulls), checked 29 december 2026
5. [anthropic: github authentication in claude code](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
6. [github: installing the mcp server in codex](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-codex.md), checked 29 december 2026
7. [anthropic: custom connectors and shared api keys](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
8. [github: remote setup in cursor](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-cursor.md), checked 29 december 2026
9. [grok build: mcp headers and tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
10. [github: permissions to delete a repository](https://docs.github.com/en/rest/repos/repos#delete-a-repository), checked 29 december 2026
11. [github: restoring a deleted repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/restoring-a-deleted-repository), checked 29 december 2026
12. [github: files changed in pull request 4148](https://github.com/github/github-mcp-server/pull/4148/files), checked 29 december 2026
13. [github: server configuration and lockdown mode](https://github.com/github/github-mcp-server/blob/main/docs/server-configuration.md), checked 29 december 2026
14. [github: token permissions and tool visibility](https://github.com/github/github-mcp-server/blob/main/docs/scope-filtering.md), checked 29 december 2026
15. [github: mcp authorization and access policies](https://github.com/github/github-mcp-server/blob/main/docs/policies-and-governance.md), checked 29 december 2026
16. [openai: codex mcp authentication and configuration](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
17. [github cli: viewing a pull request diff](https://cli.github.com/manual/gh_pr_diff), checked 29 december 2026
18. [anthropic: github integration and branch sync](https://support.claude.com/en/articles/10167454-use-the-github-integration), checked 29 december 2026
19. [github: claude code and desktop installation](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-claude.md), checked 29 december 2026
20. [github: issue api permissions](https://docs.github.com/en/rest/issues/issues), checked 29 december 2026
21. [github: mcp server plans and feature licenses](https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/set-up-the-github-mcp-server), checked 29 december 2026
22. [anthropic: claude code permission modes and defaults](https://code.claude.com/docs/en/permission-modes.md), checked 29 december 2026
23. [openai: codex mcp approval modes](https://github.com/openai/codex/blob/main/codex-rs/config/src/mcp_types.rs), checked 29 december 2026
24. [openai: codex mcp tool approval logic](https://github.com/openai/codex/blob/main/codex-rs/core/src/mcp_tool_call.rs), checked 29 december 2026
25. [github: workflow run api permissions](https://docs.github.com/en/rest/actions/workflow-runs), checked 29 december 2026
26. [github: model context protocol](https://docs.github.com/en/copilot/concepts/customizations/mcp), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how do i use claude with github?** the review came before the fix.](https://dusk.bot/integrations/github)
- [**when should i use ultrareview in claude code?** save the cloud review for the bigger change.](https://dusk.bot/guides/claude-code-ultrareview)
- [**which codex auto review do you need?** one reviews actions. the other reads code.](https://dusk.bot/guides/codex-auto-review)
- [**see which github pull requests still need your review** the reviews that still have your name on them.](https://dusk.bot/routines/github-pr-review-reminder)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
