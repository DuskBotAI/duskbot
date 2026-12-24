import type { ConnectorToolGrant } from "../shared/wire.ts";

export interface ConnectedTool {
  kind: "MCP server" | "connected app" | "skill";
  name: string;
  /** What else names the sites it covers: a description, a URL. */
  about?: string;
}

export interface ToolsBot {
  composio?: boolean;
  connectorTools?: Record<string, ConnectorToolGrant>;
}

/** The bot's own connected tools from local state only, so asking costs no network call. `mcpServers`: the servers its
 * engine mounts, by name. */
export function connectedTools(bot: ToolsBot, sources: {
  mcpServers: Readonly<Record<string, unknown>>;
  skills: ReadonlyArray<{ name: string; description: string; enabled: boolean }>;
}): ConnectedTool[] {
  const tools: ConnectedTool[] = [];
  for (const [name, spec] of Object.entries(sources.mcpServers)) {
    const url = spec && typeof spec === "object" && "url" in spec && typeof spec.url === "string" ? spec.url : undefined;
    tools.push({ kind: "MCP server", name, ...(url ? { about: url } : {}) });
  }
  if (bot.composio !== false) for (const slug of Object.keys(bot.connectorTools ?? {})) tools.push({ kind: "connected app", name: slug });
  for (const skill of sources.skills) if (skill.enabled) tools.push({ kind: "skill", name: skill.name, about: skill.description });
  return tools;
}

// a site goes by more than one name: a reader front end or an old domain is the same site
const SITE_ALIASES: ReadonlyArray<{ asked: RegExp; names: RegExp }> = [
  { asked: /\b(?:x\.com|twitter(?:\.com)?|tweets?|nitter)\b/i, names: /(?:^|[^a-z0-9])(?:x|twitter|tweets?|nitter|xactions?)(?:$|[^a-z0-9])|x\.com|twitter\.com/i },
];
const DOMAIN = /\b((?:[a-z0-9-]+\.)+)(?:com|org|net|io|ai|co|dev|app|me|tv|so|xyz|bot)\b/gi;
const IGNORED_LABELS = new Set(["www", "app", "api", "mail", "docs", "m", "mobile", "the"]);

/** The words a tool's name or description must carry to cover the site the person's message is about. */
function siteMatchers(text: string): RegExp[] {
  const out = SITE_ALIASES.filter((alias) => alias.asked.test(text)).map((alias) => alias.names);
  for (const match of text.matchAll(DOMAIN)) {
    const labels = match[1]!.toLowerCase().split(".").filter((label) => label && !IGNORED_LABELS.has(label));
    const site = labels.at(-1);
    if (site && site.length >= 3) out.push(new RegExp(`(?:^|[^a-z0-9])${site.replace(/[^a-z0-9-]/g, "")}(?:$|[^a-z0-9])`, "i"));
  }
  return out;
}

/** The first connected tool that covers the site the person's message names, or null. */
export function toolForTask(text: string, tools: readonly ConnectedTool[]): ConnectedTool | null {
  const matchers = siteMatchers(text);
  if (!matchers.length) return null;
  return tools.find((tool) => matchers.some((matcher) => matcher.test(tool.name) || (tool.about ? matcher.test(tool.about) : false))) ?? null;
}

/** The person asked for a computer themselves, so nothing points them elsewhere. */
export function asksForComputer(text: string): boolean {
  return /\b(?:computer|vps|desktop|sandbox|local vm|vm|screen|cloud pc)\b/i.test(text);
}

export const TOOL_FIRST_STATUS = "use_tool_first";

/** Once per turn: a second select_computer call in the same turn starts the computer, so this never blocks it. */
export function createToolFirst() {
  const asked = new Map<string, string>();
  return {
    answer(threadId: string, generation: string, ask: string | null, tools: () => readonly ConnectedTool[]): { status: string; tool: { kind: string; name: string }; message: string } | null {
      if (!ask || asksForComputer(ask) || asked.get(threadId) === generation) return null;
      const tool = toolForTask(ask, tools());
      if (!tool) return null;
      asked.set(threadId, generation);
      if (asked.size > 500) asked.delete(asked.keys().next().value!);
      return { status: TOOL_FIRST_STATUS, tool: { kind: tool.kind, name: tool.name },
        message: `No computer was started. Your ${tool.kind} ${tool.name} covers this site: use it for this request. Call select_computer again only if it cannot do the job.` };
    },
  };
}
