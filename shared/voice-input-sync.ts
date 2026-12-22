// Settings > Voice's input choices that follow the person, kept in the bots' server config so a phone shows what was
// picked on the desktop. What belongs to one device stays there: whisper.cpp's paths, the first-run sheet and every key.
import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);

export const syncedVoiceInputSchema = z.object({
  engine: text(40),
  language: text(35),
  models: z.record(text(40), text(200)).refine((models) => Object.keys(models).length <= 20),
  realtime: z.boolean(),
  compatBaseUrl: text(2_000),
  cleanup: z.object({ on: z.boolean(), instanceId: text(200), model: text(500) }).strict(),
  /** When they last changed (ms), on the device that changed them; the last change wins. */
  at: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
}).strict();

export type SyncedVoiceInput = z.output<typeof syncedVoiceInputSchema>;
