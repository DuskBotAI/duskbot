// What this desktop keeps whatever page its window shows, whichever port its own page is served on: the notices someone
// closed, its usage-analytics switch, the app's language, whether
// the person hid the window's rail of places, whether they turned the window's frame off and whether they hid This computer
// from the Server menu.
import fs from "node:fs";
import os from "node:os";
import { onboardingHints } from "./onboarding-record.mjs";
import { DEFAULT_TALK_KEY, isTalkKey } from "./talk-keys.mjs";
import { accountFullName } from "./system-name.mjs";

export { DESKTOP_PORTS } from "./desktop-ports.mjs";
/** The only notices a page may record, so no page can write anything else into the file. */
export const DESKTOP_NOTICES = Object.freeze(["whats-new-2026-11", "grok-move-2026-11"]);
const WHATS_NEW = DESKTOP_NOTICES[0];
/** A locale code such as "de" or "pt-br", or "" for following the system. */
const LANGUAGE = /^(?:[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,2})?$/i;
const isLanguage = value => typeof value === "string" && value.length <= 24 && LANGUAGE.test(value);
const CHAT_ID = /^[\w-]{1,128}$/;

/** Security: a write that fails (a full disk, a kill mid-write) leaves the last whole record, analytics opt-out included.
 * A file another tool saved with a byte-order mark (Notepad on Windows) still reads. */
export function jsonFile(file, files = fs) {
  return {
    read: () => JSON.parse(files.readFileSync(file, "utf8").replace(/^\uFEFF/, "")),
    write: value => writeFileDurably(file, JSON.stringify(value), files),
    /** Keeps an unreadable file beside itself so the next write cannot destroy what it held. */
    setAside: (now = Date.now()) => {
      const aside = `${file}.unreadable-${now}`;
      files.renameSync(file, aside);
      return aside;
    },
  };
}

/** A power loss right after the rename must not leave an empty file: the new bytes reach the disk before the name moves. */
export function writeFileDurably(file, data, files = fs) {
  const temporary = `${file}.${process.pid}.tmp`;
  try {
    files.writeFileSync(temporary, data, { mode: 0o600 });
    const descriptor = files.openSync(temporary, "r+");
    try { files.fsyncSync(descriptor); } finally { files.closeSync(descriptor); }
    files.renameSync(temporary, file);
  } catch (error) {
    try { files.rmSync(temporary, { force: true }); } catch {}
    throw error;
  }
}

const parseChat = value => value && typeof value === "object" && typeof value.botId === "string" && typeof value.threadId === "string"
  && CHAT_ID.test(value.botId) && CHAT_ID.test(value.threadId) ? { botId: value.botId, threadId: value.threadId } : null;

function parse(raw) {
  const record = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const seen = Array.isArray(record.seen) ? DESKTOP_NOTICES.filter(id => record.seen.includes(id)) : [];
  const quickAsks = record.quickAsks && typeof record.quickAsks === "object" && !Array.isArray(record.quickAsks)
    ? Object.fromEntries(Object.entries(record.quickAsks).flatMap(([server, chat]) => { const parsed = parseChat(chat); return parsed ? [[server, parsed]] : []; }))
    : {};
  return { seen, ...(typeof record.analytics === "boolean" ? { analytics: record.analytics } : {}),
    ...(Number.isSafeInteger(record.signedInAt) && record.signedInAt > 0 ? { signedInAt: record.signedInAt } : {}),
    ...(isLanguage(record.language) ? { language: record.language } : {}),
    ...(typeof record.talkShortcut === "boolean" ? { talkShortcut: record.talkShortcut } : {}),
    ...(isTalkKey(record.talkKey) ? { talkKey: record.talkKey } : {}),
    ...(typeof record.windowFrame === "boolean" ? { windowFrame: record.windowFrame } : {}),
    ...(record.hideLocal === true ? { hideLocal: true } : {}),
    ...(Object.keys(quickAsks).length ? { quickAsks } : {}) };
}

