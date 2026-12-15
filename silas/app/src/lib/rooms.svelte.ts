import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { errorText } from "./api";
import { app } from "./state.svelte";
import type { Bot, Chat, Message } from "./types";

/** Per-room settings, stored on this device. */
export interface RoomSettings {
  /** Answers messages that mention nobody; the first member does when null. */
  leadBotId: string | null;
  /** Off: every handoff and question between bots waits for the person's approval. */
  autoHandoff: boolean;
}

/** `room:state`: the chain of turns that follows one message from the person. */
export interface RoomStatus {
  chatId: string;
  running: boolean;
  /** The member whose turn it is. */
  botId: string | null;
  handoffs: number;
  limit: number;
}

export const roomApi = {
  get: (chatId: string) => invoke<RoomSettings>("room_get", { chatId }),
  save: (chatId: string, settings: RoomSettings) => invoke<RoomSettings>("room_save", { chatId, settings }),
  status: (chatId: string) => invoke<RoomStatus>("room_status", { chatId }),
  /** Stops the chain; returns the note it adds to the room, or null when nothing was running. */
  stop: (chatId: string) => invoke<Message | null>("room_stop", { chatId }),
};

/** Shown as compact handoff rows once the turn ends, not as tool activity. */
export const ROOM_TOOLS = new Set(["room_handoff", "room_ask"]);

export const ROW_KINDS = ["handoff", "ask", "room_note"] as const;
export type RowKind = (typeof ROW_KINDS)[number];

export function isRoomRow(message: Message): boolean {
  return (ROW_KINDS as readonly string[]).includes(message.kind) && !!message.text.trim();
}

export interface ParsedRow {
  kind: RowKind;
  from: Bot | null;
  to: Bot | null;
  text: string;
}

/** Splits `Nova → Quill: task` into its members, matching the longest names first. */
export function parseRow(message: Message, members: Bot[]): ParsedRow {
  const kind = message.kind as RowKind;
  if (kind === "room_note") return { kind, from: null, to: null, text: message.text };
  const byLength = [...members].sort((a, b) => b.name.length - a.name.length);
  const from = byLength.find((b) => message.text.startsWith(`${b.name} → `)) ?? null;
  const rest = from ? message.text.slice(from.name.length + 3) : "";
  const to = from ? (byLength.find((b) => rest.startsWith(`${b.name}: `)) ?? null) : null;
  if (!from || !to) return { kind, from: null, to: null, text: message.text };
  return { kind, from, to, text: rest.slice(to.name.length + 2) };
}

/** The `@word` being typed just before the caret, if any. */
export function mentionAt(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const match = /(^|[^\p{L}\p{N}_-])@([\p{L}\p{N}_ -]{0,24})$/u.exec(before);
  if (!match) return null;
  const query = match[2];
  if (query.startsWith(" ") || query.includes("  ")) return null;
  return { start: before.length - query.length - 1, query };
}

export function mentionMatches(members: Bot[], query: string): Bot[] {
  const q = query.toLowerCase();
  return members.filter((b) => b.name.toLowerCase().startsWith(q)).slice(0, 6);
}

/** Who answers a message that mentions nobody. */
export function leadOf(chat: Chat, settings: RoomSettings): string | null {
  if (settings.leadBotId && chat.memberIds.includes(settings.leadBotId)) return settings.leadBotId;
  return chat.memberIds[0] ?? null;
}

const DEFAULTS: RoomSettings = { leadBotId: null, autoHandoff: true };

class RoomStore {
  settings = $state<Record<string, RoomSettings>>({});
  status = $state<Record<string, RoomStatus>>({});
  private listening = false;

  listen() {
    if (this.listening) return;
    this.listening = true;
    void listen<RoomStatus>("room:state", ({ payload }) => {
      if (payload.running) this.status[payload.chatId] = payload;
      else delete this.status[payload.chatId];
    });
  }

  of(chatId: string): RoomSettings {
    return this.settings[chatId] ?? DEFAULTS;
  }

  async load(chatId: string) {
    this.listen();
    try {
      this.settings[chatId] = await roomApi.get(chatId);
      const status = await roomApi.status(chatId);
      if (status.running) this.status[chatId] = status;
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  async save(chatId: string, patch: Partial<RoomSettings>) {
    const next = { ...this.of(chatId), ...patch };
    const before = this.settings[chatId];
    this.settings[chatId] = next;
    try {
      this.settings[chatId] = await roomApi.save(chatId, next);
    } catch (error) {
      if (before) this.settings[chatId] = before;
      else delete this.settings[chatId];
      app.toast(errorText(error), "warn");
    }
  }

  async stop(chatId: string) {
    let note: Message | null = null;
    try {
      note = await roomApi.stop(chatId);
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
    delete this.status[chatId];
    await app.stop(chatId);
    if (note) {
      delete app.errors[chatId];
      app.appendMessage(chatId, note);
    }
  }
}

export const rooms = new RoomStore();
