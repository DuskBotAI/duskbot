import { emit } from "@tauri-apps/api/event";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import type {
  Bot,
  BrowserStatus,
  Chat,
  Message,
  MigrationRecord,
  ProposedAction,
  ProviderId,
  ProviderStatus,
  SearchHit,
  VaultLogin,
  Workspace,
} from "../lib/types";

const params = new URLSearchParams(location.search);
const now = Date.now();
const minutes = (n: number) => now - n * 60_000;
let seq = 0;
const id = (prefix: string) => `${prefix}-${++seq}`;

function bot(name: string, title: string, provider: ProviderId, model: string, extra: Partial<Bot> = {}): Bot {
  return {
    id: `bot-${name.toLowerCase()}`,
    name,
    title,
    description: "",
    instructions: `You are ${name}, ${title.toLowerCase()}. Be concise and warm.`,
    originalModel: "",
    primaryThread: "",
    library: [],
    connection: { provider, model, workspaceActions: provider !== "ollama", baseUrl: "" },
    ...extra,
  };
}

function msg(role: string, text: string, at: number, speakerBotId: string | null = null): Message {
  return { id: id("m"), role, kind: "text", text, at, speakerBotId };
}

const bots: Bot[] = [
  bot("Nova", "Research assistant", "anthropic", "claude-sonnet-4-5", {
    library: ["/home/me/notes/reading-list.md", "/home/me/notes/q3-goals.txt", "/home/me/Pictures/whiteboard.png", "/home/me/Documents/offer-letter.pdf"],
    description: "Digs into topics and writes tight briefs.",
  }),
  bot("Quill", "Writing coach", "chat_gpt_plan", ""),
  bot("Rivet", "Job hunt partner", "open_ai", "gpt-4o-mini"),
  bot("Tally", "Budget keeper", "ollama", "llama3.2"),
  bot("Echo", "Daily planner", "open_router", "google/gemini-2.5-flash"),
];

const chats: Chat[] = [
  {
    id: "chat-nova-1",
    title: "Heat pumps vs. gas furnaces",
    botId: "bot-nova",
    isGroup: false,
    memberIds: [],
    messages: [
      msg("user", "Can you compare heat pumps and gas furnaces for a cold climate?", minutes(62)),
      msg(
        "assistant",
        "Short version: **modern cold-climate heat pumps win on running cost and emissions**, gas still wins on upfront cost.\n\n| | Heat pump | Gas furnace |\n|---|---|---|\n| Efficiency | 200–350% | 90–98% |\n| Works at −25 °C | Yes (cold-climate models) | Yes |\n| Upfront cost | Higher | Lower |\n| Cooling | Included | Separate AC |\n\nWant me to estimate payback with your utility rates?",
        minutes(61),
      ),
    ],
  },
  { id: "chat-nova-2", title: "Reading list triage", botId: "bot-nova", isGroup: false, memberIds: [], messages: [msg("user", "Sort my reading list by effort.", minutes(60 * 26)), msg("assistant", "Done — three quick reads first, two long ones for the weekend.", minutes(60 * 26 - 1))] },
  { id: "chat-quill-1", title: "Cover letter polish", botId: "bot-quill", isGroup: false, memberIds: [], messages: [msg("user", "Tighten this opening line please.", minutes(180)), msg("assistant", "Try: *“I build calm software for noisy problems.”* It leads with what you do, not who you are.", minutes(179))] },
  { id: "chat-rivet-1", title: "Applications this week", botId: "bot-rivet", isGroup: false, memberIds: [], messages: [msg("user", "Which roles should I prioritise?", minutes(60 * 30)), msg("assistant", "The two staff roles with referrals. The rest can wait until Thursday.", minutes(60 * 30 - 2))] },
  { id: "chat-tally-1", title: "October budget", botId: "bot-tally", isGroup: false, memberIds: [], messages: [] },
  { id: "chat-echo-1", title: "Monday plan", botId: "bot-echo", isGroup: false, memberIds: [], messages: [msg("user", "Plan tomorrow around two meetings at 10 and 3.", minutes(60 * 50)), msg("assistant", "Deep work 8–10, admin after lunch, gym at 5.", minutes(60 * 50 - 1))] },
  {
    id: "chat-group-1",
    title: "Launch week crew",
    botId: null,
    isGroup: true,
    memberIds: ["bot-nova", "bot-quill", "bot-echo"],
    messages: [
      msg("user", "We ship the beta on Friday. What should each of you own?", minutes(95)),
      msg("assistant", "I’ll gather the **three competitor launch posts** and summarise what landed and what flopped.", minutes(94), "bot-nova"),
      msg("assistant", "I’ll draft the announcement — one headline, three bullets, one call to action. First draft by Wednesday.", minutes(93), "bot-quill"),
      msg("assistant", "I’ll block your calendar:\n\n1. **Wed** — review Quill’s draft\n2. **Thu** — dry run + checklist\n3. **Fri 10:00** — ship", minutes(92), "bot-echo"),
    ],
  },
];
for (const b of bots) b.primaryThread = chats.find((c) => c.botId === b.id)?.id ?? "";

