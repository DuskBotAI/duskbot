export const PDF_IMAGE_LIMITS = {
  fileBytes: 25 * 1024 * 1024,
  pages: 500,
  timeoutMs: 20_000,
  startMs: 60_000,
  /** Soft default; exceeding without an explicit raise fails loudly. */
  defaultMaxImages: 40,
  minWidth: 120,
  minHeight: 40,
  /** Check-like aspect: width/height between these bounds. */
  minAspect: 1.6,
  maxAspect: 4.5,
} as const;

export type PdfImageWorkerHit = {
  page: number;
  width: number;
  height: number;
  /** PNG or JPEG bytes as base64. */
  data: string;
  mime: "image/png" | "image/jpeg";
  name: string;
};

export type PdfImageWorkerReply =
  | { ready: true }
  | { ok: true; pageCount: number; images: PdfImageWorkerHit[]; skipped: { name: string; page: number; width: number; height: number; reason: string }[] }
  | { error: "corrupt" | "password" | "pages" | "busy" | "limit" };