/** A record that cannot be written is still kept for this launch. */
export function createDesktopPrefs({ read, write, frameByDefault = true }) {
  let record = null;
  const current = () => {
    if (record) return record;
    let raw = null;
    try { raw = read(); } catch {}
    return (record = parse(raw));
  };
  const save = next => { record = next; try { write(next); } catch {} };
  return {
    seen: () => [...current().seen],
    markSeen(id) {
      const saved = current();
      if (DESKTOP_NOTICES.includes(id) && !saved.seen.includes(id)) save({ ...saved, seen: [...saved.seen, id] });
    },
    /** null until a choice is saved. */
    analytics: () => current().analytics ?? null,
    setAnalytics(enabled) { save({ ...current(), analytics: enabled === true }); },
    /** null until a language is picked; "" is a pick too: follow the system. */
    language: () => current().language ?? null,
    setLanguage(language) {
      if (!isLanguage(language)) return false;
      if (current().language !== language) save({ ...current(), language });
      return true;
    },
    /** When this app first signed in to a dusk bot account, agreeing to the terms and privacy policy; null until then.
     * Usage events, notes and crash reports are sent only after it. */
    signedInAt: () => current().signedInAt ?? null,
    markSignedIn(at = Date.now()) { if (current().signedInAt === undefined) save({ ...current(), signedInAt: at }); },
    /** crash and error reports, only ever sent by a build that names where to (electron/error-report.mjs); they follow
     * the one "help improve dusk bot" switch, unset counting as on, and only once this app has signed in */
    errorReports: () => current().analytics !== false && current().signedInAt !== undefined,
    talkShortcut: () => current().talkShortcut ?? false,
    setTalkShortcut(enabled) { save({ ...current(), talkShortcut: enabled === true }); },
    talkKey: () => current().talkKey ?? DEFAULT_TALK_KEY,
    setTalkKey(id) {
      if (!isTalkKey(id)) return false;
      if (current().talkKey !== id) save({ ...current(), talkKey: id });
      return true;
    },
    quickAsksChat(server) {
      const quickAsks = current().quickAsks;
      return quickAsks && Object.hasOwn(quickAsks, server) ? { ...quickAsks[server] } : null;
    },
    setQuickAsksChat(server, chat) {
      const parsed = typeof server === "string" ? parseChat(chat) : null;
      if (parsed) save({ ...current(), quickAsks: { ...current().quickAsks, [server]: parsed } });
    },
    /** Whether the window draws its own frame: `frameByDefault` until the person turns it on or off. */
    windowFrame: () => (typeof current().windowFrame === "boolean" ? current().windowFrame : frameByDefault),
    setWindowFrame(on) {
      const windowFrame = on !== false;
      if (current().windowFrame !== windowFrame && (typeof current().windowFrame === "boolean" || windowFrame !== frameByDefault)) save({ ...current(), windowFrame });
    },
    /** Whether the Server menu leaves This computer out while another place is on screen; false until the person hides it. */
    hideLocal: () => current().hideLocal === true,
    setHideLocal(hidden) {
      if ((current().hideLocal === true) === (hidden === true)) return;
      const { hideLocal: _old, ...rest } = current();
      save(hidden === true ? { ...rest, hideLocal: true } : rest);
    },
  };
}

/**
 * `page(event)`: "local" for this computer's page, "cloud" for My Cloud's own page as main verifies it, "server" for
 * another saved server open in this desktop's window, null for anything else. `cloudOffered()`: this desktop sells
 * dusk cloud, asked once its Cloud sign-in is restored. `localConfig()`: This computer's own workspace's config.json.
 * `languageChanged(language, sender)`: tells this desktop's other pages the language picked on one of them.
 */
