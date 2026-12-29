---
title: "Grok Bot Marketplace templates and what they share"
description: "Find the Grok Bot gallery, see what a public template link reveals and spot which jobs can run on your accounts while you're away."
url: https://dusk.bot/guides/grok-bot-marketplace
---

# where is the grok bot marketplace?

browse the [grok bot marketplace](https://grok.com/marketplace) or open **Connect apps** then **Bot templates** in the desktop app. [12] [2]

by [the dusk bot team](https://dusk.bot/about) · edited 30 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/grok-bot-marketplace#how-made)

adding a template gives you a copy that can use apps you've already connected, even though the creator's logins and chats stay private. [7] [3] read the jobs and delivery settings before you import it.

## how do i find, add or share a grok bot template?

**open a listing in a browser to see its instructions before you add it.** to finish, you need grok bot, spacexsi's agent app. [grok chat is a separate app](https://dusk.bot/vs/grok-bot-vs-grok). [2] [3]

| what you want | where to look | what to know |
| --- | --- | --- |
| find a bot [1] | [grok.com/marketplace](https://grok.com/marketplace) | use **Search Bots** or choose **From Grok Bot Team** for the team's templates |
| open the grok bot gallery [2] [4] | **connect apps** in the sidebar, then **bot templates** | the gallery opens in your browser. look for the bot's instructions under **what it already knows** |
| review a listing [4] [6] | the maker, playbooks, jobs and apps | look for what runs on a schedule and who gets the result. adding a third-party bot means accepting its terms |
| add a copy [2] [4] [7] [10] | **Import Bot** in the gallery or **Add to Grok Bot** on a listing or shared preview | you get a copy without the creator's computer, logins or chats. the copy can use your connected apps |
| share a template [2] [6] | in bot details, choose **share**, then **create a copy**. remove secrets before you choose **publish** and **copy link** | a new template link is public by default. anyone with the link can read the bot's identity, description, skills and routines |
| turn off the link [2] | **share**, then **delete template** | the link stops working without deleting the original bot or its chats |

see also: [grok bot fixes](https://dusk.bot/guides/grok-bot-not-working)

## what should i read before adding a grok bot template?

**read the sentence under each app's name.** a slack icon won't tell you whether a bot searches your messages or posts to a channel. [4] [5]

here's what the listings said on 30 december 2026.

| template | what slack does | what runs without another request |
| --- | --- | --- |
| [email inbox manager](https://grok.com/marketplace/bots/email-inbox-manager) | optional. it searches for context before drafting a reply | the inbox sweep starts off. turn it on and it sorts mail and drafts replies twice each weekday. [4] |
| [overheard](https://grok.com/marketplace/bots/overheard) | optional. it can deliver a digest to a channel you approve | the weekday mention monitor starts paused after setup. once enabled, it can report new mentions in chat without slack. [5] |

for [email triage](https://dusk.bot/use-cases/email-triage), look under **Playbooks it can run**. email inbox manager uses gmail or outlook. its drafting instructions call for permission before sending. its cleanup instructions call for permission before archiving. [4] those are instructions. read [how approval rules work](https://dusk.bot/guides/is-grok-bot-safe) before relying on them.

look under **Made by** for the creator. the marketplace lists bots from the grok bot team and other users. [1] spacexsi doesn't verify the safety of third-party bots. adding one means accepting the third-party terms. [2] [6]

## can a new bot use apps i've already connected?

**yes. every personal bot can use the apps you've connected to that account.** a new bot can read, change or send data through those accounts without a fresh sign-in. [6] [7]

all your bots share one persistent cloud computer. [3] they share its files and signed-in browser sessions too. if a new bot must never see those files, skip the import on that account. [7]

grok bot turns on **auto review** by default. most actions go ahead without a prompt. [8]

if you want the final say on outgoing email, open **settings**, then **general**. under **auto-review**, open **custom rules** and add an **ask first** rule for sending email. a model decides what matches. leave the mailbox disconnected if an accidental send would be a problem. [8] [13]

see also: [grok bot prompts](https://dusk.bot/guides/grok-bot-prompts)

## how do i add a bot someone sent me?

**open the link and choose Add to Grok Bot.** in the app, review the instructions and connections before you confirm. sign in to any missing apps with your own account. [10] [7]

on desktop, click the bot's name above the chat and open **details**. pause any routine you don't want running. open a routine to read **instruction** and **when to run**. look for events as well as times. a message in a connected app can start a job too. [9]

when it appears, the **Test** button can change real files and use connected apps. start with a sample file and ask for a draft in chat. leave the routine paused until you know where the result goes. [9]

for example, if you only want a private digest, try this with overheard before you enable its monitor. [5]

```
look up the product on my watch list once.
put the links and a short note about each mention here in chat.
leave the monitor paused. don't post to slack.
```

open each link. a news story and a copy of that story on another site should count once. the listing tells the bot to skip duplicates and your own posts. [5]

## what does a public grok bot template link reveal?

**anyone with a public link can read the bot's identity, description, skills and routines.** [2] unless the team limits sharing, a new template link is public by default. [2] grok bot can also include selected memories and plugins. a copy does not include your computer, logins or history. [10] [3]

say a skill tells the bot to email a report to a client by name. anyone who opens the link can read that name, even though the chat where you first mentioned it stays private. [2] [6]

if you started from someone else's bot, get the creator's permission before sharing their bot or its configuration. [6] for your own bot, click its name on desktop, open **share** and choose **create a copy**. grok bot puts a draft card in the chat. on iphone or android, use **share as template** from the bot's menu. [2]

open **view details** on the draft. remove customer details, internal links and api keys before publishing. [6] [10] if the template is for colleagues, choose **team** when available. only team members can open that link. once the contents and audience look right, choose **publish**, then **copy link**. [10] [3]

**how a private name gets into a public template**

1. **private chat** you name the client who gets the weekly report.
2. **saved skill** you put that name in the delivery instructions.
3. **public link** a reader sees the name in the skill, without seeing the chat.

replace the name with a request for the recipient before publishing. [2] [6]

## can i change a template after sharing it?

**yes. open Share on the original bot and choose Update template.** use **view template details** to see what the link shows. [2]

if you shared something private, **delete template** turns off the link. grok's instructions don't promise to recall copies people already added. [2] you don't need to delete the bot. doing that would permanently erase its chats, memory, attachments and routines. [2]

## questions

### does publishing a link put my bot in the marketplace?

a public link doesn't guarantee a listing. grok describes the templates in **explore** as handpicked. send the link directly if you want someone to find your bot. [2] [11]

### why is create a copy missing in grok bot?

grok bot hides **create a copy** when your team restricts templates to members or turns sharing off. enterprise starts with team-only sharing. ask your admin about **public template sharing**. [2]

### can everyone on my team chat with the same grok bot?

yes, with a [team bot](https://dusk.bot/guides/grok-bot-for-teams). team bots need a team or enterprise plan and a second member. [14] teammates share the bot's apps and files, and each person has a private chat. a template gives each person a separate copy to customize. [14] [3]

### which plans include grok bot for new accounts?

on the x subscription, premium, super and ultra include grok bot. free and plus don't. grok bot shares a weekly allowance with grok and grok build. once you use it up, further work can draw on prepaid credits. [3] see [grok bot pricing](https://dusk.bot/guides/grok-bot-pricing) for older accounts and spending limits.

## sources

1. [grok bot marketplace](https://grok.com/marketplace), checked 30 december 2026
2. [grok bot, create, share and import templates](https://docs.grok.com/grok-bot/bots.md), checked 28 december 2026
3. [grok bot faq, sharing and plan access](https://docs.grok.com/grok-bot/faq.md), checked 28 december 2026
4. [email inbox manager on the grok bot marketplace](https://grok.com/marketplace/bots/email-inbox-manager), checked 30 december 2026
5. [overheard on the grok bot marketplace](https://grok.com/marketplace/bots/overheard), checked 30 december 2026
6. [spacexsi third-party bot terms](https://spacexsi.com/legal/bot-sharing-terms), checked 30 december 2026
7. [grok bot, shared computer and connected apps](https://docs.grok.com/grok-bot/computer-and-apps.md), checked 30 december 2026
8. [grok bot, approvals and custom rules](https://docs.grok.com/grok-bot/approvals-security-and-privacy.md), checked 30 december 2026
9. [grok bot, skills and routines](https://docs.grok.com/grok-bot/skills-routines-and-automations.md), checked 30 december 2026
10. [spacexsi guide to reviewing and publishing grok bot templates](https://grok.com/guides/bot/templates-for-grok-bot), checked 30 december 2026
11. [grok explore, public bot templates](https://grok.com/explore/bots), checked 30 december 2026
12. [grok docs: overview](https://docs.grok.com/grok-bot/overview.md), checked 28 december 2026
13. [grok docs: auto-review](https://docs.grok.com/grok-bot/security/approvals-and-auto-review.md), checked 28 december 2026
14. [grok docs: team bots](https://docs.grok.com/grok-bot/team-bots.md), checked 28 december 2026

## read next

- [**what are the best free and paid grok bot alternatives?** what it costs and which chats come with you.](https://dusk.bot/alternatives/grok-bot)
- [**can i still use chatgpt on whatsapp?** the number works for some country codes.](https://dusk.bot/integrations/whatsapp)
- [**should i use dusk bot or grok bot?** what you pay when your laptop sleeps.](https://dusk.bot/vs/grok-bot)
- [**when is grok bot worth paying more for than claude pro?** what happens after a payment fails.](https://dusk.bot/vs/grok-bot-vs-claude)
- [**should i use grok bot, meta's muse or openai's dots?** who can call the restaurant?](https://dusk.bot/vs/grok-bot-vs-muse)
- [**grok vs chatgpt** from the first post to the final report.](https://dusk.bot/vs/grok-vs-chatgpt)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
