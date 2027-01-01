# what is true about dusk bot (checked 2026-12-28 against the docs, pricing and download pages, the changelog and the code at v0.2.50)

The only claims about Dusk Bot an seo page may make. Each line names its source: a site docs page (link it as /docs/...)
or a doc in the Dusk Bot repo (do not link those; they are internal). If a page needs a fact that is not here, it does not
make that claim. Never invent features, numbers, integrations, users, ratings or testimonials.

## what it is
- An app where you keep a small team of AI bots and text them like teammates. Each bot has a name, a job, its own chats, its own memory and the AI you picked for it. (/docs/getting-started, /docs/bots)
- Desktop app for macOS 12 or later, Windows 10 or 11 (64-bit, installer needs no admin rights) and Ubuntu 24.04 (beta, .deb or AppImage). (/docs/getting-started)
- The app's own screens come in English and in German, Brazilian Portuguese, Spanish, French, Italian, Polish, Russian, Ukrainian, Turkish, Hindi, Japanese, Korean and Vietnamese, among others. The website and the docs are in English, apart from some pages in German, Brazilian Portuguese and Japanese. (src/locales/index.ts)
- Phone: you text your bots from your phone. On an iPhone, get Dusk Bot from the App Store; on Android, download the app as an .apk from dusk.bot/download (it is not on Google Play yet). The app tells you when a reply, a question or an approval arrives. Paired with your computer, the phone works only while that computer is on; paired with Dusk Cloud it works with your computer off. (/docs/phone)
- Free for personal use on your own computer, with every feature. No account, no card. An account is only needed to buy a plan. (/docs/account-and-billing)
- Free AI models come with the desktop app and with Dusk Cloud (through OpenCode), so a person can start with no AI account and no card. On your own server you bring the AI yourself. Say "the app comes with free models"; never "free Claude" or any vendor's name after "free". (/docs/faq, /docs/getting-started, /download)
- Source-available under the PolyForm Noncommercial license: free for personal and other noncommercial use, and you may change it and pass it on for noncommercial purposes if the license and its required notice go with it; work use needs a work license. Not open source. (/docs/faq, /license)
- Independent; not owned by, paid for by or affiliated with any AI company whose models it runs. (/about)
- Began from OpenMausBot, an open project by Milind Soni and contributors; that original code stays under Apache 2.0. Dusk Bot itself is source-available, never call it open source or Apache licensed. (/about, /license)

## moving in from grok bot
- Settings, General, **Start import** opens Bring in from other apps, where Grok Bot has its own row; it needs no sign-in. Grok Bot has no export button, so you send each Grok Bot one message and it writes down its own setup as a file; the desktop app finds that file in Downloads. Each bot comes over with its skills, memories and routines (paused), and Dusk Bot then names each bot and counts what came over. Then you turn each routine off in Grok Bot and on in Dusk Bot. One bot at a time. (repo docs/team-sharing.md)
- The site says Dusk Bot is "the free Grok bot alternative that runs on your own models": free for personal use, and each bot thinks with the AI you already use. (repo README.md)

## moving in from openclaw, hermes agent and others
- The same **Bring in from other apps** screen reads bots from OpenClaw, Hermes Agent, OpenMausBot, Claude Code and Gemini on this computer. It reads named files only: config, persona, memory, skills and the routine list. Logins, keys, sessions and transcripts are not read, and nothing in the other app's folder is changed. (repo README.md "Move in", server/bot-move-local.ts, shared/bot-move.ts)
- An OpenClaw or Hermes bot that answers on Telegram or Discord can keep the same Telegram or Discord bot after the move, with the people it already allowed. (server/bot-move-local.ts channelLinks)
- Bots from ChatGPT and Claude come in with one prompt you paste there. (repo README.md)

