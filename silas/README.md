# Silas

Silas is a desktop app for your own bots. Each bot talks to the AI you connect (Ollama, LM Studio, OpenAI,
Anthropic, Gemini, xAI, OpenRouter, any OpenAI-compatible server, or a Codex CLI / Claude Code
subscription), remembers notes, follows skills, drives its own browser inside the window, signs in
with logins from the vault (and saves the ones you type there, or makes a new one with your sign-up
email when you ask it to create an account), uses connectors (Gmail, Google Drive and Docs, Sheets and Calendar through one Google sign-in, job boards, a tracker, any MCP server), runs
routines on a schedule, and works with other bots in rooms. Risky steps wait for your approval.

It is a Tauri 2 app: all logic is Rust, the screens are Svelte + TypeScript. Nothing needs Node.js
at runtime.

## Install

Download the installer for your system from the
[releases page](https://github.com/Hrithik028/Silas/releases) (tags named `silas-v*`):

| System  | File                                   |
| ------- | -------------------------------------- |
| Windows | `Silas_<version>_x64-setup.exe` (NSIS, installs for the current user) |
| macOS   | `Silas_<version>_universal.dmg` (Apple silicon and Intel) |
| Linux   | `Silas_<version>_amd64.AppImage` or `silas_<version>_amd64.deb` |

The builds are not code-signed yet. On Windows, SmartScreen may ask you to choose "More info" then
"Run anyway". On macOS, right-click the app and choose Open the first time. The AppImage needs
`chmod +x` before it runs; the Linux build needs WebKitGTK 4.1 (present on current Ubuntu, Fedora
and Debian desktops).

Silas checks GitHub for a newer release when it starts and once a day, and shows a "Silas X.Y is
available" banner. Install downloads that release's installer, checks its signature against the
public key in `tauri.conf.json`, installs it and restarts Silas. Nothing is downloaded until you
press Install.

## Build from source

You need:

- Rust (stable) with `cargo`
- Node.js 22 and pnpm 10
- Linux only:
  `sudo apt install build-essential pkg-config libssl-dev libdbus-1-dev libxdo-dev libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev`
- Windows: the Microsoft C++ Build Tools and the WebView2 runtime (built into Windows 10 and 11)
- macOS: the Xcode command line tools

```
cd silas
pnpm install
pnpm --dir app tauri dev        # run the desktop app
pnpm --dir app dev:mock         # screens only, in a browser, with mocked data
pnpm --dir app build            # type-check and build the front end
cargo test --workspace          # build the front end first: the app embeds app/dist
cargo clippy --workspace --all-targets -- -D warnings
pnpm --dir app tauri build      # installers for this system, in target/release/bundle
```

The browser integration tests in `crates/silas-browser/tests` drive a real Chromium. They look under
`/opt/pw-browsers`, or use the path in `SILAS_TEST_CHROMIUM`, and skip with a message when neither
is there.

## Where your data lives

| System  | Folder |
| ------- | ------ |
| Windows | `%LOCALAPPDATA%\Silas` |
| macOS   | `~/Library/Application Support/Silas` |
| Linux   | `$XDG_DATA_HOME/silas` (usually `~/.local/share/silas`) |

In that folder:

- `silas.db`: the SQLite database with bots, chats, memory notes, routines and their runs,
  connector settings, vault access grants and the vault usage log
- `bots/<bot id>/skills/*.md`: each bot's skills as Markdown files
- `browser/<bot id>/`: each bot's own browser profile, so its sign-ins persist
- `app-settings.json`: this device's settings: using external Chrome for applications, the
  sign-up email, whether logins typed in a bot's browser are saved to the vault, and where
  LinkedIn and SEEK open (`siteBrowser`: `silas`, `chrome`, `edge` or `system`)
- `updates.json`: the update check (`repository` to check another GitHub repository's releases,
  `disabled: true` to turn the check off, and the version whose banner you closed)

Secrets never go in that folder. API keys, vault passwords, one-time-code secrets and MCP server
keys are kept in the system keychain (Windows Credential Manager, macOS Keychain, or the Secret
Service on Linux).

Silas imports your data from Dusk Bot (`~/.duskbot`) and from the earlier Silas app
(`%LOCALAPPDATA%\PersonalBot\workspace.json`), and can migrate ChatGPT and Claude exports.

## Architecture

```
silas/
  crates/silas-core        data model, SQLite store, memory, skills, routines and schedules,
                           Dusk import, ChatGPT/Claude migration
  crates/silas-ai          AI providers, subscriptions, streaming, API keys,
                           the agent loop with tools and approvals
  crates/silas-browser     the bot's browser tools, over an embedded webview or Chrome DevTools
  crates/silas-connectors  vault (keychain, TOTP, CSV import), Gmail, Google Drive/Sheets/Calendar, job boards, tracker,
                           the connector framework and the MCP client
  app/                     Svelte front end (Vite) and app/src-tauri, the Tauri shell:
                           commands, events, the embedded browsers, the routine scheduler, rooms
```

Dependencies point one way: the app uses the AI, browser and connector crates, and they all use
`silas-core`. Each crate's `lib.rs` is the source of truth for its API;
[`docs/architecture.md`](docs/architecture.md) records the plan and contracts phase by phase.

The front end talks to Rust only through Tauri commands and events (`app/src/lib/api.ts`). Each
bot's browser is a separate webview with no access to those commands.

## Releases

`.github/workflows/silas-ci.yml` runs clippy, the tests and the front-end build on Ubuntu and
Windows for every change under `silas/`. To release, set the version in `Cargo.toml`
(`workspace.package.version`), `app/package.json` and `app/src-tauri/tauri.conf.json` and merge it into `personal-bot`: a version
that has no published release yet is released automatically (a `silas-v<version>` tag does the same).
`.github/workflows/silas-release.yml` tests again, builds the Windows, macOS and Linux installers
with their update signatures and `latest.json`, attaches them to the release and publishes it, so
running copies of Silas can install it from their banner. Signing reads the private key from the
`SILAS_UPDATER_PRIVATE_KEY` repository secret. A local `tauri build` needs the same key in
`TAURI_SIGNING_PRIVATE_KEY`; without it, build with `--no-sign` or turn off
`bundle.createUpdaterArtifacts`.
