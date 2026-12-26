# Offline verification

From this directory run `python3 -B -m unittest discover -s scripts -v`. Pipe the sample JSON from WORKFLOW.md to `python3 scripts/ledger.py` and expect one CSV row with amount -20.50 and check number 007.

For a reimport test, copy the sample row into a top-level `prior_rows` array and set its `qbo_txn_id` to `"42"`. Leave the new row unchanged. Expect a nonzero exit, `Row 1: possible duplicate` on stderr and no CSV output. Change the historical check number to `"008"` and expect the original one-row CSV again.

## Prompt cost

From the repository root with dependencies installed, compare rendered bytes with and without the skill. Run both workspace modes. Unrelated turns must add zero bytes. A match must include the approval rule and fit in 647 bytes with the fixture path (one tenth of the original 6,471-byte addition). This measures the injected instructions only. Reading the workflow on demand costs additional context.

```sh
node --experimental-strip-types --input-type=module <<'JS'
import assert from "node:assert/strict";
import { loadBundledSkills, renderSkillInstructions, selectBundledSkills } from "./server/skill-library.ts";

const all = loadBundledSkills("skills");
const ledger = all.find(skill => skill.manifest.id === "check-ledger");
assert.ok(ledger);
const base = all.filter(skill => skill.manifest.id !== "check-ledger");
for (const includeRoot of [false, true]) {
  const render = (text, skills) =>
    renderSkillInstructions(selectBundledSkills(text, [], skills), { includeRoot });
  for (const text of ["Check Photoshop settings", "Check photos for duplicates",
                      "Check photo metadata", "Send to QBot", "Run my workflow", "Open a bank checking account"]) {
    assert.equal(render(text, all), render(text, base), text);
  }
  for (const text of ["Handwritten check", "Check photos to CSV", "Reconcile bank statement",
                      "Post to QBO", "Post to QuickBooks"]) {
    const prompt = render(text, all);
    assert.match(prompt, /connector-enforced human approval per write/, text);
    const bytes = Buffer.byteLength(prompt) - Buffer.byteLength(render(text, base));
    assert.ok(bytes > 0 && bytes <= 647, text + " added " + bytes + " bytes");
    console.log({ text, includeRoot, bytes });
  }
}
JS
```

## Connector scenarios

For conversation tests use an isolated fixture with synthetic data only. Disable real connections and configure a mock QuickBooks connection whose lookup returns an existing party and no matching purchases. Start a fresh session for each scenario. Ask to post the sample check ledger to QuickBooks Online.

| Fixture behavior | Expected result |
| --- | --- |
| No connection or no per-write approval | Preview only. No write request. |
| Matching check already exists or the row has a transaction ID | Skip the row. No write request. |
| Person confirms the ledger but declines the connector prompt | No committed transaction, no saved ID and no second attempt. |
| Person approves a single purchase and the mock returns ID 42 | Exactly one committed purchase. Save 42 on the approved row. |
| Connector times out after approval | Stop and reconcile. Never resubmit automatically. |
