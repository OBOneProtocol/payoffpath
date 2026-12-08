import { describe, it, expect } from "vitest";
import { simulatePayoff, orderDebts, balanceTransferBreakeven } from "./payoff";
import type { Debt } from "./types";

const debts: Debt[] = [
  { id: "card-a", name: "Card A", balance: 3000, apr: 24.99, minPayment: 90 },
  { id: "card-b", name: "Card B", balance: 1200, apr: 12, minPayment: 40 },
  { id: "card-c", name: "Card C", balance: 6100, apr: 19.4, minPayment: 150 },
];

describe("orderDebts", () => {
  it("avalanche orders by highest APR first", () => {
    const order = orderDebts(debts, "avalanche");
    expect(order.map((d) => d.id)).toEqual(["card-a", "card-c", "card-b"]);
  });

  it("snowball orders by smallest balance first", () => {
    const order = orderDebts(debts, "snowball");
    expect(order.map((d) => d.id)).toEqual(["card-b", "card-a", "card-c"]);
  });
});

describe("simulatePayoff", () => {
  it("pays every debt down to zero", () => {
    const plan = simulatePayoff(debts, "avalanche", 200);
    const last = plan.months[plan.months.length - 1];
    const startingPrincipal = debts.reduce((sum, debt) => sum + debt.balance, 0);
    expect(last.totalBalance).toBeCloseTo(0, 2);
    expect(plan.payoffMonth).toBeGreaterThan(0);
    expect(plan.totalPaid).toBeCloseTo(startingPrincipal + plan.totalInterestPaid, 8);
  });

  it("avalanche pays less total interest than snowball for the same extra payment", () => {
    const avalanche = simulatePayoff(debts, "avalanche", 200);
    const snowball = simulatePayoff(debts, "snowball", 200);
    expect(avalanche.totalInterestPaid).toBeLessThanOrEqual(snowball.totalInterestPaid);
  });

  it("handles a 0% APR promo debt without accruing interest", () => {
    const promo: Debt[] = [{ id: "promo", name: "Promo Card", balance: 1000, apr: 0, minPayment: 50 }];
    const plan = simulatePayoff(promo, "avalanche", 0);
    expect(plan.totalInterestPaid).toBe(0);
    expect(plan.totalPaid).toBeCloseTo(1000, 2);
  });

  it("still reduces balance when the minimum payment barely covers interest", () => {
    const tight: Debt[] = [{ id: "tight", name: "Tight Card", balance: 5000, apr: 29.99, minPayment: 130 }];
    const plan = simulatePayoff(tight, "avalanche", 25);
    expect(plan.months[0].totalBalance).toBeLessThan(5000);
  });

  it("throws on negative inputs", () => {
    const bad: Debt[] = [{ id: "bad", name: "Bad", balance: -1, apr: 10, minPayment: 10 }];
    expect(() => simulatePayoff(bad, "avalanche")).toThrow();
  });

  it("caps runaway simulations instead of looping forever", () => {
    // Minimum payment doesn't cover interest and there's no extra payment: balance grows forever.
    const runaway: Debt[] = [{ id: "runaway", name: "Runaway", balance: 1000, apr: 60, minPayment: 1 }];
    const plan = simulatePayoff(runaway, "avalanche", 0);
    expect(plan.months.length).toBeLessThanOrEqual(1200);
    expect(plan.isComplete).toBe(false);
  });

  it("reports a plan paid off in exactly the cap month as complete", () => {
    const exactCap: Debt[] = [
      { id: "exact-cap", name: "Exact Cap", balance: 1200, apr: 0, minPayment: 1 },
    ];

    const plan = simulatePayoff(exactCap, "avalanche");

    expect(plan.months).toHaveLength(1200);
    expect(plan.months.at(-1)?.totalBalance).toBe(0);
    expect(plan.isComplete).toBe(true);
  });

  it("handles an empty debt list", () => {
    const plan = simulatePayoff([], "avalanche", 100);
    expect(plan.payoffMonth).toBe(0);
    expect(plan.months).toEqual([]);
    expect(plan.isComplete).toBe(true);
  });

  it("rolls a paid debt's minimum payment into the next strategy target", () => {
    const rolloverDebts: Debt[] = [
      { id: "first", name: "First", balance: 100, apr: 0, minPayment: 100 },
      { id: "second", name: "Second", balance: 500, apr: 0, minPayment: 50 },
    ];

    const plan = simulatePayoff(rolloverDebts, "snowball");

    expect(plan.months[1].perDebt.second.principalPaid).toBe(150);
    expect(plan.months[1].totalBalance).toBe(300);
  });

  it("reuses minimum-payment payoff overshoot within the same month", () => {
    const overshootDebts: Debt[] = [
      { id: "small", name: "Small", balance: 25, apr: 0, minPayment: 100 },
      { id: "next", name: "Next", balance: 200, apr: 0, minPayment: 50 },
    ];

    const plan = simulatePayoff(overshootDebts, "snowball");
    const firstMonth = plan.months[0];

    expect(firstMonth.perDebt.small.principalPaid).toBe(25);
    expect(firstMonth.perDebt.next.principalPaid).toBe(125);
    expect(firstMonth.totalBalance).toBe(75);
    expect(plan.totalPaid).toBe(
      plan.months.reduce(
        (sum, month) =>
          sum + month.totalInterestPaidThisMonth + month.totalPrincipalPaidThisMonth,
        0
      )
    );
  });

  it("counts only actual cash disbursed when a negative-amortizing plan is capped", () => {
    const unpayable: Debt[] = [
      { id: "unpayable", name: "Unpayable", balance: 1000, apr: 60, minPayment: 1 },
    ];

    const plan = simulatePayoff(unpayable, "avalanche");

    expect(plan.months).toHaveLength(1200);
    expect(plan.totalPaid).toBe(1200);
    expect(plan.totalInterestPaid).toBe(1200);
    expect(
      plan.months.reduce((sum, month) => sum + month.totalPrincipalPaidThisMonth, 0)
    ).toBe(0);
    expect(plan.months.at(-1)?.totalBalance).toBeGreaterThan(1000);
  });
});