## bots in telegram, discord, sms and email
- A bot can answer in Telegram and Discord, by SMS on the person's own Twilio number, and by email from a mailbox they connected. No WhatsApp, iMessage or Signal. (shipped; public changelog 0.2.30 to 0.2.37; server/messengers)
- To set it up you ask the bot, then paste a BotFather token, a Discord bot token, or your Twilio Account SID and Auth Token. dusk bot takes the token from your message; the token stays in the encrypted store. You then claim the bot with a pairing link or code. (server/drivers/agents-messenger-tool.ts, server/messengers/host.ts)
- Only the person who claimed it can talk to it, until they let in a person or group by name. (server/messengers/host.ts)
- One Telegram bot per dusk bot. It answers while the computer or server running dusk bot is on; on dusk cloud a message wakes it. (server/messengers/telegram.ts)
- A text message can never answer an approval, because sender numbers can be faked. SMS replies are cut at 640 characters and 30 an hour. Twilio charges the person's own account. (server/messengers/sms.ts)

## the ai
- Dusk Bot has no model of its own. Bots think with an AI you already use: Claude, ChatGPT, Gemini, Grok and others. You sign in the usual way from the first screen. (/docs/getting-started)
- It runs the AI vendors' own official command-line apps on the machine your bots live on (for example Claude Code, OpenAI's Codex CLI, Google's Antigravity CLI, GitHub Copilot CLI, OpenCode, Cline), and you sign in to them yourself. Sign-in happens in the app, never on a server. (repo: server/engine-install.ts, server/drivers/antigravity.ts, shared/device-sign-in.ts; /docs/your-own-server)
- No subscription? Add an API key (Anthropic, xAI, OpenRouter, Groq and anything that speaks the OpenAI API) under Settings, API keys. (/docs/getting-started)
- All local: run Ollama or LM Studio and choose Use a local model. (/docs/getting-started)
- Each bot has its own model; switch at any time, the bot keeps chats, files and memory. (/docs/bots)
- If your AI plan runs out, the bot says so; wait for the reset or switch it to another AI. (/docs/bots, /docs/troubleshooting)
- What you say to a bot goes straight from your machine to your AI provider, on your plan with them. It does not pass through Dusk. (/docs/getting-started, /docs/privacy-and-data)
- AI usage is never on the Dusk bill; the AI provider bills you. (/docs/account-and-billing)
- WORDING RULE (owner, 2026-11-12): plain wording like "use the AI subscription you already have" is fine. Never imply a vendor endorses, approves or partners with Dusk Bot, and never call any AI free or unlimited. Every statement about a vendor's terms is factual, dated and sourced to the vendor's own page; vendor terms decide what a sign-in may be used for, and pages say so plainly.

## bots and chats
- Make a bot with New bot: name, shape, colour, one job in plain words. Change any of it later. (/docs/bots)
- While it works: replies stream in and a line shows each tool it uses. You can send another message to steer it, stop it (Cmd . / Ctrl .), and answer its questions with Allow / Deny cards. (/docs/bots)
- A bot can keep several threads; memory and job are shared. (/docs/bots)
- Voice: listen to replies, talk instead of typing, or start a call (Space interrupts, Esc hangs up). Each bot can have its own voice; built-in Mac voices are free; ElevenLabs, Fish Audio and Grok voices use your own key. (/docs/bots)
- Cmd K / Ctrl K jumps to any bot or searches every chat. (/docs/bots)

## group chats
- Several bots in one thread; they hand work to each other by @mentioning. You step in when one needs a yes. (/docs/group-chats)
- Who answers: Everyone responds, Only when mentioned, or Leader (one lead bot hands out tasks). (/docs/group-chats)
- Group instructions every bot follows; pin one thing to the top; keep it small (three focused bots beat eight). (/docs/group-chats)
- Each bot keeps its own AI and its own permissions inside a group. (/docs/group-chats)
- Bots don't learn from group chats; what they remember comes from your own messages to them. (/docs/memory)

