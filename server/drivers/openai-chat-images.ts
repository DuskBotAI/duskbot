import { MAX_GENERATED_IMAGE_CHARS } from "../generated-image.ts";
import type { OpenAIChatMessage } from "./openai-chat.ts";

/** One stream frame may carry a few generated images whole, as base64. */
export const MAX_STREAM_FRAME_CHARS = 4 * MAX_GENERATED_IMAGE_CHARS + 1_000_000;

/** An image-model reply's pictures: OpenRouter's `images` beside the text, or `image_url` parts of the content. */
export function completionImages(part: { content?: unknown; images?: unknown } | undefined): string[] {
  const urls: string[] = [];
  for (const list of [part?.images, Array.isArray(part?.content) ? part.content : undefined]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const url = (item as { image_url?: { url?: unknown } } | null)?.image_url?.url;
      if (typeof url === "string" && url.startsWith("data:image/")) urls.push(url);
    }
  }
  return urls;
}

export const TEXT_ONLY_ATTACHMENT_NOTE = "[The person attached image(s), but this model cannot see images. Say so if the request depends on them.]";
export const TEXT_ONLY_SCREENSHOT_NOTE = "[Screenshot not shown: this model cannot see images. Read the page with a snapshot or a text tool instead.]";

export const carriesImages = (messages: readonly OpenAIChatMessage[]) =>
  messages.some((message) => Array.isArray(message.content) && message.content.some((part) => part.type === "image_url"));

/** The same messages as words only, each picture replaced by a note saying the model cannot see it; returns the bytes freed. */
export function dropImages(messages: OpenAIChatMessage[], request: OpenAIChatMessage): number {
  let freed = 0;
  for (const [index, message] of messages.entries()) {
    if (!Array.isArray(message.content) || !message.content.some((part) => part.type === "image_url")) continue;
    const texts = message.content.flatMap((part) => {
      if (part.type === "image_url") { freed += part.image_url.url.length; return []; }
      return [part.text];
    });
    messages[index] = { ...message, content: [...texts, message === request ? TEXT_ONLY_ATTACHMENT_NOTE : TEXT_ONLY_SCREENSHOT_NOTE].join("\n\n") };
  }
  return freed;
}
