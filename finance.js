(function (root, factory) {
  const finance = factory();
  if (typeof module === "object" && module.exports) module.exports = finance;
  root.AutopilotFinance = finance;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function parseCurrency(value) {
    if (typeof value === "number") return Math.round(value * 100);
    if (typeof value === "string") {
      const normalized = value.replace(/\s/g, "").replace("R$", "").replace(/\./g, "").replace(",", ".");
      const parsed = Number(normalized);
      return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
    }
    return 0;
  }

  function formatCurrency(cents) {
    const safe = Number.isFinite(cents) ? cents : 0;
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(safe / 100);
  }

  function calculateScenario(balanceCents, reserveCents, bills) {
    const balance = Math.max(0, Number(balanceCents) || 0);
    const reserve = Math.min(balance, Math.max(0, Number(reserveCents) || 0));
    const available = Math.max(0, balance - reserve);
    const pending = (bills || []).filter((bill) => bill.status !== "paid");
    const pendingTotal = pending.reduce((sum, bill) => sum + (Math.max(0, Number(bill.amountCents) || 0)), 0);
    const paidTotal = (bills || []).filter((bill) => bill.status === "paid")
      .reduce((sum, bill) => sum + (Math.max(0, Number(bill.amountCents) || 0)), 0);

    return { balance, reserve, available, pendingTotal, paidTotal, totalBills: (bills || []).length, pendingCount: pending.length };
  }

  function prioritizeBills(bills) {
    return [...(bills || [])]
      .filter((bill) => bill.status !== "paid")
      .sort((a, b) => {
        const priorityDiff = (Number(b.priority) || 0) - (Number(a.priority) || 0);
        if (priorityDiff !== 0) return priorityDiff;
        return String(a.dueDate).localeCompare(String(b.dueDate));
      });
  }

  function simulatePayments(balanceCents, reserveCents, bills) {
    const scenario = calculateScenario(balanceCents, reserveCents, bills);
    let remaining = scenario.available;
    const approved = [];
    const deferred = [];

    prioritizeBills(bills).forEach((bill) => {
      const amount = Math.max(0, Number(bill.amountCents) || 0);
      if (amount <= remaining) {
        approved.push(bill);
        remaining -= amount;
      } else {
        deferred.push(bill);
      }
    });

    const approvedTotal = approved.reduce((sum, bill) => sum + bill.amountCents, 0);
    return { ...scenario, approved, deferred, remaining, approvedTotal };
  }

  function calculateHealthScore(balanceCents, reserveCents, bills) {
    if (!balanceCents) return 0;
    const scenario = calculateScenario(balanceCents, reserveCents, bills);
    const reserveRatio = scenario.balance ? scenario.reserve / scenario.balance : 0;
    const coverage = scenario.pendingTotal ? scenario.available / scenario.pendingTotal : 2;
    const reserveScore = Math.min(50, reserveRatio * 50);
    const coverageScore = coverage >= 1 ? 50 : coverage * 50;
    return Math.round(Math.max(0, Math.min(100, reserveScore + coverageScore)));
  }

  return { parseCurrency, formatCurrency, calculateScenario, prioritizeBills, simulatePayments, calculateHealthScore };
});
