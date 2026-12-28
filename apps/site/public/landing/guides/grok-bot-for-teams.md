---
title: "How Grok Bot works for teams and what stays private"
description: "Share a Grok Bot in Slack or Microsoft Teams. See whose computer it uses, who can edit it and when a teammate can make changes through your login."
url: https://dusk.bot/guides/grok-bot-for-teams
---

# how does grok bot work for teams?

you need a team or enterprise plan and at least one teammate to share a grok bot. [20] only the owner and managers can edit its settings. [20]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/grok-bot-for-teams#how-made)

your chats stay private, but you share the bot's apps, secrets, skills and files. [20] in slack channels and group chats, the bot uses a shared computer. [21]

## who can edit a team bot or add it to slack?

**the owner and managers can do both, subject to your team's sharing policy.** [1] [2]

| role | what they can do | where to look |
| --- | --- | --- |
| owner (creator) [1] [2] | everything a manager can do, plus stop sharing | **Share** > **Only you** |
| manager [1] [2] | edit settings, review suggestions, share and connect to slack | the bot's details beside the chat |
| collaborator [1] [2] | chat and suggest changes to team memory | **+** > **Browse Team Bots** > **Add** |
| grok team admin [3] | change who can use the bot | **Shared Bots** > **Manage Bots** > **Access** on the dashboard |
| slack workspace admin [2] | approve a pending installation | the owner sees **Awaiting admin approval** |