const migrations: MigrationRecord[] = [
  { id: "mig-1", source: "ChatGPT export", at: minutes(60 * 24 * 3), botIds: [], chatIds: ["chat-nova-2"], redactedSecrets: 2, undone: false },
];

const workspace: Workspace = {
  bots: params.has("fresh") ? [] : bots,
  chats: params.has("fresh") ? [] : chats,
  routines: [{ id: "r-1", name: "Morning brief", prompt: "Summarise my day.", botId: "bot-echo", schedule: "weekdays 07:30", wasEnabled: true, createdHere: false }],
  migrations,
  openaiDefaultModel: "gpt-4o-mini",
  jobFolder: "",
  reducedMotion: false,
  seenHints: [],
};

let profile = params.has("onboarding") ? null : { displayName: "Avery" };
const keys = new Map<ProviderId, "saved" | "session">([["anthropic", "saved"], ["open_ai", "saved"], ["open_router", "session"]]);
const vault: VaultLogin[] = [{ host: "jobs.ashbyhq.com", username: "avery@example.com" }];
const browser = new Map<string, BrowserStatus>();
const pendingActions = new Map<string, ProposedAction[]>();
const timers = new Map<string, number[]>();

const LABELS: Record<ProviderId, string> = {
  ollama: "Local Ollama",
  chat_gpt_plan: "ChatGPT plan",
  claude_plan: "Claude plan",
  open_ai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Google Gemini",
  xai: "xAI Grok",
  open_router: "OpenRouter",
  open_ai_compatible: "OpenAI-compatible",
};

function status(provider: ProviderId): ProviderStatus {
  const kind = provider === "ollama" ? "local" : provider.endsWith("_plan") ? "plan" : "api";
  return {
    provider,
    label: LABELS[provider],
    kind,
    keySaved: keys.get(provider) === "saved",
    sessionKey: keys.get(provider) === "session",
    keyPage: provider === "open_ai_compatible" || kind !== "api" ? "" : "https://example.org/keys",
    defaultModel: { open_ai: "gpt-4o-mini", anthropic: "claude-sonnet-4-5", gemini: "gemini-2.5-flash", xai: "grok-3-mini", open_router: "openrouter/auto" }[provider as string] ?? "",
    client: provider === "chat_gpt_plan" ? "Codex CLI" : provider === "claude_plan" ? "Claude Code" : null,
    clientInstallUrl: kind === "plan" ? "https://example.org/cli" : null,
    available: true,
  };
}

const STREAM_REPLY = `## A calm launch plan

Here’s how I’d run **launch week** without burning out:

1. **Freeze scope on Monday** — anything new goes to the v1.1 list.
2. **Write the announcement early** so reviews happen while you still have energy.
3. **Rehearse Thursday**, ship Friday morning, never Friday evening.

### Checklist

| Day | Owner | Output |
|---|---|---|
| Mon | You | Scope freeze |
| Wed | Quill | Draft post |
| Thu | Echo | Dry run |

A tiny script to tag the release:

\`\`\`bash
git tag -a v0.9.0 -m "Beta"
git push origin v0.9.0
\`\`\`

Want me to turn this into calendar blocks? See [the release notes guide](https://example.org/releases).`;

function chat(chatId: string): Chat {
  const found = workspace.chats.find((c) => c.id === chatId);
  if (!found) throw `No chat ${chatId}`;
  return found;
}

