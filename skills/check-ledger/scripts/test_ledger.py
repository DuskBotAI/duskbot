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

    def test_missing_number_requires_review_in_either_order(self):
        missing = dict(self.row)
        del missing["check"]
        for rows in ([missing, self.row], [self.row, missing], [missing, missing]):
            with self.assertRaisesRegex(ValueError, "possible duplicate"):
                preview(dict(rows=rows))

    def test_number_scope(self):
        incoming = self.row | dict(amount="0.10")
        other = incoming | dict(party="Another payer", check="7")
        self.assertEqual(len(preview(dict(rows=[self.row, incoming, other]))), 3)
        with self.assertRaisesRegex(ValueError, "possible duplicate"):
            preview(dict(rows=[incoming, incoming | dict(party="SHOP,   INC.", check="7", amount="2.00")]))
        with self.assertRaisesRegex(ValueError, "possible duplicate"):
            preview(dict(rows=[self.row, self.row | dict(party="Another payee")]))

    def test_distinct_checks_for_same_amount(self):
        self.assertEqual(len(preview(dict(rows=[self.row, self.row | dict(check="8")]))), 2)

    def test_prior_rows_are_excluded_from_balance_and_preview(self):
        prior = self.row | dict(check="8", qbo_txn_id="42")
        rows = preview(dict(prior_rows=[prior], rows=[self.row], opening="1.00", closing="0.90"))
        self.assertEqual(rows, preview(dict(rows=[self.row])))

    def test_reimport_of_posted_check_requires_review(self):
        prior = self.row | dict(qbo_txn_id="42")
        for changes in [dict(date="2026-02-01", check="7"), dict(check=""),
                        dict(check="8", qbo_txn_id="42")]:
            with self.subTest(changes=changes), self.assertRaisesRegex(ValueError, "Row 1: possible duplicate"):
                preview(dict(prior_rows=[prior], rows=[self.row | changes]))

    def test_reimport_of_csv_escaped_payer(self):
        incoming = self.row | dict(amount="1.00", party="+Shop")
        prior = incoming | dict(party=preview(dict(rows=[incoming]))[0][2])
        with self.assertRaisesRegex(ValueError, "possible duplicate"):
            preview(dict(prior_rows=[prior], rows=[incoming]))

    def test_invalid_history_stops_preview(self):
        for prior in [None, {}, [self.row | dict(amount="invalid")]]:
            with self.assertRaises(ValueError):
                preview(dict(prior_rows=prior, rows=[self.row]))
        with self.assertRaises(ValueError):
            preview(dict(prior_rows=[self.row], rows=[]))
