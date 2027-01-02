---
title: "Salesforce DX MCP server setup after end of life"
description: "Salesforce retired its DX MCP server in November 2026. Connect version 0.30.15 to one sandbox, limit its tools or switch to Salesforce skills."
url: https://dusk.bot/mcp/salesforce-dx
---

# how to connect the salesforce dx mcp server to one sandbox

salesforce ended support for its official dx mcp server on november 2, 2026. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/salesforce-dx#how-made)

sign in to a sandbox through salesforce cli before your app runs `npx -y @salesforce/mcp@0.30.15 --orgs dx-sandbox --toolsets orgs --no-telemetry` locally. [17] [2] version `0.30.15` remains installable. salesforce plans no further releases and recommends skills for new development. [1] keep production out of the org list.

## at a glance

| salesforce dx | official |
| --- | --- |
| who makes it [30] | salesforce |
| command [2] | `npx -y @salesforce/mcp@0.30.15 --orgs dx-sandbox --toolsets orgs --no-telemetry` |
| where it runs [2] | locally on your computer |
| sign-in [17] | authorize your org in salesforce cli with sf org login web |
| what you need [28] | node.js 20.0.0 or newer |
| read-only switch [17] | disable tools that write in your app |

## connect salesforce dx

start with a sandbox or scratch org. never use `DEFAULT_TARGET_ORG` if production could be your default. dx resolves it again on every tool call, even when you switch project folders. [16]

org tools use the permissions of your salesforce cli login. choose a sandbox user with only the rights you want the app to have. [4] [16]

install salesforce cli and node.js 20 or newer. open your dx project and run `sf org list` in a terminal. [5] [28]

already see your development org? replace `dx-sandbox` below with its alias. otherwise, replace `MyDomainName` and `SandboxName` with your sandbox’s values. run this and sign in through your browser. [4]

```
sf org login web --instance-url https://MyDomainName--SandboxName.sandbox.my.salesforce.com --alias dx-sandbox
```

keep `--toolsets orgs` for the first connection. leave `--allow-non-ga-tools` out. adding it enables `delete_org` for sandboxes and scratch orgs. [3] don’t count on recovering a deleted sandbox. [6]

the launch command turns off telemetry. [17]

the first download can outlast your app’s startup timeout. run this once in a terminal so npm caches the package. [2] [23] wait until it prints `✅ Salesforce MCP Server v0.30.15 running on stdio`, then press `ctrl+c`. [27]

```
npx -y @salesforce/mcp@0.30.15 --orgs dx-sandbox --toolsets orgs --no-telemetry
```

**claude code**

run this in a terminal

```
claude mcp add salesforce-dx -- npx -y @salesforce/mcp@0.30.15 --orgs dx-sandbox --toolsets orgs --no-telemetry
```

run the add command from your dx project folder. claude code defaults to local scope, so run `claude mcp get salesforce-dx` there too. [7]

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "salesforce-dx": {
      "command": "npx",
      "args": [
        "-y",
        "@salesforce/mcp@0.30.15",
        "--orgs",
        "dx-sandbox",
        "--toolsets",
        "orgs",
        "--no-telemetry"
      ]
    }
  }
}
```

on windows, put `cmd` in `command` and start `args` with `/c` and `npx`.

in claude desktop, include your dx project’s full path in each request. even `list_all_orgs` needs a `directory` argument. [11] [22]

**codex**

run this in a terminal

```
codex mcp add salesforce-dx -- npx -y @salesforce/mcp@0.30.15 --orgs dx-sandbox --toolsets orgs --no-telemetry
```

under `[mcp_servers.salesforce-dx]` in `~/.codex/config.toml`, add `enabled_tools = ["list_all_orgs"]` to hide every other dx tool. on a separate line, add `startup_timeout_sec = 60` to allow more than the default 10 seconds. [8]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "salesforce-dx": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y",
        "@salesforce/mcp@0.30.15",
        "--orgs",
        "dx-sandbox",
        "--toolsets",
        "orgs",
        "--no-telemetry"
      ]
    }
  }
}
```

