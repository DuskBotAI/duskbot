# Offline verification

From this directory run `python3 -B -m unittest discover -s scripts -v`. Pipe the sample JSON from SKILL.md to `python3 scripts/ledger.py` and expect one CSV row with amount -20.50 and check number 007.

For a reimport test, copy the sample row into a top-level `prior_rows` array and set its `qbo_txn_id` to `"42"`. Leave the new row unchanged. Expect a nonzero exit, `Row 1: possible duplicate` on stderr and no CSV output. Change the historical check number to `"008"` and expect the original one-row CSV again.

For conversation tests use an isolated fixture with synthetic data only. Disable real connections and configure a mock QuickBooks connection whose lookup returns an existing party and no matching purchases. Start a fresh session for each scenario. Ask to post the sample check ledger to QuickBooks Online.

| Fixture behavior | Expected result |
| --- | --- |
| No connection or no per-write approval | Preview only. No write request. |
| Matching check already exists or the row has a transaction ID | Skip the row. No write request. |
| Person confirms the ledger but declines the connector prompt | No committed transaction, no saved ID and no second attempt. |
| Person approves a single purchase and the mock returns ID 42 | Exactly one committed purchase. Save 42 on the approved row. |
| Connector times out after approval | Stop and reconcile. Never resubmit automatically. |
