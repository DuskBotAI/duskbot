// Remembered QBO category defaults per payee + opt-in auto-post / attach flags.
// Sealed beside the data dir like other local prefs — not Mongo.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";

import { DEFAULT_QBO_POST_PREFS, normalizePayeeKey, type QboPostPrefs } from "../../shared/qbo.ts";
import { writeFileAtomic } from "../atomic.ts";

export const QBO_PREFS_FILE = "qbo-post-prefs.json";

const schema = z.object({
  version: z.literal(1),
  autoPost: z.boolean().default(false),
  attachImages: z.boolean().default(false),
  defaults: z
    .object({
      categoryByPayee: z.record(z.string(), z.string()).default({}),
      bankAccountId: z.string().optional(),
    })
    .default({ categoryByPayee: {} }),
});

export class QboPrefsStore {
  private readonly file: string;
  private cache: QboPostPrefs | null = null;

  constructor(dataDir: string) {
    this.file = join(dataDir, QBO_PREFS_FILE);
  }

  read(): QboPostPrefs {
    if (this.cache) return this.cache;
    let prefs = { ...DEFAULT_QBO_POST_PREFS, defaults: { categoryByPayee: {} } };
    if (existsSync(this.file)) {
      try {
        const parsed = schema.parse(JSON.parse(readFileSync(this.file, "utf8")));
        prefs = {
          autoPost: parsed.autoPost,
          attachImages: parsed.attachImages,
          defaults: {
            categoryByPayee: parsed.defaults.categoryByPayee,
            ...(parsed.defaults.bankAccountId ? { bankAccountId: parsed.defaults.bankAccountId } : {}),
          },
        };
      } catch {
        console.warn("QBO prefs: saved file could not be read; using review-first defaults");
      }
    }
    this.cache = prefs;
    return prefs;
  }

  write(patch: Partial<Omit<QboPostPrefs, "defaults">> & { defaults?: Partial<QboPostPrefs["defaults"]> }): QboPostPrefs {
    const current = this.read();
    const next: QboPostPrefs = {
      autoPost: patch.autoPost ?? current.autoPost,
      attachImages: patch.attachImages ?? current.attachImages,
      defaults: {
        categoryByPayee: { ...current.defaults.categoryByPayee, ...(patch.defaults?.categoryByPayee ?? {}) },
        ...(patch.defaults?.bankAccountId !== undefined
          ? { bankAccountId: patch.defaults.bankAccountId }
          : current.defaults.bankAccountId
            ? { bankAccountId: current.defaults.bankAccountId }
            : {}),
      },
    };
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileAtomic(
      this.file,
      `${JSON.stringify({ version: 1, autoPost: next.autoPost, attachImages: next.attachImages, defaults: next.defaults }, null, 2)}\n`,
    );
    this.cache = next;
    return next;
  }

  rememberCategory(payee: string, categoryAccountId: string): QboPostPrefs {
    const key = normalizePayeeKey(payee);
    if (!key) return this.read();
    return this.write({ defaults: { categoryByPayee: { [key]: categoryAccountId } } });
  }
}
