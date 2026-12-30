---
title: "A bot for LinkedIn that can post but can't send direct messages"
description: "Use Claude in dusk bot to draft LinkedIn posts, review them before publishing and read company page stats. No direct messages or connection requests."
url: https://dusk.bot/integrations/linkedin
---

# can claude post on linkedin for me?

a dusk bot using claude can draft linkedin posts and publish them with write access. on your computer, dusk bot costs $0 for personal use or $12 a month for work. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 12 nov 2026 · [how we made this](https://dusk.bot/integrations/linkedin#how-made)

your claude plan is separate. [6] the linkedin connection can't search for people, send connection requests or access your inbox. a new bot with write access can publish posts and comments without asking, up to 25 a day. choose **read only** for drafts in chat.

## what a bot can do in LinkedIn

**you don't need to connect linkedin to write a post.** choose claude for your bot and sign in with your own account. [5] paste a post you wrote, a customer question and the answer you're happy to share.

```
write a linkedin follow-up in my voice. start with the customer's question and answer it in the next sentence. use my old post for tone only. below the draft, list any facts you still need from me. keep the draft in chat.
```

before you allow publishing, set **Sending on your behalf** to **Ask every time**. the table and setup steps below assume you've chosen that setting. [3]

| action | dusk bot treats it as | what you would use it for |
| --- | --- | --- |
| Get my info | read | confirm the name and headline on the profile you connected |
| Get company info | read | confirm the company name and id before posting as a page |
| Get post content | read | read the text and attachments of a specific post |
| Get share statistics | read | compare weekly totals for impressions, clicks, likes, comments and shares on company posts |
| Get organization page statistics | read | see how many times people viewed your company page or clicked its custom button |
| List reactions on entity | read | see who reacted to the post and which reaction they chose |
| Create a LinkedIn post | send: emails wait for your yes, the rest can go out alone | publish up to 3,000 characters as yourself or a company you manage |
| Create comment on LinkedIn post | send: emails wait for your yes, the rest can go out alone | comment on a post or reply to a particular comment |

composio, the connection service behind dusk bot's apps, lists **29 LinkedIn actions** (version 20261101_00, read 12 november 2026 [8]). dusk bot treats 15 as reads, 7 as sends and 7 as changes.

only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money, like create a linkedin post.

on a new bot an email or a payment waits for your **Allow**. other sends go out, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**.

see also: [x (twitter)](https://dusk.bot/integrations/twitter)

## connect LinkedIn

1. open **Connected apps** in the sidebar.
2. pick LinkedIn and sign in on LinkedIn's own page, so your password goes to them and never to a bot.
3. choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your LinkedIn.
4. ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set **Sending on your behalf** to **Ask every time**.

**link your own free composio account once.** in dusk bot, choose linkedin under **Connect apps** and start with read-only access. [1] ask the bot to show your linkedin name and headline.

the default sign-in covers your profile, posts and comments. company details, page figures, reactions and reading a post back [need more linkedin permissions](https://dusk.bot/integrations/linkedin#why-can-i-post-on-linkedin-but-not-see-company-page-views). [8]

if your connection has them and you manage several pages, ask for the company name and id too. **Get company info** returns the first match for your role and approval status. [8] confirm the page before you use its numbers or publish under its name.

## routines to copy

**keep linkedin on read only for these routines.** the two page reviews need the extra linkedin permissions described below. save the company page id in the bot's memory for them. send a routine in chat, then choose **Run now** in the bot's side panel to try it. [2]

### what changed on our company page last week?

```
every monday at 11 am, use the linkedin company page id in your memory. compare last monday through sunday with the week before. show page views and custom button clicks for each week, with dates. mark missing figures as unavailable. if you can't read the page, tell me why. don't guess what caused a change. report here only.
```

mondays at 11:00 · two weeks side by side in chat

### which post needs a follow-up?

```
every wednesday at 2 pm, read this week's entries in the content review file in our project folder. use the saved post text or linkedin post id. pick a question the post leaves open. show the link and draft a follow-up from our approved notes. ask me for any missing facts. if there are no new entries, say so. never publish or comment.
```

wednesdays at 14:00 · a draft beside its source, or a question for you

### does our linkedin description still match?

```
on the first day of each month at 10 am, look up our linkedin company details. compare the page id with the one in your memory. if it differs or the description is missing, stop and tell me. otherwise, compare the description with the approved version in our project folder. quote only the lines that differ. leave the page alone.
```

first day of the month at 10:00 · a list of wording changes to review

## what it asks you first

**with read-only access, a bot can't upload, publish or delete anything through the linkedin connection.** for [social posting](https://dusk.bot/use-cases/social-media-posting), allow only the actions you need. [1]

a new bot starts on **Full access**. emails through connected apps still wait for your yes, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first. [3]

dusk bot counts deleting a linkedin post as a send. deleting a comment counts as a change. choose **Ask for approval** to review those changes too. [3] [8]

the sending rule only covers connected apps. it won't stop a bot from clicking **Post** on a web page. linkedin's [user agreement](https://www.linkedin.com/legal/user-agreement) bans bots and other unauthorised automated ways to post, comment or send messages. linkedin's [user agreement](https://www.linkedin.com/legal/user-agreement) bans bots and other unauthorised automated ways to post, comment or send messages.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

the lower setting makes each post through the linkedin connection wait for your approval. the upper one covers changes such as deleting a comment.

## what it cannot do

- **read or send direct messages, or invite someone to connect.** use linkedin itself to follow up privately. composio's catalog grew from 29 actions on 12 november 2026 [8] to [31 on 28 december 2026](https://docs.composio.dev/toolkits/linkedin) without adding inbox access.
- **find people by name or job title.** a profile lookup needs a member id. ad targeting can find a job title, but it won't tell you who holds it. for [lead research](https://dusk.bot/use-cases/lead-research), use another source for people's email addresses and phone numbers.
- **watch your feed or alert you to every comment.** the linkedin connection has no feed reader, comment list or event triggers. schedule a review of specific posts instead.
- **run locally while your computer sleeps or dusk bot is closed.** a routine less than 12 hours late runs once when you return. dusk bot skips older runs. dusk cloud wakes up for the schedule even with your computer off. [2]

see also: [linkedin](https://dusk.bot/mcp/linkedin)

## why can i post on linkedin but not see company page views?

**linkedin gives personal profiles and company pages different permissions.** as of 28 december 2026, [composio's default sign-in](https://docs.composio.dev/toolkits/linkedin#scopes) requests permission to post as you. it doesn't request access to page statistics.

to see page views, you need the page administrator role and a connection with `rw_organization_admin`. posting as the page needs `w_organization_social`. [8] the default sign-in requests neither, so you'd set up your own linkedin app in composio. changing a bot's access in dusk bot can't grant them.

for a weekly report, compare two full weeks and show the dates. a missing figure isn't a zero. a rise in reactions alone can't tell you whether sales went up.

## why can the bot see reactions but not the post itself?

**a linkedin activity id works for reactions, but reading the post takes a different id.** the prefix tells you which one you have. [8]

| if the id starts with | what you can do with the right permissions |
| --- | --- |
| `urn:li:activity:` | list reactions |
| `urn:li:share:` or `urn:li:ugcPost:` | read the post, list reactions or add a comment |

if you only have a link, paste the post text into chat alongside it. claude can draft from the text and keep the link with the draft.

## questions

### do i need a linkedin mcp server to use claude in dusk bot?

**no.** dusk bot is a desktop app for running ai bots. choose claude for the bot and connect linkedin through your composio account. you can skip the connection if you only want help writing. [1] [5]

### can claude read all the comments on my linkedin posts?

**no.** the linkedin connection in dusk bot can count comments across company posts. it can't list what people wrote. paste the comment you want to answer into chat for a draft. [8]

### can i post a job on linkedin from claude?

**yes, if you're eligible for linkedin hiring pro in claude.** as of 28 december 2026, the plugin covers one free job listing. linkedin shows you the listing before you select **Agree and post**. the plugin doesn't manage applicants. [7]

## sources

1. [dusk bot docs: files and apps](https://dusk.bot/docs/files-and-apps)
2. [dusk bot docs: routines](https://dusk.bot/docs/routines)
3. [dusk bot docs: permissions and sends](https://dusk.bot/docs/computer)
4. [dusk bot pricing and work licenses](https://dusk.bot/pricing)
5. [dusk bot docs: choosing your ai](https://dusk.bot/docs/getting-started)
6. [dusk bot docs: who bills you for ai](https://dusk.bot/docs/account-and-billing)
7. [anthropic: linkedin hiring pro in claude](https://claude.com/marketplace/plugins/linkedin-hiring-pro), checked 28 december 2026
8. [composio, LinkedIn toolkit (catalog version 20261101_00)](https://docs.composio.dev/toolkits/linkedin), checked 12 november 2026

## read next

- [**turn your notes into a comment on the right asana task** your update beside the work it describes.](https://dusk.bot/integrations/asana/create-task-comment)
- [**ask ai to add the right labels to a github issue** consistent labels start with exact names.](https://dusk.bot/integrations/github/add-labels-to-an-issue)
- [**how do i create a github issue with ai?** search for the symptom before you file.](https://dusk.bot/integrations/github/create-an-issue)
- [**how do i search github issues and pull requests with ai?** from a bug report to the proposed fix.](https://dusk.bot/integrations/github/search-issues-and-pull-requests)
- [**how do i use ai to label gmail messages in bulk?** archive the notices. keep the replies.](https://dusk.bot/integrations/gmail/batch-modify-gmail-messages)
- [**can ai draft gmail replies without sending them?** one draft per unanswered thread.](https://dusk.bot/integrations/gmail/create-email-draft)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
