---
title: "Gong MCP server setup, permissions and credits"
description: "Connect Gong MCP to Claude, Claude Code, Codex or Grok Build. Get the admin callbacks, limit access to reads and find a call without using Gong credits."
url: https://dusk.bot/mcp/gong
---

# how to connect gong mcp and read sales calls

gong’s official mcp server at `https://mcp.gong.io/mcp` lets your ai app read gong calls. [1] [2] sign in to gong with oauth. [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/mcp/gong#how-made)

any gong plan works, but you need a paid seat. collaborators can’t connect. a gong tech admin must enable your app before you can sign in. [1]

## at a glance

| gong | official |
| --- | --- |
| who makes it [25] | gong |
| address [1] | `https://mcp.gong.io/mcp` |
| where it runs [6] | remote, hosted by gong |
| sign-in [3] | oauth with your gong account |
| what you need [1] | a paid gong seat. collaborators can’t connect |
| read-only switch [1] | approve only read access when you connect to gong |
| cost [26] | ai analysis of calls and emails uses gong credits |

## connect gong

**approve read access only** when you sign in to gong. [1] with write access, `run_agent` can change gong or crm records. claude’s **Research** can call tools without asking again. [1] [10]

find your admin under your profile → **My settings** → **Technical administrators** → **Show All**. [21]

**for the tech admin**

1. open **Admin center** → **Settings** → **Ecosystem** → **MCP** → **MCP servers** → **New MCP server integration**. [1]
2. name it after the app. enter its callback from the setup row below in **Redirect URI**. [1] the grok build plugin readme says gong accepts only https callbacks. [6]
3. choose **Automatic** for the setup rows below. it skips client credentials and allows personal ai accounts. everyone still signs in. to block personal accounts, see the **Manual** instructions below. [2]
4. keep **Personal access**, the default, to respect each person’s gong permissions. **Shared access** exposes company-wide data. saving locks both choices. click **Save**. [3] [23]
5. to limit everyone to reads, open **More actions** → **Edit**. keep only `mcp:read` in the integration’s scopes. click **Save changes**. [3] [23]

**claude code**

use claude’s callback `https://claude.ai/api/mcp/auth_callback` [1]

with a claude.ai login, look for gong in `/mcp` first. [7]

run in your terminal if gong is missing

```
claude mcp add --web gong https://mcp.gong.io/mcp
```

click **Connect** and sign in. run `/reload-plugins` then `/mcp`. `--web` needs v2.1.330 or later on pro, max or ultra, v2.1.332 or later on team or enterprise. [7]

**claude, on the web and in the desktop app**

gong lists claude pro, max, team or enterprise. register `https://claude.ai/api/mcp/auth_callback` [1]

on web or desktop, open **Connectors** → **+** → **Gong** → **Connect**. sign in to gong. on team or enterprise, an owner enables gong first. [8] [9]

**codex**

gong lists chatgpt plus, pro, business, enterprise or edu. register chatgpt’s callback `https://chatgpt.com/connector/oauth/5WeF23mjRcsx` [1]

in chatgpt desktop, open **Plugins** → **Gong** → **+**. sign in to gong and start a new codex chat. the ide extension doesn’t support plugins. [11] [12]

codex cli defaults to an http callback. [24] the grok build plugin readme says gong accepts only https callbacks. [6] if gong rejects yours, use chatgpt desktop or point `mcp_oauth_callback_url` in `~/.codex/config.toml` at an https endpoint that forwards to codex. register the exact callback `codex mcp add` prints. [24]

**cursor (now grok build)**

register `https://www.cursor.com/agents/mcp/oauth/callback` [6]

approve only read access in gong. for **Manual**, configure the credentials under **Dashboard** → **Plugins** → **Configure**. [6] [1]

type in grok build chat

```
/add-plugin gong
```

sign in to gong. if desktop sends you to `localhost`, use grok build on the web. [13] [14]

**dusk bot, which we make**

use **Automatic**. open the app remotely over https using **My Cloud**, a hosted workspace or an https server. register `https://YOUR_HOST/mcp-oauth/callback` using your workspace host. [15]

open **Connect apps** → **MCP servers** → **Add server**. paste `https://mcp.gong.io/mcp`, choose **Add** and sign in to gong. [15]

see also: [salesforce](https://dusk.bot/mcp/salesforce), [zendesk](https://dusk.bot/mcp/zendesk)

## what it can read and change

connecting alone runs no gong agent. your app can look up workspace and deal ids automatically. [4]

|  | read | change |
| --- | --- | --- |
| call search [2] [4] | find calls by title, participant, deal or date | no |
| transcripts [2] [4] | read one call in pages, with speakers and timestamps | no |
| accounts and deals [2] [4] | find objections, risks and next steps or generate a brief | no |
| conversation research [2] [4] | compare calls and emails in one workspace | no |
| gong agents [2] [4] | list available agents and read their details | `run_agent` can create or update gong and crm records |

## a safe first question

paste this into your ai app

```
what’s my latest gong call from the past seven days? use search_conversations with my email as a participant. ask for my workspace or email if needed. return only the title, date and duration. skip transcripts and ai analysis.
```

in gong, open **Conversations** → **Search**. select yourself under **Participants** and sort by date, newest first. compare the first call card. [16]

if it differs, match the workspace and dates. this search uses no gong credits. [4] [5]

## why does my mcp connections show other apps?

under your profile → **My MCP connections**, gong acts as the client. for example, ai briefer can pull [jira](https://dusk.bot/mcp/jira) tickets into a brief. [17]

when claude reads a gong call, gong acts as the server. your admin sets up that direction under **MCP servers**. [18] [1]

## which requests spend gong credits?

call searches, transcripts and id lookups cost no gong credits. account questions, deal questions, briefs and research spend credits on analysis. repeating a question spends credits again. [5]

each successful `run_agent` call spends company credits under your name. [5]

`ask_deal` looks back 30 days by default. `generate_brief` starts at 90. name one deal and give both dates to limit the analysis. [4]

## can we block personal ai accounts?

choose **Manual**. gong blocks marketplace connections. only the app with gong’s client id and secret can connect. keep the secret out of chat, git and shared files. [2]

- **claude and claude code**. an owner opens **Organization settings** → **Connectors** → **Add** → **Custom** → **Web**. enter `https://mcp.gong.io/mcp` and choose **OAuth** → **Your own OAuth client**. enter both credentials. claude code can use that connector through your claude.ai login. [10] [7]
- **codex cli**. use the https callback above. add `--oauth-client-id "$GONG_CLIENT_ID" --oauth-client-secret "$GONG_CLIENT_SECRET"` to `codex mcp add gong --url https://mcp.gong.io/mcp`. codex stores the secret in `config.toml`. keep it private. [24]
- **grok build**. under **Dashboard** → **Plugins** → **Configure**, enter **Gong Client ID** and **Gong Client Secret**. everyone still signs in. [6]
- **dusk bot**, which we make, uses an http callback for pre-registered clients. [15] the grok build plugin readme says gong accepts only https callbacks. [6] if gong rejects the http callback, use **Automatic** over https if your company allows it. [15]

switching registration types requires deleting and recreating the integration. gong revokes every token, so everyone must reconnect. [23]

## when it does not connect

| what you see | why | what to do |
| --- | --- | --- |
| gong says your company hasn’t authorized the app [1] [6] | the app registered, but gong found no matching integration. | ask your tech admin to compare **Redirect URI** with your app’s https callback above and confirm the registration type. |
| briefs work but call search and transcripts are missing [2] [1] | shared access excludes both tools. | request a personal integration. if you already have one, refresh the connector or reconnect. |
| search misses last quarter’s calls [4] | `search_conversations` defaults to the last 30 days. | give the quarter’s start and end dates and name the workspace. |
| deal questions fail but call searches still work [5] [19] [22] | you may have reached your monthly cap or exhausted company credits. | ask your admin to review the balance and **Credit profiles** under **Admin center** → **Settings** → **Reports** → **Gong credits**. |

see also: [gong status](https://dusk.bot/status/gong)

## when a plain integration is simpler

need one quote? open the call’s **Transcript** tab in gong. type a phrase in **Search in transcript**. click the matching line to hear it. [20]

for a one-off brief, generate it inside gong. that uses no gong credits. [19]

## questions

### can i get a whole email thread?

no. ask `research_conversations` to include sources. gong can return supporting email excerpts and links to the conversations it used. [2] [4]

### what happens when a gong agent needs approval?

the run stops and fails. gong charges your company credits for successful runs only. [4] [5]

### how can an admin cut off access?

in **MCP servers**, open the integration’s **More actions** menu and choose **Disable**. gong revokes all its active tokens. everyone must authorize again if you re-enable it. [23]

## sources

1. [gong: enable supported ai tools](https://help.gong.io/docs/enable-supported-ai-tools-for-gong), checked 29 december 2026
2. [gong: mcp server tools and access](https://help.gong.io/docs/about-gong-mcp-server), checked 29 december 2026
3. [gong: create an mcp server integration](https://help.gong.io/docs/create-an-integration-to-connect-to-the-mcp-server), checked 29 december 2026
4. [gong: mcp server tool reference](https://help.gong.io/docs/gong-mcp-server-tools), checked 29 december 2026
5. [gong: how mcp tools consume credits](https://help.gong.io/docs/how-mcp-server-tools-and-apis-consume-credits), checked 29 december 2026
6. [grok build: gong plugin setup and https callback](https://raw.githubusercontent.com/cursor/plugins/main/third_party/gong/README.md), checked 29 december 2026
7. [anthropic: claude code and web connectors](https://code.claude.com/docs/en/mcp.md), checked 29 december 2026
8. [anthropic: verified gong connector](https://claude.com/marketplace/plugins/gong), checked 29 december 2026
9. [anthropic: connect services to claude](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), checked 29 december 2026
10. [anthropic: custom oauth clients and research approvals](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), checked 29 december 2026
11. [openai: gong plugin for chatgpt and codex](https://openai.com/business/plugins/gong/), checked 29 december 2026
12. [openai: install plugins in codex](https://learn.chatgpt.com/docs/plugins?surface=cli), checked 29 december 2026
13. [grok build: mcp oauth callbacks](https://docs.grok.com/build/agents-window/mcp.md), checked 29 december 2026
14. [grok build: gong marketplace plugin](https://cursor.com/marketplace/cursor/gong), checked 29 december 2026
15. [duskbotai: custom mcp servers and remote browser sign-in](https://github.com/DuskBotAI/duskbot/blob/main/docs/custom-mcp-servers.md), checked 29 december 2026
16. [gong: search and sort calls](https://help.gong.io/docs/search-for-calls), checked 29 december 2026
17. [gong: review your mcp connections](https://help.gong.io/docs/review-your-mcp-connections), checked 29 december 2026
18. [gong: mcp client and server differences](https://help.gong.io/docs/about-gong-mcp), checked 29 december 2026
19. [gong: credits, monthly limits and manual briefs](https://help.gong.io/docs/about-gong-credits), checked 29 december 2026
20. [gong: work with the call transcript](https://help.gong.io/docs/view-a-call-transcript), checked 29 december 2026
21. [gong: find your technical admin](https://help.gong.io/docs/find-your-technical-or-business-admin), checked 29 december 2026
22. [gong: create and manage credit profiles](https://help.gong.io/docs/create-and-manage-credit-profiles), checked 29 december 2026
23. [gong: manage and disable mcp server integrations](https://help.gong.io/docs/manage-mcp-server-integrations), checked 29 december 2026
24. [openai: codex mcp oauth callbacks and plugin servers](https://learn.chatgpt.com/docs/extend/mcp.md?surface=cli), checked 29 december 2026
25. [gong: microsoft partnership and mcp server](https://www.gong.io/press/gong-partnering-with-microsoft-to-enable-enterprises-to-automate-workflows-act-faster-and-win-more-revenue-with-ai), checked 29 december 2026
26. [gong: credit consumption for ai analysis](https://help.gong.io/docs/guide-optimize-credit-consumption-for-mcp-server-tools-and-apis), checked 29 december 2026

## read next

- [**slack mcp setup and client ids by app** find the thread without posting.](https://dusk.bot/mcp/slack)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how do i connect an ai agent to my apps?** find a free slot before you book it.](https://dusk.bot/guides/ai-agent-integration)
- [**which ai sales agent should i use?** which emails wait for your approval?](https://dusk.bot/guides/ai-sales-agent)
- [**best mcp servers by job** pick the server that fits the job.](https://dusk.bot/guides/best-mcp-servers)
- [**which mcp servers should i add to claude code?** pick the server that saves you a copy and paste.](https://dusk.bot/guides/best-mcp-servers-for-claude-code)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