export function registerDesktopPrefs({ prefs: given, ipcMain, read, write, page, cloudOffered, localConfig = () => null, languageChanged = () => {}, analyticsChanged = () => {}, frame = null, systemName = accountFullName, loginName = () => os.userInfo().username }) {
  let prefs = given ?? null;
  const store = () => prefs ??= createDesktopPrefs({ read, write });
  const from = (channel, pages, handler) => (event, ...args) => {
    const asking = page(event);
    if (!pages.includes(asking)) throw new Error(`${channel} is only available in this app's window`);
    return handler(asking, ...args);
  };
  // This computer's workspace record counts on every page, before This computer's page has loaded.
  const state = async () => {
    const cloud = await cloudOffered();
    let hints = [];
    try { hints = onboardingHints(localConfig()); } catch {}
    const seen = store().seen(), closed = hints.includes(WHATS_NEW);
    return { seen: closed && !seen.includes(WHATS_NEW) ? [...seen, WHATS_NEW] : seen, cloud };
  };
  const ANY = ["local", "cloud", "server"];
  ipcMain.handle("desktop-notices:state", from("desktop-notices:state", ANY, state));
  ipcMain.handle("desktop-notices:seen", from("desktop-notices:seen", ANY, (_, id) => store().markSeen(id)));
  // A first run's default name for the profile: this computer's own page only, never a server's.
  ipcMain.handle("desktop-profile:system-name", from("desktop-profile:system-name", ["local"], () => systemName()));
  // the footer avatar's fallback when the account has no full name: the login's short name, as grok shows it
  ipcMain.handle("desktop-profile:login-name", from("desktop-profile:login-name", ["local"], () => { try { return String(loginName() ?? "").trim() || null; } catch { return null; } }));
  // Security: a server's page learns only that this desktop turned analytics off, never that it is on.
  ipcMain.on("desktop-analytics:read", event => {
    try {
      const asking = page(event), saved = store().analytics();
      event.returnValue = asking === "local" ? saved : asking && saved === false ? false : null;
    } catch { event.returnValue = null; }
  });
  ipcMain.handle("desktop-analytics:set", from("desktop-analytics:set", ["local"], (_, enabled) => { store().setAnalytics(enabled === true); try { analyticsChanged(enabled === true); } catch {} }));
  ipcMain.on("desktop-language:read", event => {
    try { event.returnValue = page(event) ? store().language() : null; } catch { event.returnValue = null; }
  });
  const setLanguage = from("desktop-language:set", ANY, (_, language) => {
    const before = store().language();
    return store().setLanguage(language) && before !== language;
  });
  ipcMain.handle("desktop-language:set", (event, language) => {
    if (setLanguage(event, language)) {
      try { languageChanged(language, event.sender); } catch {}
    }
    return store().language() === language;
  });
  // Every page of this desktop's window reads and sets the frame; a server's page sets it only from the person's click,
  // which the preload checks.
  const frameState = () => ({ on: store().windowFrame(), restart: Boolean(frame?.restarts) && frame.made() !== null && frame.made() !== store().windowFrame() });
  ipcMain.handle("window-frame:state", from("window-frame:state", ANY, () => frameState()));
  ipcMain.handle("window-frame:set", from("window-frame:set", ANY, (_, on) => {
    store().setWindowFrame(on === true);
    try { frame?.changed(); } catch {}
    return frameState();
  }));
  return null;
}

/**
 * Whether the Server menu lists This computer while another place is on screen, on any page of the window (`guard`:
 * main's), changed there only from the person's click, which the preload checks. `offered()`: there is another place to
 * list; with none, This computer always shows. Settings keeps it listed either way, so hiding it is never a dead end.
 */
export function registerLocalInMenu({ ipcMain, guard, prefs, offered }) {
  const hidden = () => offered() && prefs()?.hideLocal() === true;
  const state = () => ({ offered: offered(), hidden: prefs()?.hideLocal() === true });
  ipcMain.handle("workspaces:local-in-menu", guard(() => state()));
  ipcMain.handle("workspaces:hide-local", guard((_event, on) => { prefs()?.setHideLocal(on === true); return state(); }));
  return { hidden };
}