function stream(chatId: string, botId: string, text: string, done: (message: Message) => void, delay = 0) {
  const pieces = text.match(/[\s\S]{1,7}/g) ?? [];
  const handles: number[] = [];
  const start = delay + 900;
  handles.push(window.setTimeout(() => void emit("reply:delta", { chatId, botId, text: "" }), delay));
  pieces.forEach((piece, i) => {
    handles.push(window.setTimeout(() => void emit("reply:delta", { chatId, botId, text: piece }), start + i * 28));
  });
  handles.push(
    window.setTimeout(() => {
      const message = msg("assistant", text, Date.now(), chat(chatId).isGroup ? botId : null);
      chat(chatId).messages.push(message);
      done(message);
    }, start + pieces.length * 28 + 60),
  );
  timers.set(chatId, [...(timers.get(chatId) ?? []), ...handles]);
}

function search(query: string): SearchHit[] {
  const q = query.toLowerCase();
  const hits: SearchHit[] = [];
  for (const c of workspace.chats) {
    const m = c.messages.find((x) => x.text.toLowerCase().includes(q));
    if (c.title.toLowerCase().includes(q) || m) {
      hits.push({ chatId: c.id, messageId: m?.id ?? null, title: c.title, snippet: (m?.text ?? c.title).slice(0, 80), botId: c.botId, isGroup: c.isGroup, at: m?.at ?? 0 });
    }
  }
  return hits;
}

