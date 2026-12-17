const test = require("node:test");
const assert = require("node:assert/strict");
const finance = require("../finance.js");

test("parses Brazilian currency and formats cents", () => {
  assert.equal(finance.parseCurrency("R$ 5.000,50"), 500050);
  assert.equal(finance.formatCurrency(500050), "R$ 5.000,50");
});

test("calculates available balance after protected reserve", () => {
  const scenario = finance.calculateScenario(500000, 300000, [
    { amountCents: 100000, status: "pending" },
    { amountCents: 50000, status: "paid" }
  ]);
  assert.equal(scenario.available, 200000);
  assert.equal(scenario.pendingTotal, 100000);
  assert.equal(scenario.paidTotal, 50000);
});

test("clamps reserve to informed balance", () => {
  const scenario = finance.calculateScenario(100000, 150000, []);
  assert.equal(scenario.reserve, 100000);
  assert.equal(scenario.available, 0);
});

test("prioritizes high priority bills before due date", () => {
  const bills = [
    { id: "a", priority: 2, dueDate: "2026-01-10", status: "pending" },
    { id: "b", priority: 3, dueDate: "2026-01-20", status: "pending" },
    { id: "c", priority: 3, dueDate: "2026-01-05", status: "paid" }
  ];
  assert.deepEqual(finance.prioritizeBills(bills).map((bill) => bill.id), ["b", "a"]);
});

test("simulation approves only what is available and preserves reserve", () => {
  const result = finance.simulatePayments(500000, 300000, [
    { id: "a", name: "Aluguel", amountCents: 100000, priority: 3, dueDate: "2026-01-10", status: "pending" },
    { id: "b", name: "Supermercado", amountCents: 150000, priority: 2, dueDate: "2026-01-12", status: "pending" }
  ]);
  assert.equal(result.approvedTotal, 100000);
  assert.equal(result.remaining, 100000);
  assert.equal(result.approved.length, 1);
  assert.equal(result.deferred.length, 1);
});
