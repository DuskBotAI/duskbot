import type { DatabaseSync } from "node:sqlite";
import { phonePushDb as openDb } from "../message-db.ts";
import type { HeldPush } from "./desktop-holds.ts";
import type { PhonePushLog } from "./link.ts";

const ready = new WeakSet<DatabaseSync>();
/** the message database, with this module's tables made the first time each open one is used */
function phonePushDb(): DatabaseSync {
  const db = openDb();
  if (!ready.has(db)) { ensurePhonePushTables(db); ready.add(db); }
  return db;
}

function ensurePhonePushTables(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS phone_shown (
      device_id TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      bot_id TEXT NOT NULL,
      bot_name TEXT NOT NULL,
      ids TEXT NOT NULL,
      PRIMARY KEY (device_id, thread_id)
    );
    CREATE TABLE IF NOT EXISTS phone_held (
      device_id TEXT NOT NULL,
      notification_id TEXT NOT NULL,
      desktops TEXT NOT NULL,
      push TEXT NOT NULL,
      PRIMARY KEY (device_id, notification_id)
    );
  `);
}

/** the held push as it was kept, or null for a row this code cannot send */
function heldPush(text: string, desktops: string[]): HeldPush | null {
  try {
    const value = JSON.parse(text) as Partial<HeldPush> | null;
    const message = value?.message;
    if (!message || typeof message.id !== "string" || typeof message.threadId !== "string" || typeof message.kind !== "string" || typeof value.preview !== "string" || typeof value.at !== "number") return null;
    return { message, preview: value.preview, at: value.at, desktops };
  } catch { return null; }
}

const list = (text: string): string[] => {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : [];
  } catch { return []; }
};

/** What phones were sent and still show, and pushes held for a desktop the person was at, in the message database. */
export const phonePushLog: PhonePushLog = {
  load() {
    const db = phonePushDb();
    const shown = db.prepare("SELECT device_id, thread_id, bot_id, bot_name, ids FROM phone_shown").all() as Array<{ device_id: string; thread_id: string; bot_id: string; bot_name: string; ids: string }>;
    const held = db.prepare("SELECT device_id, notification_id, desktops, push FROM phone_held").all() as Array<{ device_id: string; notification_id: string; desktops: string; push: string }>;
    return {
      shown: shown.map((row) => ({ deviceId: row.device_id, threadId: row.thread_id, botId: row.bot_id, botName: row.bot_name, ids: list(row.ids) })).filter((row) => row.ids.length),
      held: held.flatMap((row) => {
        const push = heldPush(row.push, list(row.desktops));
        return push ? [{ deviceId: row.device_id, ...push }] : [];
      }),
    };
  },
  setShown(deviceId, threadId, shown) {
    if (!shown) phonePushDb().prepare("DELETE FROM phone_shown WHERE device_id = ? AND thread_id = ?").run(deviceId, threadId);
    else phonePushDb().prepare("INSERT INTO phone_shown(device_id, thread_id, bot_id, bot_name, ids) VALUES (?, ?, ?, ?, ?) ON CONFLICT(device_id, thread_id) DO UPDATE SET bot_id = excluded.bot_id, bot_name = excluded.bot_name, ids = excluded.ids")
      .run(deviceId, threadId, shown.botId, shown.botName, JSON.stringify(shown.ids));
  },
  setHeld(deviceId, notificationId, held) {
    if (!held) phonePushDb().prepare("DELETE FROM phone_held WHERE device_id = ? AND notification_id = ?").run(deviceId, notificationId);
    else phonePushDb().prepare("INSERT OR REPLACE INTO phone_held(device_id, notification_id, desktops, push) VALUES (?, ?, ?, ?)")
      .run(deviceId, notificationId, JSON.stringify(held.desktops), JSON.stringify({ message: held.message, preview: held.preview, at: held.at }));
  },
  forgetDevice(deviceId) {
    const db = phonePushDb();
    db.prepare("DELETE FROM phone_shown WHERE device_id = ?").run(deviceId);
    db.prepare("DELETE FROM phone_held WHERE device_id = ?").run(deviceId);
  },
};