mockWindows("main");
mockIPC(
  async (cmd, raw) => {
    const args = (raw ?? {}) as Record<string, any>;
    switch (cmd) {
      case "workspace_load":
        return workspace;
      case "profile_get":
        return profile;
      case "profile_create":
        profile ??= { displayName: String(args.name).trim() };
        return profile;
      case "settings_update": {
        const s = args.settings;
        if (s.reducedMotion !== undefined) workspace.reducedMotion = s.reducedMotion;
        if (s.openaiDefaultModel !== undefined) workspace.openaiDefaultModel = s.openaiDefaultModel;
        if (s.jobFolder !== undefined) workspace.jobFolder = s.jobFolder;
        if (s.seenHint) workspace.seenHints.push(s.seenHint);
        return workspace;
      }
      case "bot_create": {
        const b = bot(args.draft.name, args.draft.title, "ollama", "", { id: id("bot"), instructions: args.draft.instructions });
        const c: Chat = { id: id("chat"), title: `Chat with ${b.name}`, botId: b.id, isGroup: false, memberIds: [], messages: [] };
        b.primaryThread = c.id;
        workspace.bots.push(b);
        workspace.chats.push(c);
        return { bot: b, chat: c };
      }
      case "bot_update": {
        const b = workspace.bots.find((x) => x.id === args.patch.botId)!;
        Object.assign(b, Object.fromEntries(Object.entries(args.patch).filter(([k]) => k !== "botId")));
        return b;
      }
      case "bot_rename": {
        const b = workspace.bots.find((x) => x.id === args.botId)!;
        b.name = args.name;
        return b;
      }
      case "chat_create": {
        const c: Chat = args.group
          ? { id: id("chat"), title: "Group chat", botId: null, isGroup: true, memberIds: workspace.bots.map((b) => b.id), messages: [] }
          : { id: id("chat"), title: "New chat", botId: args.botId, isGroup: false, memberIds: [], messages: [] };
        workspace.chats.push(c);
        return c;
      }
      case "chat_rename":
        chat(args.chatId).title = args.title;
        return chat(args.chatId);
      case "chat_delete":
        workspace.chats = workspace.chats.filter((c) => c.id !== args.chatId);
        return null;
      case "chat_set_members":
        chat(args.chatId).memberIds = args.memberIds;
        return chat(args.chatId);
      case "message_send": {
        const c = chat(args.chatId);
        const text = String(args.text);
        const user = msg("user", text, Date.now());
        if (text) c.messages.push(user);
        if (c.messages.length <= 1 && c.title === "New chat") c.title = text.slice(0, 56);
        const wantsAction = /rename/i.test(text);
        stream(c.id, c.botId!, wantsAction ? "Sure — I can rename this chat. Approve the change below." : STREAM_REPLY, (message) => {
          const actions: ProposedAction[] = wantsAction
            ? [{ id: id("act"), kind: "rename_chat", label: "Rename this chat", title: "Launch week plan", name: null, prompt: null, schedule: null }]
            : [];
          pendingActions.set(c.id, actions);
          void emit("reply:done", { chatId: c.id, botId: c.botId, message, actions, more: false });
        });
        return user;
      }
      case "group_send": {
        const c = chat(args.chatId);
        const user = msg("user", String(args.text), Date.now());
        c.messages.push(user);
        const lines: Record<string, string> = {
          "bot-nova": "I’ll pull **three data points** on how similar betas performed.",
          "bot-quill": "Headline idea: *Quietly powerful, finally here.*",
          "bot-echo": "Blocked Thursday 2–4 pm for the dry run.",
        };
        const members = c.memberIds;
        let delay = 0;
        members.forEach((memberId, i) => {
          const text = lines[memberId] ?? "On it.";
          stream(c.id, memberId, text, (message) => {
            void emit("reply:done", { chatId: c.id, botId: memberId, message, actions: [], more: i < members.length - 1 });
          }, delay);
          delay += 900 + (text.length / 7) * 28 + 200;
        });
        return user;
      }
      case "reply_stop":
        (timers.get(args.chatId) ?? []).forEach(clearTimeout);
        timers.delete(args.chatId);
        return null;
      case "actions_resolve": {
        const c = chat(args.chatId);
        const action = (pendingActions.get(c.id) ?? []).find((a) => a.id === args.actionId);
        if (args.approve && action?.kind === "rename_chat" && action.title) c.title = action.title;
        const message = msg("app", args.approve ? `Renamed this chat to “${action?.title}”.` : "Declined the proposed change.", Date.now());
        c.messages.push(message);
        return { workspace, message, openChatId: null };
      }
      case "attachment_read":
        return `${String(args.path).split("/").pop()}\n\nNotes from the file.`;
      case "providers_status":
        return (Object.keys(LABELS) as ProviderId[]).map(status);
      case "key_save":
        keys.set(args.provider, args.persist ? "saved" : "session");
        return status(args.provider);
      case "key_remove":
        keys.delete(args.provider);
        return status(args.provider);
      case "key_verify":
        return String(args.key).length > 8 ? { ok: true, message: "Key works." } : { ok: false, message: "The provider rejected this key." };
      case "subscription_check":
        return { ok: true, message: "Signed in to Codex CLI as avery@example.com." };
      case "subscription_sign_in":
        return { ok: true, message: "Sign-in opened in a terminal. Finish there, then check the connection." };
      case "models_list":
        return args.provider === "ollama" ? ["llama3.2", "qwen2.5:7b", "mistral"] : ["gpt-4o-mini", "gpt-4.1", "o4-mini"];
      case "search":
        return search(String(args.query));
      case "import_dusk":
        return { workspace, bots: 0, chats: 0, routines: 0 };
      case "migration_preview":
        return { id: "prev-1", source: "ChatGPT export", chats: [{ title: "Trip to Lisbon", messages: 14 }, { title: "Regex help", messages: 6 }], bots: [], detectedApps: ["Gmail"], redactedSecrets: 1, warnings: [] };
      case "migration_apply":
        return { workspace, record: migrations[0] };
      case "migration_undo":
        migrations[0].undone = true;
        return { workspace, bots: 0, chats: 1 };
      case "vault_list":
        return vault;
      case "vault_save":
        vault.push({ host: args.host, username: args.username });
        return vault;
      case "vault_remove":
        vault.splice(0, vault.length, ...vault.filter((v) => v.host !== args.host || v.username !== args.username));
        return vault;
      case "browser_open": {
        const s: BrowserStatus = { chatId: args.chatId, state: "needs_you", url: args.url, title: "Senior Engineer — Example Co", detail: "A sign-in wall appeared. Sign in in the browser window, then choose Resume.", canApply: true };
        browser.set(args.chatId, s);
        return s;
      }
      case "browser_resume": {
        const s = { ...browser.get(args.chatId)!, state: "running" as const, detail: "Filling name and email." };
        browser.set(args.chatId, s);
        return s;
      }
      case "browser_apply":
        return browser.get(args.chatId);
      case "browser_read_jobs":
        return null;
      case "gmail_connect":
        return { ok: true, message: "Gmail connected." };
      case "jobs_scan":
        return { ok: true, message: "Found 12 new roles across 31 boards." };
      case "plugin:dialog|open":
        return "/home/me/Downloads/conversations.json";
      case "plugin:opener|open_url":
        return null;
      default:
        throw `Mock has no command ${cmd}`;
    }
  },
  { shouldMockEvents: true },
);
