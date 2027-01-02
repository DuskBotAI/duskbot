---
title: "Best MCP servers for Claude Code by task, with commands"
description: "Compare seven MCP servers for Claude Code by task, sign-in and write access. Copy the setup commands or use a tool you already have."
url: https://dusk.bot/guides/best-mcp-servers-for-claude-code
---

# which mcp servers should i add to claude code?

pick github for pull request reviews or sentry for errors you can’t reproduce locally. [1] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/best-mcp-servers-for-claude-code#how-made)

use context7 for library docs by version and playwright for browser bugs that take several clicks to reproduce. [3] [4] if `gh` already fetches the review comments you need, skip github mcp. [5] every connected server takes up some context. [6]

## which mcp server fits the job?

start with the app you keep copying information from. an [mcp server](https://dusk.bot/guides/what-is-mcp) gives claude code tools to reach that app directly. [6]

we chose servers from the makers of the tools, each with claude code setup instructions and one job here. we read the makers’ guides on 29 december 2026. we didn’t test the servers.

| server | use it for | sign-in and what it can change | skip it when |
| --- | --- | --- | --- |
| github [1] [5] [7] | reading a pull request alongside its issues and review comments | a personal access token. write permissions can let claude open issues and pull requests | your signed-in `gh` already gets the review details |
| sentry [2] [11] | finding errors in a running app | browser sign-in. the `Triage Issues` permission lets claude post comments | you already have the error and can reproduce it locally |
| upstash’s context7 [3] [12] | looking up an api for the library version your project uses | browser sign-in or an api key. the standard tools look up libraries and read docs | you have the relevant example or already use the `ctx7` command line |
| microsoft’s playwright [4] [6] | following a bug through several pages in the same browser session | no server account. claude can click buttons and fill forms on sites it opens | a repeatable browser test already covers the steps |
| figma [13] | building a component from a particular frame or layer | figma account. the remote server can also create design files and put your running app on the canvas | the figma plugin already gives you the server |
| supabase [15] | reading the tables and migrations in a development database | browser sign-in. use read-only sql. a broader connection can apply migrations and deploy functions | the migration files answer your question |
| linear [10] | reading the steps and discussion in a bug report | browser sign-in. the standard address allows issue and comment updates. the read-only address omits write tools | the report already contains everything claude needs |

see also: [best mcp servers](https://dusk.bot/guides/best-mcp-servers)

## do i need github mcp if i already use gh?

**keep `gh` if you need the comments on your current pull request.** claude code can use the github command line once you’ve signed in. [5]

to read those comments and reviews yourself, run this in a terminal in your repository. [8]

```
gh pr view --comments
```

github mcp earns its place if you want claude to follow an issue into a pull request and read the changed files. [1]

in github, open your profile picture → `Settings` → `Developer settings` → `Personal access tokens` → `Fine-grained tokens` → `Generate new token`. choose `Only select repositories` and grant the read permissions you need. [9]

keep the token out of git. make it available to claude code in the `GITHUB_MCP_PAT` environment variable. in bash or zsh, keep the single quotes so the shell leaves the variable reference intact. [1] [7]

```
claude mcp add --transport http github https://api.githubcopilot.com/mcp/ --header 'Authorization: Bearer ${GITHUB_MCP_PAT}'
```

run the add commands in this guide from your project folder in a terminal. by default, the server stays private to you in that project. the [claude code mcp setup guide](https://dusk.bot/guides/claude-code-mcp-servers) covers sharing it or using it across projects. [6]

see also: [codex app server](https://dusk.bot/guides/codex-app-server)

## should i connect linear or sentry for a bug report?

**choose linear for the steps someone took. choose sentry for the error your app recorded.** a report that says the sign-in button stopped working gives you a different starting point from an error in the sign-in handler. [10] [2]

start with linear’s read-only address. the usual address ends in `/mcp` and allows writes by default. [10] run this in your terminal.

```
claude mcp add --transport http linear-server https://mcp.linear.app/mcp/readonly
```

for sentry, replace the two names in braces with your organization and project slugs. this limits the connection to that project and hides tools for finding other projects. [2]

```
claude mcp add --transport http sentry https://mcp.sentry.dev/mcp/{organizationSlug}/{projectSlug}
```

start claude code and type this at its prompt. [6]

```
/mcp
```

select `sentry` or `linear-server`, press Enter and choose `Authenticate`. finish in your browser. [6] [10] for sentry, select `Inspect Issues & Events` to read issues. leave `Triage Issues` off if you don’t want claude commenting on them. [11]

## which mcp server gets docs for my library version?

**use context7 and name the version your project uses.** without a version, you get the latest docs. if context7 lacks an exact match, it can return the closest version it has. [3]

for browser sign-in, use upstash’s address ending in `/oauth`. run this in your terminal, then open `/mcp` in claude code to sign in. [12] [7]

```
claude mcp add --transport http context7 https://mcp.context7.com/mcp/oauth
```

if you know the library’s context7 id, include it to skip the search for the right package. [3] for example, type this at the claude code prompt.

```
use context7 with /vercel/next.js to look up middleware in version 15.4.3. tell me which version the example covers before suggesting an edit.
```

if you already use upstash’s `ctx7` command line with its skill, you can fetch library docs without adding the server. [3]

## should i use figma or playwright for a broken layout?

**use figma to get the intended design. use playwright to find the click that breaks it.** for example, a form might match the design until it displays a validation error. [13] [4]

**figma.** the [figma plugin for claude code](https://dusk.bot/guides/claude-code-plugins) includes the server and figma’s skills. if you only want the remote server, run this in your terminal. you don’t need the figma desktop app. [13]

```
claude mcp add --transport http figma https://mcp.figma.com/mcp
```

in a new claude code session, open `/mcp` → `figma` → `Authenticate`. click `Allow access` in your browser. in figma, right-click the frame → `Copy link to selection`. paste that link into your prompt for the [specific design you want to build](https://dusk.bot/guides/claude-code-to-figma). [13]

on figma’s starter plan, you get up to 20 calls a month for tools that read designs. view and collab seats have the same limit across plans. [14]

**playwright.** microsoft requires `Node.js` 20 or newer for the current package. [4] use a test account. the browser can act on signed-in sites. `--isolated` discards session storage when the browser closes. it can’t take back a form submission. [4]

in the terminal command below, `-y` lets `npx` install the package without asking. verify the package name before running it. [6]

```
claude mcp add playwright -- npx -y @playwright/mcp@latest --isolated
```

for coding agents like claude code, microsoft suggests considering playwright’s command line with skills. it uses fewer tokens by keeping large tool definitions and detailed accessibility trees out of claude’s context. [4]

## how do i give claude read-only database access?

**connect one development project and limit supabase to read-only database tools.** even a read can expose customer information. a support ticket can contain instructions asking claude to fetch unrelated records. that’s prompt injection. keep manual approval on and review the query before it runs. [15] [7]

replace `YOUR_PROJECT_REF` with your development project’s reference. keep the quotes around the address when you run this in your terminal. [15]

```
claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF&read_only=true&features=database"
```

- `project_ref` picks the supabase project and turns off account tools. [15]
- `read_only=true` runs sql as a read-only postgres user. [15]
- `features=database` leaves out other tool groups, including notebooks. [15]

sign in to the organization that owns the project. to restrict the credential itself, use a token or oauth grant limited to that project. [15]

start with a question that needs no customer rows. type this in claude code. [15]

```
use supabase list_tables to find the tables related to sign-in. return their names without reading any rows.
```

## how do i tell which mcp servers claude code can use?

**run `claude mcp list` in your terminal.** an `Added` message means claude code saved the settings. the list tells you which servers connected. [7]

```
claude mcp list
```

- **`Needs authentication`**. open `/mcp` inside claude code, select the server and choose `Authenticate`. if the browser stays closed, open the link from your terminal yourself. [6]
- **`Failed to connect`**. from v2.1.219, the list includes error details when available. for github, a `401` can mean the server rejected your token. for playwright, let the first package download finish and run the list again. [6] [7]
- **`Connected` but no tools**. select the server in `/mcp` and look at its tools. an empty list can mean the server needs an api key. if you see `tools fetch failed` on a version before v2.1.302, [update claude code](https://dusk.bot/guides/update-claude-code). [6]

for a final confirmation, name the server in a request at the claude code prompt. look for its name beside the tool call in the reply. [6]

```
use linear-server to read issue WEB-42 and list the steps to reproduce it. don’t post a comment.
```

## questions

### do i need playwright mcp if i have claude in chrome?

you can skip playwright if you want claude to work in a visible browser with your existing logins. claude in chrome needs extension version 1.0.36 or later and a direct pro, max, ultra, team or enterprise plan. it doesn’t work through an api key or in wsl. [16]

playwright also offers an extension for existing tabs. choose its isolated mode when you want a separate browser session. [4]

### why is a connector from claude.ai missing in claude code?

the terminal loads [claude.ai connectors](https://dusk.bot/guides/claude-connectors) when your subscription login is active. an api key or a third-party provider can take precedence. at the claude code prompt, use `/status` to see which login you’re using. [7]

if the connector has never signed in, look under `Show unused connectors` in `/mcp`. a server you added manually at the same address can also hide the connector. [7]

### can i turn off an mcp server without losing its settings?

yes. inside claude code, open `/mcp`, select the server and toggle it off. claude code saves that choice for the current project. you can turn it back on from the same panel. [7]

this also works for a server that came with a plugin. you can keep the rest of the plugin installed. [7]

### does removing an mcp server revoke its access?

removing a remote server deletes claude code’s saved oauth tokens and client registration. the service that issued the tokens can still accept them. if the service supports revocation, sign out before removing the server. [7]

for example, to sign out of sentry, run this in your terminal. you’ll need to authenticate again to use the connection. [7]

```
claude mcp logout sentry
```

## sources

1. [github’s mcp server and repository tools](https://github.com/github/github-mcp-server), checked 29 december 2026
2. [sentry mcp setup and project addresses](https://docs.sentry.io/product/sentry-mcp/), checked 29 december 2026
3. [upstash context7 tools and library versions](https://github.com/upstash/context7), checked 29 december 2026
4. [microsoft playwright mcp requirements and browser profiles](https://github.com/microsoft/playwright-mcp), checked 29 december 2026
5. [using command line tools in claude code](https://code.claude.com/docs/en/best-practices), checked 29 december 2026
6. [connecting and troubleshooting claude code mcp servers](https://code.claude.com/docs/en/mcp-quickstart), checked 29 december 2026
7. [claude code mcp commands, credentials and connectors](https://code.claude.com/docs/en/mcp), checked 29 december 2026
8. [github cli pull request comments and reviews](https://cli.github.com/manual/gh_pr_view), checked 29 december 2026
9. [github fine-grained token settings and permissions](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens), checked 29 december 2026
10. [linear mcp addresses and read-only access](https://linear.app/docs/mcp), checked 29 december 2026
11. [sentry permissions for reading and commenting on issues](https://sentry.io/cookbook/regressed-issue-to-pr-cursor/), checked 29 december 2026
12. [context7 browser sign-in and documentation tools](https://context7.com/docs/resources/all-clients), checked 29 december 2026
13. [figma remote server and claude code plugin setup](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/), checked 29 december 2026
14. [figma mcp read limits by plan and seat](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/), checked 29 december 2026
15. [supabase mcp database access and security precautions](https://supabase.com/docs/guides/ai-tools/mcp), checked 29 december 2026
16. [claude in chrome requirements and browser access](https://code.claude.com/docs/en/chrome), checked 29 december 2026

## read next

- [**how to connect azure devops mcp and limit write access** read a work item without editing it.](https://dusk.bot/mcp/azure-devops)
- [**how to connect the salesforce dx mcp server to one sandbox** keep production out of your dx tools.](https://dusk.bot/mcp/salesforce-dx)
- [**how to build an mcp server in node.js** one tool, one file, no build step.](https://dusk.bot/guides/how-to-build-an-mcp-server)
- [**how do i set up notebooklm mcp in claude code?** add sources straight from claude code.](https://dusk.bot/guides/notebooklm-mcp)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
