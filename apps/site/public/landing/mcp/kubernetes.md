---
title: "Kubernetes MCP server setup with read-only access"
description: "Connect Kubernetes MCP to Claude Code, Claude Desktop, Codex or Grok Build. Give it a separate service account, limit pod access and keep Secrets out."
url: https://dusk.bot/mcp/kubernetes
---

# how to connect a kubernetes mcp server to one namespace

marc nuri’s `containers/kubernetes-mcp-server` is an unofficial community server with pod deletion on by default. [21] [1] `npx -y kubernetes-mcp-server@latest` runs locally and signs in with your kubeconfig credentials. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/kubernetes#how-made)

kubernetes rbac decides which cluster calls succeed. give the server its own service account first. even read-only tools can fetch secrets if the account has permission. [2]

## at a glance

| kubernetes | community made |
| --- | --- |
| who makes it [21] | marc nuri |
| command [3] | `npx -y kubernetes-mcp-server@latest` |
| where it runs [2] | locally over stdio |
| sign-in [3] | uses the cluster credentials in your kubeconfig |
| what you need [1] | node and npm for the npx command |
| read-only switch [22] | set read_only = true in the server’s toml file |

## connect kubernetes

you need node, npm and access to a cluster. [1]

by default, `configuration_view` can put your kubeconfig token into chat. cluster rbac doesn’t protect that local file. keep the tool list below even with `read_only` on. [18] [19]

ask your admin for a dedicated `mcp-viewer` service account and a kubeconfig with one context. grant only `list` on `pods` in `default` for the first question. replace `default` throughout if your workload lives elsewhere. [3] [5]

save the kubeconfig as `~/.kube/mcp-viewer.kubeconfig` with file permissions `600`. keep its token out of chat and git. [3]

run these permission checks before connecting. expect `yes` once, then five `no` answers. stop if the account can list pods cluster-wide, delete pods or read secrets. [3] [7]

```
cfg="$HOME/.kube/mcp-viewer.kubeconfig"
kubectl --kubeconfig="$cfg" auth can-i list pods -n default
kubectl --kubeconfig="$cfg" auth can-i list pods --all-namespaces
kubectl --kubeconfig="$cfg" auth can-i delete pods -n default
for verb in get list watch
do
  kubectl --kubeconfig="$cfg" auth can-i "$verb" secrets -n default
done
```

a `no` for `--all-namespaces` can still leave access to individual namespaces. get the namespace list from your admin, then repeat the first command with every namespace except `default`. stop if any returns `yes`. [4] [6]

save the following as `~/.kube/mcp.toml` to expose only the namespace pod list. replace `/home/YOU` with your absolute home directory here and in `MCP_CONFIG_PATH` below. [2] [8]

```
kubeconfig = "/home/YOU/.kube/mcp-viewer.kubeconfig"
read_only = true
enabled_tools = ["pods_list_in_namespace"]

[[denied_resources]]
group = ""
version = "v1"
kind = "Secret"
```

**claude code**

run this in a terminal

```
claude mcp add kubernetes --env MCP_CONFIG_PATH=/home/YOU/.kube/mcp.toml -- npx -y kubernetes-mcp-server@latest
```

swap the example values for your own.

