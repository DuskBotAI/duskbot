const SAMPLE_RATE = 16_000;
const LONGEST_PART = 220;

/** A recording as base64 of the 16 kHz mono 16-bit samples that `speech_transcribe` takes. */
export async function recordingToAudio(recording: Blob): Promise<string> {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await context.decodeAudioData(await recording.arrayBuffer());
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
  const samples = new DataView(new ArrayBuffer(audio.length * 2));
  for (let i = 0; i < audio.length; i++) {
    const value = channels.reduce((sum, channel) => sum + channel[i], 0) / channels.length;
    samples.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, value)) * 32767), true);
  }
  let binary = "";
  const bytes = new Uint8Array(samples.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** What to say for a Markdown message, in parts short enough for every speech engine. */
export function spoken(markdown: string): string[] {
  const text = markdown
    .replace(/```[\s\S]*?(```|$)/g, "\nThe code is in the chat.\n")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<?https?:\/\/[^\s>)]+>?/g, "a link")
    .replace(/^[ \t]*\|?[ \t:|-]*-{3,}[ \t:|-]*$/gm, "")
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row: string) => row.split("|").map((cell) => cell.trim()).filter(Boolean).join(", "))
    .replace(/^[ \t]*(#{1,6}|>|[-*+])[ \t]+/gm, "")
    .replace(/(\*\*|__|~~|`)/g, "")
    .replace(/(^|\W)[*_](\S[^*_\n]*)[*_](?=\W|$)/g, "$1$2")
    .replace(/[\p{Extended_Pictographic}\u{fe0f}\u{200d}]/gu, "");
  const sentences = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line))
    .map((line) => (/[.!?…:;,。！？]$/.test(line) ? line : `${line}.`))
    .flatMap((line) => line.split(/(?<=[^\d\s][.!?…])\s+|(?<=[。！？])/));
  const parts: string[] = [];
  for (const sentence of sentences.flatMap(shorten)) {
    const last = parts.at(-1);
    if (last && last.length + sentence.length < LONGEST_PART) parts[parts.length - 1] = `${last} ${sentence}`;
    else parts.push(sentence);
  }
  return parts;
}

function shorten(sentence: string): string[] {
  const parts: string[] = [];
  let rest = sentence;
  while (rest.length > LONGEST_PART) {
    const head = rest.slice(0, LONGEST_PART);
    const at = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; ")) + 1 || head.lastIndexOf(" ") || LONGEST_PART;
    const cut = at > 0 ? at : LONGEST_PART;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}
