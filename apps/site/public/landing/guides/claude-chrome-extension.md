---
title: "Claude Chrome extension setup and safety settings"
description: "Find Anthropic’s official extension, install and pin Claude in Chrome, and see which clicks need your approval on sites where you’re signed in."
url: https://dusk.bot/guides/claude-chrome-extension
---

# how do i set up the claude chrome extension safely?

the claude chrome extension needs a paid plan and can click through sites you’re signed in to. [2] [15]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 29 dec 2026 · [how we made this](https://dusk.bot/guides/claude-chrome-extension#how-made)

install anthropic’s **claude** from the chrome web store in desktop chrome. [1] [2] hidden instructions on a page can trick claude into sharing private data. [3] start in a separate profile and choose **manually approve**. [3] [11]

## what should i let claude do in chrome?

start with a job you can verify by looking at the open tabs. [2] keep the accounts on the right out of claude’s browser profile yourself. don’t count on the extension to block them. [3]

| job | give claude these tabs | keep it off these sites |
| --- | --- | --- |
| compare shops [2] [3] [11] | public returns pages to compare deadlines and who pays postage | checkout, saved payment details and online banking |
| plan a visit [2] [3] | a clinic’s public opening hours, directions and parking information | patient portals with prescriptions or test results |
| prepare a form [2] [3] | a blank application to list the information you’ll need | signed contracts and forms containing someone else’s personal details |
| research a supplier [2] [3] | public pricing pages and product descriptions to turn into a comparison | confidential work accounts, customer records and investment accounts |

## which claude plan and browser do i need?

**as of 29 december 2026, pro, max, ultra, team and enterprise include claude in chrome.** the free plan doesn’t. [2] [5] pro costs $20 a month when billed monthly. [5]

you need to be at least 18 and in a location where anthropic offers claude. [4] on team and enterprise, your admin can disable the extension or restrict individual sites. [2]

use **google chrome on a computer** for the standalone extension. anthropic doesn’t support it on phones, tablets or other chromium browsers. [2] anthropic still labels the chrome side panel as beta. [3]

seen instructions for edge or brave? those apply to the claude code integration, which also supports arc, vivaldi and opera. [14]

claude code still needs the same chrome web store extension and a plan directly from anthropic. [14] the integration doesn’t work in wsl, with an api key or through amazon bedrock, google cloud’s agent platform or microsoft foundry. [14]

on pro, max, ultra and team, browser tasks draw from your [claude usage allowance](https://dusk.bot/ai-plans/claude-limits) alongside chat and claude code. expect them to use more of it than an ordinary conversation. [13] on enterprise, the seat fee includes no usage and anthropic bills all usage at api rates. [16]

see also: [codex chrome extension](https://dusk.bot/guides/codex-chrome-extension)

## is the claude chrome extension safe to use with my logins?

**keep your bank, medical portal and confidential work accounts out of reach.** even a page you trust can display an email or document written by a stranger. [3]

that document could hide a request to copy private information into a form. claude might mistake it for your instruction. that’s [prompt injection](https://dusk.bot/glossary/prompt-injection), and anthropic’s safeguards can miss it. [3]

opening the panel can put a screenshot of the current tab into your conversation. [3] cowork saves the session to your account. anthropic can also keep a screenshot when it reviews an action for safety. [2] [3]

on personal plans, data from chrome can go into model training. anthropic lists training as opt-out on pro, max and ultra, and off by default on team and enterprise. [5] [6]

to opt out on a personal account, open **settings → privacy** and switch off **help improve our ai models**. flagged conversations can still help train safety systems. [7] anthropic can transfer personal data to the us and other countries. it says it stores commercial customer data in the us. [8] [9]

## how do i install and pin the official claude extension?

**look for claude in the chrome web store, with anthropic listed as the developer.** [1] the official extension id is `fcoeoabgfenejglbffodgkkbkcdhcgfn`. [14] to avoid look-alikes, follow the store link in anthropic’s **use claude code with chrome** guide. [14]

before installing, know what you’re granting. chrome’s `debugger` permission lets claude click, type and take screenshots. the extension also identifies itself to anthropic’s servers for usage tracking and troubleshooting. [2]

1. in chrome, select your profile picture at the top right, then **add chrome profile**. leave your sensitive accounts signed out of this profile. [10] [3]
2. open the official listing in that window. choose **add to chrome** and sign in to your claude account. [2]
3. click the puzzle piece beside the address bar. click the pin beside **claude** and grant the browser permissions it requests. [2]
4. open a public page you trust. click the claude icon in the toolbar to bring up the side panel. [2]
5. open the menu on the message box and select **manually approve** before giving claude a job. [11]

## what can claude do without asking me?

**the cowork side panel starts on automatically approve.** it remembers a different choice for future sessions. [11]

- **manually approve.** cowork asks before each action. choose **allow this time only** to review the next click too. you can also deny the action. [11] claude could take unintended actions anywhere on the site, so choose **allow all for this website** only on sites you trust completely. [11]
- **automatically approve.** claude can click and type without waiting for you. it screens each action, blocks anything it considers unsafe and returns to asking step by step after repeated blocks. [11]
- **skip all approvals.** you lose the automatic safety review as well as routine prompts. connector tools set to **always ask** still ask. [11] a scheduled task may finish without asking, even for those tools. [11] avoid this mode on sites where a message could go out in your name.

if your panel shows **approve plan**, you’re using the classic experience. manual approval there lets claude carry out the agreed steps independently. it asks again for additional sites and sensitive actions. [11]

in every mode, permanent deletions, permission changes, new authorisations and entering potentially sensitive information require your approval. [11] anthropic’s permissions guide rules out purchases, financial transactions, account creation and downloads from untrusted sources. it also prohibits handling sensitive card or id details. [11]

don’t assume you’ll get a final prompt before a message goes out. ask for the draft in chat and send it yourself. [11]

see also: [is it safe to let ai use your computer](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer)

## how do i get claude to compare two open tabs?

**drag both tabs into claude’s tab group.** claude can then read and interact with both pages. [2] try two shops’ public returns policies with this prompt.

```
compare the returns policies in these two tabs. make a table with the return window, when the clock starts, who pays postage and any exceptions for sale items. give me the link for each answer. if a detail is missing, say so. stay in these tabs and don't fill in any forms.
```

look at when the return window starts. a deadline measured from dispatch can leave you less time than one measured from delivery.

if claude heads to your inbox or asks for an unexpected password, stop the task immediately. report suspected prompt injection through the feedback controls in chat. [3]

## do i need the extension if i have the claude desktop app?

**you can skip the extension if you have access to the built-in browser.** it’s rolling out gradually. [2] it works only in cowork, and a team or enterprise owner can turn it off. [12]

the [claude desktop app](https://dusk.bot/guides/claude-desktop-download) has a separate browser that starts without your chrome tabs or logins. [12] use the extension when you need the page already open in front of you. [15]

the built-in browser needs the desktop app open and online. accounts you sign in to there stay available to future cowork sessions on that computer. [12]

watch the **import cookies** screen. every listed site starts selected, including any banking or email sites on the list. clear the ones you want to keep private, or skip the import and sign in individually. [12]

existing extension users keep chrome as their default. new users start with the built-in browser where it’s available. switch under **settings → capabilities → preferred browser**. if chat and cowork still appear separately, look under **settings → cowork → preferred browser**. [15]

if you want to keep a task out of chrome, ask for the built-in browser by name. if it’s unavailable, claude will ask before switching. a preference alone allows it to fall back to the other browser. [12]

in [dusk bot](https://dusk.bot/) (we make it), you can give a bot a separate browser and take over mid-task. if it clicks send or post on a website, the click goes through without asking you.

## why won’t claude in chrome work?

**start with the symptom. save signing out for last.**

- **it won’t install or sign in.** confirm your paid plan is active. at work, ask your admin if it’s enabled. [13] next, clear the cache and cookies for `claude.ai`. [13] signing out of the extension removes its saved shortcuts and scheduled tasks. [14] as a last resort, sign out and back in. [13]
- **claude can’t see the page.** refresh the tab, wait for it to finish loading and confirm the extension is enabled and has permission for that site. [13]
- **clicks don’t work.** update chrome, temporarily disable extensions that might interfere, refresh the page and restart the task. [13]
- **the cowork panel is missing on enterprise.** an owner needs to enable both claude in chrome and cowork in the cloud. [13]
- **claude desktop can’t connect.** restart or update the extension first. if its switch in the desktop connector settings is inactive, restart or update the desktop app. [13]

## questions

### how do i take back permission for one website?

click the claude toolbar icon, then **three dots → extension settings**. find the website under **your approved sites** and revoke its permission. you can review your permission history there too. [11]

### can claude see my password or a one-time code?

claude tries to hide passwords in password fields and codes you enter, but detection can miss things. never paste a password into chat. if claude finds a code in your connected email, it can see that code and it stays in the conversation. [3] on team and enterprise, it also stays in any compliance logs. [3]

### can i schedule claude to do something in chrome every morning?

yes. create the scheduled task in claude desktop and turn on **require this computer**. your computer needs to be awake with claude desktop open when the task is due. [2]

## sources

1. [chrome web store listing for claude by anthropic](https://chromewebstore.google.com/detail/claude/fcoeoabgfenejglbffodgkkbkcdhcgfn?hl=en-US), checked 29 december 2026
2. [anthropic on installing claude in chrome, browser permissions and tab groups](https://support.claude.com/en/articles/12012173-get-started-with-claude-in-chrome), checked 29 december 2026
3. [anthropic on hidden instructions, screenshots and sensitive accounts in chrome](https://support.claude.com/en/articles/12902428-use-claude-in-chrome-safely), checked 29 december 2026
4. [anthropic on the minimum age and supported locations for claude](https://support.claude.com/en/articles/8114491-get-started-with-claude), checked 29 december 2026
5. [anthropic’s plan comparison for chrome access and model training defaults](https://claude.com/pricing), checked 29 december 2026
6. [anthropic on using chrome data for model training](https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training), checked 29 december 2026
7. [anthropic on changing model improvement settings and safety review exceptions](https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings), checked 29 december 2026
8. [anthropic’s privacy policy on international transfers of personal data](https://www.anthropic.com/legal/privacy), checked 29 december 2026
9. [anthropic on where it stores commercial customer data](https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers), checked 29 december 2026
10. [google on creating a separate chrome profile](https://support.google.com/chrome/answer/2364824?hl=en), checked 29 december 2026
11. [anthropic’s guide to approval modes, site permissions and prohibited actions](https://support.claude.com/en/articles/12902446-claude-in-chrome-permissions-guide), checked 29 december 2026
12. [anthropic on the built-in browser, cookie imports and switching browsers](https://support.claude.com/en/articles/16607400-use-the-built-in-browser-in-claude-cowork), checked 29 december 2026
13. [anthropic on fixing claude in chrome connection and access problems](https://support.claude.com/en/articles/12902405-claude-in-chrome-troubleshooting), checked 29 december 2026
14. [anthropic on claude code browser support and what signing out of the extension removes](https://code.claude.com/docs/en/chrome), checked 29 december 2026
15. [claude: claude in chrome](https://claude.com/claude-in-chrome), checked 29 december 2026
16. [claude help: what is the enterprise plan](https://support.claude.com/en/articles/9797531-what-is-the-enterprise-plan), checked 30 december 2026

## read next

- [**how do i install and use claude for excel?** follow a total back to its source cells.](https://dusk.bot/guides/claude-for-excel)
- [**claude connectors: connect the job you actually need** pick a task before you connect an app.](https://dusk.bot/guides/claude-connectors)
- [**how do i schedule tasks in claude and other ai apps?** what happens if you miss the 8 am run.](https://dusk.bot/scheduled-ai-tasks)
- [**how much does claude cost?** when to upgrade and what costs extra.](https://dusk.bot/ai-plans/claude)
- [**how much does claude code cost?** what your plan covers and when you pay extra.](https://dusk.bot/ai-plans/claude-code)
- [**claude pro vs chatgpt plus: which should i buy?** what counts against your coding allowance.](https://dusk.bot/ai-plans/claude-pro-vs-chatgpt-plus)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
