---
title: "Terraform MCP server setup for Docker and HCP Terraform"
description: "Connect the Terraform MCP server to Claude Code, Claude, Codex or Grok Build. Read public docs without a token or limit access to one workspace’s runs."
url: https://dusk.bot/mcp/terraform
---

# how to connect the terraform mcp server with read-only access

hashicorp’s official terraform mcp server needs no login for public docs locally, but an hcp token can allow writes. [26] [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/terraform#how-made)

use `docker run -i --rm hashicorp/terraform-mcp-server` for public registry lookups. [16] local hcp terraform access requires `TFE_TOKEN`. even with `ENABLE_TF_OPERATIONS` off by default, your app can edit variables and queue runs. [1] [2] with apply permission and workspace auto-apply, those runs can change infrastructure without confirmation. [21] [22]

## at a glance

| terraform | official |
| --- | --- |
| who makes it [26] | hashicorp |
| command [16] | `docker run -i --rm hashicorp/terraform-mcp-server` |
| where it runs [3] | in a local docker container |
| sign-in [1] | no token for the public registry locally. hcp terraform and private modules need a token |
| what you need [3] | docker engine v20.10.21+ or docker desktop v4.14.0+ |
| read-only switch [1] | use --tools to allow only the read tools you need |

## connect terraform

start docker. skip the token for local public registry lookups. [3] [1]

**for one workspace’s run history**, team management requires essentials, standard or premium. on hcp terraform free, stick to local public lookups. the owners team token grants full organization access. [4] [19]

1. ask an owner or team manager to open organization **Settings** → **Teams** → **Create a team**. name it `mcp`, click **Create** and leave organization permissions off. [6] [23]
2. new teams default to **Secret**, so ask an organization owner to open workspace **Settings** → **Team Access** → **Add team and permissions**. [23] [5] select `mcp`, then **Customize permissions for this team**. [4]
3. set **Run access** to **Read**. choose **No access** for variables and state. the preset **Read** role includes both. [5]
4. open organization **Settings** → **API tokens** → **Team Tokens** → **Create a team token**. select your team and expiry, then **Create**. revoke it there with **…** → **Delete** → **Confirm**. [6] [19]

keep tokens out of chat and git. a user token acts as you across every organization you belong to. revoke it under **Account settings** → **Tokens** with the trash icon. [7] [9]

for claude code or codex, run `read -rs TFE_TOKEN && export TFE_TOKEN` in bash. paste the team token and press enter. start the app from that terminal so it inherits `TFE_TOKEN`. [25] [8] for grok build, use the `envFile` instructions below. [13]

for run history alone, replace the public docker command with this one. [8] [1]

```
docker run -i --rm -e TFE_TOKEN hashicorp/terraform-mcp-server --tools=list_runs
```

**claude code**

run this in a terminal

```
claude mcp add terraform -- docker run -i --rm hashicorp/terraform-mcp-server
```

for run history, use `claude mcp add terraform --env TFE_TOKEN="$TFE_TOKEN" -- docker run -i --rm -e TFE_TOKEN hashicorp/terraform-mcp-server --tools=list_runs` instead. [11] [8] with a claude.ai login, open `/mcp` and disable any broader terraform connection. [11]

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "terraform": {
      "command": "docker",
      "args": [
        "run",
        "-i",
        "--rm",
        "hashicorp/terraform-mcp-server"
      ]
    }
  }
}
```

for desktop run history, add `"env": {"TFE_TOKEN": "YOUR_TEAM_TOKEN"}` beside `args` in `claude_desktop_config.json` and replace `args` with `["run","-i","--rm","-e","TFE_TOKEN","hashicorp/terraform-mcp-server","--tools=list_runs"]` for the local server. [3] [24] on the web, use the hosted beta instructions below.

**codex**

run this in a terminal

```
codex mcp add terraform -- docker run -i --rm hashicorp/terraform-mcp-server
```

for run history, add `env_vars = ["TFE_TOKEN"]` under `[mcp_servers.terraform]` in your codex config. [12] in `args`, insert `"-e", "TFE_TOKEN"` before the image and append `"--tools=list_runs"` after it. [8]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "terraform": {
      "type": "stdio",
      "command": "docker",
      "args": [
        "run",
        "-i",
        "--rm",
        "hashicorp/terraform-mcp-server"
      ]
    }
  }
}
```

