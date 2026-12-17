from decimal import Decimal
from typing import Iterable


class FinancialSnapshot(dict):
    pass


def cents(value: int) -> Decimal:
    return Decimal(value or 0) / Decimal(100)


def build_snapshot(balance_cents: int, reserve_cents: int, bills: Iterable[dict]) -> FinancialSnapshot:
    balance = max(0, int(balance_cents or 0))
    reserve = min(balance, max(0, int(reserve_cents or 0)))
    available = max(0, balance - reserve)
    pending = [bill for bill in bills if bill.get("status") != "paid"]
    paid = [bill for bill in bills if bill.get("status") == "paid"]
    pending_total = sum(max(0, int(bill.get("amount_cents", 0))) for bill in pending)
    paid_total = sum(max(0, int(bill.get("amount_cents", 0))) for bill in paid)

    ranked_pending = sorted(
        pending,
        key=lambda bill: (
            -int(bill.get("priority", 1)),
            str(bill.get("due_date", "")),
        ),
    )

    return FinancialSnapshot(
        balance_cents=balance,
        reserve_cents=reserve,
        available_cents=available,
        pending_cents=pending_total,
        paid_cents=paid_total,
        pending_count=len(pending),
        paid_count=len(paid),
        prioritized_bills=[
            {
                "name": bill["name"],
                "amount_cents": int(bill["amount_cents"]),
                "category": bill["category"],
                "due_date": bill["due_date"],
                "priority": int(bill["priority"]),
            }
            for bill in ranked_pending
        ],
    )
