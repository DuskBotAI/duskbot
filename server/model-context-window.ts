import { injectedContextWindow } from "./drivers/local-inject.ts";

/** The first release of each Claude line dusk bot reads as 1M without a `[1m]` suffix; every later one is too
 * (https://platform.claude.com/docs/en/about-claude/models/overview, 2026-12-28). */
const MILLION_FROM: Readonly<Record<string, readonly [number, number]>> = { opus: [5, 5], sonnet: [5, 5], haiku: [5, 5], fable: [5, 2] };

/** Only the exact slug, alone or after a slash or provider dot: `claude-opus-5-50` or `…-local` is somebody else's model. */
function claudeMillionByDefault(id: string): boolean {
  const match = /(?:^|[/.])claude-(opus|sonnet|haiku|fable)-(\d)(?:[-.](\d))?$/.exec(id);
  if (!match) return false;
  const [major, minor] = [Number(match[2]), Number(match[3] ?? 0)];
  const [fromMajor, fromMinor] = MILLION_FROM[match[1]!]!;
  return major > fromMajor || (major === fromMajor && minor >= fromMinor);
}

export function modelContextWindow(model: string | undefined): number | undefined {
  if (!model) return undefined;
  const local = injectedContextWindow(model);
  if (local) return local;
  const id = model.toLowerCase();
  if (claudeMillionByDefault(id)) return 1_000_000;
  if (/claude/.test(id) || /^(opus|sonnet|haiku|fable)\b/.test(id)) return /\[1m\]|-1m\b|1m-context/.test(id) ? 1_000_000 : 200_000;
  if (/^(gpt-5|o[34]\b|codex)/.test(id)) return 272_000;
  if (id.startsWith("gpt-4.1")) return 1_000_000;
  if (/gemini/.test(id)) return 1_000_000;
  if (id === "grok-4.7") return 500_000;
  if (id.startsWith("grok")) return 256_000;
  return undefined;
}