for run history, save `TFE_TOKEN=YOUR_TEAM_TOKEN` in a file only you can read, outside git. add `"envFile": "/path/to/that/file"` beside `args` using the file’s full path. [13] in `args`, insert `"-e", "TFE_TOKEN"` before the image and append `"--tools=list_runs"` after it. [8]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add terraform -- docker run -i --rm hashicorp/terraform-mcp-server
```

run `docker pull hashicorp/terraform-mcp-server` before pasting so the image download won’t delay the connection test. [20] for run history, paste the claude code run-history command above and enter the team token when asked.

using `list_runs` alone? name your organization and workspace. ask for the latest run’s status and compare it under **Runs**. [1] [14]

see also: [kubernetes](https://dusk.bot/mcp/kubernetes), [okta](https://dusk.bot/mcp/okta), [grafana](https://dusk.bot/mcp/grafana)

## what it can read and change

locally, only the first row works without a token. these examples assume sufficient permissions, no tool filters and the operations flag off. [1] [2]

|  | read | change |
| --- | --- | --- |
| public registry [1] | provider arguments, module inputs and sentinel policies | no |
| private registry [1] | internal modules and provider docs | no |
| workspaces [1] [2] | settings and status | create projects, workspaces and tags, edit settings or attach policy sets |
| state [1] [2] [5] | state version details. state files can contain secrets | no direct state edits |
| variables [1] [2] [5] | names and non-sensitive values | edit workspace variables, create sets or delete a variable from a set |
| runs [1] [2] [22] | plans, logs and comments | queue a run that can auto-apply |
| teams [1] [2] | members and permissions | create teams, add members or grant workspace access |

## a safe first question

paste this into your ai app

```
using only terraform mcp’s get_latest_provider_version, what’s the latest public version of hashicorp/aws? return the version number only.
```

open `hashicorp/aws` → **Documentation** in the terraform registry. compare the header’s version menu. [15]

if the numbers differ, look for an older selection there. `.terraform.lock.hcl` controls which version your project installs. it doesn’t change the registry’s latest version. [18] [1]

## what does ENABLE_TF_OPERATIONS change?

with the flag off, `create_run` still offers `plan_and_apply`. [1] if the workspace has auto-apply on and the token can apply runs, a successful plan can apply without confirmation. [21] [22]

choose `plan_only` for previews. to prevent applies, give the team **Read** or **Plan** run access. for history alone, leave `create_run` out of the `--tools` list. [1] [5]

`ENABLE_TF_OPERATIONS=true` lets your app apply, discard or cancel runs. `auto_approve` skips manual approval. `is_destroy` creates a plan to remove infrastructure. [1]

the flag also permits permanent team deletion. it allows workspace deletion only if the workspace manages no resources. projects must contain no workspaces or stacks before deletion. force unlocking requires workspace admin access. [1] [23]

## how do i connect from claude on the web?

hashicorp’s hosted beta supports us hcp terraform organizations on any plan. every request needs a token, even for public docs. you can’t filter tools with `--tools`. [9]

on hcp terraform free, you can’t create a team limited to one workspace. use local docker without a token for public lookups. [4] [6]

otherwise, use the read-only team token above. on claude team and enterprise, everyone using the connector shares its access. [9] [10]

**free, pro, max or ultra** users open [**Connectors**](https://dusk.bot/guides/claude-connectors) → **+ Add** → **Add custom connector**. claude free allows one custom connector. [10]

**team or enterprise** requires an owner or primary owner to open **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. enterprise also allows roles with **Manage access to Libraries**. [10]

enter `https://mcp.terraform.io/mcp` and click **Continue**. choose **API key**, paste the token alone and set **Send as** to **Authorization: Bearer**. click **Add**. [9] [10]

members click **Connect** under **Connectors**. some organizations also see **Auto-connect**. an owner can turn it on after adding the connector so members don’t have to sign in individually. [10]

avoid **Allow always** for writes. keep this connector out of **Research**, which can call tools without further approval. [10]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| the first connection test or launch times out [8] [12] [20] | docker’s first image download can exceed the app’s startup limit. codex defaults to 10 seconds. | run `docker pull hashicorp/terraform-mcp-server` in a terminal. reconnect when the download finishes. |
| public docs work but workspace tools are missing [1] [8] [13] [25] | docker lacks a valid token or a filter excludes those tools. | in grok build, verify the `envFile` path and its `TFE_TOKEN` entry. for claude code or codex, start the app from the terminal where you exported `TFE_TOKEN`. pass `-e TFE_TOKEN` before the image name. include the read tool you need in `--tools` |
| the app can’t find a workspace you can open [4] [19] | your team token may have less access than you. | confirm the workspace name and review **Settings** → **Team Access**. |
| `Terraform token is unauthorized` on the hosted beta [9] | the token may be expired or revoked, or come from hcp europe. | replace expired or revoked tokens. for hcp europe, skip the us endpoint. |

