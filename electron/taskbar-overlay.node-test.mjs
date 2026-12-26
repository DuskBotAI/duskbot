import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { createTaskbarOverlay, MAX_OVERLAY_DATA_URL_CHARS, normalizeOverlayIndicator, overlayDescription, OVERLAY_SIZE } from "./taskbar-overlay.mjs";

const require = createRequire(import.meta.url);
const { normalizeUnreadCount } = require("./window-state.cjs");

const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const VALID_DATA_URL = `data:image/png;base64,${VALID_PNG.toString("base64")}`;

function fakeNativeImage() {
  const created = [];
  const make = (label, empty = false) => ({
    label,
    isEmpty: () => empty,
    resize: (opts) => ({ label: `${label}@${opts.width}x${opts.height}`, isEmpty: () => empty }),
  });
  return {
    created,
    createFromPath: (file) => { created.push(`path:${file}`); return make("app-icon"); },
    createFromBuffer: (buf) => { created.push(`buf:${buf.length}`); return make(`bot-png:${buf.length}`); },
  };
}

test("normalizeOverlayIndicator validates PNG magic bytes, size limits, and bot names", () => {
  const valid = normalizeOverlayIndicator({ botName: "  Andes\u0007  ", iconDataUrl: VALID_DATA_URL });
  assert.equal(valid.botName, "Andes");
  assert.ok(valid.png?.equals(VALID_PNG));

  assert.equal(normalizeOverlayIndicator({ botName: "Andes", iconDataUrl: "data:image/svg+xml;base64,PHN2Zz4=" }).png, null);
  assert.equal(normalizeOverlayIndicator({ botName: "Andes", iconDataUrl: "data:image/png;base64,bm90LXBuZw==" }).png, null);
  assert.equal(normalizeOverlayIndicator({ botName: "Andes", iconDataUrl: `data:image/png;base64,${"A".repeat(MAX_OVERLAY_DATA_URL_CHARS)}` }).png, null);
});

test("overlayDescription includes the latest unread bot name when provided", () => {
  assert.equal(overlayDescription(0, "Andes"), "No unread conversations");
  assert.equal(overlayDescription(1, "Andes"), "Andes: 1 unread conversation");
  assert.equal(overlayDescription(3, "Andes"), "3 unread conversations, latest from Andes");
  assert.equal(overlayDescription(2, null), "2 unread conversations");
});

test("Windows taskbar overlay shows the bot icon when unread, caches decoding, falls back for rooms, and clears at zero", () => {
  const nativeImage = fakeNativeImage();
  const calls = [];
  const win = { isDestroyed: () => false, setOverlayIcon: (img, desc) => calls.push({ img: img?.label ?? null, desc }) };
  const app = { setBadgeCount: () => { throw new Error("setBadgeCount is not called on win32"); } };
  const overlay = createTaskbarOverlay({ appIconPath: "app-icon.png", nativeImage, app, platform: "win32", normalizeCount: normalizeUnreadCount });

  overlay.update(1, { botName: "Andes", iconDataUrl: VALID_DATA_URL }, win);
  assert.deepEqual(calls.at(-1), { img: `bot-png:${VALID_PNG.length}@${OVERLAY_SIZE}x${OVERLAY_SIZE}`, desc: "Andes: 1 unread conversation" });

  // Same bot icon data URL reuses the cached decoded image.
  overlay.update(2, { botName: "Andes", iconDataUrl: VALID_DATA_URL }, win);
  assert.deepEqual(calls.at(-1), { img: `bot-png:${VALID_PNG.length}@${OVERLAY_SIZE}x${OVERLAY_SIZE}`, desc: "2 unread conversations, latest from Andes" });
  assert.equal(nativeImage.created.filter((entry) => entry.startsWith("buf:")).length, 1);

  // Room-only unread (no indicator) falls back to the app icon.
  overlay.update(1, undefined, win);
  assert.deepEqual(calls.at(-1), { img: `app-icon@${OVERLAY_SIZE}x${OVERLAY_SIZE}`, desc: "1 unread conversation" });

  // Clearing unread removes the overlay completely.
  overlay.update(0, { botName: "Andes", iconDataUrl: VALID_DATA_URL }, win);
  assert.deepEqual(calls.at(-1), { img: null, desc: "No unread conversations" });
});

test("macOS and Linux keep numeric app.setBadgeCount without calling setOverlayIcon", () => {
  const badges = [];
  const app = { setBadgeCount: (count) => badges.push(count) };
  const win = { isDestroyed: () => false, setOverlayIcon: () => { throw new Error("win32 only"); } };
  const overlay = createTaskbarOverlay({ appIconPath: "app-icon.png", nativeImage: fakeNativeImage(), app, platform: "darwin", normalizeCount: normalizeUnreadCount });

  overlay.update(4, { botName: "Andes", iconDataUrl: VALID_DATA_URL }, win);
  overlay.update(0, undefined, win);
  assert.deepEqual(badges, [4, 0]);
});