grok build asks before running tools by default. if you later enable `retrieve_metadata`, expand the arrow beside the call and check that `usernameOrAlias` names your sandbox before approving. [9] [10]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add salesforce-dx -- npx -y @salesforce/mcp@0.30.15 --orgs dx-sandbox --toolsets orgs --no-telemetry
```

if the first test times out, finish the terminal download above and press **try again**. include your dx project’s full path in each request so `list_all_orgs` uses the right directory. [11] [22]

look for `list_all_orgs` in your app’s tool list. dx also loads `get_username` and `resume_tool_operation` every time. [3] disable the latter two if you want only the listing tool. [17]

replace `/full/path/to/my-dx-project` in the first question with your dx project’s full path. [11] [22]

see also: [azure devops](https://dusk.bot/mcp/azure-devops), [claude code mcp servers](https://dusk.bot/guides/claude-code-mcp-servers)

## what it can read and change

the setup above can list orgs without changing them. it exposes no deploy or delete tool. your app controls approval prompts if you enable more tools. [2] [3]

|  | read | change |
| --- | --- | --- |
| orgs [3] [11] [16] | list allowed orgs, aliases and org ids | create scratch orgs or delete a sandbox or scratch org with non-ga tools enabled |
| metadata [3] [10] | retrieve components from your org | write or delete local files, or deploy project changes to the org |
| apex tests [12] | read test results and coverage | run a class, method or suite in your org |
| code analysis [2] [13] | list rules and filter violations | scan local source files and write a results file |
| users [3] | query users through the `data` toolset | assign permission sets through the `users` toolset |

commit or back up your project before approving a retrieve. `ignoreConflicts: true` can overwrite local edits. even with that flag off, a source-tracked retrieve without files or a manifest can delete local copies of components you deleted in the org. [10]

## a safe first question

paste this into your ai app

```
use only list_all_orgs with directory /full/path/to/my-dx-project to list my orgs. how many can you see? if there’s exactly one, return its alias and the first 15 characters of its org id. make no changes.
```

expect one org. in your sandbox, open **Setup** → **Company Information**. compare the first 15 characters of the org id. [15]

if they differ, stop and review the alias. a sandbox refresh can change its org id. [14]

this lookup reads local authorizations. it doesn’t prove live api access. [11] [16]

## how do i run apex tests without allowing deploys?

add `--tools run_apex_test` to the launch arguments. in json, append `"--tools", "run_apex_test"` inside the `args` array. restart the server. [17]

name the test class and ask for `RunSpecifiedTests` to keep the run small. [12] if you limited tools in codex, add `run_apex_test` to `enabled_tools` too. [8]

## can i pull metadata without giving it deploy access?

add `--tools retrieve_metadata` alone. if you limited tools in codex, add `retrieve_metadata` to `enabled_tools` too. [8] the full `metadata` toolset also includes `deploy_metadata`. [3]

name the files or give a manifest. otherwise, source tracking can carry deletions from the org into your project. [10]

keep `--orgs dx-sandbox` in place. `ALLOW_ALL_ORGS` would open every org you’ve authorized locally. [17]

## which server should i use for opportunities?

for accounts, cases or opportunities, choose `platform/sobject-reads`. it can query records and inspect fields without creating, editing or deleting records. [18]

hosted servers start off. an admin must enable yours under **Setup** → **API Catalog** → **MCP Servers**. [24]

for new connections, register your agent in **Headless Toolkit App**. salesforce creates the external client app for you. [25] use its consumer key as the client id and request the `mcp_api` scope. [26]

follow the hosted setup at [https://dusk.bot/mcp/salesforce](https://dusk.bot/mcp/salesforce)

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| your launch arguments include only `--orgs` [17] | dx also requires one of `--toolsets`, `--tools` or `--dynamic-tools`. | add `--toolsets orgs` to the launch arguments and restart the server. |
| the sandbox appears in `sf org list` but the app misses it [3] [16] | dx filters local authorizations against its `--orgs` list. | copy the sandbox alias into `--orgs` and restart. keep the other orgs out. |
| retrieving changes asks for files or a manifest [10] | the org lacks source tracking or has it turned off. | name the source files to retrieve or give the tool the full path to your package manifest. |
| code analyzer rejects a folder or a large batch [13] | the mcp tool accepts up to 10 individual files per call. | send absolute file paths in batches of 10 or fewer. |

## when a plain integration is simpler

starting a new dx project? salesforce offers standalone skills for claude code, codex and cursor. [1] [19]

```
npx skills add forcedotcom/sf-skills
```

for a local code review, run `sf code-analyzer run` from your project folder. salesforce cli installs the analyzer plugin on first use. salesforce ended support for the analyzer’s mcp tools in june 2026. [20] [13]

## questions

### why didn’t my ai app ask me to sign in?

dx reads the encrypted authorization files already on your computer. leave passwords and access tokens out of the mcp configuration. [29]

### can i use code analysis without connecting to an org?

code analyzer usually works locally. the dx server still requires `--orgs` even with only `--toolsets code-analysis` enabled. use the analyzer cli directly to skip that requirement. [13] [20]

### how do i disconnect a sandbox without deleting it?

remove the server from your app. if `--orgs` lists several orgs, remove only the sandbox alias and restart. [17]

to end the cli login too, run `sf org logout --target-org dx-sandbox` and confirm. [21]

keep your scratch org login if you don’t have its password. logging out can lock you out of that org. [21]

## sources

1. [salesforce: dx mcp retirement and replacement](https://github.com/forcedotcom/mcp/issues/46), checked 29 december 2026
2. [salesforce cli: org access, toolsets and individual tools](https://github.com/salesforcecli/mcp), checked 29 december 2026
3. [salesforce: core dx mcp tools and prerequisites](https://developer.salesforce.com/docs/platform/sfdx-dev/guide/sfdx-dev-mcp-use-core-tools.html), checked 29 december 2026
4. [salesforce cli: browser login and org aliases](https://developer.salesforce.com/docs/platform/salesforce-cli-reference/guide/cli_reference_org_login_web.html), checked 29 december 2026
5. [salesforce cli: list authorized orgs](https://developer.salesforce.com/docs/platform/salesforce-cli-reference/guide/cli_reference_org_list.html), checked 29 december 2026
6. [salesforce stack exchange: sandbox recovery after deletion](https://salesforce.stackexchange.com/questions/18541/recover-a-sandbox-after-accidental-refresh-deletion), checked 29 december 2026
7. [anthropic: claude code mcp local scope and server status](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
8. [openai: codex mcp tool permissions and startup timeout](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
9. [grok build: mcp tool approvals and arguments](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
10. [salesforce cli: metadata retrieval, local conflicts and deletions](https://raw.githubusercontent.com/salesforcecli/mcp/main/packages/mcp-provider-dx-core/src/tools/retrieve_metadata.ts), checked 29 december 2026
11. [salesforce cli: list allowed orgs implementation](https://raw.githubusercontent.com/salesforcecli/mcp/main/packages/mcp-provider-dx-core/src/tools/list_all_orgs.ts), checked 29 december 2026
12. [salesforce cli: apex test selection and results](https://raw.githubusercontent.com/salesforcecli/mcp/main/packages/mcp-provider-dx-core/src/tools/run_apex_test.ts), checked 29 december 2026
13. [salesforce: code analyzer mcp support and limits](https://developer.salesforce.com/docs/platform/salesforce-code-analyzer/guide/mcp.html), checked 29 december 2026
14. [veeva support: sandbox refreshes and new salesforce org ids](https://support.veeva.com/hc/en-us/articles/7992221235227-How-Does-MyInsights-Studio-Handle-Sandbox-Refreshes), checked 29 december 2026
15. [salesforce: 15 and 18 character org ids](https://developer.salesforce.com/docs/platform/sfdx-dev/guide/sfdx-dev-shape-enable-org-shape.html), checked 29 december 2026
16. [salesforce cli: local authorization filtering and org id fields](https://raw.githubusercontent.com/salesforcecli/mcp/main/packages/mcp/src/utils/auth.ts), checked 29 december 2026
17. [salesforce: install and configure the dx mcp server](https://developer.salesforce.com/docs/platform/sfdx-dev/guide/sfdx-dev-mcp-server.html), checked 29 december 2026
18. [salesforce: hosted read-only sobject server](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/sobject-reads.html), checked 29 december 2026
19. [salesforce: install standalone development skills](https://github.com/forcedotcom/sf-skills), checked 29 december 2026
20. [salesforce: run code analyzer from the cli](https://developer.salesforce.com/docs/platform/salesforce-code-analyzer/guide/analyze.html), checked 29 december 2026
21. [salesforce cli: log out of one org](https://developer.salesforce.com/docs/platform/salesforce-cli-reference/guide/cli_reference_org_logout.html), checked 29 december 2026
22. [salesforce cli: full directory path for core dx tools](https://raw.githubusercontent.com/salesforcecli/mcp/main/packages/mcp-provider-dx-core/src/shared/params.ts), checked 29 december 2026
23. [npm: package downloads and caching with npx](https://docs.npmjs.com/cli/v11/commands/npm-exec/), checked 29 december 2026
24. [salesforce: activate hosted mcp servers in setup](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/activate-mcp-servers.html), checked 29 december 2026
25. [salesforce: agent registration and external client apps](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/create-external-client-app.html), checked 29 december 2026
26. [salesforce: hosted mcp consumer key and oauth scopes](https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/postman.html), checked 29 december 2026
27. [salesforce cli: dx mcp startup message on stdio](https://raw.githubusercontent.com/salesforcecli/mcp/main/packages/mcp/src/index.ts), checked 29 december 2026
28. [salesforce cli: node.js requirement](https://raw.githubusercontent.com/salesforcecli/mcp/main/packages/mcp/package.json), checked 29 december 2026
29. [salesforce: dx mcp security](https://developer.salesforce.com/docs/platform/sfdx-dev/guide/sfdx-dev-mcp.html), checked 29 december 2026
30. [salesforce: dx mcp server license](https://raw.githubusercontent.com/salesforcecli/mcp/main/LICENSE.txt), checked 29 december 2026

## read next

- [**how to connect github mcp to one repo** review the diff without a merge button.](https://dusk.bot/mcp/github)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**which ai agent platform should i use?** five ways to put an agent to work.](https://dusk.bot/guides/ai-agent-platforms)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
