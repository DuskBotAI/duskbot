# Silas architecture (phase 1)

Silas is a Tauri 2 desktop app. All logic is Rust; the screens are Svelte + TypeScript.
Phase 1 ports the egui app in `../Huskbot/` (the reference implementation) to this layout
with the same features and no Node.js needed at runtime.

```
silas/
  crates/silas-core        data model, SQLite store, Dusk import, ChatGPT/Claude migration
  crates/silas-ai          providers (Ollama, OpenAI, Anthropic, Gemini, xAI, OpenAI-compatible),
                           subscriptions (Codex CLI, Claude Code), streaming, API keys, app actions
  crates/silas-browser     bot browser over the Chrome DevTools protocol (job application flow)
  crates/silas-connectors  vault, Gmail (OAuth + IMAP app password), job boards, tracker (CSV / Sheets)
  app/                     Svelte front end (Vite) + app/src-tauri (Tauri shell, commands, events)
```

Dependency direction: `silas-app` -> {ai, browser, connectors} -> `silas-core`. Crates never
depend sideways except `silas-browser` -> `silas-connectors` for vault lookups.

## Contracts

### silas-core
- `model`: `Workspace`, `Bot`, `BotConnection`, `Provider`, `Chat`, `Message`, `Routine`,
  `MigrationRecord`. Field additions must be `#[serde(default)]`; no renames or removals.
  `Provider` gains `OpenRouter` and `OpenAiCompatible` (with `BotConnection.base_url: String`).
- `store::Store`
  - `Store::open(path: &Path) -> Result<Store>` opens or creates `silas.db` (SQLite, WAL).
  - `load(&self) -> Result<Workspace>`; `save(&self, &Workspace) -> Result<()>` (one transaction).
  - `append_message(&self, chat_id: &str, &Message) -> Result<()>`; `upsert_chat`, `upsert_bot`,
    `delete_chat`.
  - `import_legacy_json(&self, path: &Path) -> Result<bool>`: one-time import of an old
    `workspace.json` (from `%LOCALAPPDATA%\PersonalBot\workspace.json`); returns false if the store
    already has data.
- `paths::data_dir() -> Result<PathBuf>`: `%LOCALAPPDATA%\Silas` / `~/Library/Application Support/Silas`
  / `$XDG_DATA_HOME/silas`.
- `profile`: local display-name profile (`read`, `create`; never overwrites).
- `import::import(dusk_dir: &Path) -> Result<Workspace>` and `migration::{parse_export, apply_preview,
  undo_migration, redact_secrets}`: ported unchanged in behaviour.

### silas-ai
- `keys::{read, save, remove}(Provider)` via the OS keychain (`keyring`), plus session-only keys
  held by the caller.
- `engine::reply(req: ReplyRequest, on_delta: impl FnMut(&str) + Send) -> Result<Reply>` async; routes by
  `BotConnection.provider` to Ollama, an API protocol, or a subscription CLI.
  `ReplyRequest { connection, instructions, history: Vec<Message>, session_key: Option<String>,
  openai_default_model }`. `Reply { text, actions: Vec<Action>, connected_task: Option<ConnectedTask> }`.
- `Action` = `CreateChat{title}` | `RenameChat{title}` | `SaveRoutine{name, prompt, schedule}`; always
  approved by the user before the app applies it.
- `models::{ollama_models(), openai_models(key)}`, `keys::verify(provider, key) -> KeyCheckOutcome`,
  `subscription::{check_login, sign_in}`.

### silas-connectors
- `vault::{list, save, remove, login_for(host)}`: logins in the OS keychain; a login is only returned
  for its own site. Passwords never enter a model prompt.
- `gmail`: OAuth PKCE loopback with a Google desktop client file, or address + app password over IMAP;
  `search_confirmations`.
- `jobs`: board scan (Ashby, Greenhouse, Lever from `boards.json`), classification, filters, de-dup.
- `tracker`: CSV or Google Sheet (service account JWT).

### silas-browser
- `Session::open(chat_id, url, profile_dir)`: launches Chrome or Edge with its own profile and
  remote debugging; `poll() -> Status`; `resume()`; `read_jobs()`.
  Detects captcha and sign-in walls and hands control back; signs in with the vault login for that
  site only; fills name and email; never submits an application.

### app (Tauri)
Commands (all `async`, JSON in and out, camelCase on the TS side):
`workspace_load`, `profile_get`, `profile_create`, `bot_create`, `bot_update`, `bot_rename`,
`chat_create`, `chat_rename`, `chat_delete`, `message_send` (starts a reply; streams events),
`group_send`, `actions_resolve`, `providers_status`, `key_save`, `key_remove`, `key_verify`,
`subscription_check`, `subscription_sign_in`, `models_list`, `search`, `import_dusk`,
`migration_preview`, `migration_apply`, `migration_undo`, `vault_list`, `vault_save`, `vault_remove`,
`browser_open`, `browser_resume`, `gmail_connect`, `jobs_scan`.
Events: `reply:delta {chatId, botId, text}`, `reply:done {chatId, message, actions}`,
`reply:error {chatId, error}`, `browser:status {chatId, status}`.

## As built (phase 1)

Signatures in each crate's `lib.rs` are authoritative. Differences from the plan above:
- `Store::open` takes the database file path (`paths::database_path()`); call `import_legacy_json`
  before the first `save`.
- `silas_ai::engine::reply` adds the device note itself and turns `[[connector:…]]` markers or the
  `use_connector` tool into `Reply.connected_task`. Keys, models and subscription calls are async;
  `keys::verify_at` takes the base URL of an OpenAI-compatible server.
- Vault functions take an `index_dir` (the data dir) because the OS keychain can't list entries.
- `Session::open(chat_id, url, profile_dir, contact, vault_dir)` is async and adds `apply`, `stop`,
  `changed` and `accepts_reply`; `read_jobs` returns the chat message text.
- Gmail: `gmail::{stored, store, forget}` and `connect(&GoogleClient) -> Authorization { url }.finish()`.
- Extra app commands: `settings_update`, `chat_set_members`, `reply_stop`, `attachment_read`,
  `browser_apply`, `browser_read_jobs`. `vault_remove` takes host and username. `reply:done` carries
  `botId` and `more`.

## Run from source

```
cd silas
pnpm install
pnpm --dir app tauri dev        # desktop app
pnpm --dir app dev:mock         # screens only, in a browser, with mocked data
cargo test --workspace
```
