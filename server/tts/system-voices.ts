import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import type { Audio, Voice } from "./elevenlabs.ts";

const SAY = "/usr/bin/say";
const execFileAsync = promisify(execFile);

export function systemVoicesAvailable(platform: string = process.platform): boolean {
  return platform === "darwin";
}

export type Runner = (file: string, args: string[], timeout: number) => Promise<{ stdout: string }>;

const defaultRun: Runner = (file, args, timeout) => execFileAsync(file, args, { timeout, maxBuffer: 4 * 1024 * 1024, windowsHide: true });

/** The header above `say -v ?`'s table is localized, so anything without the `name  lang  # sample` shape is ignored. */
export function parseVoiceList(stdout: string): Voice[] {
  const voices: Voice[] = [];
  for (const line of stdout.split("\n")) {
    const match = /^(.+?)\s{2,}(\S+)\s+#\s*(.+)$/.exec(line.trimEnd());
    if (!match) continue;
    const [, name, locale, sample] = match;
    const id = name.trim();
    if (!id) continue;
    voices.push({ id, label: id, description: `${locale}: ${sample.trim()}` });
  }
  return voices;
}

export async function listSystemVoices(run: Runner = defaultRun): Promise<Voice[]> {
  try {
    const { stdout } = await run(SAY, ["-v", "?"], 5_000);
    return parseVoiceList(stdout);
  } catch {
    return [];
  }
}

/** The best voice installed for a language: a Premium voice, else an Enhanced one, in that language. None means the
 * system's own default, which is the voice the person picked in System Settings. */
export function preferredSystemVoice(voices: readonly Voice[], language: string): string | undefined {
  const tag = language.replace("-", "_").toLowerCase();
  const base = tag.split("_")[0];
  if (!base) return undefined;
  const score = (voice: Voice) => {
    const locale = (voice.description?.split(":")[0] ?? "").toLowerCase();
    if (locale.split("_")[0] !== base) return 0;
    const quality = /\(premium\)/i.test(voice.id) ? 20 : /\(enhanced\)/i.test(voice.id) ? 10 : 0;
    return quality && quality + (locale === tag ? 1 : 0);
  };
  let best: Voice | undefined;
  for (const voice of voices) if (score(voice) > (best ? score(best) : 0)) best = voice;
  return best?.id;
}

let installed: { at: number; voices: Voice[] } | null = null;
const INSTALLED_TTL_MS = 60_000;

async function installedVoices(run: Runner): Promise<Voice[]> {
  if (run !== defaultRun) return listSystemVoices(run);
  if (installed && Date.now() - installed.at < INSTALLED_TTL_MS) return installed.voices;
  const voices = await listSystemVoices(run);
  if (voices.length) installed = { at: Date.now(), voices };
  return voices;
}

/** The voice `say` is given: the picked one while it is installed (a voice id saved for another provider is not), else
 * the best one for the language, else none. */
export async function systemVoiceFor(voiceId: string | undefined, language: string, run: Runner = defaultRun): Promise<string | undefined> {
  const voices = await installedVoices(run);
  const picked = voiceId?.trim();
  if (picked && (!voices.length || voices.some((voice) => voice.id === picked))) return picked;
  return preferredSystemVoice(voices, language);
}

/** 22 kHz mono WAV, written by `say` itself; an empty voice id is the system's own default. */
export async function synthesizeSystem(text: string, voiceId: string | undefined, run: Runner = defaultRun): Promise<Audio> {
  const trimmed = text.trim();
  if (!trimmed) return { bytes: new Uint8Array(), mime: "audio/wav" };
  const dir = await mkdtemp(join(tmpdir(), "duskbot-say-"));
  const out = join(dir, "utterance.wav");
  try {
    const args = ["-o", out, "--data-format=LEI16@22050"];
    if (voiceId?.trim()) args.push("-v", voiceId.trim());
    // `say` reads a leading "--input-file=" or "--output-file=" in the text as its own option; after `--` it is speech.
    args.push("--", trimmed);
    await run(SAY, args, 30_000);
    return { bytes: new Uint8Array(await readFile(out)), mime: "audio/wav" };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
