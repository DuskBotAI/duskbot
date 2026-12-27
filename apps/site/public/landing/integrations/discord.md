---
title: "Discord AI connection: know your accounts and servers"
description: "Find the Discord account, server or invite you meant. Review memberships and linked accounts on a schedule, with clear limits on chat access."
url: https://dusk.bot/integrations/discord
---

# what this discord connection can actually do

**find the server behind the invite before sharing the wrong one.** a bot can look up your discord profile, list servers, resolve invites and inspect server widgets.

by [the dusk bot team](https://dusk.bot/about) · edited 12 nov 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/discord#how-made)

schedule the account housekeeping you keep putting off. this toolkit has no channel-message reading or reply action. use it for account and server lookups, rather than conversation summaries.

## what a bot can do in Discord

**know which servers and accounts you're still connected to.** the bot lists your memberships, looks up your profile and finds where an invite points. use that for account housekeeping. conversations inside the servers need a different connection.

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get My User | read | find out which profile you connected before looking through its servers |
| List My Guilds | read | bring back the server list you keep meaning to sort through |
| Get my guild member | read | show your membership details for the server you name |
| Resolve Invite | send: emails wait for your yes, the rest can go out alone | find where that invite leads before you pass it on |
| Get Guild Widget | read | read the widget for the server you are reviewing |
| Get Guild Template | read | read the server template you want to review |
| List My Connections | read | show the external accounts still linked to your discord |
| Get my OAuth2 authorization | read | look up the current authorization when you need to identify the connection |

composio, the connection service behind dusk bot's apps, lists **28 Discord actions** (version 20261101_00, read 12 november 2026 [4]). dusk bot treats 20 as reads, 1 as sends and 7 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

## connect Discord

1. open **Connected apps** in the sidebar.
2. pick Discord and sign in on Discord's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your Discord.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**start with your own profile.** connect discord, allow this bot to read it, then ask which account it found. name the server or template next.

you sign in on discord's page. your password never goes to the bot.

## routines to copy

**let it do the account housekeeping you keep postponing.** give it your expected accounts and server categories once, in memory notes. these routines compare them with current discord details and return the differences here.

### monthly server memberships

```
on the first monday of each month at 9, list my discord servers. compare them with the community and work categories in your memory notes. show names under community, work and unsure here. ask about anything unclassified. never leave a server or change my account.
```

first monday each month at 9:00 · server names grouped in dusk chat, with uncertain memberships left for you

### linked-account review

```
every friday at noon, read the external accounts connected to my discord. compare them with the expected-account list in your memory notes. flag differences here. report a failed lookup as a failed lookup, not a change. leave settings alone.
```

fridays at 12:00 · a comparison with your expected accounts, or a clear lookup failure

### server setup review

```
every tuesday at 11, read the template and widget for the discord server named in your job. compare the returned details with the onboarding checklist in your memory notes. report changes or missing information here. if both lookups succeed and nothing differs, stay quiet. never fill gaps by guessing.
```

tuesdays at 11:00 · a note about current setup differences, with failed lookups named separately

see also: [claude code in chat apps](https://dusk.bot/guides/claude-code-telegram-discord-slack)

## what it asks you first

**keep the account reviews read only.** that covers these routines, and you can turn discord off for one bot without affecting the others.

invite resolution is the oddity: dusk classes it as a send. a read-only bot can't use it. with that action allowed, it asks unless you set a daily amount. [3]

careful with **Full access**: a bot there with no sending rule can send up to 25 a day without asking. give it **Ask every time**. [3]

this toolkit still has no send-message action. granting writes won't add one.

## what it cannot do

- **read or search channel conversations.** this toolkit cannot retrieve yesterday's discussion to summarise it.
- **reply in channels or direct messages.** connecting this toolkit does not place a conversational teammate inside discord.
- **turn a missing widget into a server audit.** report what came back and what the bot could not inspect.
- **run while its local computer sleeps.** the app and machine must be on. dusk cloud provides a home for scheduled work.

## if you wanted several bots talking

**put bots in a dusk group when you want them talking together.** each keeps its own job and permissions in the [group thread](https://dusk.bot/ai-group-chat). choose who answers there.

for work conversations you want reviewed, look at the [slack actions](https://dusk.bot/integrations/slack). choose the connection that can read your source.

see also: [claude connectors](https://dusk.bot/guides/claude-connectors)

## put the missing lookup in the report

**know which account differences need your attention.** keep the expected-account list in the bot's memory notes. ask it to name that baseline beside any difference.

if a lookup fails, have it say which one. then you know whether to fix access or investigate a real account change.

## does this connection fit your job

- the task concerns accounts, memberships, invites or server setup
- you are not relying on channel-message access
- the expected account or server is clear
- failed lookups will appear as unknowns

## mistakes people make

**expecting a channel assistant from a discord connection**

use it for account and server lookups. it has no channel-message actions.

**reading missing widget data as no change**

report the failed lookup. no data means you cannot make the comparison.

## questions

### can i talk to claude in my discord server through this connection?

**no.** it provides account, server and application lookups. channel-message reading and sending are absent.

### can it summarise messages with my laptop closed?

**it cannot read those messages at all.** cloud hosting keeps a bot awake; it does not add missing discord actions. local schedules also stop during sleep.

### what discord routine is useful without chat access?

**review memberships or linked accounts.** a server-template check can also help. choose one of those supported lookups rather than asking for a conversation summary.

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: sending and permissions](https://dusk.bot/docs/computer)
4. [composio, Discord toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/discord), checked 12 november 2026

## read next

- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**apply one gmail filing decision to a batch of messages** file the notices. keep the customer replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [**draft gmail replies with ai, then send them yourself** replies in your drafts, sent by you.](https://dusk.bot/integrations/gmail/create-email-draft)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
