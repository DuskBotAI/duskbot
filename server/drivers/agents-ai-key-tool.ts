import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";
import type { Json } from "./agents-client.ts";

export const AI_KEY_TOOL_NAMES: ReadonlySet<string> = new Set(["connect_ai_key"]);

const strings = (value: unknown): string[] | undefined => Array.isArray(value)
  ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "")
  : typeof value === "string" && value.trim() ? [value] : undefined;

export async function callAiKeyTool(_name: string, args: Json, context: ToolCallContext): Promise<ToolCallResult> {
  if (typeof args.provider !== "string" || !args.provider.trim()) return { text: "connect_ai_key needs provider: the AI provider the person named, for example MiniMax.", isError: true };
  const useFor = strings(args.use_for);
  const body = {
    provider: args.provider,
    ...(typeof args.key_name === "string" && args.key_name.trim() ? { keyName: args.key_name } : {}),
    ...(typeof args.name === "string" && args.name.trim() ? { name: args.name } : {}),
    ...(useFor?.length ? { useFor } : {}),
  };
  const { ok, body: answer } = await context.client.apiResponse("/api/internal/ai-keys", { method: "POST", body: JSON.stringify(body) });
  if (!ok) return { text: String(answer.error ?? "The key could not be connected."), isError: true };
  return { text: String(answer.text ?? "Done."), ...(answer.failed === true ? { isError: true } : {}) };
}

export const AI_KEY_TOOL_DEFINITIONS = [
  {
    name: "connect_ai_key",
    description:
      "An AI provider key (MiniMax, OpenAI...) the person pasted here: connect it. dusk bot reads it from their message; never copy it, ask again or send them to Settings or the Vault.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        provider: { type: "string", description: "As they named it, e.g. MiniMax." },
        key_name: { type: "string", description: "With several pasted: its label (Key 2)." },
        name: { type: "string" },
        use_for: { type: "array", items: { type: "string" }, description: "Bots to move onto it: me, all or names." },
      },
      required: ["provider"],
    },
  },
];
