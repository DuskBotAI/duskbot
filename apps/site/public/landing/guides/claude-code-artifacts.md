---
title: "Claude Code artifacts, from first prompt to shared link"
description: "Turn a Claude Code session into a private page on claude.ai. Find it with /artifacts, choose who can open it and fix a missing link."
url: https://dusk.bot/guides/claude-code-artifacts
---

# how do i create and share a claude code artifact?

claude code artifacts are interactive pages that claude builds from your session and publishes privately on claude.ai. [1]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-code-artifacts#how-made)

ask claude code for an artifact in plain words, then use `Share` in the page header to choose who can open it. [1] type `/artifacts` in claude code to find it again. [1]

## should i use an artifact, a local html file or a deployed site?

an artifact works well for comparing two order forms. if the form needs to send orders directly to your server, [build a website with claude code](https://dusk.bot/guides/claude-code-websites) and deploy it with your own backend. [1]

| what you need | what to choose | why |
| --- | --- | --- |
| a draft without a hosted link [1] | local html file | turn off artifacts and ask claude to write `draft.html` in your project |
| a copy of the layout you approved [1] | local html file | save the artifact’s source as `approved.html` before anyone changes the layout |
| a pull request walkthrough [1] | artifact | put each explanation beside the line of code it refers to |
| a running investigation [1] | artifact | claude can add findings to a timeline while readers keep the same tab open |
| a dashboard for teammates [1] [3] | artifact with a claude.ai connector | by default, each viewer sees the data their account can access |
| a mockup anyone can open [1] | public artifact | anyone with the link can view it without signing in, if your plan and organization allow public sharing |
| a tool that calls your own api [1] | deployed site | the artifact viewer blocks direct `fetch` and `WebSocket` calls to your server |
| live data for visitors who haven’t signed in [1] | deployed site | artifact connectors don’t run for those visitors |
| a file anyone can download [1] | deployed site | outside your organization, a public link alone doesn’t give someone access to an artifact’s download button |

## how do i make my first claude code artifact?

**ask for an artifact in a normal message.** the `/artifacts` command opens a list of pages you already have. [1] [2]

you need a pro, max, ultra, team or enterprise plan and a claude.ai login. [1]

anthropic hosts the page even when it’s private. depending on your permission mode, claude can publish without asking first. generating the page also uses output tokens. [1]

for a [product review](https://dusk.bot/guides/claude-code-for-product-managers), give the reader a choice they can see. paste this at the claude code prompt.

```
make a private artifact called delivery form review. compare labels above the fields with labels beside them. use the same address fields in both layouts. add a phone view. use sample data only.
```

claude prints the link and opens the page in your browser. [1] switch to the phone view to see which labels wrap onto another line.

if an approval prompt says `Also makes 1 edit to that file on disk.`, approving it changes your local file too. [1]

see also: [claude image generation](https://dusk.bot/guides/can-claude-generate-images)

## how do i find an artifact and update the same link?

**open the artifact list at the claude code prompt.** it works in a new session and after `/clear` because claude reads the list from your account. [1]

```
/artifacts
```

look under `This session` first. select a title, then choose what to do. [1]

- o opens the page in your browser. [1]
- c copies its link. [1]
- Enter attaches the artifact to your session. if you already attached it, Enter opens it in your browser. [1]

for the latest artifact in your session, hold Ctrl and press the right bracket key (`]`). you can also find pages you created at `claude.ai/code/artifacts`. [1]

claude publishes revisions at the same address. [1] anyone who has the page open sees the changes live. [1] to keep a copy of the earlier layout, ask claude to save its source to a local file first. [1]

attach the delivery form or paste its link into a new session. then type this at the claude code prompt.

```
add an optional delivery instructions field to both layouts. keep the phone view and update the same artifact.
```

## who can open a claude code artifact?

**only you can open a new artifact.** copying its link doesn’t grant anyone access. open the page in your browser and select `Share` in the header. [1]

- **pro, max and ultra.** keep the page private or make a public link. anyone with that link can open it without a claude.ai account. [1]
- **team and enterprise.** invite specific people in your organization or give everyone in it access. viewers sign in as members. to let a teammate change the page, add them in `Share` and choose `Editor`. [1]

a public link can expose any code or customer details you included. review the contents before you share it. [1]

on team and enterprise, public sharing starts off. [1] an owner can turn it on at `Organization settings` > `Artifacts` > `External sharing` on claude.ai. [1]

turning that switch off blocks existing public links. turning it back on makes those links work again. [1]

## why did claude code give me an html file instead of a link?

**if you asked for an artifact and got only a local file, your session couldn’t publish.** start with how you signed in. [1]

if you see `Artifacts need a claude.ai login`, type this inside claude code and sign in with your claude.ai account. [1]

```
/login
```

if you still get a file, work through these causes.

1. **plan.** the free plan supports artifacts in [claude chat](https://dusk.bot/vs/claude-vs-claude-code). claude code requires pro, max, ultra, team or enterprise. [3] [1]
2. **credentials.** sessions using an api key, gateway token or cloud provider credentials can’t publish. amazon bedrock, google cloud’s agent platform and microsoft foundry don’t support artifacts. [1]
3. **how you started claude.** artifacts default to off in scripts using `-p`, the agent sdk and the github action. try an interactive terminal session. look for `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` in your environment too. [1]
4. **organization policy.** customer-managed encryption keys, hipaa and zero data retention each rule out artifacts. an owner can also turn them off for everyone. [1]
5. **app and version.** you need claude code v2.1.281 or later. use the terminal, the `VS Code` extension, a cloud session or the claude desktop app version 1.13576.0 or later. [1] for `claude remote-control`, start the session yourself. for claude tag, your organization must enable both claude tag and artifacts. [1]

if claude says it can’t load the organization’s policy, ask your network administrator to allow `api.anthropic.com`. claude retries in the background. [1]

## why can my teammate open the dashboard but see no data?

**each viewer uses their own connected account by default.** a teammate can open the dashboard and still lack access to the numbers behind it. [1]

live connector calls need claude code v2.1.209 or later. [1] earlier versions put the data claude gathered during the session into the page. [1]

- **one teammate sees an empty chart.** ask them to add the missing [claude connector](https://dusk.bot/guides/claude-connectors) at `claude.ai/customize/connectors` and reload. reloading also gives them another chance to approve access. [1]
- **everyone sees an empty chart.** make sure the page calls a connector from claude.ai. a local server in `.mcp.json` can supply data while claude builds the page. the published page can’t call it. [1]
- **a visitor opens the public link.** connector calls won’t run if the visitor signs out or belongs to another organization. [1]

on team and enterprise, an owner controls connector access separately at `Organization settings` > `Capabilities` > `Enable artifact connectors`. [1]

before you turn on `Live sharing` for a dashboard, review what the queries return. the calls you share use your account. [1] [3]

## how do i delete an artifact or turn artifacts off?

**deleting an artifact permanently breaks its link for everyone, including you.** you can’t undo it. [1]

to delete a page you own, open a claude code session outside the cloud. type `/artifacts`, select the page, press d and confirm. [1]

to stop claude code from publishing artifacts in your sessions, open settings at the claude code prompt. [1]

```
/config
```

turn off `Artifacts`. claude code writes `"enableArtifact": false` to your [user settings](https://dusk.bot/guides/claude-code-settings). you can also set `CLAUDE_CODE_DISABLE_ARTIFACT=1` in your environment. [1]

for one project, set `"enableArtifact": false` in `.claude/settings.json` or `.claude/settings.local.json`. claude code honors that setting from v2.1.242 onward. setting it to `true` in either file won’t override a block. [1]

on team and enterprise, an owner can turn off `Artifacts` under `Organization settings` > `Artifacts` on claude.ai. to keep internal sharing available, turn off only `External sharing`. [1]

see also: [claude artifacts](https://dusk.bot/guides/claude-artifacts)

## questions

### why did i get a link without a browser tab?

a prompt sent through [remote control](https://dusk.bot/claude-code-from-your-phone) won’t open a tab on the computer running claude code. open the link yourself. for prompts you typed at the terminal, look for `CLAUDE_CODE_ARTIFACT_AUTO_OPEN=0` in your environment. that setting stops the browser from opening automatically. [1]

### how big can a claude code artifact be?

the rendered page can be up to 32 mebibytes in claude code v2.1.352 or later. [4] v2.1.348 raised the page limit from 16 to 23 mebibytes. [4] large embedded images often cause size errors. ask claude to draw diagrams with svg or summarize a large dataset before publishing again. [1]

### can claude code read comments on an artifact?

yes, from v2.1.221 onward. before v2.1.326, claude needs feature-flag fetching on to read or watch comments. [1] give someone in your organization the `Commenter` role in `Share`. paste the artifact’s link into claude code and ask it to read the comments. [1]

your session can read a thread another editor activated. claude can reply to or resolve only threads you activate yourself. you need edit access to do that. send your own comment with `Send to Claude` selected or mention `@claude` in it. [1]

automatic replies need v2.1.228 or later and depend on your permission mode. people with only a public link can’t see the comments. [1]

### why won’t the download button on my artifact work?

the viewer blocks downloads that the page starts through `data:` or `blob:` links. ask claude to rebuild the button with the downloads capability. people outside your organization who only have a public link still can’t use it. [1]

some sessions offer a command that tells claude which artifact capabilities your account has. type it at the claude code prompt. [2]

```
/artifact-capabilities
```

## sources

1. [claude code artifacts, sharing and page limits](https://code.claude.com/docs/en/artifacts), checked 29 december 2026
2. [claude code commands for artifacts](https://code.claude.com/docs/en/commands), checked 29 december 2026
3. [artifacts in claude chat and claude code](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them), checked 29 december 2026
4. [claude code changelog, artifact size limits](https://code.claude.com/docs/en/changelog), checked 29 december 2026

## read next

- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**claude code vs cursor: which one should i pay for?** one editor, two ways to pay for claude.](https://dusk.bot/ai-plans/claude-code-vs-cursor)
- [**should i use claude code or gemini cli?** personal google accounts now use antigravity.](https://dusk.bot/ai-plans/claude-code-vs-gemini-cli)
- [**claude code vs github copilot: which should i pay for?** which plan pays when claude writes the fix?](https://dusk.bot/ai-plans/claude-code-vs-github-copilot)
- [**claude code vs opencode: which should i use?** one claude plan, two coding tools, and the rules to check.](https://dusk.bot/ai-plans/claude-code-vs-opencode)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