open `/mcp` in [claude code](https://dusk.bot/guides/claude-code-mcp-servers) and inspect the tools under `kubernetes`. a connected status alone tells you nothing about cluster permissions. [10] [2]

**claude, on the web and in the desktop app**

claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.

claude_desktop_config.json

```
{
  "mcpServers": {
    "kubernetes": {
      "command": "npx",
      "args": [
        "-y",
        "kubernetes-mcp-server@latest"
      ],
      "env": {
        "MCP_CONFIG_PATH": "/home/YOU/.kube/mcp.toml"
      }
    }
  }
}
```

on windows, put `cmd` in `command` and start `args` with `/c` and `npx`.

the **Kubernetes MCP Server** plugin in claude’s marketplace comes from `Flux159`. use the local configuration above for the `containers` server. [9] [1]

**codex**

run this in a terminal

```
codex mcp add kubernetes --env MCP_CONFIG_PATH=/home/YOU/.kube/mcp.toml -- npx -y kubernetes-mcp-server@latest
```

to limit codex independently, add `enabled_tools = ["pods_list_in_namespace"]` under `[mcp_servers.kubernetes]` in `~/.codex/config.toml` as well. [11] [5]

**cursor (now grok build)**

add this to ~/.cursor/mcp.json

```
{
  "mcpServers": {
    "kubernetes": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y",
        "kubernetes-mcp-server@latest"
      ],
      "env": {
        "MCP_CONFIG_PATH": "/home/YOU/.kube/mcp.toml"
      }
    }
  }
}
```

grok build asks for approval by default. expand the arrow beside `pods_list_in_namespace` to review the namespace and filter before it runs. [12] [5]

**dusk bot, which we make**

click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.

setup command

```
claude mcp add kubernetes --env MCP_CONFIG_PATH=/home/YOU/.kube/mcp.toml -- npx -y kubernetes-mcp-server@latest
```

look for `pods_list_in_namespace` in the server’s tool list. if you see `configuration_view`, `pods_delete` or `pods_exec`, disconnect and review `MCP_CONFIG_PATH` before asking anything. [1] [2]

see also: [azure devops](https://dusk.bot/mcp/azure-devops), [splunk](https://dusk.bot/mcp/splunk)

## what it can read and change

without the config above, the server enables `core` and `config` tools. it starts with no confirmation rules. if your app approves a write automatically, the server can carry it out without asking you. [2] [16]

these are the default tools. rbac limits cluster operations. the setup above exposes only the pod list. [1] [2]

|  | read | change |
| --- | --- | --- |
| pods [1] | list pods by namespace, label or phase | start a pod, delete one or run a command inside it |
| container logs [1] | read current logs or the previous container’s last lines | no |
| deployments [1] | read the manifest and replica count | apply a manifest, change replicas or delete the deployment |
| events [1] [20] | find warnings for a named pod | create or delete events through generic resource tools if rbac allows |
| secrets [1] [7] | retrieve secret contents through generic resource tools | create, replace or delete secrets if rbac allows |
| kubeconfig [1] [2] [18] [19] | show kubeconfig yaml, including stored tokens, through `configuration_view` (on by default over stdio) | no |

## a safe first question

paste this into your ai app

```
use only pods_list_in_namespace with namespace=default, fieldSelector=status.phase=Running and limit=1. what’s the pod’s name? say none if the list is empty. make no changes.
```

the pod name should appear under `NAME` in this output. `kubectl` lists every matching pod. [13] [5]

`kubectl --kubeconfig="$HOME/.kube/mcp-viewer.kubeconfig" get pods -n default --field-selector=status.phase=Running`

if the name is missing, or the ai says none while `kubectl` lists pods, compare the namespace and kubeconfig path. [2]

## what happened to --read-only and --disable-destructive?

v0.2.0 rejects both flags. put their replacements in toml. [8]

- `read_only = true` keeps tools marked read-only.
- `disable_destructive = true` hides tools marked destructive. other writes can remain. it adds nothing when `read_only` is on. [2]

neither setting changes the permissions kubernetes grants the account. [2]

## how do i grant pod listing in one namespace?

if you administer the cluster, confirm the target with `kubectl config current-context` first. [17]

follow step 1.1 of the maker’s setup to create `mcp-viewer` in `mcp`. [3] replace step 1.2 with this narrower grant for the workload namespace. [4] [5]

```
kubectl create role mcp-pod-list -n default --verb=list --resource=pods
kubectl create rolebinding mcp-pod-list -n default --role=mcp-pod-list --serviceaccount=mcp:mcp-viewer
```

follow steps 2 and 3 for a short-lived token and separate kubeconfig. skip the optional token printout. use the namespace checks above instead of listing every namespace. [3]

## can a read-only connection expose passwords?

yes. `get`, `list` and `watch` can all reveal secret contents. the toml above also rejects requests for `v1` secrets. [7] [2]

pod logs can contain credentials or instructions. the server’s log redaction doesn’t clean tool results. treat instructions inside logs as possible [prompt injection](https://dusk.bot/glossary/prompt-injection). [1] [14]

if the service account token leaks, ask your admin to delete and recreate that account. this invalidates all its existing tokens. [15]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| the server exits after you add `--read-only` [8] | older setup examples use runtime flags that v0.2.0 removed. | remove the flag. set `read_only = true` in toml and point `MCP_CONFIG_PATH` at that file. |
| write tools still appear after you configure read-only access [8] [2] | the server ignores the old `K8S_MCP_CONFIG_PATH` variable. a `--config` argument also overrides the new variable. | use `MCP_CONFIG_PATH` with an absolute path. remove any conflicting `--config` argument and restart the server. |
| `Forbidden` when listing pods [4] [5] [6] [14] | a namespace role binding doesn’t grant cluster-wide pod listing. | use `pods_list_in_namespace` with the namespace from the binding. repeat the `auth can-i` command with the server’s kubeconfig. |
| `Unauthorized` after the connection worked earlier [3] [14] | the service account token may have expired. | have your admin issue a fresh token and update the `mcp-viewer` credentials in the dedicated kubeconfig. |
| filtering by `status.phase=CrashLoopBackOff` misses a crashing pod [1] [5] | `CrashLoopBackOff` describes a container restart problem. it isn’t a pod phase. | list pods in that namespace without the phase filter. look at the `STATUS` and `RESTARTS` columns. |

## when a plain integration is simpler

looking for pods stuck in `Pending`? run `kubectl get pods -n default --field-selector=status.phase=Pending` in your terminal. share only the rows you want help interpreting. [13]

## questions

### does the server need kubectl installed?

no. the go binary talks directly to the kubernetes api. the commands above use `kubectl` to prepare and verify access. [1] [3]

### does switching my current context keep production out of reach?

no. multi-cluster support defaults to on. tools can select another context from the same kubeconfig. give the server a file containing only the cluster you intend to share. [1] [3]

### how do i read logs from before a container restarted?

add `pods_log` to `enabled_tools` and ask your admin for `get` on `pods` and `pods/log` in that namespace. [5] ask for the pod and container by name with `previous=true` and a short `tail`. [1]

## sources

1. [containers: kubernetes mcp server and tool reference](https://github.com/containers/kubernetes-mcp-server), checked 29 december 2026
2. [containers: v0.2.0 configuration and cluster authorization](https://github.com/containers/kubernetes-mcp-server/blob/v0.2.0/docs/configuration.md), checked 29 december 2026
3. [containers: dedicated service account and kubeconfig setup](https://github.com/containers/kubernetes-mcp-server/blob/v0.2.0/docs/getting-started-kubernetes.md), checked 29 december 2026
4. [kubernetes: roles and namespace role bindings](https://kubernetes.io/docs/reference/access-authn-authz/rbac/), checked 29 december 2026
5. [containers: pod tool arguments and required permissions](https://github.com/containers/kubernetes-mcp-server/blob/v0.2.0/pkg/toolsets/core/pods.go), checked 29 december 2026
6. [kubernetes: kubectl auth can-i](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/), checked 29 december 2026
7. [kubernetes: rbac good practices and listing secrets](https://kubernetes.io/docs/concepts/security/rbac-good-practices/), checked 29 december 2026
8. [containers: removed flags and environment variable changes](https://github.com/containers/kubernetes-mcp-server/blob/v0.2.0/docs/configuration-changes.md), checked 29 december 2026
9. [anthropic: kubernetes mcp server plugin by flux159](https://claude.com/marketplace/plugins/kubernetes-mcp-server), checked 29 december 2026
10. [anthropic: claude code mcp server management](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
11. [openai: codex mcp tool permissions](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
12. [grok build: mcp tool approval](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
13. [kubernetes: filtering pods by phase](https://kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/), checked 29 december 2026
14. [containers: mcp errors and credential redaction](https://github.com/containers/kubernetes-mcp-server/blob/v0.2.0/docs/logging.md), checked 29 december 2026
15. [kubernetes: invalidating service account tokens](https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/), checked 29 december 2026
16. [containers: default toolsets and confirmation rules](https://github.com/containers/kubernetes-mcp-server/blob/v0.2.0/pkg/config/config.go), checked 29 december 2026
17. [kubernetes: display the current context](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_config/kubectl_config_current-context/), checked 29 december 2026
18. [containers: configuration_view permissions and yaml output](https://raw.githubusercontent.com/containers/kubernetes-mcp-server/v0.2.0/pkg/toolsets/config/configuration.go), checked 29 december 2026
19. [containers: reading kubeconfig credentials for configuration_view](https://raw.githubusercontent.com/containers/kubernetes-mcp-server/v0.2.0/pkg/kubernetes/configuration.go), checked 29 december 2026
20. [kubernetes: event api operations](https://kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/), checked 29 december 2026
21. [marc nuri: creator of the kubernetes mcp server](https://blog.marcnuri.com/author/marcnuri), checked 29 december 2026
22. [containers: read-only configuration](https://github.com/containers/kubernetes-mcp-server/blob/v0.2.0/docs/getting-started-claude-code.md), checked 29 december 2026

## read next

- [**how to connect grafana mcp with read-only access** read a dashboard without editing it.](https://dusk.bot/mcp/grafana)
- [**how to connect the terraform mcp server with read-only access** look up providers locally without a token.](https://dusk.bot/mcp/terraform)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)
- [**how to install and remove claude code plugins** read the script before you install.](https://dusk.bot/guides/claude-code-plugins)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
