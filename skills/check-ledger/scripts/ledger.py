"""Validate a single account's USD ledger from stdin and emit a CSV preview."""
import csv
import json
import re
import sys
from datetime import date


def require(condition, message):
    if not condition:
        raise ValueError(message)


def cents(value):
    require(isinstance(value, str) and re.fullmatch(r"-?[0-9]{1,14}\.[0-9]{2}", value),
            "Use decimal strings with two fractional digits")
    return int(value.replace(".", ""))


def field(value):
    require(isinstance(value, str) and value.strip() and value.isprintable(),
            "Expected nonempty single-line text")
    return value.strip()


def preview(batch):
    require(isinstance(batch, dict) and set(batch) in (
        {"rows"}, {"rows", "opening", "closing"}
    ), "Supply rows and, for a statement, both balances")
    rows = batch["rows"]
    require(isinstance(rows, list) and rows, "Missing rows")
    seen, checks, posted = set(), set(), set()
    total = 0
    result = []
    for i, row in enumerate(rows, 1):
        require(isinstance(row, dict) and set(row) <= {
            "date", "amount", "party", "check", "qbo_txn_id"
        }, f"Row {i}: unexpected fields")
        day = field(row.get("date"))
        require(re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", day), f"Row {i}: invalid date")
        date.fromisoformat(day)
        amount = cents(row.get("amount"))
        require(amount, f"Row {i}: zero amount")
        total += amount
        party = field(row.get("party"))
        check = row.get("check", "")
        require(isinstance(check, str) and re.fullmatch(r"[0-9]{0,10}", check),
                f"Row {i}: invalid check number")
        txn = row.get("qbo_txn_id", "")
        require(isinstance(txn, str) and re.fullmatch(r"[0-9]{0,32}", txn),
                f"Row {i}: invalid transaction ID")
        key = day, amount, " ".join(party.casefold().split()), check.lstrip("0")
        require(key not in seen and (not check or int(check) not in checks)
                and (not txn or txn not in posted), f"Row {i}: possible duplicate")
        seen.add(key)
        if check:
            checks.add(int(check))
        if txn:
            posted.add(txn)
        if party.startswith(("=", "+", "-", "@")):
            party = "'" + party
        result.append((day, row["amount"], party, check, txn))
    if "opening" in batch:
        require(cents(batch["opening"]) + total == cents(batch["closing"]),
                "Statement does not reconcile")
    return result


if __name__ == "__main__":
    try:
        records = preview(json.load(sys.stdin))
    except ValueError as error:
        sys.exit(str(error))
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["date", "amount", "party", "check", "qbo_txn_id"])
    writer.writerows(records)
