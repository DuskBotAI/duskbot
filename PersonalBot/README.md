# Personal Bot

Personal Bot is a native Rust desktop app for viewing a Dusk Bot migration and chatting with local or cloud models. It uses egui for the interface and SQLite to read the Dusk message snapshot.

## Build and open

On Windows, use the stable Rust MSVC toolchain and Visual Studio C++ Build Tools. From this directory run:

```powershell
cargo test
cargo run --release
```

On the first launch, the app looks for `%USERPROFILE%\.duskbot` and writes its own workspace to `%LOCALAPPDATA%\PersonalBot\workspace.json`. Further launches open that workspace. To use local chat, run Ollama and choose an installed local model in the app.

Choose a bot in the Chats sidebar to search its conversations and start a new one. **All chats** searches across the workspace, and **Group chats** holds the imported group history. Personal Bot remembers the open chat for each sidebar view, your drafts, and your local model choice for each bot while the app is open.

## Connect a provider API

1. On Windows, open **Providers** and choose OpenAI, Anthropic, Google Gemini, or xAI Grok. Paste your key and choose **Save on this device** to use Windows Credential Manager, or **Use for this session** to keep the key until the app closes. The workspace file stores model settings and chat data.
2. In **Bot profiles**, select a bot. Under **Model connection**, select the provider, enter a model ID available to your API account, and select **Save connection**. Existing bots default to local Ollama.
3. Open the bot’s chat and choose **Send to [provider]**. Cloud requests include the bot's instructions and bounded recent chat history. The provider handles API billing, quotas, and model access.

For a model that supports function calling, enable **Allow this model to propose app actions**. The model can propose creating a chat, renaming the current chat, or saving a paused routine for that bot. Use **Review actions** to preview each request and approve or decline it. The result appears in the original chat.

## Check or migrate a copy

```powershell
cargo run -- check-import "$env:USERPROFILE\.duskbot"
cargo run -- import "$env:USERPROFILE\.duskbot" ".\workspace.json"
cargo run -- open ".\workspace.json"
```

`check-import` reports counts. The explicit import command creates a new destination and refuses to overwrite one that already exists.

The import keeps bot instructions, conversation text, group membership, and routine definitions. Routine definitions open paused. Saved account logins, provider keys, attachments, tool traces, and routine run logs stay in Dusk Bot.
