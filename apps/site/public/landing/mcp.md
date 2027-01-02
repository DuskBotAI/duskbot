---
title: "MCP servers: how to connect each one / dusk bot"
description: "How to connect one MCP server at a time to Claude, Claude Code, Codex and Cursor: the official address, the sign-in, what it can change and what goes wrong."
url: https://dusk.bot/mcp
---

# mcp servers, one at a time

an mcp server lets an ai app work inside another tool. each page here has the address or command to copy, who makes it, what it can read and change, and a safe first thing to ask.

## work apps

- [**how to connect gmail mcp with read-only access** search your inbox without send access.](https://dusk.bot/mcp/gmail)
- [**how to connect gong mcp and read sales calls** find a call without spending gong credits.](https://dusk.bot/mcp/gong)
- [**how to connect google drive mcp with read-only access** see who can open that file.](https://dusk.bot/mcp/google-drive)
- [**how to connect jira mcp to your ai app** find your ticket. leave the sprint alone.](https://dusk.bot/mcp/jira)
- [**how to connect linear mcp and limit team access** read the backlog without changing it.](https://dusk.bot/mcp/linear)
- [**how to connect linkedin mcp and limit what it can do** your browser session, your account at risk.](https://dusk.bot/mcp/linkedin)
- [**how to connect notion mcp and limit what it can edit** know which pages your ai can edit.](https://dusk.bot/mcp/notion)
- [**how to connect salesforce mcp to your org** look up a deal without changing it.](https://dusk.bot/mcp/salesforce)
- [**servicenow mcp server setup for read-only ticket lookups** find your ticket without changing it.](https://dusk.bot/mcp/servicenow)
- [**how to set up read-only sharepoint mcp** find the library before opening a file.](https://dusk.bot/mcp/sharepoint)
- [**slack mcp setup and client ids by app** find the thread without posting.](https://dusk.bot/mcp/slack)
- [**how to connect stripe mcp to a sandbox** read an invoice before touching live money.](https://dusk.bot/mcp/stripe)
- [**how to connect zapier mcp and limit what it can do** find the email without sending one.](https://dusk.bot/mcp/zapier)
- [**how to connect zendesk mcp for read-only ticket lookup** one ticket lookup, no write access.](https://dusk.bot/mcp/zendesk)

## code, design and testing

- [**how to connect azure devops mcp and limit write access** read a work item without editing it.](https://dusk.bot/mcp/azure-devops)
- [**how to set up chrome devtools mcp with a temporary profile** inspect a page in a fresh chrome profile.](https://dusk.bot/mcp/chrome-devtools)
- [**how to set up context7 mcp without an api key** get the docs for the version you use.](https://dusk.bot/mcp/context7)
- [**how to connect the figma mcp server and limit edits** read one frame without changing it.](https://dusk.bot/mcp/figma)
- [**how to connect github mcp to one repo** review the diff without a merge button.](https://dusk.bot/mcp/github)
- [**how to connect the microsoft learn mcp server** the sample isn’t always the default.](https://dusk.bot/mcp/microsoft-learn)
- [**how to set up playwright mcp without saving logins** choose which logins the browser keeps.](https://dusk.bot/mcp/playwright)
- [**how to connect the salesforce dx mcp server to one sandbox** keep production out of your dx tools.](https://dusk.bot/mcp/salesforce-dx)
- [**how to connect sentry mcp to one project** trace the error without changing it.](https://dusk.bot/mcp/sentry)

## data and infrastructure

- [**which databricks mcp server should i connect?** ask genie. keep table writes off.](https://dusk.bot/mcp/databricks)
- [**how to connect grafana mcp with read-only access** read a dashboard without editing it.](https://dusk.bot/mcp/grafana)
- [**how to connect a kubernetes mcp server to one namespace** see the pods without deleting one.](https://dusk.bot/mcp/kubernetes)
- [**how to connect okta mcp and read group assignments** find apps assigned to everyone.](https://dusk.bot/mcp/okta)
- [**how to connect postgres mcp with a read-only role** read order status, skip customer details.](https://dusk.bot/mcp/postgres)
- [**how to connect power bi mcp with fabric iq** ask about sales without editing the model.](https://dusk.bot/mcp/power-bi)
- [**how to connect splunk mcp with an encrypted token** see what fired without opening the logs.](https://dusk.bot/mcp/splunk)
- [**how to connect supabase mcp to one project** read the schema without changing it.](https://dusk.bot/mcp/supabase)
- [**how to connect tableau mcp to your ai app** find one workbook before you query it.](https://dusk.bot/mcp/tableau)
- [**how to connect the terraform mcp server with read-only access** look up providers locally without a token.](https://dusk.bot/mcp/terraform)

## files, notes, games and home

- [**how to connect blender mcp to your ai app** read the scene before editing it.](https://dusk.bot/mcp/blender)
- [**how to set up the filesystem mcp server** share one folder without allowing edits.](https://dusk.bot/mcp/filesystem)
- [**how to connect godot mcp without a plugin** find the engine before editing a scene.](https://dusk.bot/mcp/godot)
- [**how to limit home assistant mcp tools to exposed devices** see which lights you left on.](https://dusk.bot/mcp/home-assistant)
- [**how to connect obsidian mcp to one folder** let ai read one folder of notes.](https://dusk.bot/mcp/obsidian)
- [**how to connect unity mcp to your running editor** read the scene before changing it.](https://dusk.bot/mcp/unity)

## every server in one table

| server | who makes it | where it runs | sign-in | read-only switch |
| --- | --- | --- | --- | --- |
| [azure devops](https://dusk.bot/mcp/azure-devops) | microsoft (official) | on your machine | microsoft account in your browser when you first use a tool | locally, use an account with only readers access to the project |
| [blender](https://dusk.bot/mcp/blender) | siddharth ahuja and contributors (community made) | locally, with an add-on inside blender | none. the local connection has no authentication | none that the docs show |
| [chrome devtools](https://dusk.bot/mcp/chrome-devtools) | google (official) | locally on your computer | no sign-in for the server | in codex, use enabled_tools to allow only read-only tools |
| [context7](https://dusk.bot/mcp/context7) | upstash (official) | context7 hosts the remote server | browser oauth with a choice of teamspace | no dedicated switch shown. turn off experimental tools under tools in the dashboard |
| [databricks](https://dusk.bot/mcp/databricks) | databricks (official) | genie one runs through unity gateway in your databricks workspace | oauth with a client id and the shared ai-gateway scope | use a custom deny policy to block calls to the two ontology write tools (beta) |
| [figma](https://dusk.bot/mcp/figma) | figma (official) | figma hosts it. you can connect without the desktop app | oauth with your figma account | in codex, set enabled_tools to allow only read tools |
| [filesystem](https://dusk.bot/mcp/filesystem) | the mcp steering group (reference project) | on your computer over stdio by default | no separate sign-in, uses your computer account’s permissions | add --read-only to remove every tool that can change files or folders |
| [github](https://dusk.bot/mcp/github) | github (official) | github hosts the remote server | personal access token, or oauth through an app registered with github | append /readonly to the server path to remove write tools |
| [gmail](https://dusk.bot/mcp/gmail) | google (official) | remotely on google’s servers | google oauth 2.0 with a registered ai agent client | request only gmail.messages.readonly to search and read email |
| [godot](https://dusk.bot/mcp/godot) | coding-solo (community made) | locally over stdio | none, no api key | none that the docs show |
| [gong](https://dusk.bot/mcp/gong) | gong (official) | remote, hosted by gong | oauth with your gong account | approve only read access when you connect to gong |
| [google drive](https://dusk.bot/mcp/google-drive) | google (official) | google hosts the remote server | google oauth 2.0 with a client id and secret you register first | grant only drive.readonly to view and download files across your drive |
| [grafana](https://dusk.bot/mcp/grafana) | grafana labs (official) | grafana hosts the cloud server | oauth 2.1 in your browser with your grafana permissions | keep read access. clear both write access and query any data source |
| [home assistant](https://dusk.bot/mcp/home-assistant) | home assistant (official) | on your own home assistant instance | oauth 2.0 with pkce | turn on read-only in the main url settings to limit mcp tools |
| [jira](https://dusk.bot/mcp/jira) | atlassian (official) | atlassian hosts the server in the cloud | oauth 2.1 in your browser | ask your admin to block jira writes and turn off automatic approval for future write permissions |
| [kubernetes](https://dusk.bot/mcp/kubernetes) | marc nuri (community made) | locally over stdio | uses the cluster credentials in your kubeconfig | set read_only = true in the server’s toml file |
| [linear](https://dusk.bot/mcp/linear) | linear (official) | linear hosts and manages the server | oauth 2.1 with automatic client registration | choose read-only at sign-in or use the read-only endpoint |
| [linkedin](https://dusk.bot/mcp/linkedin) | daniel sticker (community made) | on your computer using your own browser session | reuses a local linkedin session or opens a browser for sign-in | in codex, use enabled_tools to allow only read tools |
| [microsoft learn](https://dusk.bot/mcp/microsoft-learn) | microsoft (official) | microsoft hosts it on azure app service | no sign-in or api key | no switch needed. all three tools only search or fetch content |
| [notion](https://dusk.bot/mcp/notion) | notion (official) | notion hosts and maintains the server | oauth 2.0 with pkce | on business or enterprise, ask a workspace owner to select only read tools for an mcp token |
| [obsidian](https://dusk.bot/mcp/obsidian) | bitbonsai (community made) | your app starts a local node.js process over stdio | none, use a local folder path | add --read-only after the folder path |
| [okta](https://dusk.bot/mcp/okta) | okta (official) | okta hosts the server in its cloud | openid connect with pkce | grant only read scopes to the oidc app |
| [playwright](https://dusk.bot/mcp/playwright) | microsoft (official) | locally over stdio | none for the local server | none that the docs show |
| [postgres mcp pro](https://dusk.bot/mcp/postgres) | crystal dba, now maintained by johann schleier-smith (community made) | on your computer over stdio | postgres login in the connection uri | use --access-mode=restricted and a separate role with only the grants you need |
| [power bi](https://dusk.bot/mcp/power-bi) | microsoft (official) | microsoft hosts the remote server | microsoft entra id with oauth 2.0 | fabric iq tools are always read-only |
| [salesforce](https://dusk.bot/mcp/salesforce) | salesforce (official) | salesforce hosts it | per-user oauth 2.0 with pkce | for record lookups, connect to the sobject reads server |
| [salesforce dx](https://dusk.bot/mcp/salesforce-dx) | salesforce (official) | locally on your computer | authorize your org in salesforce cli with sf org login web | disable tools that write in your app |
| [sentry](https://dusk.bot/mcp/sentry) | sentry (official) | sentry hosts the server in the cloud | oauth with your sentry account on the first connection | keep only inspect issues & events selected at sign-in |
| [servicenow](https://dusk.bot/mcp/servicenow) | servicenow (official) | on your servicenow instance | oauth 2.0 authorization code with your servicenow account | ask an admin to expose only lookup tools. this limits mcp tools only |
| [sharepoint](https://dusk.bot/mcp/sharepoint) | microsoft (official) | microsoft hosts the remote work iq server | delegated sign-in through microsoft entra id | request only the work iq read permission |
| [slack](https://dusk.bot/mcp/slack) | slack (official) | slack hosts and manages the server | oauth with your slack workspace | use your own slack app and grant only read scopes under oauth & permissions |
| [splunk](https://dusk.bot/mcp/splunk) | splunk llc (official) | on your splunk search head or search head cluster | encrypted mcp token sent as a bearer token | ask your admin to restrict your role to read-only tools |
| [stripe](https://dusk.bot/mcp/stripe) | stripe (official) | stripe hosts the server | oauth with your stripe account | at sign-in, choose read for what you need and none for everything else |
| [supabase](https://dusk.bot/mcp/supabase) | supabase (official) | supabase hosts the server | browser oauth with automatic client registration | add read_only=true to the url to allow only read queries |
| [tableau](https://dusk.bot/mcp/tableau) | tableau (official) | tableau hosts it on every tableau cloud pod | oauth 2.1 with your tableau cloud account | an admin can restrict site tools to list-workbooks. this leaves oauth permissions unchanged |
| [terraform](https://dusk.bot/mcp/terraform) | hashicorp (official) | in a local docker container | no token for the public registry locally. hcp terraform and private modules need a token | use --tools to allow only the read tools you need |
| [unity](https://dusk.bot/mcp/unity) | unity (official) | on your computer, even offline | no separate mcp sign-in. the cli reads the editor’s local token automatically | use --tools to allow only the read commands you need |
| [zapier](https://dusk.bot/mcp/zapier) | zapier (official) | in zapier’s cloud | oauth in your app or a connection token | choose managed mode and keep only read actions |
| [zendesk](https://dusk.bot/mcp/zendesk) | zendesk (official) | remotely, with each tool running in its zendesk service | oauth 2.1 | keep only lookup tools under tools and agents |
