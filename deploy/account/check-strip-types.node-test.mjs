import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { refused, SERVICE_FOLDERS } from "./check-strip-types.mjs";

test("names a parameter property, an enum or a namespace that type stripping refuses, and passes plain types", () => {
  const root = mkdtempSync(join(tmpdir(), "dusk-strip-check-"));
  try {
    mkdirSync(join(root, "svc", "deep"), { recursive: true });
    writeFileSync(join(root, "svc", "ok.ts"), "export const a: number = 1;\nexport type B = { b: string };\n");
    writeFileSync(join(root, "svc", "deep", "param.ts"), "export class E extends Error { constructor(readonly reason: string) { super(reason); } }\n");
    writeFileSync(join(root, "svc", "kind.ts"), "export enum Kind { A, B }\n");
    writeFileSync(join(root, "svc", "only.test.ts"), "enum Ignored { A }\n");
    const bad = refused(["svc"], root).map((item) => item.file).sort();
    assert.deepEqual(bad, [join("svc", "deep", "param.ts"), join("svc", "kind.ts")]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("the account service as it is on this checkout loads", () => {
  assert.deepEqual(refused(SERVICE_FOLDERS), []);
});
