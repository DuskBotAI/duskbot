// Windows taskbar overlay icon for unread conversations: shows the latest unread bot's own pixel mascot/avatar and
// colour on top of the dusk bot taskbar button instead of repeating the generic app icon, while macOS/Linux keep the
// standard numeric badge count.

const PNG_DATA_URL = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const MAX_OVERLAY_DATA_URL_CHARS = 65_536;
export const MAX_OVERLAY_BYTES = 48 * 1024;
export const OVERLAY_SIZE = 32;

function cleanName(value) {
  if (typeof value !== "string") return null;
  const cleaned = [...value].filter((char) => char.charCodeAt(0) >= 32 && char.charCodeAt(0) !== 127).join("").trim().slice(0, 80);
  return cleaned || null;
}

export function normalizeOverlayIndicator(raw) {
  if (!raw || typeof raw !== "object") return { botName: null, png: null, key: null };
  const botName = cleanName(raw.botName);
  const url = typeof raw.iconDataUrl === "string" ? raw.iconDataUrl : "";
  if (!url || url.length > MAX_OVERLAY_DATA_URL_CHARS) return { botName, png: null, key: null };
  const match = PNG_DATA_URL.exec(url);
  if (!match) return { botName, png: null, key: null };
  const png = Buffer.from(match[1], "base64");
  if (png.length < PNG_MAGIC.length || png.length > MAX_OVERLAY_BYTES || !png.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
    return { botName, png: null, key: null };
  }
  return { botName, png, key: url };
}

export function overlayDescription(count, botName) {
  if (count <= 0) return "No unread conversations";
  if (botName) {
    return count === 1 ? `${botName}: 1 unread conversation` : `${count} unread conversations, latest from ${botName}`;
  }
  return `${count} unread conversation${count === 1 ? "" : "s"}`;
}

export function createTaskbarOverlay({ appIconPath, nativeImage, app, platform = process.platform, normalizeCount }) {
  let unreadCount = 0;
  let indicator = { botName: null, png: null, key: null };
  let fallbackIcon = null;
  let cachedKey = null;
  let cachedImage = null;

  function resolveImage() {
    if (indicator.png && indicator.key) {
      if (cachedKey !== indicator.key) {
        cachedKey = indicator.key;
        const decoded = nativeImage.createFromBuffer(indicator.png);
        cachedImage = decoded && !decoded.isEmpty() ? decoded.resize({ width: OVERLAY_SIZE, height: OVERLAY_SIZE }) : null;
      }
      if (cachedImage && !cachedImage.isEmpty()) return cachedImage;
    }
    fallbackIcon ??= nativeImage.createFromPath(appIconPath).resize({ width: OVERLAY_SIZE, height: OVERLAY_SIZE });
    return fallbackIcon && !fallbackIcon.isEmpty() ? fallbackIcon : null;
  }

  function apply(win) {
    const count = normalizeCount(unreadCount);
    if (platform === "win32") {
      if (!win || win.isDestroyed()) return;
      const image = count > 0 ? resolveImage() : null;
      win.setOverlayIcon(image, overlayDescription(count, count > 0 ? indicator.botName : null));
      return;
    }
    if (platform === "darwin" || platform === "linux") app.setBadgeCount(count);
  }

  function update(value, rawIndicator, win) {
    unreadCount = normalizeCount(value);
    indicator = unreadCount > 0 ? normalizeOverlayIndicator(rawIndicator) : { botName: null, png: null, key: null };
    if (unreadCount === 0) {
      cachedKey = null;
      cachedImage = null;
    }
    apply(win);
  }

  return { apply, update };
}
