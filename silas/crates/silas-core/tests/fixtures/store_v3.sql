-- A Silas store at version 3, as phase 4 wrote it.
CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE TABLE bots (
    id TEXT PRIMARY KEY,
    position INTEGER NOT NULL,
    name TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    instructions TEXT NOT NULL,
    model TEXT NOT NULL,
    primary_thread TEXT NOT NULL,
    library TEXT NOT NULL,
    provider TEXT NOT NULL,
    connection_model TEXT NOT NULL,
    workspace_actions INTEGER NOT NULL,
    base_url TEXT NOT NULL
);
CREATE TABLE chats (
    id TEXT PRIMARY KEY,
    position INTEGER NOT NULL,
    title TEXT NOT NULL,
    bot_id TEXT,
    is_group INTEGER NOT NULL
);
CREATE TABLE chat_members (
    chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    bot_id TEXT NOT NULL,
    PRIMARY KEY (chat_id, position)
);
CREATE TABLE messages (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    role TEXT NOT NULL,
    kind TEXT NOT NULL,
    text TEXT NOT NULL,
    at INTEGER NOT NULL
);
CREATE INDEX messages_chat_at ON messages(chat_id, at);
CREATE TABLE routines (
    position INTEGER PRIMARY KEY,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    prompt TEXT NOT NULL,
    bot_id TEXT,
    schedule TEXT NOT NULL,
    was_enabled INTEGER NOT NULL,
    created_here INTEGER NOT NULL
);
CREATE TABLE migrations (
    position INTEGER PRIMARY KEY,
    id TEXT NOT NULL,
    source TEXT NOT NULL,
    at INTEGER NOT NULL,
    bot_ids TEXT NOT NULL,
    chat_ids TEXT NOT NULL,
    redacted_secrets INTEGER NOT NULL,
    undone INTEGER NOT NULL
);
ALTER TABLE bots ADD COLUMN autonomy TEXT NOT NULL DEFAULT 'ask_for_risky';
CREATE TABLE memory_notes (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    bot_id TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);
CREATE INDEX memory_notes_bot ON memory_notes(bot_id, updated_at);
CREATE TABLE connectors (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    enabled INTEGER NOT NULL,
    bot_ids TEXT NOT NULL,
    tool_overrides TEXT NOT NULL,
    config TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE TABLE vault_access (
    site TEXT NOT NULL,
    user TEXT NOT NULL,
    bot_ids TEXT NOT NULL,
    PRIMARY KEY (site, user)
);
CREATE TABLE vault_audit (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    at INTEGER NOT NULL,
    bot_id TEXT NOT NULL,
    site TEXT NOT NULL,
    user TEXT NOT NULL,
    action TEXT NOT NULL
);
CREATE TABLE schema_version (version INTEGER NOT NULL);
INSERT INTO schema_version (version) VALUES (3);
INSERT INTO settings (key, value) VALUES ('openai_default_model', '""');
INSERT INTO bots (id, position, name, title, description, instructions, model, primary_thread,
  library, provider, connection_model, workspace_actions, base_url, autonomy)
VALUES ('b1', 0, 'Scout', 'Researcher', '', 'Be brief', '', 'c1', '[]', '"ollama"', 'llama3', 1, '',
  'ask_for_risky');
INSERT INTO chats (id, position, title, bot_id, is_group) VALUES ('c1', 0, 'Chat with Scout', 'b1', 0);
INSERT INTO messages (chat_id, id, role, kind, text, at) VALUES ('c1', 'm1', 'user', 'text', 'hi', 1);
INSERT INTO routines (position, id, name, prompt, bot_id, schedule, was_enabled, created_here)
VALUES
  (0, 'r1', 'Morning review', 'Review my inbox', 'b1',
    '{"type":"daily","time":"08:30","weekdays":[1,2,3,4,5]}', 1, 0),
  (1, 'r2', 'Sydney digest', 'Summarize', 'b1',
    '{"type":"cron","expression":"0 9 * * *","timeZone":"Australia/Sydney"}', 0, 0),
  (2, 'r3', 'Weekly', 'Plan the week', 'b1', '{"suggested":"Mondays at 9am"}', 0, 1),
  (3, 'r4', 'After reset', 'Continue', 'b1', '{"type":"limit_reset","engine":"claude"}', 0, 0);
INSERT INTO connectors (id, kind, name, enabled, bot_ids, tool_overrides, config, created_at)
VALUES ('k1', 'builtin', 'Jobs', 1, '[]', '{}', '{}', 5);
INSERT INTO vault_access (site, user, bot_ids) VALUES ('x.com', 'me', '["b1"]');