## when a plain integration is simpler

need to catch a misspelled argument? run `terraform validate` in an initialized directory. it verifies names and types without contacting remote state or provider apis. [17]

## questions

### does terraform enterprise work?

yes. set `TFE_ADDRESS` to your enterprise url and `TFE_TOKEN` to its api token. pass `-e TFE_ADDRESS -e TFE_TOKEN` before the docker image name. hashicorp’s hosted beta excludes enterprise. [3] [9]

### can i limit access to private registry lookups?

yes. replace `--tools=list_runs` with `--toolsets=registry-private` to expose only private module and provider lookups. the two flags can’t run together. [1]

## sources

1. [hashicorp: terraform mcp tools, flags and run types](https://developer.hashicorp.com/terraform/mcp-server/reference), checked 29 december 2026
2. [hashicorp: tools that require a token or the operations flag](https://raw.githubusercontent.com/hashicorp/terraform-mcp-server/main/pkg/toolsets/registry.go), checked 29 december 2026
3. [hashicorp: local deployment and docker requirements](https://developer.hashicorp.com/terraform/mcp-server/deploy/local), checked 29 december 2026
4. [hashicorp: manage workspace access](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/settings/access), checked 29 december 2026
5. [hashicorp: workspace permissions](https://developer.hashicorp.com/terraform/cloud-docs/users-teams-organizations/permissions/workspace), checked 29 december 2026
6. [hashicorp: create and delete a team token for mcp](https://developer.hashicorp.com/terraform/tutorials/cloud/mcp), checked 29 december 2026
7. [hashicorp: user tokens and revocation](https://developer.hashicorp.com/terraform/cloud-docs/users-teams-organizations/users), checked 29 december 2026
8. [docker: container environment variables and image caching](https://docs.docker.com/reference/cli/docker/container/run/), checked 29 december 2026
9. [hashicorp: remote terraform mcp beta](https://developer.hashicorp.com/terraform/mcp-server/deploy/remote-mcp), checked 29 december 2026
10. [anthropic: custom connectors and shared credentials](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
11. [anthropic: claude code mcp server controls](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
12. [openai: codex mcp environment variables and startup timeout](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
13. [grok build: mcp configuration and approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
14. [hashicorp: view workspace runs](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/run/manage), checked 29 december 2026
15. [hashicorp: provider documentation and versions](https://developer.hashicorp.com/terraform/language/providers), checked 29 december 2026
16. [hashicorp: terraform mcp server setup and tool errors](https://github.com/hashicorp/terraform-mcp-server), checked 29 december 2026
17. [hashicorp: terraform validate](https://developer.hashicorp.com/terraform/cli/commands/validate), checked 29 december 2026
18. [hashicorp: dependency lock file](https://developer.hashicorp.com/terraform/language/files/dependency-lock), checked 29 december 2026
19. [hashicorp: team token permissions](https://developer.hashicorp.com/terraform/cloud-docs/users-teams-organizations/api-tokens), checked 29 december 2026
20. [docker: download an image before starting a container](https://docs.docker.com/reference/cli/docker/image/pull/), checked 29 december 2026
21. [hashicorp: workspace auto-apply settings](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/settings), checked 29 december 2026
22. [hashicorp: runs api defaults and auto-apply permissions](https://developer.hashicorp.com/terraform/cloud-docs/api-docs/run), checked 29 december 2026
23. [hashicorp: team creation and delegated management](https://developer.hashicorp.com/terraform/cloud-docs/users-teams-organizations/teams/manage), checked 29 december 2026
24. [anthropic: local mcp servers on claude desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), checked 29 december 2026
25. [bash: silent input and exported environment variables](https://man7.org/linux/man-pages/man1/bash.1.html), checked 29 december 2026
26. [hashicorp: terraform mcp server launch](https://www.hashicorp.com/en/blog/terraform-mcp-server-is-now-generally-available), checked 29 december 2026

## read next

- [**how do i set up claude code mcp servers?** one project, every project or the team.](https://dusk.bot/guides/claude-code-mcp-servers)
- [**how to add an mcp server to claude desktop** a file, a command or a remote url.](https://dusk.bot/guides/claude-desktop-mcp-servers)
- [**which ai agents keep running when i close my laptop?** what runs before you open the lid.](https://dusk.bot/agents-when-laptop-closed)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what is an always-on ai agent?** will the report be ready by 7 am?](https://dusk.bot/glossary/always-on-ai-agent)
- [**what is a background agent?** know what you will come back to.](https://dusk.bot/glossary/background-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