## routines
- A routine is a job a bot does without being asked again. You make one by saying it ("summarise my inbox every weekday at 8"). The bot replies with a card showing the schedule and next runs, with Edit, Pause and Undo. The bot's side panel lists its routines; each one shows its recent runs and Run now, and each run reports in the bot's chat. There is no automations page. (/docs/routines)
- "When something happens" routines: say that the bot **looks for it on a schedule** you choose ("every 15 minutes, look for new issues"), or that an app which can send a webhook starts the routine at its own address. Do NOT say events "arrive at once" or that Gmail is checked every 15 minutes: app events need Dusk Bot's own connection service, which is closed to new installs and is no build's default. (repo docs/composio.md "App events", docs/routine-schedules.md, server/app-trigger-host.ts POLL_INSTEAD, all at v0.2.50. CONFLICT: /docs/routines still promises events; the owner needs to correct it)
- An address: each routine can have one private link; anything that posts JSON or a form to it runs the routine. On Dusk Cloud and a server with a public address it works as is; on a desktop only while Remote access is on. (repo docs/routine-schedules.md)
- On your own computer nothing runs while it's asleep or the app is closed. A run missed by less than 12 hours runs once when you're back; older ones are skipped. Dusk Cloud runs them on time. (/docs/routines)
- A routine asks before risky steps like any chat; you get a notification naming the routine. (/docs/routines)
- Good routines: small and specific; say where the result goes; say when to stay quiet; watch the first few runs. (/docs/routines)
- Wrong time? Ask the bot what time zone the routine is in. (/docs/troubleshooting)

## connected apps
- Connect an app once in Connected apps, sign in on the app's own page (your password goes to them, never to a bot), choose which bots may use it. The button in the app reads **Connect apps**. (/docs/files-and-apps, src/locales/en.json)
- 60+ apps, including Gmail, Google Calendar, Drive, Docs, Sheets, Slack, Notion, GitHub, Linear, Figma, Stripe, Discord, HubSpot, Airtable, Asana, Trello, Dropbox, Outlook, Shopify, Sentry, Vercel, Supabase, PostHog, Zapier. (/docs/files-and-apps)
- How an app connects, free first: the app's own MCP server with your own sign-in; a token you paste (GitHub, Notion, Linear, Airtable, Todoist, Trello, ClickUp, HubSpot, Jira, Shopify, Stripe, Cloudflare, and Gmail with an app password); or your own free Composio account, linked once. Composio's free plan allows 10,000 actions a month (its number, dated in the repo doc). Dusk Cloud connects apps the same way. Do NOT say connected apps need no key or no Composio account: Dusk Bot's own connection service is closed to new installs. (repo docs/composio.md at v0.2.50)
- Per bot, each app can be off, read only, or read and write; a bot can also be limited to an exact list of an app's actions. A bot allowed only to read cannot call actions that change things; this is enforced before the call reaches the app. (repo docs/composio.md, shared/connector-scopes.ts)
- Several accounts per app (for example work and personal Gmail), each with its own label; up to five usable accounts per app. (repo docs/composio.md)
- Dusk Bot stores no Gmail, GitHub, Slack or other provider tokens; Composio holds the connection; Disconnect revokes the grant upstream. (repo docs/composio.md)
- Reading and drafting happen freely. What sending does depends on the bot's access: see "what a bot does without asking" below. Never write "it never sends unless you tap allow" or "sends ask first by default".
- Gmail filters, vacation responder, IMAP/POP, forwarding, send-as and delegates need extra Google permissions the standard connection doesn't ask for; the bot says so. With your own Composio project you can add them; on Dusk Cloud you ask support. (repo docs/composio.md)
- Some apps (for example Xero, Buffer) have no Composio-managed sign-in and need your own Composio project key and auth config. The per-app facts files in seo/facts/connectors say which (managed_sign_in). (repo docs/composio.md)
- Anything with an MCP server can be added under Plugins, MCP servers; only add servers you trust. (/docs/files-and-apps)
- A connected app sees what a bot does in it, through Dusk's relay and Composio. (/docs/privacy-and-data)
- Files: drop a file in the chat or use Attach files (documents, spreadsheets, pictures, screenshots). What bots make shows in the chat; on your computer it lives in the bot's own folder (or a project folder you give it); on Dusk Cloud a copy comes down to Documents/Dusk Bot. (/docs/files-and-apps)

