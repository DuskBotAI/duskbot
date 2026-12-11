# Huskbot

Huskbot is a native Rust desktop app for viewing a Dusk Bot migration and chatting with local or cloud models. It uses egui for the interface and SQLite to read the Dusk message snapshot.

Click **Model** in a chat to change its bot’s provider and model. Choose **Use model** to save the selection for future sessions.

## Build and open

On first use Huskbot shows a welcome screen while it opens the workspace. Enter a display name and choose **Create profile** to open your chats. Each workspace remembers its local profile on this device. Provider sign-in is managed separately in **Settings → Providers**.

On Windows, open the x64 Visual Studio developer shell with C++ Build Tools and the Windows SDK installed. With the stable Rust MSVC toolchain, run these commands from this directory.

```powershell
cargo test
cargo run --release
```

The release executable is `target/release/huskbot.exe`. On first launch, the app looks for `%USERPROFILE%\.duskbot` and creates a workspace at `%LOCALAPPDATA%\PersonalBot\workspace.json` if needed. That path also lets Huskbot open workspaces from earlier Silas builds. To use local chat, run Ollama and choose an installed local model in the app.

Choose a bot in the left sidebar. Use the conversation menu below its name in the chat header to switch chats, or choose **+ New → New chat** in the sidebar to start another. Choose **+ New → New bot** to give a bot a name, role and instructions and open its first conversation. **All chats** searches across the workspace and **Groups** opens imported group history. **Settings** at the bottom of the sidebar opens bot profiles and provider keys. Huskbot remembers the open chat for each sidebar view and keeps drafts while the app is open.

Press **Enter** to send or **Shift+Enter** to add a line. Replies can contain headings, lists, links, tables and copyable code blocks. Scroll up to read older messages and choose **Go to latest** to return to the live conversation.

In a bot chat, choose **+ → Open application browser** or send `Apply to this job: https://example.org/jobs/1` with the actual listing URL. The `/apply` shortcut also opens the setup dialog. These actions work before a model is connected. Review the address and choose **Open application** to launch Chrome or Edge. The **Computer** tab shows the session status beside the chat on wide windows. After completing a step in the browser, type `done` in the same conversation or choose **Resume** in the tab. You control final submission.

## Chat with a subscription

Choose **Settings → Providers**, select the ChatGPT or Claude subscription, and choose **Check connection**. To connect an account, install the linked official CLI and complete its sign-in. In **Bot profiles**, choose that subscription under **Model connection**, then save. Each bot can use a different connection. Leaving the model override blank uses the CLI default.

ChatGPT uses Codex CLI and Claude uses Claude Code. Your provider controls eligible plans, model availability and usage limits. The app sends the selected bot's instructions and recent conversation when you send a message.

Ollama, Claude Code and text-only API replies display text as it arrives. Codex CLI returns the finished message. API requests with app actions enabled show the completed response and any proposed actions together.

## Connect a provider API

1. On Windows, open **Settings → Providers** and choose OpenAI, Anthropic, Google Gemini, or xAI Grok. Paste your key and choose **Save on this device** to use Windows Credential Manager, or **Use for this session** to keep the key until the app closes. The workspace file stores model settings and chat data.
2. In **Bot profiles**, select a bot. Under **Model connection**, select the provider, enter a model ID available to your API account, and select **Save connection**. Existing bots default to local Ollama.
3. Open the bot’s chat and choose **Send**. Cloud requests include the bot's instructions and bounded recent chat history. The provider handles API billing, quotas, and model access.

For a model that supports function calling, enable **Allow this model to propose app actions**. The model can propose creating a chat, renaming the current chat, or saving a paused routine for that bot. Use **Review actions** to preview each request and approve or decline it. The result appears in the original chat.

## Check or migrate a copy

```powershell
cargo run -- check-import "$env:USERPROFILE\.duskbot"
cargo run -- import "$env:USERPROFILE\.duskbot" ".\workspace.json"
cargo run -- open ".\workspace.json"
```

`check-import` reports counts. The explicit import command creates a new destination and refuses to overwrite one that already exists.

The import keeps bot instructions, conversation text, group membership, and routine definitions. Routine definitions open paused. Saved account logins, provider keys, attachments, tool traces, and routine run logs stay in Dusk Bot.