see also: [grok bot vs chatgpt](https://dusk.bot/vs/grok-bot-vs-chatgpt)

## which plan do we need?

**you need a team or enterprise plan and at least one other person on your team.** [20]

on a legacy account, you can get individual access by signing in with the grok account assigned a seat on a self-serve grok business plan. [3] [22]

- **teams.** grok bot is on by default. **Privacy Mode (Legacy)** and legacy request-based plans block it. [3]
- **enterprise.** an admin enables it at `grok.com/dashboard/grok-bot` and can limit access with **Manage Group Access**. [3]

the x subscription's [team seats](https://dusk.bot/guides/grok-bot-pricing) start at $30 a month for premium. you can mix premium, super and ultra. [7] the invite also offers a **Free** seat, which doesn't include grok bot. [8] [22] each paid seat gets a weekly allowance. the team shares prepaid credits for extra usage. [9]

inviting from a personal plan? **Seat** defaults to your tier. when your first teammate joins, you switch to a team plan and pay for their seat for the rest of the billing period. [8]

## how do i share with one teammate or everyone?

**open the cloud bot's chat and choose Share.** bots running on your computer stay personal. a [template](https://dusk.bot/guides/grok-bot-marketplace) gives each person a separate copy. [2]

1. in the sidebar, choose **+** > **Create a Bot**. name it and give it a job, like finding launch dates in a spreadsheet. [2]
2. add only what everyone you invite may use. only you see the **Draft**. choose **Publish** when ready. [2]
3. at the top right of the chat, open **Share** > **Who has access**. choose your team, **Everyone in your organization** or **People you invite**. [2]
4. invite individuals under **Add people or groups**. to let someone edit, open their role and choose **Manager**. choose **Copy link**. [2]

if **Share** is disabled, ask a team admin to share it. **Sharing** > **Bot sharing** defaults to **Everyone**. **Admins only** leaves existing shares intact. [21] [3]

if a teammate sees **Bot Not Found** or **No Access to This Bot**, ask the owner or a manager to share it with them. [6]

## what stays private when we use the same bot?

**the owner and managers can't read your private chat.** what the bot learns about you stays there. [1]

- **private chat or slack direct message.** the bot normally uses your cloud computer. teammates can't reach it. your personal bots share its files, browser sessions and logins. [3] [22]
- **slack channels, threads, group direct messages and grok bot group chats.** the bot uses a separate shared computer. [3]

on desktop, click the bot's name and open **Library**. **Private to you** lists work it made for you. **Bot's files** includes the bot's files and pages shared with the team. [10] [23]

team memory applies to everyone. lessons from the owner or managers take effect immediately. a collaborator's suggestion waits for review. [20] the owner or a manager opens **Review learnings** and chooses **Approve** or **Reject** under **To review**. approved suggestions appear under **Recently learned**. [2]

## can a teammate make changes using my login?

**yes. sharing a connector login lets anyone using the bot make changes as you.** [2] **Sharing** > **Allow Shared Logins** is off by default. [21]

if an admin enables it, the owner or a manager can open **Setup** > **Service accounts** > **Shared connectors**. select the app and choose **Use individual accounts**. to end a shared login, choose **Stop sharing** on its row. [2]

keep your login private. the owner or a manager can give the bot a separate login under **Manage** > **General** > **Bot's accounts** > **Add** > **Bot's vault login**. [24] some apps also let the bot sign in with its own account. [2]

in private, the bot asks before using your apps. [1] it can't use your personal vault. keys under **Secrets** work in everyone's chat even though the values stay hidden. [11]

**don't count on an approval card in slack.** **Auto-review** starts on, and most actions run without asking. [25] [12]

grok's guides disagree here. the user guide says only the requester can approve in slack threads and group chats. [12] the security guide says nobody can and review is off there unless an enterprise admin enables **Enforce Auto-review**. [13]

for the launch calendar in google sheets, give the connected account **Viewer** access. that account can look up a deadline without being able to move it. [14]

see also: [grok bot connectors](https://dusk.bot/guides/grok-bot-connectors), [grok bot safety](https://dusk.bot/guides/is-grok-bot-safe)

## how do i get a reply in slack?

**mention the team bot by its slack handle.** [19]

1. the owner or a manager shares the bot, then opens its details. under **Bring to your team's Slack**, choose **Connect**. [26]
2. **Awaiting admin approval** means a slack workspace admin needs to approve the app. once **Connected**, mention the bot in a channel or thread and ask for the next deadline. [2] [20]
3. choose **Connect** when asked. link once per workspace so the bot knows who you are. you can also choose **Link** under **Settings** > **General** > **Team Bots**. [2]

if slack keeps asking, unlink there, then choose **Connect** with your account on the bot's team. [6]

## can people without a seat use the bot in slack?

**yes, if the bot is shared organization-wide and workspace access is on.** full slack members can mention it without linking an account. some features are limited, and direct messages require linking. [2] [3]

**Sharing** > **Slack Workspace Access** defaults to on where available. [21] it also covers team-wide sharing if yours is the only team in the organization or has no organization. [3]

choose **People you invite** to limit access. slack guests, slack connect channels and other workspaces can't use the bot. [2]

replies normally count against the person asking. replies to unlinked accounts or people outside the team use the team's allowance. [1]

**This Bot's owner has reached their usage limit** means grok billed the owner for that reply. ask them to check their plan. [27]

## how do i add it to microsoft teams?

**a microsoft teams admin must approve each published bot.** [5]

1. a grok team admin opens **Shared Bots** on the grok bot dashboard. choose **Enable** beside **Enable Microsoft Teams**. sign in as a microsoft teams or global administrator and accept the permissions. [5]
2. the owner or a manager opens the published bot's details. under **Bring to your team's Microsoft Teams**, choose **Connect Microsoft Teams** and sign in. [5]
3. at **Waiting on admin approval**, send your teams admin the link. microsoft doesn't notify them. they approve under **Teams apps** > **Manage apps** > **Pending approval**. choose **Check again**. [5] [28]

**Microsoft Teams didn't accept the app** means your organization blocks custom apps. choose **Download app package** and send it to your teams admin to upload. [28]

setup can take up to an hour. choose **Open in Teams**. the bot can read the channels of teams it joins. add it to a team and mention it for a reply under your post. [5] [2]

you can also message it directly or add it to a group chat. choose **Link Account** if prompted. [5]

## questions

### how do i reach my main bot in slack?

message `@Bot` directly or tag it in a thread. the first message prompts you to link accounts. [29] [29] a team admin opens `cursor.com/v2/grok-bot?focus=grok-bot-slack` and chooses **Enable** under **Enable Slack for main Bots**. choose **Allow** or **Request to install**. if approval is required, choose **Finish install** after a slack admin approves. [4]

### can the team bot join a call?

yes, if the team allows meetings. paste a google meet, zoom or microsoft teams link in chat. ask the bot to join and take notes, then approve the card. the host admits the bot. after the call, look in chat for a summary and action items. [15]

### can my company keep copies of private chats?

yes. enterprise admins can export messages and replies through **OpenTelemetry Export**. this is off by default. [18] [30] grok bot stores chats and memory in the united states. with your team's **Privacy Mode** on, it doesn't use them for training. [16] [31]

### what happens if someone deletes the team bot?

everyone loses their chats with it. the owner can delete it from the sidebar and admins can delete it under **Manage Bots**. [2] [3] deletion permanently removes the bot, its memory, routines, attachments and slack app. files and logins on members' computers can remain. [17] [3]

## sources

1. [team bots, roles and whose usage counts](https://docs.grok.com/grok-bot/team-bots), checked 29 december 2026
2. [creating, sharing and connecting a team bot](https://docs.grok.com/grok-bot/create-a-team-bot), checked 29 december 2026
3. [grok bot access and settings for team admins](https://docs.grok.com/grok-bot/teams-and-enterprises), checked 29 december 2026
4. [the slack app for main bots](https://docs.grok.com/grok-bot/slack), checked 29 december 2026
5. [microsoft teams setup and approval messages](https://docs.grok.com/grok-bot/microsoft-teams), checked 29 december 2026
6. [fixes for missing bots and repeated slack prompts](https://docs.grok.com/grok-bot/troubleshooting), checked 29 december 2026
7. [the x subscription's monthly team seats](https://docs.grok.com/x-subscription/pricing), checked 29 december 2026
8. [team invites, seat selection and billing](https://docs.grok.com/x-subscription/team-plans), checked 29 december 2026
9. [weekly allowances and shared prepaid credits](https://docs.grok.com/x-subscription/usage-limits), checked 29 december 2026
10. [finding private work and shared files on desktop](https://docs.grok.com/grok-bot/files-and-results), checked 29 december 2026
11. [personal vault and team bot secrets](https://docs.grok.com/grok-bot/vault), checked 29 december 2026
12. [who can answer approval cards in slack and group chats](https://docs.grok.com/grok-bot/approvals-security-and-privacy), checked 29 december 2026
13. [the security guide to team bot approvals and auto-review](https://docs.grok.com/grok-bot/security/approvals-and-auto-review), checked 29 december 2026
14. [google sheets permissions for connected accounts](https://docs.grok.com/grok-bot/computer-and-apps), checked 29 december 2026
15. [meeting permissions, transcripts and notes](https://docs.grok.com/grok-bot/meetings), checked 29 december 2026
16. [grok bot storage, isolation and training](https://docs.grok.com/grok-bot/security), checked 29 december 2026
17. [what grok bot keeps after deletion](https://docs.grok.com/grok-bot/security/data-and-privacy), checked 29 december 2026
18. [enterprise conversation export settings](https://docs.grok.com/grok-bot/security/logging-and-audit), checked 29 december 2026
19. [how slack handles and replies work](https://docs.grok.com/grok-bot/chat-and-collaboration), checked 29 december 2026
20. [grok docs: team bots](https://docs.grok.com/grok-bot/team-bots.md), checked 28 december 2026
21. [grok bot: shared computers](https://docs.grok.com/grok-bot/teams-and-enterprises.md), checked 29 december 2026
22. [grok bot: legacy business access](https://docs.grok.com/grok-bot/faq.md), checked 28 december 2026
23. [grok bot: the team bot library](https://docs.grok.com/grok-bot/files-and-results.md), checked 29 december 2026
24. [grok bot: team bot vault logins](https://docs.grok.com/grok-bot/vault.md), checked 29 december 2026
25. [grok docs: auto-review](https://docs.grok.com/grok-bot/security/approvals-and-auto-review.md), checked 28 december 2026
26. [grok bot: connecting a team bot to slack](https://docs.grok.com/grok-bot/create-a-team-bot.md), checked 29 december 2026
27. [grok bot: owner usage limit](https://docs.grok.com/grok-bot/troubleshooting.md), checked 29 december 2026
28. [grok bot: microsoft teams approval](https://docs.grok.com/grok-bot/microsoft-teams.md), checked 29 december 2026
29. [grok docs: slack](https://docs.grok.com/grok-bot/slack.md), checked 28 december 2026
30. [grok bot: enterprise conversation export](https://docs.grok.com/grok-bot/security/logging-and-audit.md), checked 29 december 2026
31. [grok docs: data and privacy](https://docs.grok.com/grok-bot/security/data-and-privacy.md), checked 28 december 2026

## read next

- [**let a bot acknowledge a slack message with a reaction** an acknowledgement with an agreed meaning.](https://dusk.bot/integrations/slack/add-reaction-to-message)
- [**turn a request into a slack reminder** a reminder with a clear recipient.](https://dusk.bot/integrations/slack/create-a-reminder)
- [**how do i create a to-do list in slack?** turn a slack message into a task.](https://dusk.bot/integrations/slack/create-slack-list-item)
- [**queue a slack message for later** choose the time before it is queued.](https://dusk.bot/integrations/slack/schedule-message)
- [**correct the slack message people already have** one existing message, corrected carefully.](https://dusk.bot/integrations/slack/update-a-slack-message)
- [**how do i get a daily slack channel digest with ai?** link each decision to the reply that settled it.](https://dusk.bot/routines/slack-channel-digest)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