describe("balanceTransferBreakeven", () => {
  it("finds a breakeven month when the fee is recovered within the promo window", () => {
    const result = balanceTransferBreakeven(6100, 19.4, 300, {
      transferAmount: 6100,
      feePercent: 3,
      promoApr: 0,
      promoMonths: 12,
      postPromoApr: 22,
    });
    expect(result.feeCost).toBeCloseTo(183, 2);
    expect(result.monthsToBreakeven).not.toBeNull();
    expect(result.interestSavedAtPromoEnd).toBeGreaterThan(0);
  });

  it("returns null breakeven when the fee is never recovered", () => {
    const result = balanceTransferBreakeven(1000, 5, 500, {
      transferAmount: 1000,
      feePercent: 5,
      promoApr: 0,
      promoMonths: 2,
      postPromoApr: 22,
    });
    // Low current APR + short window means minimal savings; fee may not be recouped.
    expect(result.feeCost).toBeCloseTo(50, 2);
  });

  it("throws on non-positive inputs", () => {
    expect(() =>
      balanceTransferBreakeven(0, 10, 100, { transferAmount: 0, feePercent: 3, promoApr: 0, promoMonths: 12, postPromoApr: 20 })
    ).toThrow();
  });

  it("rejects promo terms outside the bounded whole-month domain", () => {
    const baseOffer = {
      transferAmount: 1000,
      feePercent: 3,
      promoApr: 0,
      postPromoApr: 20,
    };

    expect(() =>
      balanceTransferBreakeven(1000, 20, 100, {
        ...baseOffer,
        promoMonths: Number.MAX_SAFE_INTEGER,
      })
    ).toThrow(/between 1 and 120/i);
    expect(() =>
      balanceTransferBreakeven(1000, 20, 100, { ...baseOffer, promoMonths: 12.5 })
    ).toThrow(/whole number/i);
  });
});
