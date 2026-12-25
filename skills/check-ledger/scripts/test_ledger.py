import unittest

from ledger import preview


class LedgerTest(unittest.TestCase):
    def setUp(self):
        self.row = dict(date="2026-01-31", amount="-0.10", party="Shop, Inc.", check="007")

    def test_statement(self):
        deposit = dict(date="2026-02-01", amount="0.30", party="=A1", qbo_txn_id="42")
        rows = preview(dict(opening="1.00", closing="1.20", rows=[self.row, deposit]))
        self.assertEqual(rows[0][3], "007")
        self.assertEqual(rows[1][2:], ("'=A1", "", "42"))

    def test_rejects_partial_or_unbalanced_statements(self):
        for balances in [dict(opening="1.00"), dict(opening="1.00", closing="0.91")]:
            with self.assertRaises(ValueError):
                preview(dict(rows=[self.row], **balances))

    def test_rejects_invalid_rows(self):
        for changes in [dict(amount="1.001"), dict(amount=10), dict(date="2026-02-30"),
                        dict(party=" "), dict(account_number="123"), dict(check="abc")]:
            with self.assertRaises(ValueError):
                preview(dict(rows=[self.row | changes]))

    def test_possible_duplicates(self):
        for other in [self.row | dict(check="7", amount="-9.00"),
                      self.row | dict(party="SHOP, inc.")]:
            with self.assertRaises(ValueError):
                preview(dict(rows=[self.row, other]))
        with self.assertRaises(ValueError):
            preview(dict(rows=[self.row | dict(qbo_txn_id="1"),
                               self.row | dict(check="8", qbo_txn_id="1")]))
