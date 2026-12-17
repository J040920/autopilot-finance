import unittest

from finance_engine import build_snapshot


class FinanceEngineTests(unittest.TestCase):
    def test_reserve_is_clamped_and_available_is_calculated(self):
        snapshot = build_snapshot(
            500000,
            300000,
            [
                {"status": "pending", "amount_cents": 100000},
            ],
        )
        self.assertEqual(snapshot["reserve_cents"], 300000)
        self.assertEqual(snapshot["available_cents"], 200000)
        self.assertEqual(snapshot["pending_cents"], 100000)

    def test_prioritizes_priority_and_due_date(self):
        snapshot = build_snapshot(
            500000,
            300000,
            [
                {
                    "name": "Internet",
                    "amount_cents": 10000,
                    "category": "Moradia",
                    "due_date": "2026-12-20",
                    "priority": 2,
                    "status": "pending",
                },
                {
                    "name": "Aluguel",
                    "amount_cents": 150000,
                    "category": "Moradia",
                    "due_date": "2026-12-25",
                    "priority": 3,
                    "status": "pending",
                },
            ],
        )
        self.assertEqual(snapshot["prioritized_bills"][0]["name"], "Aluguel")


if __name__ == "__main__":
    unittest.main()
