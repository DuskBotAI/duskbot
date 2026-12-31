# Where bots run: cloud, your computer and your server

Every bot lives in one home server (`~/.duskbot` or `DUSK_DATA_DIR`), which owns its chats, memory, routines, files, and vault.

## The three homes

| | This computer | dusk cloud (My Cloud) | Your own server |
| --- | --- | --- | --- |
| **Where the server runs** | Inside the desktop app on your Windows PC, Mac, or Linux PC | Hosted by dusk bot on headless Linux | Self-hosted Linux machine (`Ubuntu` / `Debian`) or WSL2 |
| **When bots are online** | While the computer is awake (app keeps it awake before due routines when plugged in) | Around the clock, sleeps when idle and wakes on messages or schedules | Around the clock while your server stays powered on |
| **Built-in browser** | Yes | Team Cloud (not offered on My Cloud) | Yes |
| **Desktops a bot can use** | Local computer control (Windows / macOS / Linux Xorg) or Local VM (Docker/Podman) | Cloud desktop on dusk cloud | Private Linux desktop container (`per-bot` / `shared` / `pool`) or linked Mac |
| **Native app platforms** | Windows 10/11, macOS, Linux (Ubuntu 24.04 Xorg beta) | Accessed from any desktop app, browser, or phone app | Accessed from any desktop app, browser, or phone app |

## Running bots in more than one place

You can keep bots in **My Cloud** and on **This computer** or **Your own server** at the same time (**partly supported**).

1. Open **Settings → Computer** (or click **+** on the desktop rail) and add **My Cloud** or pair **Your own server**.
2. On the phone app, link both places under **Settings**. Each place keeps its own `environmentId`, separate chats, and push notifications.
3. Use the left rail (desktop) or place switcher (phone) to switch between homes. If **Two places** shows a suggestion card to consolidate bots, choose **Not now** to keep them separate.

**Current limits:**
- Each place runs an independent server, SQLite database, memory folder, and vault. Bots in two different places cannot share a room or call tools on each other (`places-elsewhere` shares bot names only so a bot can tell you where another bot lives).
- One machine runs one local **This computer** workspace at a time (or lets you switch between local environment profiles), and one personal account has one personal **My Cloud** plus any Team Clouds or self-hosted servers you link.

## What a cloud bot can reach on Windows

A bot running in **My Cloud** **cannot** access a **Windows** PC's screen, mouse/keyboard, terminal, or local files (**not supported**).

- **Cloud home policy (`shared/cloud-home.ts`):** My Cloud is a headless Linux server and never offers **This PC** (`local`) or **Private desktop** (`vm`).
- **Remote isolation (`electron/capabilities.cjs`):** Whenever the desktop app views any remote place (`My Cloud` or `Your own server`), local computer control and screen preview are disabled for that remote view (`remote-server`).
- **Mac-only cloud bridge (`docs/cloud-uses-mac.md`):** The "Let my cloud bots use this Mac" bridge runs only on macOS (`darwin`). Windows (`win32`) and Linux clients do not serve remote `mac_*` jobs.

**What to do on Windows instead:**
- Need Windows files, local apps, or your Windows screen? Run that bot on **This PC** using the native Windows app.
- Need 24/7 uptime? Keep the bot in **My Cloud** with a **Cloud desktop**, or connect cloud apps and URL MCP servers over HTTPS/the broker.

## Moving a bot

**Whole-workspace move (supported):** You can move all bots, chats, memory, routines, and vault logins together between **This computer** and **My Cloud**, from **Your own server** to **My Cloud**, or bring them back home from **My Cloud**.

**Moving one individual bot between personal places (not supported yet):** Moving a single bot from **This computer** or **Your own server** directly to personal **My Cloud** (or back) is not offered as a single-bot transfer. Single-bot moves exist only when moving a bot from **My Cloud** into a **Team Cloud** (`Move to team`).

| Item | Whole-workspace move | Single-bot move to Team Cloud |
| --- | --- | --- |
| Bot config, instructions, avatar | Moves | Moves (Custom approval becomes standard) |
| Memory (`MEMORY.md` / topic files) & skills | Moves | Moves |
| Chats, message rows & attachments | Moves row by row | Dropped (team gets fresh threads) |
| Routines, webhooks & schedules | Moves (schedules pause until reviewed) | Moves |
| Vault logins & 1Password connection | Moves (sealed transfer) | Dropped (personal logins stay behind) |
| AI provider sign-ins & API keys | Re-sign-in / re-enter on destination (except Company models) | Dropped (uses team AI) |
| Live desktop disks, caches & running waits | Dropped | Dropped |

## Backups

Workspace backups (**Settings → Backups**) export one AES-256-GCM encrypted `.duskbackup` file for the **entire workspace** (protected by a password of at least 12 characters). Per-bot export/import does not exist yet.

- **Included:** `bots.json`, bot memory and skills, conversation history (`messages.db`), runtime records (`runtime.db`), attachments, work files inside the workspace, routines, and non-secret settings.
- **Excluded (`EXCLUDED` in `server/workspace-backup.ts`):** device pairing and server identity (`environment-id`, `sessions.json`), saved provider/MCP credentials and `providers/` login homes, downloaded `models/`, `tools/`, `cache/`, `node_modules`, external project folders, browser login profiles, live desktop VM/container disk layers, and active `waits.json`.
- **Replacing vs merging:** Restoring a backup **replaces** the destination workspace after a **REPLACE** confirmation and restart (preserving a previous snapshot in `.backups/safety-<id>/data` and destination credentials).
- **Upgrading across versions:** Restored workspaces with finished (`committed` or `rolled-back`) restore journals from older releases (such as `0.2.31` before `models/` exclusion in `0.2.32`) start up cleanly on newer versions without failing recovery validation.

## Windows: native app vs WSL2

- **Native Windows app (`DuskBot-setup.exe`):** Runs the local server directly on Windows 10/11 with local computer control (`cua-driver.exe`), built-in browser, and Windows speech input (`electron/resources/windows-speech.ps1`). Native Windows screen preview in the panel is not supported (screen preview works on macOS and Linux Xorg/Wayland), and **Local VM** containers require Docker/Podman.
- **Self-hosted server on Windows:** Run the Linux server inside **WSL2 Ubuntu/Debian** with `systemd` enabled (see [Self-hosting](self-hosting.md)), and connect from your Windows desktop app or phone as **Your own server**. Note that a bot running inside a WSL2 server cannot control the Windows host desktop directly.
- **Assigning your own server's computer to a bot:** See the dedicated server-computer assignment issue on GitHub and [BYO VPS guide](byo-vps.md).
