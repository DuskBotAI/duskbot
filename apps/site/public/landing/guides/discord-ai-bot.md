---
title: "Which Discord AI bot is best for a server or private chat?"
description: "Compare Discord AI bots for chat, pictures and coding. See who pays for each reply, how to add Claude or ChatGPT and which messages a bot can read."
url: https://dusk.bot/guides/discord-ai-bot
---

# what's the best ai bot for discord?

for a community server, mee6 ai covers chat and images from $3.49 a month, seen during a sale. midjourney is for pictures, from $10 a month per person.

by [the dusk bot team](https://dusk.bot/about) · edited 28 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/discord-ai-bot#how-made)

camelbot builds a custom moderator from your description, starting at $0. for a private agent that works on your own computer, run openclaw or hermes agent, both open source. claude code channels take coding requests. dusk bot, which we make, answers only you and people you let in by name.

## who pays when someone messages a discord ai bot?

a mee6 ai server plan covers the roles you choose, up to each role's monthly limit. [2] each midjourney creator needs a subscription. [4]

we picked from what each maker publishes and did not run the tools side by side. we make dusk bot. we compared the linked sources on 28 december 2026.

| bot | what it does | who pays? | main limit |
| --- | --- | --- | --- |
| mee6 ai [1] [2] [3] [28] | answers questions with chatgpt and makes images | server plans from $3.49 a month, seen during a holiday sale with yearly billing selected | mee6 premium and mee6 ai are separate subscriptions |
| midjourney [4] [5] [29] | makes images from text and animates them into videos | each creator pays $10 monthly or $96 yearly for basic | only pro and mega include stealth mode |
| camelbot [7] [8] [30] | builds and hosts a custom moderator without code | the builder and ai replies share the bot owner's credits | only moderates members below its highest role, never the server owner |
| openclaw [9] [10] [11] [31] | runs tasks on your computer, including scheduled reminders | you cover any model fees | by default, everyone who can message it privately shares one conversation |
| hermes agent [12] [13] [14] [32] | sends scheduled reports while the hermes gateway runs | you cover any model fees | needs message content access to connect to discord |
| claude code channels [15] [16] [33] | takes coding requests while your session is open | you pay for pro ($20 monthly or $200 yearly) or api usage | anyone on the sender allowlist can approve tool use |
| dusk bot [18] [19] [20] [21] | answers you and people you allow by name | desktop models included. your ai provider bills you for paid usage | the desktop bot stops when your computer sleeps |

see also: [openclaw vs hermes agent](https://dusk.bot/vs/openclaw-vs-hermes-agent), [when discord last had trouble](https://dusk.bot/status/discord)

## should i use my personal ai agent in a public server?

keep an agent with file access out of public channels. if you're organising a race, anyone can ask when it starts. only organisers should see runners' phone numbers.

before sharing the entry list, ask a harmless question from both an approved account and an unapproved one. try direct messages and each channel. claude code, for example, uses separate rules for each. [17] make sure only approved people get answers and can see them.

see also: [telegram ai bot](https://dusk.bot/guides/telegram-ai-agent)

## what's the best ai discord bot for a community server?

pick mee6 ai for chatgpt and pictures. [1] you can give race organisers more commands per month than new members. [2]

for custom moderation, describe the job to **camelbot**. [7] its preview can't reproduce discord's role hierarchy. [8] [35] try the moderation action in a private discord server with the same role order as yours.

camelbot asks for permissions when you publish. grant them and it can purge messages, message members or delete channels without asking again. [37]

## which discord ai agent can i run on my computer?

openclaw and hermes agent both run scheduled tasks on your computer. [10] [12] both are [open source](https://dusk.bot/guides/open-source-ai-assistant) under the mit licence. [11] [14]

**openclaw** can organise a folder or schedule reminders. [10] by default, direct messages share one conversation. its tools run directly on your computer unless you set up a sandbox. [9] before inviting others, set `session.dmScope` to `per-channel-peer` so each sender gets a separate conversation. [31]

by default, openclaw can run commands that move or delete files it can access without asking. [36]

with openclaw in an allowed server, anyone in an enabled channel can mention the bot by default. restrict it by user or role. [38]

for **hermes** to send a daily report on time, keep its gateway running. [12] [32] enable **Message Content Intent** in discord. add **Server Members Intent** for usernames or roles on your allowlist. numeric user ids alone don't need it. [13]

## how do i add claude or chatgpt to discord?

dusk bot can answer in discord. [21] sign in to claude or chatgpt in dusk bot and choose it for your bot. [18]

1. in the [discord developer portal](https://discord.com/developers/applications), choose **New Application** and name it. under **Bot**, click **Reset Token**. copy the token and keep it secret. [17] [22]
2. under **Installation**, enable **Guild Install** and select **Discord Provided Link**. in **Default Install Settings** for **Guild Install**, add `bot` and `applications.commands`. select **Send Messages** for channel replies. [22]
3. open the install link and choose **Add to server**. pick a private server where you have **Manage Server** permission. [22]

ask your bot in dusk bot to connect to discord. paste the token there and claim the bot with the pairing link or code. only you can talk to it until you allow a person or group by name. check your ai provider's terms before inviting others.

a new bot starts on **Full access**. without a sending rule, emails through connected apps wait for your yes. messages, comments and posts through those apps can go out without asking, up to 25 a day.

![A bot's Permissions screen in dusk bot: before it acts is set to Ask for approval, and emails, messages and posts are set to Ask every time.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

to review each send through a connected app in dusk bot, set **Sending on your behalf** to **Ask every time**.

## can i use claude code from discord?

yes, while your claude code session is open. channels are a research preview. install bun and sign in with claude.ai or an anthropic console api key. [15]

you must be at least 18 to use claude code with a claude pro account. [40]

claude code saves transcripts locally in plaintext, and anthropic trains on pro session data if you enable model improvement. [39]

invite the bot to a server you belong to. enable **Message Content Intent**. install the discord plugin in claude code, enter the token with `/discord:configure` and restart with the discord channel enabled. [17]

send the bot a direct message. in claude code, pair with the code it sends using `/discord:access pair <code>`. then run `/discord:access policy allowlist`. [17]

permission prompts pause work. anyone on the sender allowlist can approve or deny tool use by direct message. [15] [33]

## what are discord's rules for my own bot?

keep your token secret. encrypt it in files others can access. [23] enable only the permissions you need. [24]

**can a bot read every message?** no. without **Message Content**, ordinary channel text arrives blank. the bot still sees its own messages, direct messages, messages that mention it and messages you select for its menu commands. [24]

**when does discord review message access?** the threshold is 10,000 unique users who can see your app across servers. below that, enable the intent in the developer portal. at the threshold, discord notifies apps using or requesting access. [25]

apply within 90 days of that notice and each annual renewal notice. access continues during review. [25] app verification has a separate threshold of 100 servers. [24]

## questions

### is there a free ai discord bot?

yes. camelbot starts at $0 without a card. the builder and your bots share 100 ai credits a month. [8] [34] plus costs $9.99 a month for 1,000 credits. [34] when credits run out, ai replies stop. commands that don't use ai still work. [30]

### can i make private images with midjourney in discord?

yes. turn on stealth mode and use a direct message or a private discord server. stealth hides images on midjourney's website.

others can still see what you make in public discord channels. [6] only pro and mega include stealth. pro costs $60 monthly or $576 yearly. [5] basic includes 200 fast gpu minutes a month, and extra gpu time costs $4 an hour. [5]

### can a developer train ai on my server's messages?

only with discord's express permission. a server owner alone can't authorise training on messages from discord's api. [26]

### how long can a discord bot reply be?

discord allows up to 2,000 characters of text per bot message. [27]

## sources

1. [mee6 ai chat and images](https://mee6.xyz/en/ai/landing), checked 28 december 2026
2. [mee6 ai server prices and role limits](https://mee6.xyz/en/ai), checked 28 december 2026
3. [mee6 premium for server moderation](https://mee6.xyz/en/premium), checked 28 december 2026
4. [midjourney discord quick start](https://docs.midjourney.com/hc/en-us/articles/32631709682573-Discord-Quick-Start), checked 28 december 2026
5. [midjourney plans and prices](https://docs.midjourney.com/hc/en-us/articles/27870484040333-Comparing-Midjourney-Plans), checked 28 december 2026
6. [midjourney stealth mode in public channels](https://docs.midjourney.com/hc/en-us/articles/32019750070669-Stealth-Mode), checked 28 december 2026
7. [camelbot for discord](https://camelai.com/discord), checked 28 december 2026
8. [camelbot pricing, credits and moderation limits](https://camelai.com/bot), checked 28 december 2026
9. [openclaw tools and sandboxing](https://raw.githubusercontent.com/openclaw/openclaw/main/README.md), checked 28 december 2026
10. [openclaw models and costs](https://docs.openclaw.ai/help/faq/what-is-openclaw), checked 28 december 2026
11. [openclaw licence](https://raw.githubusercontent.com/openclaw/openclaw/main/LICENSE), checked 28 december 2026
12. [hermes agent models, schedules and chat apps](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/README.md), checked 28 december 2026
13. [hermes agent discord setup](https://hermesagent.com/docs/user-guide/messaging/discord), checked 28 december 2026
14. [hermes agent licence](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/LICENSE), checked 28 december 2026
15. [claude code channels and permissions](https://code.claude.com/docs/en/channels), checked 28 december 2026
16. [claude pro pricing](https://claude.com/pricing), checked 28 december 2026
17. [anthropic's discord plugin for claude code](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/external_plugins/discord/README.md), checked 28 december 2026
18. [dusk bot setup and ai sign-in](https://dusk.bot/docs/getting-started)
19. [dusk bot billing and personal use](https://dusk.bot/docs/account-and-billing)
20. [where dusk bot runs](https://dusk.bot/docs/dusk-cloud)
21. [dusk bot release notes for discord messaging](https://dusk.bot/changelog)
22. [discord's guide to creating and installing a bot](https://docs.discord.com/developers/quick-start/getting-started), checked 28 december 2026
23. [discord developer terms on keeping tokens secret](https://support-dev.discord.com/hc/en-us/articles/8562894815383-Discord-Developer-Terms-of-Service), checked 28 december 2026
24. [discord gateway rules for message content and app verification](https://docs.discord.com/developers/events/gateway), checked 28 december 2026
25. [discord's review process for privileged intents](https://docs.discord.com/developers/gateway/getting-started-with-privileged-intent-review), checked 28 december 2026
26. [discord developer policy on ai training](https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy), checked 28 december 2026
27. [discord message length limit](https://docs.discord.com/developers/resources/message), checked 28 december 2026
28. [mee6 subscriptions](https://mee6bot.freshdesk.com/support/solutions/articles/101000539351-understanding-mee6-services-from-premium-to-ai-to-pro), checked 28 december 2026
29. [midjourney video](https://docs.midjourney.com/hc/en-us/articles/37460773864589-Video), checked 28 december 2026
30. [camelbot ai usage and limits](https://camelai.com/docs/camelbot/limits#how-ai-is-paid-for), checked 28 december 2026
31. [openclaw direct message privacy](https://docs.openclaw.ai/concepts/main-session#when-you-want-isolation-instead), checked 28 december 2026
32. [hermes scheduled tasks](https://hermesagent.com/docs/user-guide/features/cron#how-it-works), checked 28 december 2026
33. [claude code discord approval relay](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/external_plugins/discord/server.ts), checked 28 december 2026
34. [camelbot plans and monthly credits](https://camelai.com/pricing), checked 28 december 2026
35. [camelbot moderation preview](https://camelai.com/blog/discord-moderation-bot), checked 28 december 2026
36. [openclaw: what it can do without asking](https://docs.openclaw.ai/tools/exec), checked 28 december 2026
37. [camelbot: what it can do without asking](https://camelai.com/docs/camelbot/limits), checked 28 december 2026
38. [openclaw: who can message it](https://docs.openclaw.ai/channels/discord/access-control), checked 28 december 2026
39. [claude code channels: data and privacy](https://code.claude.com/docs/en/data-usage), checked 28 december 2026
40. [claude code channels: who can use it](https://www.anthropic.com/legal/consumer-terms), checked 28 december 2026

## read next

- [**is it safe to let ai control your computer?** a signed-in browser can still send mail.](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)
- [**which ai agent can i text by sms?** plain sms, even on a flip phone.](https://dusk.bot/guides/ai-agent-you-can-text)
- [**what are the best ai agents for business?** what will 25 people cost each month?](https://dusk.bot/guides/ai-agents-for-business)
- [**how to connect claude code to telegram, discord or slack** three different reasons to connect a chat.](https://dusk.bot/guides/claude-code-telegram-discord-slack)
- [**how do i set up hermes agent on discord?** a mention can bring earlier messages along.](https://dusk.bot/guides/hermes-agent-discord)
- [**is hermes agent worth hosting yourself?** a scheduled report can still go out.](https://dusk.bot/guides/hermes-agent-review)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
