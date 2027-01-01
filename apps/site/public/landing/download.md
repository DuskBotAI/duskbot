---
title: "download / dusk bot"
description: "Download dusk bot free for Mac, Windows and Linux, plus the iPhone and Android apps. Your bots, on the AI you already pay for."
url: https://dusk.bot/download
---

# download dusk bot

open it, sign in to the ai you already use or start on the free models, and your first bot is working a couple of minutes later. free for personal use, no account needed.

[download for mac](https://github.com/DuskBotAI/duskbot-releases/releases/latest/download/DuskBot.dmg) [all downloads](https://dusk.bot/download#all)

apple silicon · version 0.2.50

```
curl -fsSL https://dusk.bot/install-mac | sh
```

## all downloads.

version 0.2.50 · [what's new](https://dusk.bot/changelog)

- **mac** apple silicon.dmg 178 mb [download](https://github.com/DuskBotAI/duskbot-releases/releases/latest/download/DuskBot.dmg)
- **mac** intel.dmg 189 mb [download](https://github.com/DuskBotAI/duskbot-releases/releases/latest/download/DuskBot-intel.dmg)
- **windows** x64 installer .exe 278 mb [download](https://github.com/DuskBotAI/duskbot-releases/releases/latest/download/DuskBot-setup.exe)
- **linux** x64.deb 291 mb [download](https://github.com/DuskBotAI/duskbot-releases/releases/latest/download/DuskBot-amd64.deb)
- **linux** x64.appimage 344 mb [download](https://github.com/DuskBotAI/duskbot-releases/releases/latest/download/DuskBot.AppImage)
- **android** phone app · 1.2.17.apk 24 mb [download](https://github.com/DuskBotAI/duskbot-releases/releases/latest/download/DuskBot.apk)

windows builds aren't code-signed yet, so if windows says it protected your pc, click more info, then run anyway.

## what you need.

**a computer**

mac (macos 12+), windows 10 or 11, or ubuntu 24.04.

**an ai**

claude, chatgpt, gemini, grok or another ai you use. an api key or a local model works too. see what [claude](https://dusk.bot/ai-plans/claude) and [chatgpt](https://dusk.bot/ai-plans/chatgpt) cost. no ai yet? the app comes with free models: no account, no card.

first time? [the two minute guide](https://dusk.bot/docs/getting-started). comfortable with servers? [run it on your own](https://dusk.bot/docs/your-own-server).

## check a download.

every release lists each installer's sha-256 fingerprint in `SHA256SUMS` ([open it](https://dusk.bot/releases/0.2.50/SHA256SUMS)). yours should match exactly.

mac

```
shasum -a 256 ~/Downloads/DuskBot.dmg
```

windows (powershell)

```
Get-FileHash $HOME\Downloads\DuskBot-setup.exe -Algorithm SHA256
```

linux

```
sha256sum ~/Downloads/DuskBot-amd64.deb
```
