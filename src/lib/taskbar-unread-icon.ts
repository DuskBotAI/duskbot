import { useEffect } from "react";
import { MASCOT_INK } from "@/lib/mascot";
import { botUnreadCount, showBrowserUnread } from "@/lib/bot-unread";
import { botActivityAt } from "@/lib/sidebar-layout";
import { stillFrame } from "@/pixel/core";
import type { Bot } from "@/state/store";
import { duskBody } from "../../shared/body-migration";
import { botAvatarProfile, clampAvatarFocus, clampAvatarZoom, mascotFaceInk } from "../../shared/bot-avatar";
import { hiddenFromSidebar } from "../../shared/default-bot";

export const TASKBAR_OVERLAY_PX = 32;
const CACHE_LIMIT = 64;
const overlayCache = new Map<string, string>();

/** Picks the most recently active visible bot that currently has an unread reply or open ask. */
export function latestUnreadBot(bots: readonly Bot[], viewer: string | null | undefined): Bot | null {
  let winner: Bot | null = null;
  let winnerAt = -1;
  for (const bot of bots) {
    if (bot.hidden || hiddenFromSidebar(bot, viewer) || botUnreadCount(bot) <= 0) continue;
    const msgAt = bot.messages.length ? bot.messages[bot.messages.length - 1]!.at : 0;
    const at = Math.max(botActivityAt(bot), msgAt);
    if (!winner || at > winnerAt) {
      winner = bot;
      winnerAt = at;
    }
  }
  return winner;
}

export function botOverlayLookKey(bot: Pick<Bot, "id" | "avatarUrl" | "avatarCrop" | "avatarZoom" | "avatarFocusX" | "avatarFocusY" | "color" | "mascotBody" | "mascotFaceColor">): string {
  return [
    bot.id,
    bot.avatarUrl ?? "",
    bot.avatarCrop ?? "",
    bot.avatarZoom ?? "",
    bot.avatarFocusX ?? "",
    bot.avatarFocusY ?? "",
    bot.color,
    bot.mascotBody ?? "",
    bot.mascotFaceColor ?? "",
  ].join("|");
}

function drawPixelMascotOverlay(context: CanvasRenderingContext2D, bot: Pick<Bot, "color" | "mascotBody" | "mascotFaceColor">, size: number) {
  const ink = MASCOT_INK[bot.color] ?? MASCOT_INK.green;
  const eyeInk = mascotFaceInk(bot.mascotFaceColor) ?? "#ffffff";
  const center = size / 2;

  // Dark backing disc with a thin bot-coloured ring keeps bright/blue bots readable over the blue/green dusk bot taskbar icon.
  context.beginPath();
  context.arc(center, center, center - 0.5, 0, Math.PI * 2);
  context.fillStyle = "#141418";
  context.fill();
  context.lineWidth = 1.5;
  context.strokeStyle = ink;
  context.stroke();

  const frame = stillFrame(duskBody(bot.mascotBody));
  const pad = Math.round(size * 0.16);
  const inner = size - pad * 2;
  const cell = inner / frame.G;
  context.imageSmoothingEnabled = false;
  for (let y = 0; y < frame.G; y++) {
    for (let x = 0; x < frame.G; x++) {
      const value = frame.paint[(y + frame.pt) * frame.W + x + frame.px] ?? 0;
      if (value !== 1 && value !== 2) continue;
      context.fillStyle = value === 2 ? eyeInk : ink;
      const x0 = Math.floor(pad + x * cell);
      const y0 = Math.floor(pad + y * cell);
      const x1 = Math.ceil(pad + (x + 1) * cell);
      const y1 = Math.ceil(pad + (y + 1) * cell);
      context.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
    }
  }
}

async function bitmapOf(blob: Blob): Promise<CanvasImageSource | null> {
  if (typeof createImageBitmap === "function") return await createImageBitmap(blob).catch(() => null);
  return null;
}

/** Renders a 32x32 PNG data URL of the bot's own pixel mascot (or uploaded avatar photo) for the Windows taskbar overlay. */
export async function renderBotOverlayDataUrl(
  bot: Pick<Bot, "id" | "avatarUrl" | "avatarCrop" | "avatarZoom" | "avatarFocusX" | "avatarFocusY" | "color" | "mascotBody" | "mascotFaceColor">,
  size = TASKBAR_OVERLAY_PX,
): Promise<string | null> {
  const key = `${size}|${botOverlayLookKey(bot)}`;
  const cached = overlayCache.get(key);
  if (cached) return cached;
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const { avatarUrl } = botAvatarProfile(bot);
  let photo: CanvasImageSource | null = null;
  if (avatarUrl) {
    try {
      const response = await fetch(avatarUrl, { signal: AbortSignal.timeout(5_000) });
      if (response.ok) photo = await bitmapOf(await response.blob());
    } catch {
      photo = null;
    }
  }

  if (photo && "width" in photo && typeof photo.width === "number" && typeof photo.height === "number" && photo.width > 0) {
    const center = size / 2;
    const width = photo.width;
    const height = photo.height as number;
    const zoom = clampAvatarZoom(bot.avatarZoom ?? 1);
    const cover = Math.max(size / width, size / height) * zoom;
    const fx = clampAvatarFocus(bot.avatarFocusX ?? 0.5);
    const fy = clampAvatarFocus(bot.avatarFocusY ?? 0.5);
    const drawnW = width * cover;
    const drawnH = height * cover;

    context.save();
    context.beginPath();
    context.arc(center, center, center - 1, 0, Math.PI * 2);
    context.clip();
    context.drawImage(photo, (size - drawnW) * fx, (size - drawnH) * fy, drawnW, drawnH);
    context.restore();

    context.beginPath();
    context.arc(center, center, center - 0.75, 0, Math.PI * 2);
    context.lineWidth = 1.5;
    context.strokeStyle = "#141418";
    context.stroke();
  } else {
    drawPixelMascotOverlay(context, bot, size);
  }

  const dataUrl = canvas.toDataURL("image/png");
  if (!dataUrl.startsWith("data:image/png;base64,")) return null;
  overlayCache.set(key, dataUrl);
  if (overlayCache.size > CACHE_LIMIT) overlayCache.delete(overlayCache.keys().next().value!);
  return dataUrl;
}

/** Keeps the desktop Dock/taskbar unread indicator (and Windows per-bot overlay icon) synced with unread bots. */
export function useDesktopUnreadIndicator(bots: readonly Bot[], unreadCount: number, viewer: string | null | undefined): void {
  const target = unreadCount > 0 ? latestUnreadBot(bots, viewer) : null;
  const targetId = target?.id ?? null;
  const targetName = target?.name ?? "";
  const targetLook = target ? botOverlayLookKey(target) : "";

  useEffect(() => {
    const setUnread = window.duskDesktop?.setUnreadCount;
    if (!setUnread) {
      showBrowserUnread(unreadCount);
      return;
    }
    if (unreadCount <= 0 || !target || !targetId) {
      setUnread(unreadCount);
      return;
    }
    if (window.duskDesktop?.platform !== "win32") {
      setUnread(unreadCount);
      return;
    }
    let cancelled = false;
    void renderBotOverlayDataUrl(target).then((iconDataUrl) => {
      if (cancelled) return;
      setUnread(unreadCount, { botName: targetName, ...(iconDataUrl ? { iconDataUrl } : {}) });
    }).catch(() => {
      if (!cancelled) setUnread(unreadCount, { botName: targetName });
    });
    return () => { cancelled = true; };
  }, [unreadCount, targetId, targetName, targetLook]);
}
