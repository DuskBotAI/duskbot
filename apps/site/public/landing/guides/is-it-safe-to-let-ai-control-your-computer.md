---
title: "Is it safe to let AI control your computer?"
description: "See what an AI can do with accounts you’ve left signed in, how long Claude can use an app and when dusk bot can send an email without asking."
url: https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer
---

# is it safe to let ai control your computer?

**no, it isn’t safe to give ai unrestricted control of your computer.** use a separate desktop. make the agent ask before it sends, buys or deletes. [4]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer#how-made)

in dusk bot, the desktop app we make, a new bot starts on **Full access**. by default, emails sent through connected apps wait for your approval, except some outlook actions. messages, comments and posts can go out without asking, up to 25 a day. no rule covers a click on **Send** in a browser. [2]

## how do i know if an ai agent has too much access?

**an agent that only needs your flight time shouldn’t be able to cancel your booking.**

open the browser the [ai agent](https://dusk.bot/guides/what-is-an-ai-agent) will use. could you change the booking without signing in again? if you can, an agent with control of that browser could too. [4]

sign out. remove your personal details and booking code from a copy of the confirmation. share that copy with the agent. if it mixes up the outbound and return dates, you still have a flight.

ask these five questions about any tool:

- does it get a computer of its own, separate from yours?
- what does it do without asking on day one, before you change a setting?
- can you watch it live and take the mouse?
- can you limit each app to read only?
- is there one button that stops it?

see also: [openclaw browser relay](https://dusk.bot/guides/openclaw-browser-relay)

## does a sandbox protect my accounts?

**a sandbox alone won’t protect your accounts.** it gives the agent a separate workspace that limits what it can reach on your computer. sign in to your inbox inside the sandbox and the agent can still read your mail. [4]

on your own screen, a bot could see anything you leave open, from a bank statement to family photos. for public web research, use a spare computer or a hosted desktop with no personal files or logins.

when a job needs a login, sign in to that account alone. i’d keep these out of reach.

- your bank, brokerage and tax accounts
- your password manager and the inbox that gets your password reset links
- admin accounts for systems other people rely on

## can a website or email trick an ai agent?

**yes. an ai can mistake text on a page or in an email for instructions from you.** that’s called **prompt injection**. [1]

say you ask for the airline’s baggage allowance. a page could hide instructions to forward your flight confirmation to a stranger. to look up a public policy, disconnect your email app and sign out of webmail.

openclaw’s security docs say newer models resist these tricks better, though no model is immune. [1]

## is it safe to let claude control my personal pc?

**don’t let claude cowork control your screen if you need it to stay inside one folder.** through an approved app, claude can change or delete files outside the folders you connected. cowork’s usual protection against permanent deletion doesn’t cover computer use. [5]

one app approval can last up to 24 hours in the same session. it expires after 2 hours without use. close private documents first, since claude saves screenshots with the session. [5]

## which ai agent apps ask before sending an email?

**openbot by copilotkit and dusk bot both do.** openbot asks by default, in its own browser and in connected apps. [6] dusk bot, which we make, asks for email sent through a connected app. the email waits on a card you can read and edit, even at **Full access**, the default. [2]

in dusk bot, messages, comments and posts can go out without asking, up to 25 a day, until you set **Sending on your behalf** to **Ask every time**. if you choose **Allow a daily amount**, emails go out too.

the email card doesn't cover a send button the bot clicks on a web page, or outlook's send draft, reply all and forward. to approve sends in the browser too, choose openbot. [6]

## what can dusk bot do without asking?

**a new bot can run commands and change files without asking.** we make dusk bot, a desktop app for running ai bots. a new bot starts on **Full access** with no sending rule. [2]

| action | does dusk bot ask first? |
| --- | --- |
| reading or drafting | no |
| running a command or changing a file | no |
| sending an email through a connected app | yes, you can read and edit it first |
| sending messages, comments or posts through connected apps | no, up to 25 a day |
| adding a calendar event, which can email its guests | no |
| clicking send or post on a web page | no |
| buying, booking or paying through a connected app | yes, unless you told the bot to go ahead |

on a web page, only the last step of a purchase always stops for approval. [2]

## how do i make dusk bot ask first?

**choose Ask for approval before the first run.** dusk bot will ask before running commands or changing files. edits and deletions through connected apps also need your approval. [2]

1. set one connected app to **read only**. dusk bot blocks changes before they reach the app. choose **off** for the rest. grant **read and write** only where that bot needs it. [3]
2. set **Sending on your behalf** to **Ask every time** to see every message sent through a connected app. if you choose **Allow a daily amount**, even emails can go out without asking. [2]
3. sign out of the same accounts in the bot’s browser. a read-only connection won’t stop the bot from clicking **Send** there. if the bot runs on claude, **Ask for approval** won’t either. [2]

keeping a **human in the loop** means you can refuse the action before it happens. read the recipient’s address and the message before choosing **Allow**. if you asked for a draft and see a request to send, choose **Deny**. [2]

see also: [human in the loop](https://dusk.bot/glossary/human-in-the-loop)

![The dusk bot permissions panel shows Ask for approval under Before it acts and Ask every time under Sending on your behalf.](https://dusk.bot/art/shots/permissions.webp?v=dd24c3ff)

dusk bot’s permissions after you change both settings. the sending rule covers connected apps only.

## how do i keep dusk bot off my own screen?

**skip screen access if a file or a connected app is enough.** if the job needs a browser, the bot can use its own desktop on [dusk cloud](https://dusk.bot/docs/dusk-cloud) or your own server. [2]

on windows, look at which computer the bot will use. if it’s set to **Auto**, a bot on **Full access** can use your screen without a separate permission prompt. [2]

on a mac, you must first allow **Accessibility** and **Screen Recording** in system settings. ubuntu screen control is in beta on xorg. [2]

see also: [skip permissions in claude code](https://dusk.bot/guides/claude-code-dangerously-skip-permissions)

## questions

### which ai agent asks before sending an email in a browser?

choose openbot by copilotkit if you want to approve emails in the bot’s own browser. its built-in bots ask by default before sending to others, posting, sharing, deleting or paying. that applies in openbot’s browser and through connected apps. [6]

### can an ai agent see my passwords?

yes, if a password is visible on the screen it uses. in dusk bot, open **Screen** to watch live. choose **Take control** for a password, two-step code or captcha. select **Hand control back** afterwards. the bot stays signed in without seeing your password. [2] never paste a password into chat. if you have, change it.

### how do i stop an ai agent mid-task?

in dusk bot, press ⌘. on a mac or Ctrl. on windows or linux. [7] in claude cowork, choose **Stop**. **Esc** also works when claude has full control of your screen. [5] stopping an agent won’t unsend an email or cancel an order.

### can i leave an ai agent running unattended?

only for work you can undo, with private data out of reach. try a job where you already know the answer and watch the first few runs. keep control of anything that sends, buys or deletes. [4] i’d wait for a week of correct results before loosening one permission at a time.

## sources

1. [openclaw on prompt injection](https://docs.openclaw.ai/gateway/security/prompt-injection), checked 28 december 2026
2. [dusk bot on a bot’s computer and approvals](https://dusk.bot/docs/computer)
3. [files and connected apps in dusk bot](https://dusk.bot/docs/files-and-apps)
4. [anthropic’s guide to using claude cowork safely](https://support.claude.com/en/articles/13364135-use-claude-cowork-safely), checked 28 december 2026
5. [anthropic’s rules for computer use in claude cowork](https://support.claude.com/en/articles/14128542-let-claude-use-your-computer-in-cowork), checked 28 december 2026
6. [openbot by copilotkit on approvals in its browser and connected apps](https://open.bot/guides/use-chatgpt-or-claude-plan-ai-agent), checked 28 december 2026
7. [dusk bot keyboard shortcuts](https://dusk.bot/docs/bots)

## read next

- [**is openclaw safe to use?** sandboxing is off by default.](https://dusk.bot/guides/is-openclaw-safe)
- [**can an ai agent control my computer?** when to share your mouse and how to take it back.](https://dusk.bot/ai-agent-that-controls-your-computer)
- [**what is prompt injection?** an email cannot give itself permission.](https://dusk.bot/glossary/prompt-injection)
- [**what does the claude code sandbox block?** a read-only file can still give away a key.](https://dusk.bot/guides/claude-code-sandbox)
- [**what is an ai agent sandbox?** keep the originals outside the practice run.](https://dusk.bot/glossary/ai-agent-sandbox)
- [**what is a browser agent?** look at the filters behind the answer.](https://dusk.bot/glossary/browser-agent)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
