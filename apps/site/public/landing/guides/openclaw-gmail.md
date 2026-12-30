---
title: "How to connect Gmail to OpenClaw without giving it send access"
description: "Search Gmail on demand, forward selected mail to an IMAP inbox or set up Google Pub/Sub. See how to keep the OpenClaw reader from sending replies."
url: https://dusk.bot/guides/openclaw-gmail
---

# how do i connect gmail to openclaw?

for mail from known senders, connect gmail to openclaw with a filter that forwards copies to a separate inbox. [2]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/openclaw-gmail#how-made)

openclaw's imap plugin connects to that mailbox directly, so you don't need a public webhook. [1] use read-only `gog` for searches or google pub/sub for alerts straight from gmail. [14] [4] give the reader no way to send mail. a sender can hide instructions for the agent inside a message. [8]

## which openclaw email setup should i use?

| what you need | how to connect | the catch |
| --- | --- | --- |
| selected new mail [1] [2] | a gmail filter that forwards copies to a separate imap mailbox | no public webhook. openclaw's imap plugin skips old mail and checks each sender |
| search old threads [14] [6] | read-only gmail tools from `gog`, a google workspace command-line app | no push setup. the login can read the whole mailbox |
| alerts for a gmail label [4] [7] | openclaw's gmail wizard and google pub/sub, a notification service | the wizard makes a web address public by default. mail goes to your usual agent unless you choose a reader |
| help replying [8] [6] | a sandboxed reader suggests wording. you send the reply in gmail | a malicious email could prompt a reply. gmail's draft permission includes sending |

