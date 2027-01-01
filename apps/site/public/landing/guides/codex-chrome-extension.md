---
title: "Codex Chrome extension setup and connection fixes"
description: "Connect Codex to a browser where you're already signed in, choose which sites it can use and fix a missing Chrome connection."
url: https://dusk.bot/guides/codex-chrome-extension
---

# how to use the codex chrome extension with an open tab

for the codex chrome extension, open **settings > computer use** in the chatgpt desktop app (macos and windows in supported regions). [1] [3]

by [the dusk bot team](https://dusk.bot/about) · edited 29 dec 2026 · sources read 28 dec 2026 · [how we made this](https://dusk.bot/guides/codex-chrome-extension#how-made)

click **install** beside chrome to get the **chatgpt** extension. [1] use the chrome profile where you installed it and signed in to the site. [1] select `@Chrome` in a codex chat with access to your computer. [1] [2]

## which browser should i ask codex to use?

| tool | what it can use | when to pick it |
| --- | --- | --- |
| built-in browser [1] [2] | `@Browser` opens a separate browser profile inside chatgpt. you can sign in there | preview a site you're building or keep a task separate from your usual browsing |
| browser extension [1] [2] | `@Chrome` uses your regular chrome profile, including open tabs and existing sign-ins | read a gmail thread or work in a company dashboard you already have open |
| computer use [3] | `@Computer` can see and operate approved desktop apps on macos and windows in supported regions | work across app windows or reproduce a problem that needs clicks outside the browser |

## how do i install the codex chrome extension?

**start in the [chatgpt desktop app](https://dusk.bot/guides/codex-app-mac-linux). it takes you to the extension store listing for your browser.** [1]

computer use is available on macos and windows in supported regions. [3] computer use is not available on linux yet. [6]

before you install, chrome may ask to let the extension read and change **all your data on all websites** and **your browsing history on all your signed-in devices**. it may also ask for access to the page debugger. [1]

chatgpt still asks before using each new website by default. it asks separately for access to your browser history. [1]

1. update the desktop app. open **settings > computer use** and find google chrome. expand **more browsers** if it's missing. [1]
2. select chrome and follow any prompt to install the required plugin. [1]
3. choose **install** beside chrome. review the permissions in the store and add the chatgpt extension. [1]
4. return to **computer use**. look for **manage** beside chrome to confirm the connection. [1]

if you keep work and personal accounts in separate chrome profiles, open the work profile before installing. that's the one you want for a company dashboard. [1]

see also: [claude in chrome](https://dusk.bot/guides/claude-chrome-extension)

## how do i tell codex which tab to use?

**choose `@Chrome` to pick the browser. mention an open tab to give codex the exact page.** [2] [1]

start a new codex chat with access to your computer. type `@` in the message box and select **chrome**. [1] for a first task, ask for something you can verify without changing the site.

```
@Chrome summarize the open gmail thread. list the questions i still need to answer. don't send a reply or change anything.
```

if you have several gmail tabs open, mention the tab with the thread you want. you can also bring selected text into a side chat when one passage is enough. [1]

if you're looking at a fresh sign-in screen, see whether you chose `@Browser`. the built-in browser doesn't automatically share your chrome session. [2]

## which browsers work with codex?

**chrome, edge, brave, opera and vivaldi all support browser control and tab mentions from the desktop app.** [1]

chrome, edge, brave and vivaldi also have side chat. select chatgpt from the toolbar or **extensions** menu to open a conversation beside the page. the panel stays with that tab. [1]

opera has no side chat. start its tasks in the desktop app and pick **opera** from the `@` menu. [1]

if your browser is missing after an update, availability can depend on the rollout and your workspace settings. [1]

see also: [openclaw browser relay](https://dusk.bot/guides/openclaw-browser-relay)

## what can the extension see and change?

**a website can treat a click or form submission from codex as yours.** [3]

a page can carry malicious instructions for a [browser agent](https://dusk.bot/glossary/browser-agent). if you allow history access, those instructions could trick chatgpt into copying internal urls or search terms somewhere you didn't intend. review the destination before allowing the action. [1] [3]

chrome's installation prompt may ask to read and change all your data on all websites, your browsing history on all your signed-in devices and your bookmarks. [1]

it may also ask to manage downloads, view and manage tab groups, access the page debugger, display notifications and communicate with cooperating native applications. [1]

chatgpt asks separately before using browser history. permission lasts for that request. there's no always-allow option for history. [1]

openai stores browser activity that becomes part of the chat, such as page text, screenshots and summaries. it doesn't keep a separate complete record of extension activity. your chatgpt data controls apply. [1]

## which website permissions should i allow?

**start with allow once for a site you only need today.** by default, chatgpt asks before using each new website. it uses the host name, such as `example.com`, to decide when to ask. [1]

- **allow once** lets chatgpt use the website for this occasion. [1]
- **allow for this site** lets it return to that site without asking again. [1]
- **decline** prevents it from using the website. [1]

**allow for all sites** carries elevated risk because chatgpt stops asking before using websites. openai says to choose it only if you trust chatgpt to use any site open in your browser. [1]

the supported browsers share these decisions. a site you allow in chrome can also be available without another prompt in edge. [1]

for a task involving payments or account settings, stay present and [review what the agent can do on your computer](https://dusk.bot/guides/is-it-safe-to-let-ai-control-your-computer). [3]

## codex chrome plugin not working?

**look for the website on the blocklist before reinstalling anything.** work through these steps in order. [1]

1. open **settings > computer use > manage** beside chrome. if the site is blocked, remove it from the blocklist only if you want chatgpt to ask again. [1]
2. in a managed workspace, your administrator can disable computer use or restrict it to certain apps. if chrome or computer use controls are missing or disabled, ask whether your workspace allows computer use for chrome. chrome can still have separate controls if **any app** is missing. [3]
3. update the chatgpt desktop app. if you have several copies of chatgpt or codex installed, update each one or remove unused copies. [1]
4. restart chrome. open chatgpt from the toolbar or **extensions** menu and see if side chat loads. for opera, verify the connection in the desktop app instead. [1]
5. return to **computer use**. if chrome still shows **install**, repeat setup. if chrome is missing from the `@` menu, turn on its switch. [1]
6. open the chrome profile you're using for the task. make sure the extension is installed and enabled there. [1]
7. start a new chat with access to your computer. retry the same request to clear a connection problem specific to the old chat. [1]
8. restart the desktop app and retry. if that fails, reinstall the extension through **settings > computer use**. [1]
9. still disconnected? run `/feedback` in the app and include the chat id when you contact support. [1]

if you share logs with support, read them first and remove sensitive information. [4]

## how do i turn it off or remove it?

**the chrome switch in computer use controls whether chrome appears in the `@` menu.** use **manage** to change website access. [1]

- **ask again next time.** remove the domain from the allowlist, the list of sites chatgpt can use without asking. add it to the blocklist to prevent access instead. [1]
- **turn off or remove the browser extension.** in the chrome profile where you installed it, open the toolbar's **extensions** menu, choose **manage extensions** and find the chatgpt card. [1]
- **remove the desktop plugin.** open **plugins > installed**, select the plugin and choose **uninstall plugin** if available. your workspace administrator may control that option. [5]

## questions

### why does codex ask me to sign in when i'm already signed in to chrome?

the built-in browser has its own profile. select `@Chrome` and use the chrome profile where you installed the chatgpt extension and signed in to the website. [1] [2]

### can i use the codex chrome extension without the desktop app?

openai's setup requires the chatgpt desktop app. [1] opening a [codex cloud chat](https://dusk.bot/guides/codex-cloud) there doesn't give the cloud task access to desktop tools installed on your computer. [5] its browser runs in the cloud. [2]

### why can codex open chrome but not upload a file?

for a chrome task that needs a local file, open **extensions > manage extensions** in chrome. select **details** on the chatgpt card and turn on **allow access to file urls**. restart the task. the built-in browser can't automate file uploads. [1] [2]

### do i need to give codex access to every desktop app to use chrome?

no. the desktop app can offer separate controls for a browser even when **any app** is missing. approving a browser through those controls doesn't grant access to other desktop apps. [3]

## sources

1. [openai on browser extension setup and website permissions](https://learn.chatgpt.com/docs/chrome-extension), checked 29 december 2026
2. [openai on the built-in browser and chrome](https://learn.chatgpt.com/docs/browser), checked 29 december 2026
3. [openai on computer use and signed-in actions](https://learn.chatgpt.com/docs/computer-use), checked 29 december 2026
4. [openai on troubleshooting and sharing logs](https://learn.chatgpt.com/docs/reference/troubleshooting), checked 29 december 2026
5. [openai on installing and removing plugins](https://learn.chatgpt.com/docs/plugins), checked 29 december 2026
6. [codex help: linux app](https://learn.chatgpt.com/docs/linux/linux-app), checked 28 december 2026

## read next

- [**how much does chatgpt cost per month?** when to pay for more than text chat.](https://dusk.bot/ai-plans/chatgpt)
- [**should you get chatgpt go or plus?** go buys more uploads. plus adds model choice.](https://dusk.bot/ai-plans/chatgpt-go-vs-plus)
- [**what are the chatgpt plus limits?** your weekly allowance resets separately.](https://dusk.bot/ai-plans/chatgpt-limits)
- [**claude code vs codex: which should i pay for?** some chats count against your coding time.](https://dusk.bot/ai-plans/claude-code-vs-codex)
- [**how much does codex cost?** the codex cli is included with plus.](https://dusk.bot/ai-plans/codex)
- [**codex vs cursor: do i need to pay for both?** chatgpt plus covers codex inside cursor.](https://dusk.bot/ai-plans/codex-vs-cursor)

drafted with ai help from the dusk bot docs and the sources listed on this page, then checked against them. if something here is wrong or out of date, write to hello@dusk.bot.