## a bot's computer and safety
- A bot can have its own browser and desktop, separate from yours. On Dusk Cloud each bot gets a desktop (2 awake at once on Plus, 5 on Pro); on your own server a private desktop there; on a Mac or Windows you can also point a bot at your own screen, on purpose (Ubuntu too, in beta, on Xorg). Own-screen control is NOT Mac only. (/docs/computer) macOS makes the person allow Accessibility and Screen Recording first; Windows has no such step, and a bot whose computer is on Auto can use the person's own screen at Full access, so tell people to look at which computer the bot is set to. (repo docs/computer-use-integration.md)
- Watch live with Screen; Take control to click and type yourself, then Hand control back. That's how a bot gets past sign-ins, captchas and two-step codes; it stays signed in and never sees the password. (/docs/computer)
- Approval levels per bot: Ask for approval (nothing risky alone; asks before commands, file changes and app actions that write, send or delete; reading never asks), Auto-accept edits (changes files; other things ask), Approve for me (the AI's own review approves routine actions; the rest come to you), Full access (everything; real questions and missing sign-ins still come to you). (/docs/computer, repo docs/approval-levels.md)
- **A new bot starts on Full access**, and so does each new chat, an imported bot and a bot made by another bot. A level a person picks stays. (repo docs/approval-levels.md, shared/approval-mode.ts DEFAULT_APPROVAL_MODE, server/full-access-default.e2e.test.ts. /docs/tips tells people to put a new bot on Ask for approval for a few days: that is a thing they do, not the default)
- **What a bot does without asking** (server/outbound-hold.ts at v0.2.50):
  - On Full access with no sending rule: an **email** waits on a card you can read and edit; other **messages, comments and posts** go out without asking, up to 25 a day; a **purchase, booking or payment** always waits for your tap (unless you told it in your own words to go ahead).
  - On any other level: every send waits, unless you set a daily amount.
  - **Sending on your behalf** set to **Ask every time**: every send waits, at every level. Set to **Allow a daily amount**: that many go out alone, emails included.
  - LINE FOR PAGES: "a new bot starts on **Full access**. emails still wait for your yes there, but messages, comments and posts can go out without asking, up to 25 a day. set **Sending on your behalf** to **Ask every time** to see each one first."
- **This covers sends through a connected app only.** When a bot works a web page or a screen itself, the only thing the code always stops is the last step of a purchase. A Send or Post button it clicks there goes through, so never write that emails always wait. (server/outbound-hold.ts, server/purchase-gate.ts, read 28 december 2026)
- **A pasted app token (github, notion, trello and others) goes straight to that app.** The bot's read-only setting and sending rules are checked for composio connections and email only, so never say they cover a token. (server/app-tokens/vendors.ts, server/index.ts, read 28 december 2026)
- **Outlook:** send draft, reply all and forward are not shown on the email card, so do not promise that outlook emails always wait. (shared/email-review.ts, server/outbound-hold.ts, read 28 december 2026)
- What counts as a send (shared/outbound.ts): a send verb in the action's name (send, reply, respond, forward, post, publish, invite, share, refund, charge, pay, transfer ...), or an action with create, add or new in its name plus message, comment, post, email, invoice, payment, reply or refund. A draft is not a send unless its name also carries a send word: Outlook's Create draft reply counts as a send. The seo/facts/connectors files mark each action read, write or send by this rule.
- **Gmail labels** (answers the audit's question): Composio's "Modify email labels" is GMAIL_ADD_LABEL_TO_EMAIL, and its name has "add" and "email" in it, so the code counts it as a send. On Ask for approval, or with Ask every time, each label waits for your tap; on Full access with no rule it goes through and uses up the 25 a day. "Batch modify" and "modify thread labels" do not count as sends. Say on a page only: "adding a label to a single email counts as a send". (shared/outbound.ts, shared/outbound.test.ts; read, not run)
- What approval levels cover: commands and file changes (and, on Approve for me, the AI's own review of routine actions). Sends through connected apps (emails, messages, posts, payments) follow the sending setting. Other changes inside a connected app (moving a meeting, editing a page) ask only on Ask for approval; at the default they happen without asking. To keep them supervised, a page tells people to give the bot read-only access, or to write "ask me before you change anything" into the routine. (repo docs/approval-levels.md)
- Allow / Deny cards come to the app, your phone or a call. Cmd . stops a bot at any moment. You're responsible for what you approve. (/docs/computer)
- Tip: keep a new bot on Ask for approval for a few days, then loosen up. (/docs/tips)

## memory
- Bots remember what you tell them, and facts about you they notice in your own messages (shown in Settings, About me, under "added by your bots"). (/docs/memory)
- Anything that looks like a password or key is blanked out before a note is saved. (/docs/memory)
- Notes are markdown files in .duskbot/workspaces/<bot>/; edit them in the bot's Memory settings or any text editor. Old notes archive themselves; a note can carry an end date. (/docs/memory)
- About me in Settings: name, time zone, how you like to be written to; every bot gets it. (/docs/memory)
- Turn off Let this bot use memory to stop it; files stay on disk. (/docs/memory)

## where bots live, and what it costs
- COPY RULE (owner, 13 november 2026): describe plans by their machine (vCPU, RAM, disk), "always available" (sleeps when idle, wakes up in seconds), priority wake, and the work or team license and its seats. Never a number of bots or bot computers, never "unlimited", never usage multipliers or caps, never "shared", never "24/7" or "always on". Never put a number on bots in page copy either ("start with one bot, add more when it earns its keep", "a few focused bots").
- Your computer: free; stops when it sleeps. Dusk Cloud: a computer Dusk hosts and looks after, always available (sleeps when idle, wakes up in seconds), daily backups. Your own server: free plus the server; you look after it. You can keep several and switch from the menu at the top of the sidebar. (/docs/dusk-cloud)
- Free: $0, your bots on your own computer, personal use. Dusk Cloud Plus: $20 a month or $200 a year; 2 vCPU, 4 GB RAM, 20 GB disk; always available, wakes up in seconds. Pro: $50 a month or $500 a year ($12 work license plus $38 Dusk Cloud Pro); 4 vCPU, 8 GB RAM, 60 GB disk; priority wake; a work license for one person. Team license: $30 a month with 2 seats. Team with the dedicated machine: $119 a month or $1,190 a year (the $30 license plus an $89 dedicated Dusk Cloud with 8 vCPU, 16 GB RAM, 160 GB disk); priority wake; each extra team member $20 a month, up to 50. The team license is self-serve from the billing page; the dedicated machine is set up by writing to hello@dusk.bot. A work license on its own is $12 a month. Yearly is two months free (12 months for the price of 10). Plus and Pro start with a 3-day free trial (debit or credit card, one trial per card); Team starts paid. (/docs/dusk-cloud, /docs/account-and-billing, /pricing, changelog 0.2.48)
- Dedicated Dusk Cloud pricing: $7 base (includes 40 GB disk) plus $4 per vCPU, $2 per GB RAM and $3 per extra 20 GB disk; sizes 2 vCPU/4 GB, 4 vCPU/8 GB or 8 vCPU/16 GB, disk 40 to 200 GB in 20 GB steps. (/pricing)
- Each Dusk Cloud has its own storage no one else can reach; Plus and Pro each run in a sandbox of their own; only Team gets a dedicated machine, so never call a Plus or Pro computer "dedicated" or "not shared". Your AI sign-in stays yours. Your phone works with your computer off when paired to the Cloud. (/docs/dusk-cloud)
- Setting up a Cloud: pick a plan, sign in under Settings, Dusk Cloud; ready in about a minute; a welcome moves your bots (chats, memory, routines). (/docs/dusk-cloud)
- Tip from the docs: a bot that works a lot uses your AI plan a lot; for heavy use a bigger AI plan or an API key works best. (/docs/dusk-cloud)
- Cloud files: share a folder (read-only copy, kept up to date while your computer is on); bots' work lands in Documents/Dusk Bot. (/docs/dusk-cloud)
- If you stop: bots on your computer carry on; a cloud computer is kept 30 days then deleted (email a week before). (/docs/dusk-cloud)
- Your own server: Ubuntu 22.04 or 24.04, 2 GB memory or more, root or sudo, a fresh server is best. No ports, no domain. Paste one line the app gives you; about ten minutes. App and server talk through a relay at link.dusk.bot, sealed with a key only they hold. (/docs/your-own-server)
- Payments by Dodo Payments (merchant of record); Dusk never sees your card. (/docs/account-and-billing)

## phone
- Pair once by scanning a code (or a six-digit code, a nearby list on Wi-Fi, or Tailscale). Secure pairing asks for an email sign-in; Wi-Fi or Tailscale pairing needs no account. (/docs/phone)
- Paired with your computer, the phone only works while that computer is on and running Dusk Bot (Settings, Remote access, Keep this computer awake helps). Paired with Dusk Cloud it works with your computer off. (/docs/phone)
- Notifications show the bot's name and what it said. The preview is sealed to that phone's own key, so Apple, Google and Dusk's relay can't read it; on Android before 12 or an older app the line is "New message". (repo docs/phone-push.md, changelog 0.2.37 and 0.2.43. CONFLICT: /docs/phone still says "never the text")
- With Dusk Cloud there is no code: sign in on the phone with the same email and the cloud links on its own. (/docs/phone)

## privacy and data
- Bots, chats, files and memory live where your bots live: your disk (.duskbot in your home folder), your cloud computer, or your server. (/docs/privacy-and-data)
- API keys and sign-ins stay on the machine your bots run on. The account never sees messages, prompts, files or keys. (/docs/privacy-and-data, /docs/account-and-billing)
- Backups: Export full backup with a password of 12+ characters; Import replaces everything; routines arrive paused; sign-ins and keys aren't included. (/docs/privacy-and-data)
- Bots move between your computer, a cloud and a server with chats, memory and routines. (/docs/faq)

## from the release notes (read up to 0.2.51)
- One routine can follow another: it can read the other routine's latest report, or run as soon as that routine finishes. (/changelog, 0.2.30)
- A routine can be script only: it runs a command on its schedule and posts what the command prints, with no AI turn. (/changelog, 0.2.30)
- Each routine can set how late a missed run may still start, including never. (/changelog, 0.2.30)
- A self-hosted server can tell time in its owner's time zone, like a Dusk Cloud does. (/changelog, 0.2.30)
- Bots can read each other's chats (read only); this is on by default and can be turned off under Permissions. (/changelog, 0.2.30)
- Once apps are connected, a "Keep an eye on my day" routine is on by default; pause or delete it to turn it off. (/changelog, 0.2.31)
- Type /compact to shorten a long chat. (/changelog, 0.2.32)
- Attach a .zip file and the bot reads every file in it. (/changelog, 0.2.32)
- Ask one bot to forget something and your other bots forget it too. (/changelog, 0.2.32)
- On your own server, the duskbot update command says when a newer server version is out and updates it for you. (/changelog, 0.2.32)
- /new opens a side chat while your main chat stays put; star a chat to make it the main one. (/changelog, 0.2.37)
- Advanced mode shows every tool call with its terminal output, diffs and timing. (/changelog, 0.2.37)
- Memory in the bot panel shows what the bot just saved and how full its notes are, with undo on each. (/changelog, 0.2.37)
- Bots can search your past chats by topic and read them back, so "continue what we did" works. (/changelog, 0.2.37)
- A bot can start a fresh session every day at 4 am, or after 6 or 24 idle hours. (/changelog, 0.2.37)
- Calls can use the Mac's or phone's built-in voice, so they need no setup. (/changelog, 0.2.37)
- While a bot works, Enter steers it mid-reply and Cmd+Enter queues a message for after. (/changelog, 0.2.37)
- Chats compact by themselves at 80% of the model's context, or at 50, 70 or 90% if set per bot. (/changelog, 0.2.37)
- You can stop a single tool call; the bot is told it was stopped and keeps going. (/changelog, 0.2.37)
- Bots on Dusk Cloud can run commands and read files on your Mac. (/changelog, 0.2.37)
- You can share text, links and photos to any bot from another app's share sheet. (/changelog, 0.2.37)
- Delete from here down rewinds a chat, and the bot replies from what is left. (/changelog, 0.2.37)
- Paste a key in the chat with the app's name beside it and the bot saves it to your Vault and uses it. (/changelog, 0.2.40)
- Paste an MCP server link in the chat and the bot connects it itself. (/changelog, 0.2.40)
- Saying enough, never mind or forget it stops the bot's work. (/changelog, 0.2.40)
- A webhook or routine address can require the sender's signature. (/changelog, 0.2.40)
- A routine run can set itself to run once more later. (/changelog, 0.2.40)
- Cancelling during the free trial keeps your Dusk Cloud running until the trial ends. (/changelog, 0.2.40)
- On a Mac, a bot's reply shows as a notification banner, which can be turned off in System Settings. (/changelog, 0.2.41)
- Every routine has an on and off switch, one-time routines included, and a one-time routine leaves the list once it has run. (/changelog, 0.2.41)
- Everything a bot does on its own, routines and follow-ups included, happens in your starred main chat. (/changelog, 0.2.42)
- A routine learns from the chat: tell the bot a link or a fix once and the next run uses it. (/changelog, 0.2.42)
- Bots can change your other bots and app settings for you when you ask. (/changelog, 0.2.42)
- Bots can install skills on your other bots, and a skill folder dropped into a bot's folder shows up in its Skills tab. (/changelog, 0.2.42)
- A skill a bot writes after reading a page, an email or another bot waits for your OK. (/changelog, 0.2.43)
- You can move bots between folders and reorder folders from your phone, and the change syncs with your computer. (/changelog, 0.2.44)
- Bots make an artifact for long plans, itineraries, documents, pages, games and apps, and keep short answers in the chat. (/changelog, 0.2.45)
- On your computer, artifacts open in a panel beside the chat, with Open in browser one click away. (/changelog, 0.2.45)
- Forms inside an artifact respond when you submit them but send nothing anywhere. (/changelog, 0.2.45)
- Type @ to point a bot at a document or artifact from this chat, another chat, or a file on its computer. (/changelog, 0.2.45)
- A notification you saw on one device stays quiet on your others, and reading a chat anywhere clears it everywhere. (/changelog, 0.2.45)
- A desktop sign-in link only works from the network that started it. (/changelog, 0.2.46)
- Artifacts work on your own server once you link it to your Dusk account from the app. (/changelog, 0.2.47)
- Your own server installs its updates by itself while no bot is working; an npm install needs duskbot update and a restart once first. (/changelog, 0.2.47)
- On a call, a bot says in plain words what it is doing while it works. (/changelog, 0.2.47)
- Routines have Duplicate, which makes a paused copy you can change, on desktop and phone. (/changelog, 0.2.47)
- There are ready-made weather, scores and stocks cards, with prompts to try them. (/changelog, 0.2.47)
- Bots share or stop sharing an artifact when you ask in the chat. (/changelog, 0.2.47)
- New models show up in Dusk Bot within about 10 minutes of release. (/changelog, 0.2.47)
- A provider key is only sent to that provider's own address and never follows a redirect. (/changelog, 0.2.47)
- Upgrading to another plan during a free trial ends the trial and starts the paid plan right away. (/changelog, 0.2.48)
- A message you send while a Dusk Cloud is waking waits and sends itself when the cloud answers. (/changelog, 0.2.49)
- Quiet routine replies stay out of the starred chat and send no notification. (/changelog, 0.2.49)
- In a group, replying to a bot's message gets the answer from that bot. (/changelog, 0.2.50)
- A routine that fails three times in a row pauses itself and tells you once. (/changelog, 0.2.50)
- Settings can hide the Connect apps button in the sidebar. (/changelog, 0.2.50)
- Settings can hide This Mac, or This computer, from the server menu. (/changelog, 0.2.50)
- You can raise how many one-time routines a bot may have waiting. (/changelog, 0.2.50)
- When Claude turns down the chosen model or is overloaded, the bot carries on with the next model that costs no more and says so. (/changelog, 0.2.51)
- On Android, each bot has its own notifications with its icon and colour, and you can answer or approve from the notification. (/changelog, 0.2.51)
- Claude and Pi bots ask before they click, type or act on your computer or phone, unless they have Full access. (/changelog, 0.2.51)
- The built-in voice works on Linux servers with ARM processors. (/changelog, 0.2.51)
- On Dusk Cloud, tools inside a chat app can reach the web but cannot connect straight to a database. (/changelog, 0.2.51)

## things never to claim
- Ratings, reviews, user counts, customer logos, testimonials, "trusted by", awards.
- Measured time savings, benchmarks or success rates (none have been measured yet).
- That Dusk Bot is open source.
- That the Android store app is out (it is on its way to Google Play; the iPhone app is in the App Store).
- That any routine is importable as a file, or that Dusk has a template marketplace (routines are made by sending a message).
- Anything about a competitor without a dated source from seo/facts or omb-ref/seo-research/facts-*.json.