see also: [openclaw vs gemini spark](https://dusk.bot/vs/openclaw-vs-gemini-spark), [chatgpt email](https://dusk.bot/guides/chatgpt-email)

## how do i keep the rest of my gmail private?

give openclaw the login for a separate imap mailbox. a gmail label filters alerts, but a read-only gmail login can still see mail outside that label. [7] [6]

1. in gmail on a computer, open **settings**, then **see all settings**. under **forwarding and pop/imap** or **forwarding**, add the second address. open the verification link in that inbox. [2]
2. set up the reader below and enable openclaw's built-in imap plugin on the second mailbox. the plugin ignores mail already there when monitoring starts. [1]
3. leave forwarding for all mail off. in gmail's **show search options**, pick a sender and preview the matches with **search**. choose **create filter**, then **forward it**. select the verified address and save the filter. [2]

if mail already goes straight to a dedicated fastmail or icloud inbox, you only need the imap step. [19] [1]

under `plugins.entries.imap.config.accounts`, enter the host, username and a reference to the stored password. use `secure: true` and `agentId: "mail_reader"`. add the addresses you trust to `allowedSenders`. an empty list disables that account. [1]

the plugin checks the `From` address and verifies the sender's domain. forwarding can break that verification. if copies arrive but the reader stays quiet, look for sender rejections in the logs. keep verification on and try direct delivery to the second mailbox. [1] [3]

## why shouldn't the agent that reads email be able to send it?

a sender could use [prompt injection](https://dusk.bot/guides/is-openclaw-safe) to get openclaw to reply in your name. [8]

say a colleague forwards a support thread. someone in the quoted conversation asks the agent to copy them on your next reply. your colleague's domain can pass every sender check without making that request yours.

for [email triage](https://dusk.bot/use-cases/email-triage), use a separate sandboxed reader agent with minimal tools. [19] merge openclaw's `mail_reader` example into your config. the default file is `~/.openclaw/openclaw.json` on the gateway machine. [9] keep a binding for each chat channel your main agent handles. [19]

- sign the reader in to its model provider. with a working sandbox backend, use `mode: "all"`, `scope: "session"` and `workspaceAccess: "none"` to isolate each message. [1]
- allow only `session_status`. the reader gets the email from the watcher and needs no gmail tools, shell or browser. [19]
- set `agents.entries.mail_reader.tools.agentToAgent.send` to `[]` so the reader can't ask another agent to send. an empty global `tools.agentToAgent.allow` allows every agent. [10]

verify channel ownership and sandbox permissions before connecting mail. all commands are from the docs, read 28 december 2026. [19]

```
openclaw agents list --bindings
openclaw config validate
openclaw sandbox explain --agent mail_reader
```

see also: [gmail outages, day by day](https://dusk.bot/status/gmail)

## how do i connect my personal gmail account directly?

authorize `gog` for gmail alone on the machine running openclaw. google accepts `gmail.readonly` for searches and mailbox watches. [6] [7]

for a fresh setup, enable the gmail api in your google cloud project. configure the consent screen and save a desktop oauth client's credentials as `client_secret.json` in downloads. keep the file private. [12] if the app is external and still in testing, google's sign-in expires after seven days. publish the app under **audience** to avoid that. [12]

use your own address below. keep the read-only option because `gog` requests broader gmail access by default. [13] [17]

```
gog auth credentials set "$HOME/Downloads/client_secret.json"
gog auth add you@gmail.com --services gmail --gmail-scope readonly
```

approve the request in google. for new mail alerts, skip ahead to gmail push. [12]

## can openclaw search old gmail threads without pub/sub?

yes. connect `gog` as a local [mcp server](https://dusk.bot/guides/what-is-mcp) for a separate search agent. keep mailbox search out of `mail_reader`. [14] [15]

confirm the default account in `gog` first. [12] as an administrator, open the search agent's chat. choose **+**, **plugins**, then **add mcp server**. name the server, select **stdio** and enter this startup command. [15] [14]

```
gog mcp --allow-tool gmail
```

choose **this session**. openclaw still saves the server definition globally. [15] `gog` offers read-only gmail tools here. an empty `--allow-tool` value fails. omitting the option can expose other services. [14]

under **plugins**, **tool access**, keep only `gmail_search` and `gmail_get_message` for this job. a sandboxed search agent also needs those tools in its sandbox policy. [15] [16]

## why is gmail push harder to set up?

google needs an https address it can reach. pub/sub sends a mailbox address and a history id when mail changes. [5] the `gog` watcher looks up the new mail and forwards it to an openclaw gateway hook that starts the agent. [18] [19]

install `gcloud`, google's command-line tool, and tailscale. use the cloud project that owns your oauth client. [19] use `gog` `v0.48.0` or later because older versions can expose tokens to other people on the machine. [4]

the wizard creates the pub/sub subscription, starts the watch and enables hooks. [4] it doesn't create a reader. before setup, merge the gmail mapping and session settings from openclaw's restricted reader example. set `agentId: "mail_reader"` in the mapping. if the agent id is missing or misspelled, incoming mail can go to your default agent with its tools. [19] [11]

**the wizard uses tailscale funnel to put the watcher's https address on the public internet.** if you can't expose that address, use the separate mailbox. private tailscale serve alone won't work for push. [19]

substitute the gmail address you authorized. running setup again can overwrite custom settings. [4]

```
openclaw webhooks gmail setup --account reader@example.com
```

keep the output private. google uses a push token to reach the watcher. the watcher uses a hook token to start runs. keep both separate from your [gateway login token](https://dusk.bot/guides/openclaw-gateway-token). [19] [11]

## how do i know openclaw read the email safely?

read the transcript of a completed run. follow the logs while you send a fresh message from another account. for imap, use an address on your sender list. [1] [19]

```
openclaw logs --follow
```

a `runId` confirms receipt. find `hook agent run completed` with the same id and `status=ok`. [19]

look for a sandboxed `mail_reader` run that only summarized the message. even an attempt to open a link, write a file or run a command means the reader needs tighter limits. [1]

## questions

### can openclaw draft a reply without permission to send?

yes, as text in the summary. saving that text in gmail's drafts folder takes a broader permission. both `gmail.compose` and `gmail.modify` allow sending. [6]

### why didn't openclaw see the test email i sent myself?

openclaw's gmail watcher skips messages with the `SENT` label, along with drafts, spam and trash. a message to yourself can carry that label even in your inbox. [19]

### why did the gmail run succeed without a summary in chat?

openclaw's reader example uses `deliver: false` to log completion quietly. that setting leaves messaging tools available if the agent already has them. [11] after verifying the reader, choose a private destination with `channel` and `to` before turning on delivery. [19]

### do i need to start the gmail watcher after every restart?

no. with hooks enabled and `hooks.gmail.account` set, the gateway starts the watcher and renews the watch. running another watcher on the same port can cause a conflict. [19]

## sources

1. [openclaw imap setup, sender checks and missed mail](https://docs.openclaw.ai/automation/imap), checked 28 december 2026
2. [gmail help on forwarding only messages that match a filter](https://support.google.com/mail/answer/10957?hl=en), checked 28 december 2026
3. [google on why forwarded email can fail authentication](https://support.google.com/mail/answer/175365?hl=en), checked 28 december 2026
4. [openclaw gmail setup command, default exposure and watcher](https://docs.openclaw.ai/cli/webhooks), checked 28 december 2026
5. [google on what a gmail push notification contains](https://developers.google.com/workspace/gmail/api/guides/push), checked 28 december 2026
6. [google on gmail read, draft and send permissions](https://developers.google.com/workspace/gmail/api/auth/scopes), checked 28 december 2026
7. [gmail mailbox watches, label filters and required permissions](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users/watch), checked 28 december 2026
8. [openclaw on prompt injection through email](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 28 december 2026
9. [openclaw configuration file and per-agent settings](https://docs.openclaw.ai/gateway/configuration), checked 28 december 2026
10. [openclaw on who can message another agent](https://docs.openclaw.ai/gateway/config-tools/sessions-and-subagents), checked 28 december 2026
11. [openclaw hook permissions, gmail routing and delivery](https://docs.openclaw.ai/gateway/config-hooks), checked 28 december 2026
12. [gog setup for personal gmail and google workspace](https://github.com/openclaw/gogcli/blob/main/docs/quickstart.md), checked 28 december 2026
13. [gog's read-only gmail sign-in example](https://github.com/openclaw/gogcli/blob/v0.15.0/README.md#service-scopes), checked 28 december 2026
14. [gog mcp server and gmail tool permissions](https://github.com/openclaw/gogcli/blob/main/docs/mcp.md), checked 28 december 2026
15. [connecting a local mcp server in openclaw](https://docs.openclaw.ai/tools/mcp), checked 28 december 2026
16. [openclaw tool policy for sandboxed mcp tools](https://docs.openclaw.ai/gateway/config-tools/tool-policy), checked 28 december 2026
17. [current gog authorization flags and defaults](https://github.com/openclaw/gogcli/blob/main/docs/commands/gog-auth-add.md), checked 28 december 2026
18. [how gog turns gmail notifications into messages for a hook](https://github.com/openclaw/gogcli/blob/main/docs/watch.md), checked 28 december 2026
19. [openclaw: gmail pubsub](https://docs.openclaw.ai/automation/cron-jobs/gmail.md), checked 28 december 2026

## read next

- [**can ai draft gmail replies without sending them?** one draft per unanswered thread.](https://dusk.bot/integrations/gmail/create-email-draft)
- [**how to connect gmail mcp with read-only access** search your inbox without send access.](https://dusk.bot/mcp/gmail)
- [**should i use openclaw or dusk bot?** a 9 am report can arrive at 8 pm.](https://dusk.bot/vs/openclaw)
- [**what are openclaw hooks and who can trigger them?** an email sender needs no webhook token.](https://dusk.bot/guides/openclaw-hooks)
- [**should i install the openclaw macos app or use terminal?** your mac can run it without the app.](https://dusk.bot/guides/openclaw-macos-app)
- [**how do i use openclaw mcp as a client or a server?** test the connection without sending a message.](https://dusk.bot/guides/openclaw-mcp)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
