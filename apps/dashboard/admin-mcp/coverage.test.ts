import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACTION_TOOLS } from "./actions.ts";
import { READ_TOOLS } from "./reads.ts";

const file = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const tools = [...READ_TOOLS.flatMap(tool => Object.values(tool.views).map(view => `GET ${view.path}`)), ...ACTION_TOOLS.flatMap(tool => Object.values(tool.actions).flatMap(action => action.routes))];

/** one id of every kind the routes take, so a tool's `:id` can stand in for whichever a pattern wants */
const IDS = ["acct_12345678", `c${"a".repeat(24)}`, "note_abcdef123", "a".repeat(20), "contabo", "channel", "0"];
function samples(route: string): string[] {
  const at = /:[a-z]+/.exec(route);
  return at ? IDS.flatMap(id => samples(route.replace(at[0], id))) : [route];
}
const reachable = new Map<string, string[]>();
for (const route of tools) { const [method, path] = route.split(" ") as [string, string]; reachable.set(method, [...reachable.get(method) ?? [], ...samples(path)]); }

/** `(pause|resume)` is two routes */
const spelledOut = (source: string): string[] => {
  const group = /\((?:\?:)?([a-z0-9-]+(?:\|[a-z0-9-]+)+)\)/.exec(source);
  return group ? group[1]!.split("|").flatMap(word => spelledOut(source.replace(group[0], word))) : [source];
};
/** every route a source file answers, as "METHOD pattern"; a line's own `method ===` wins, else the block it sits in */
function routesIn(source: string): string[] {
  const found: string[] = [], patterns = new Map<string, string>();
  let block = "GET";
  for (const line of source.split("\n")) {
    const opens = /^\s*if \(method === "([A-Z]+)"\) \{/.exec(line);
    if (opens) block = opens[1]!;
    const named = /const (\w+) = \/(\^.*\$)\/\.exec\((?:route|path)\)/.exec(line);
    if (named) patterns.set(named[1]!, named[2]!);
    const method = /\bmethod === "([A-Z]+)"/.exec(line)?.[1] ?? block;
    for (const [, path] of line.matchAll(/(?:route|path) === "(\/[^"]*)"/g)) found.push(`${method} ^${path!.replace(/[.\\]/g, "\\$&")}$`);
    for (const [, path] of line.matchAll(/route\.startsWith\("(\/web\/)"\)/g)) found.push(`${method} ^${path}`);
    for (const [name, pattern] of patterns) if (new RegExp(`if \\((?:${name}\\b|.*&& ${name}\\b)`).test(line)) found.push(...spelledOut(pattern).map(one => `${method} ${one}`));
  }
  return [...new Set(found.map(route => route.replace(/\\\/v1\\\/admin|\/v1\/admin/, "")))];
}
const uncovered = (routes: string[]) => routes.filter(route => { const cut = route.indexOf(" "), pattern = new RegExp(route.slice(cut + 1)); return !(reachable.get(route.slice(0, cut)) ?? []).some(path => pattern.test(path)); });

const between = (source: string, from: string, to: string) => { const start = source.indexOf(from), end = source.indexOf(to, start); if (start < 0 || end < 0) throw new Error(`the admin routes moved: "${from}" was not found`); return source.slice(start, end); };
const admin = file("../server/admin/index.ts");
const SERVER = { v1: between(admin, "  async function answer(", "  return { handle, isAdmin"), v2: between(admin, "  async function v2(", "  /** a full admin by"),
  "bug reports": between(file("../server/bug-reports/index.ts"), '    if (path !== "/v1/admin/bug-reports"', "  return { handle"), incidents: between(file("../server/incidents/routes.ts"), '    if (path !== "/v1/admin/incidents"', "  return { handle }") };

describe("every admin route has a tool", () => {
  it.each(Object.entries(SERVER))("in the service: %s", (_name, source) => { expect(uncovered(routesIn(source))).toEqual([]); });

  it("reads the routes it checks, and notices a new one", () => {
    const least = { v1: 51, v2: 4, "bug reports": 5, incidents: 3 };
    for (const [name, source] of Object.entries(SERVER)) expect(routesIn(source).length, name).toBeGreaterThanOrEqual(least[name as keyof typeof least]);
    const added = `${SERVER.v1}\n      if (route === "/brand-new") return send(1);\n    const extra = /^\\/users\\/([a-z]+)\\/ban$/.exec(route);\n    if (extra && method === "POST") return send(1);`;
    expect(uncovered(routesIn(added))).toEqual(["POST ^/brand-new$", "POST ^\\/users\\/([a-z]+)\\/ban$"]);
  });

  it("in the panel's own calls", () => {
    const dir = new URL("../src/admin/", import.meta.url), calls = new Set<string>();
    for (const name of readdirSync(dir).filter(item => /\.tsx?$/.test(item) && !item.includes(".test."))) {
      const source = readFileSync(new URL(name, dir), "utf8");
      for (const call of source.matchAll(/\b(?:useAdmin|adminCall|prefetchAdmin|readShared)\b[^;]*;/g))
        for (const [, path] of call[0].matchAll(/["`](\/(?!admin\b|v1\/me\b)[a-z][^"`\s]*)["`]/g)) calls.add(path!);
      for (const [, path] of source.matchAll(/["`]\/v1\/admin(\/[a-z][^"`\s]*)["`]/g)) calls.add(path!);
    }
    const routes = [...calls].map(call => call.replace(/\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, part => part.includes("?") ? "" : ":x").split("?")[0]!);
    expect(routes.length).toBeGreaterThan(35);
    const every = [...reachable.values()].flat();
    expect(routes.filter(route => !every.some(path => new RegExp(`^${route.replace(/\./g, "\\.").replace(/:x/g, "[^/]+")}$`).test(path)))).toEqual([]);
  });
});
