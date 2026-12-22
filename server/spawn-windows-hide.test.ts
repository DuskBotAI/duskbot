import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Windows gives a console program started by a windowless parent (the packaged server is an Electron utility process)
// a console window of its own unless the spawn passes windowsHide; a probe on a timer then flashes a black window.
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCANNED = ["server", "electron", "shared"];
const SKIPPED = new Set(["node_modules", "server/testing", "server/browser", "electron/vendor"]);
const SPAWNS = new Set(["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync"]);

function sources(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return SKIPPED.has(path) || entry.name === "node_modules" ? [] : sources(path);
    return /\.(ts|mjs|cjs|js)$/.test(entry.name) && !/\.(test|node-test)\.|\.d\.m?ts$/.test(entry.name) ? [path] : [];
  });
}

function optionsArgument(name: string, call: ts.CallExpression): ts.Expression | undefined {
  const args = call.arguments.filter((arg) => !ts.isArrowFunction(arg) && !ts.isFunctionExpression(arg));
  if (name === "exec" || name === "execSync") return args[1];
  if (args.length >= 3) return args[2];
  return args[1] && !ts.isArrayLiteralExpression(args[1]) ? args[1] : undefined;
}

function hidesWindow(options: ts.Expression | undefined): boolean {
  if (!options || !ts.isObjectLiteralExpression(options)) return false;
  return options.properties.some((property) =>
    ts.isSpreadAssignment(property) ? /\bwindowsHide\b/.test(property.expression.getText()) : property.name?.getText() === "windowsHide");
}

/** Every child_process spawn in `text`, under the names it is imported, promisified or defaulted as. */
function unhiddenSpawns(file: string, text: string): { calls: number; unhidden: string[] } {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const named = new Map<string, string>();
  const modules = new Set<string>();
  const fromModule = (node: ts.Node) => ts.isStringLiteral(node) && /^(node:)?child_process$/.test(node.text);
  const alias = (local: ts.BindingName, target: ts.Expression) => {
    const inner = ts.isBinaryExpression(target) && target.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken ? target.right : target;
    if (ts.isIdentifier(local) && ts.isIdentifier(inner) && named.has(inner.text)) named.set(local.text, named.get(inner.text)!);
  };
  const collect = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) && fromModule(node.moduleSpecifier) && node.importClause) {
      const { name, namedBindings } = node.importClause;
      if (name) modules.add(name.text);
      if (namedBindings && ts.isNamespaceImport(namedBindings)) modules.add(namedBindings.name.text);
      if (namedBindings && ts.isNamedImports(namedBindings)) {
        for (const element of namedBindings.elements) {
          const imported = (element.propertyName ?? element.name).text;
          if (SPAWNS.has(imported)) named.set(element.name.text, imported);
        }
      }
    }
    if (ts.isVariableDeclaration(node) && node.initializer) {
      const init = node.initializer;
      const required = ts.isCallExpression(init) && init.expression.getText() === "require" && init.arguments[0] && fromModule(init.arguments[0]);
      if (required && ts.isIdentifier(node.name)) modules.add(node.name.text);
      if (required && ts.isObjectBindingPattern(node.name)) {
        for (const element of node.name.elements) {
          const imported = (element.propertyName ?? element.name).getText();
          if (SPAWNS.has(imported)) named.set(element.name.getText(), imported);
        }
      }
      if (ts.isCallExpression(init) && /\bpromisify$/.test(init.expression.getText()) && init.arguments[0]) alias(node.name, init.arguments[0]);
      alias(node.name, init);
    }
    if ((ts.isParameter(node) || ts.isBindingElement(node)) && node.initializer) alias(node.name, node.initializer);
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name)) alias(node.name, node.initializer);
    ts.forEachChild(node, collect);
  };
  collect(source);
  collect(source);

  let calls = 0;
  const unhidden: string[] = [];
  const check = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const name = ts.isIdentifier(callee) ? named.get(callee.text)
        : ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) && modules.has(callee.expression.text) && SPAWNS.has(callee.name.text) ? callee.name.text
          : undefined;
      if (name) {
        calls++;
        if (!hidesWindow(optionsArgument(name, node))) unhidden.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${name}`);
      }
    }
    ts.forEachChild(node, check);
  };
  check(source);
  return { calls, unhidden };
}

describe("child processes on Windows", () => {
  it("start with windowsHide everywhere in the server, the desktop app and shared code", () => {
    let calls = 0;
    const unhidden: string[] = [];
    for (const file of SCANNED.flatMap(sources)) {
      const text = readFileSync(join(ROOT, file), "utf8");
      if (!text.includes("child_process")) continue;
      const found = unhiddenSpawns(relative(ROOT, join(ROOT, file)), text);
      calls += found.calls;
      unhidden.push(...found.unhidden);
    }
    expect(calls).toBeGreaterThan(100);
    expect(unhidden).toEqual([]);
  });

  it("follows a spawn through renames, promisify and injected defaults", () => {
    const text = [
      'import { execFile as run, spawn } from "node:child_process";',
      'import * as cp from "node:child_process";',
      'import { promisify } from "node:util";',
      "const execAsync = promisify(run);",
      "function probe(spawnImpl = spawn) { return spawnImpl(\"where\", [\"git\"], { stdio: \"pipe\" }); }",
      'run("tasklist", [], () => {});',
      'cp.execSync("ver");',
      'execAsync("git", ["status"], { timeout: 1 });',
      'spawn("git", [], { windowsHide: true });',
      'spawn("git", [], { ...(process.platform === "win32" ? { windowsHide: true } : {}) });',
    ].join("\n");
    expect(unhiddenSpawns("probe.ts", text)).toEqual({
      calls: 6,
      unhidden: ["probe.ts:5 spawn", "probe.ts:6 execFile", "probe.ts:7 execSync", "probe.ts:8 execFile"],
    });
  });
});
